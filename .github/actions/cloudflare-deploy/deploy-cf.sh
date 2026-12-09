#!/usr/bin/env bash
set -euo pipefail

# Resolve cf from the caller's installed dependencies, including a workspace root.
# Cloudflare config loading requires Node, even when the repo uses Bun to install.
cf_package=$(node -p 'require.resolve("cf/package.json")')
cf=(node "$(dirname "$cf_package")/bin/cf")
mode=()
if [[ -n "$DEPLOY_MODE" ]]; then
  mode=(--mode "$DEPLOY_MODE")
fi

if [[ "$SKIP_BUILD" == true ]]; then
  "${cf[@]}" build "${mode[@]}"
else
  # Let the caller's build script pass the mode directly to its build tool.
  bun run build "${mode[@]}"
fi

upload_flags=(--prebuilt "${mode[@]}")
scratch=$(mktemp -d "${RUNNER_TEMP:-/tmp}/cf-upload.XXXXXXXX")
trap 'rm -rf -- "$scratch"' EXIT
if [[ "$SYNC_SECRETS" == true ]]; then
  node "$ACTION_DIR/prepare-cf-secrets.mjs" "$scratch/secrets.json"
  if [[ -s "$scratch/secrets.json" ]]; then
    upload_flags+=(--secrets-file "$scratch/secrets.json")
  fi
fi

if [[ -z "$PREVIEW_NUMBER" ]]; then
  "${cf[@]}" deploy "${upload_flags[@]}"
  exit
fi

"${cf[@]}" workers versions create "${upload_flags[@]}" \
  --preview-alias "pr-$PREVIEW_NUMBER" 2>&1 | tee "$scratch/preview.log"
url=$(sed -nE 's/^.*Version Preview Alias URL: (https:\/\/[^[:space:][:cntrl:]]+).*$/\1/p' "$scratch/preview.log" | tail -n 1)
if [[ -z "$url" ]]; then
  url=$(sed -nE 's/^.*Version Preview URL: (https:\/\/[^[:space:][:cntrl:]]+).*$/\1/p' "$scratch/preview.log" | tail -n 1)
fi
printf 'url=%s\n' "$url" >> "$GITHUB_OUTPUT"
