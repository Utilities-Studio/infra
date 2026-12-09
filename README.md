<p align="center">
  <h1 align="center">Utilities Studio Infra</h1>
  <p align="center">
    <strong>Reusable CLI tools and GitHub Actions workflows for environment management, deployment, and Stripe sync.</strong>
  </p>
  <p align="center">
    The infrastructure layer behind every <a href="https://github.com/Utilities-Studio">Utilities Studio</a> project.
  </p>
  <p align="center">
    <code>7 packages</code> &middot; <code>7 workflows</code> &middot; <code>3 platforms</code>
  </p>
</p>

<p align="center">
  <a href="https://bun.sh"><img src="https://img.shields.io/badge/Bun-000000?style=flat-square&logo=bun&logoColor=white" alt="Bun"></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript"></a>
  <a href="https://workers.cloudflare.com"><img src="https://img.shields.io/badge/Cloudflare_Workers-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Cloudflare Workers"></a>
  <a href="https://pages.cloudflare.com"><img src="https://img.shields.io/badge/Cloudflare_Pages-F38020?style=flat-square&logo=cloudflarepages&logoColor=white" alt="Cloudflare Pages"></a>
  <a href="https://supabase.com"><img src="https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase"></a>
  <a href="https://stripe.com"><img src="https://img.shields.io/badge/Stripe-635BFF?style=flat-square&logo=stripe&logoColor=white" alt="Stripe"></a>
  <a href="https://github.com/features/actions"><img src="https://img.shields.io/badge/GitHub_Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white" alt="GitHub Actions"></a>
  <a href="https://www.npmjs.com/org/utilities-studio"><img src="https://img.shields.io/badge/npm-CB3837?style=flat-square&logo=npm&logoColor=white" alt="npm"></a>
</p>

---

```
+--------------------------------------------------------------------------+
|                                                                          |
|   Seven npm packages. Seven GitHub Actions workflows.                   |
|                                                                          |
|   Sync env vars. Deploy Workers. Deploy Pages. Deploy Supabase.          |
|   Push Stripe config. Pull to Supabase. Lerna-Lite releases.             |
|   Configure trusted publishing once. Publish through OIDC.               |
|                                                                          |
+--------------------------------------------------------------------------+
```

---

## Packages

Package sources live under `@utilities-studio/`. Published versions can be run directly with `bunx`.

| Package | Source version | What it does |
|---|---|---|
| [`sync-env`](packages/sync-env/) | 1.1.6 | Sync `.env.*` files to Cloudflare Workers and Supabase Edge Functions |
| [`env-encrypt`](packages/env-encrypt/) | 1.0.6 | Encrypt changed dotenvx env files only when plaintext values drift |
| [`github-env`](packages/github-env/) | 1.0.1 | Load dotenv files into GitHub Actions env and explicit step outputs |
| [`stripe-sync`](packages/stripe-sync/) | 1.0.4 | Push products/prices to Stripe, pull to Supabase, manage webhooks |
| [`vite-env`](packages/vite-env/) | 1.0.3 | Generate typed `vite-env.d.ts` from `VITE_*` environment variables |
| [`env-local`](packages/env-local/) | 1.0.3 | Generate matching local env overrides from a running local Supabase instance |
| [`npm-trust`](packages/npm-trust/) | 1.0.0 | Discover publishable packages and configure npm trusted publishing safely |

---

## sync-env

Reads decrypted `.env.*` files, splits vars from secrets, and pushes them where they belong.

```
  .env.development                .env.production
        |                               |
        v                               v
  +-----------+                   +-----------+
  | sync-env  |                   | sync-env  |
  +-----+-----+                   +-----+-----+
        |                               |
   +----+----+                     +----+----+
   |         |                     |         |
   v         v                     v         v
 wrangler  supabase              wrangler  supabase
  .jsonc   functions              .jsonc   functions
 (vars)   (secrets)              (vars)   (secrets)
```

**Smart secret detection** -- variables are classified by the reusable `@utilities-studio/sync-env/secret-keys` helper. Browser/public markers such as `VITE_`, `NEXT_PUBLIC_`, `PUBLIC_`, `PUBLISHABLE`, `PUBLIC_KEY`, and `SITE_KEY` stay as vars unless they also contain a hard secret marker. Credentials such as `SECRET`, `TOKEN`, `API_KEY`, `ACCESS_KEY`, `SERVICE_ROLE`, database URLs, connection strings, private keys, signing keys, encryption keys, HMAC keys, passwords, and restricted keys are uploaded as secrets.

**Monorepo support** -- when no root `wrangler.jsonc` exists, auto-discovers `apps/*/wrangler.jsonc` and `packages/*/wrangler.jsonc`. Each target synced independently.

**Env tier detection** -- automatically detects single-tier (`.env`) or multi-tier (`.env.development` / `.env.production`) setups.

```bash
bunx @utilities-studio/sync-env                                  # both targets, both envs
bunx @utilities-studio/sync-env cloudflare --env development     # just Cloudflare, just dev
bunx @utilities-studio/sync-env supabase --env production        # just Supabase, just prod
bunx @utilities-studio/sync-env cloudflare --env-dir ../..       # monorepo: env files at root
bunx @utilities-studio/sync-env cloudflare --dry-run --filter app
bunx @utilities-studio/sync-env --help
bunx @utilities-studio/sync-env --version
```

`sync-env` also supports `--vars-only`, `--secrets-only`, and `--skip <KEY,...>` for Cloudflare-specific control.

---

## env-encrypt

Fast dotenvx guard for pre-commit hooks. It checks `.env`, `.env.development`, and `.env.production` when they exist, compares parsed key/value maps against the matching `.encrypted` file, prints only changed key names, and encrypts only files that drifted.

```bash
bunx @utilities-studio/env-encrypt
bunx @utilities-studio/env-encrypt --stage
bunx @utilities-studio/env-encrypt --check
bunx @utilities-studio/env-encrypt --env-dir ../..
bunx @utilities-studio/env-encrypt --files .env,.env.preview --quiet
bunx @utilities-studio/env-encrypt --version
```

Output never prints secret values:

```text
.env.development changed:
  STRIPE_SECRET_KEY changed
  SUPABASE_URL added
```

Use `--stage` in Husky hooks when encrypted files must be added back to the current commit:

```sh
bunx @utilities-studio/env-encrypt --stage
```

When `CI=true` or `GITHUB_ACTIONS=true`, `--stage` exits successfully without scanning or encrypting, so Husky hooks do not need a separate CI guard.

---

## github-env

Load dotenv files into GitHub Actions `$GITHUB_ENV` and explicit step outputs.

```bash
bunx @utilities-studio/github-env --environment production
bunx @utilities-studio/github-env --environment production --outputs AWS_REGION,AWS_ACCOUNT_ID
bunx @utilities-studio/github-env --env-file config/smoke.env --outputs AWS_REGION
bunx @utilities-studio/github-env --env-dir apps/web --environment development --outputs VITE_SITE_URL
```

By default, `github-env` writes all parsed application keys to `$GITHUB_ENV` and
writes no `$GITHUB_OUTPUT` values. Outputs are allow-listed with `--outputs`, and
output names are lowercased (`AWS_REGION` becomes `aws_region`).

```yaml
- name: Load smoke env
  id: smoke-env
  run: >
    bunx @utilities-studio/github-env
    --environment "${{ inputs.environment }}"
    --outputs AWS_REGION,AWS_ACCOUNT_ID,VITE_MCP_URL,VITE_SITE_URL
```

The CLI parses dotenv content as data, ignores dotenvx metadata keys, and fails
closed for GitHub-reserved keys such as `GITHUB_*`, `RUNNER_*`, `ACTIONS_*`, and
`NODE_OPTIONS`.

---

## stripe-sync

Declarative Stripe management. Define products/prices in JSON, sync bidirectionally.

```bash
# Push products + prices from config to Stripe
bunx @utilities-studio/stripe-sync push ./scripts/stripe-config.json

# Dry run -- see what would change without touching Stripe
bunx @utilities-studio/stripe-sync push ./scripts/stripe-config.json --dry

# Pull products + prices from Stripe into Supabase
bunx @utilities-studio/stripe-sync pull

# Pull into Supabase stripe-sync-engine mirror tables
bunx @utilities-studio/stripe-sync pull --target=stripe-sync-engine

# Create or update webhook endpoint
bunx @utilities-studio/stripe-sync webhook ./scripts/stripe-config.json

# Help and version
bunx @utilities-studio/stripe-sync --help
bunx @utilities-studio/stripe-sync --version
```

Config lives in your project as `scripts/stripe-config.json`:

```json
{
  "products": [
    {
      "name": "Pro",
      "features": ["Unlimited seats", "Priority support"],
      "prices": [
        { "amount": 2900, "interval": "month", "lookupKey": "pro_monthly" },
        { "amount": 27800, "interval": "year", "lookupKey": "pro_yearly" }
      ]
    }
  ],
  "webhookEvents": ["checkout.session.completed", "customer.subscription.updated"]
}
```

Supports recurring prices, one-time prices, product features, metadata, and custom webhook URLs for non-Supabase projects.

---

## vite-env

One command. Typed environment variables.

```bash
bun --env-file=.env.development bunx @utilities-studio/vite-env
bun --env-file=.env.development bunx @utilities-studio/vite-env --out src/env.d.ts
bun --env-file=.env bunx @utilities-studio/vite-env --prefix PUBLIC_
bunx @utilities-studio/vite-env --version
```

Scans `process.env` for `VITE_*` variables and generates `src/vite-env.d.ts`:

```typescript
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SITE_URL: string;
}
```

Falls back from `.env.development` to `.env` if the development file doesn't exist.

---

## env-local

Bootstrap local Supabase credentials with zero manual copying.

```bash
bunx @utilities-studio/env-local
bunx @utilities-studio/env-local --print
bunx @utilities-studio/env-local --force
bunx @utilities-studio/env-local --version
```

Reads `supabase status`, extracts all connection details, derives an HMAC-SHA256 webhook secret from the JWT secret, and writes the matching local overlay:

- `.env` -> `.env.local`
- `.env.development` -> `.env.development.local`
- no base env file -> `.env.local`

Use `--env-file <file>` to force a base file or `--output <file>` to force the exact destination.

When a base env file exists, `env-local` reads its variable names and generates only matching local override variables. For example, email hook variables are generated only when `SEND_EMAIL_HOOK_URI` or `SEND_EMAIL_HOOK_SECRET` exists in the base file.

When the output file already exists, `env-local` replaces only its generated local Supabase section and keeps user-created variables in a separate preserved section at the bottom.

The generated variable set supports:

- `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` / `VITE_SITE_URL`
- `SUPABASE_URL` / `SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_DB_URL`
- `SEND_EMAIL_HOOK_URI` / `SEND_EMAIL_HOOK_SECRET`

Requires a running local Supabase instance (`bunx supabase start`).

---

## npm-trust

Configure npm trusted publishing for every non-private publishable package in a normal repository or declared monorepo.

```bash
bunx @utilities-studio/npm-trust@latest
```

Run from the target checkout. The CLI detects the GitHub repository from `origin` and defaults to `publish.yml`, environment `npm-publish`, and direct publishing. Optional overrides are `--repo`, `--file`, `--env`, `--cwd`, `--allow-publish`, and `--allow-stage-publish`. It always applies, with no dry run or wrapper confirmation.

Package trust checks and updates run independently in parallel after the initial npm authentication check. Matching records are skipped; differing records are revoked by ID and replaced. A package access, validation, revocation, or creation failure does not stop the other packages. Failures are reported after the batch, and reruns skip completed packages. npm-added staging access is accepted for direct publishing; stage-only requests reject direct publishing. Initial setup requires existing npm packages, an authenticated maintainer with write access, account-level 2FA, and npm >=11.15.0 and <13.0.0. CI publishing uses OIDC afterward.

See [`packages/npm-trust/README.md`](packages/npm-trust/README.md) for the bootstrap boundary and full contract.

---

## Workflows

Shared workflows use `workflow_call`. Infra's `release-package.yml` calls `npm-publish.yml` for installation, verification, Lerna-Lite versioning and version commits, and OIDC publishing across all seven packages.

```
  your-repo/.github/workflows/deploy.yml
       |
       |  uses: Utilities-Studio/infra/.github/workflows/cloudflare-deploy.yml@main
       |
       v
  This repo does the work
```

### Deployment

| Workflow | Target | PR Previews | Cleanup |
|---|---|---|---|
| [`cloudflare-deploy`](.github/workflows/cloudflare-deploy.yml) | Cloudflare Workers | Version preview with alias URL | Cloudflare version retention |
| [`cloudflare-pages-deploy`](.github/workflows/cloudflare-pages-deploy.yml) | Cloudflare Pages | Branch deploy with preview URL | Manual via cleanup workflow |
| [`supabase-deploy`](.github/workflows/supabase-deploy.yml) | Supabase (migrations + optional seeds + edge functions) | -- | -- |

All deployment workflows:

- Detect Infisical (OIDC) or dotenvx, then write `.env` / `.env.development` / `.env.production`
- Detect env tier automatically (single vs multi) from those files
- Restore Bun's global dependency cache from the caller's lockfile (GitHub-hosted runners only; self-hosted runners keep it on disk), then run `bun ci`
- Post deployment status as PR comments
- Gate production deploys behind GitHub environments

`with:` is deploy config only (`environment`, `working_directory`, `skip_build`, …). Infisical and dotenvx credentials are job env, not workflow inputs.

### Runners

Every deployment and cleanup workflow accepts `runs_on`. It defaults to `ubuntu-latest`. Pass one label, or a JSON array of labels for a self-hosted runner:

```yaml
jobs:
  deploy:
    uses: Utilities-Studio/infra/.github/workflows/cloudflare-deploy.yml@main
    with:
      runs_on: ${{ vars.RUNS_ON || 'ubuntu-latest' }}
```

Set the caller repository variable `RUNS_ON` to `["self-hosted","linux","x64"]` to move its jobs, and delete it to move back. Register the runner on the caller repository or its organization, because called jobs run in the caller's context. The runner needs `bash`, `git`, `curl`, `tar`, `unzip`, and `jq` (Pages cleanup). Setup steps install Node, Bun, the Supabase CLI, and wrangler. Env files are written into the workspace, so prefer ephemeral runners, and never attach a self-hosted runner to a repository that runs pull requests from forks.

`npm-publish` has no `runs_on` input. npm trusted publishing through OIDC only works on GitHub-hosted runners.

The deploy workflows also accept `timeout_minutes` (Workers and Pages default to 5, Supabase to 20). A small self-hosted runner builds slower than a GitHub-hosted one, so raise it there, for example `timeout_minutes: 20`. Queue time while the runner is busy does not count toward the timeout.

Reusable workflows copy caller repo `vars` / `secrets` into env:

- `INFISICAL_IDENTITY_ID`, `INFISICAL_PROJECT_SLUG`, `INFISICAL_DOMAIN` (required for Infisical; no Cloud default), `INFISICAL_ENV_SLUG`, `INFISICAL_SECRET_PATH`, `INFISICAL_RECURSIVE`
- `DOTENV_PRIVATE_KEY`, `DOTENV_PRIVATE_KEY_DEVELOPMENT`, `DOTENV_PRIVATE_KEY_PRODUCTION`
- `CLOUDFLARE_API_TOKEN` on Cloudflare jobs (optional fallback, see below)

Cloudflare jobs read `CLOUDFLARE_API_TOKEN` from the resolved env file first, so a token stored in Infisical (or dotenvx) is enough. The `CLOUDFLARE_API_TOKEN` GitHub secret is only a fallback when the env file does not define it. The job fails early if neither provides it. The Workers deploy never syncs `CLOUDFLARE_API_TOKEN` to the Worker as a runtime secret.

Env files are created by [`.github/actions/ensure-env-files`](.github/actions/ensure-env-files/action.yml) after `bun ci`:

1. **Infisical** if both `INFISICAL_IDENTITY_ID` and `INFISICAL_PROJECT_SLUG` are set (GitHub OIDC; caller must grant `id-token: write`). Identity alone does not enable Infisical. GitHub `environment` `development`/`production` → Infisical env of the same name and `.env.{environment}`. No `environment` → Infisical `production` and `.env`.
2. **dotenvx** if `.env*.encrypted` files exist
3. **existing** if plaintext `.env*` files are already present
4. **none** otherwise (sync/build skip as today)

Later steps still read `.env`, `.env.development`, or `.env.production`. Infisical folder defaults to `/`.

Reusable workflows do not inherit caller `env:`. A one-project repo can set the Infisical GitHub vars and keep using `uses: …/cloudflare-deploy.yml@main`. For a different Infisical project on one job, call [`.github/actions/cloudflare-deploy`](.github/actions/cloudflare-deploy/action.yml) from a normal job and set `INFISICAL_*` in that job's `env`.

The Cloudflare Workers and Supabase workflows also accept `post_deploy_commands` for trusted, static
caller-owned commands that must run in the same environment job after a successful deploy. Cloudflare preview
deploys never run the hook. Do not interpolate pull request titles, branch names, or other untrusted event data
into this input.

### Cleanup

| Workflow | What it does |
|---|---|
| [`cloudflare-pages-cleanup`](.github/workflows/cloudflare-pages-cleanup.yml) | Deletes Cloudflare Pages preview deployments when PR closes |
| [`cloudflare-workers-cleanup`](.github/workflows/cloudflare-workers-cleanup.yml) | Updates PR comment on close; Cloudflare handles Worker version retention |

### CI / Release

| Workflow | What it does |
|---|---|
| [`npm-publish`](.github/workflows/npm-publish.yml) | Lerna-Lite versioning, automatic version commits to the default branch, changelogs, tags, and npm publishing through GitHub OIDC |
| [`release-package`](.github/workflows/release-package.yml) | Calls npm-publish for every public workspace package, including npm-trust |

---

## Calling a Workflow

### Cloudflare Workers

The shared workflow uses the Cloudflare CLI when `working_directory` contains `cloudflare.config.ts`.
Install `cf` in the project (or workspace root) and commit the migrated config. Existing Wrangler callers
continue to use their current config. The `environment` input becomes the cf mode. A named pull request
build uses `development` and uploads a Worker version with the existing `pr-<number>` alias.

The cf path builds once and uploads that output. It always bundles the Worker, including when a legacy
caller sets `skip_build: true` to skip its separate `package.json` build. Put any additional build steps
in `pre_deploy_commands`. Define Worker runtime vars as `bindings.text()` or `bindings.json()` in the
config. Declare runtime secrets with `bindings.secret()` so the workflow can attach their values from
the resolved environment to the version without creating a separate secret-only version. `skip_sync_env`
skips sending secret values with the version. A version preview requires an existing Worker.

```yaml
name: Deploy
on:
  push:
    branches: [main]
  pull_request:

jobs:
  deploy:
    uses: Utilities-Studio/infra/.github/workflows/cloudflare-deploy.yml@main
    with:
      working_directory: "."
    secrets:
      CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
      DOTENV_PRIVATE_KEY_PRODUCTION: ${{ secrets.DOTENV_PRIVATE_KEY_PRODUCTION }}
      DOTENV_PRIVATE_KEY_DEVELOPMENT: ${{ secrets.DOTENV_PRIVATE_KEY_DEVELOPMENT }}
```

Set GitHub vars `INFISICAL_IDENTITY_ID`, `INFISICAL_PROJECT_SLUG`, and `INFISICAL_DOMAIN` to use Infisical instead of dotenvx on that reusable job. With `CLOUDFLARE_API_TOKEN` stored in Infisical, the `secrets:` block can be dropped:

```yaml
jobs:
  deploy:
    uses: Utilities-Studio/infra/.github/workflows/cloudflare-deploy.yml@main
    with:
      working_directory: "."
```

Per-job Infisical project (reusable workflows do not inherit caller `env:`):

```yaml
jobs:
  deploy-directus:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pull-requests: write
      id-token: write
    env:
      INFISICAL_IDENTITY_ID: ${{ vars.INFISICAL_IDENTITY_ID }}
      INFISICAL_PROJECT_SLUG: my-directus-project
      INFISICAL_DOMAIN: https://infisical.example.com
      # CLOUDFLARE_API_TOKEN comes from the Infisical project.
    steps:
      - uses: Utilities-Studio/infra/.github/actions/cloudflare-deploy@main
        with:
          environment: production
          working_directory: containers/directus
          install_directory: .
          skip_build: true
```

### Cloudflare Pages

```yaml
jobs:
  deploy:
    uses: Utilities-Studio/infra/.github/workflows/cloudflare-pages-deploy.yml@main
    with:
      project_name: "my-app"
      account_id: ${{ vars.CLOUDFLARE_ACCOUNT_ID }}
      build_output_directory: "dist"
    secrets:
      CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
      DOTENV_PRIVATE_KEY_PRODUCTION: ${{ secrets.DOTENV_PRIVATE_KEY_PRODUCTION }}
```

### Supabase

```yaml
jobs:
  deploy:
    uses: Utilities-Studio/infra/.github/workflows/supabase-deploy.yml@main
    with:
      environment: "production"
      deploy_migrations: true
      deploy_seeds: false
      deploy_functions: true
      skip_project_config_push: false
    secrets:
      SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
      DOTENV_PRIVATE_KEY_PRODUCTION: ${{ secrets.DOTENV_PRIVATE_KEY_PRODUCTION }}
```

Set `skip_project_config_push: true` when a project should deploy migrations or functions without running `supabase config push --yes`.

### npm Publishing

```yaml
# .github/workflows/publish.yml
on:
  push:
    branches: [main]
  workflow_dispatch:

permissions: {}

jobs:
  publish:
    permissions:
      contents: write
      id-token: write
    uses: Utilities-Studio/infra/.github/workflows/npm-publish.yml@<full-commit-sha>
```

Pin the reusable workflow to a full commit SHA. Callers must configure Lerna-Lite and their workspace in the release working directory. The default branch must match the caller's trigger and Lerna-Lite's `allowBranch` setting. The called job uses the caller repository's `npm-publish` environment. Restrict it to the default branch and leave required reviewers and wait timers disabled for unattended releases.

GitHub writes use the automatic `GITHUB_TOKEN` through checkout's persisted credentials. No GitHub App, token broker, server, PAT, or additional secret is needed. The caller grants `contents: write` for version commits and tags, and `id-token: write` for npm publishing.

**Protected default branch (optional GitHub App).** A repository owned by a personal account cannot add `GITHUB_TOKEN` to a ruleset's bypass list. To keep pull-request and signed-commit rules while releases push directly, create a GitHub App with Contents read and write, install it on the repository, add it as the ruleset's bypass actor, and pass it to the workflow:

```yaml
    uses: Utilities-Studio/infra/.github/workflows/npm-publish.yml@<full-commit-sha>
    with:
      release_app_id: ${{ vars.RELEASE_APP_ID }}
    secrets:
      RELEASE_APP_PRIVATE_KEY: ${{ secrets.RELEASE_APP_PRIVATE_KEY }}
```

The app's token then pushes the version commit and tags. Without `release_app_id`, the workflow uses `GITHUB_TOKEN` as before.

**Branch rules still apply.** Direct release commits will fail if the target branch requires pull requests or signed commits. This simple workflow does not bypass those requirements. To use it, an owner must permit direct unsigned commits and tag creation; relaxing those rules also affects other writers. GitHub settings are not changed by this repository.

npm trust remains tied to the caller repository and caller workflow filename, not the shared implementation. For Infra, trust `Utilities-Studio/infra`, `release-package.yml`, and environment `npm-publish`. For Lena's `publish.yml` caller, trust `utilities-studio/lena`, `publish.yml`, and the same environment name. npm publishing uses GitHub OIDC and needs no npm token.

The caller provides these root scripts:

| Script | Responsibility |
|---|---|
| `check` | Typecheck, build publishable artifacts, and run tests |
| `release:version` | `lerna version --yes`, including lockfile updates, version commits, and tags |
| `release:publish` | `lerna publish from-package --yes`, publishing versions missing from npm |

Optional workflow inputs are `working_directory`, `bun_version`, `install_command`, `verify_command`, `version_command`, and `publish_command`. Defaults use Bun and the scripts above. Keep command inputs static and repository-owned. Callers install `@lerna-lite/cli`, `@lerna-lite/version`, `@lerna-lite/publish`, and `conventional-changelog-conventionalcommits`, then configure `lerna.json` for their package manager and release branch.

The workflow verifies before Lerna-Lite versions, commits, and tags the changed packages. Publishing runs afterward in the same job. The `from-package` mode checks npm for each current version, allowing retries after partial publishing without requiring new changes. The publish step is not conditional on a version bump. Version commits include `[skip ci]`; pushes made with `GITHUB_TOKEN` do not trigger another push workflow. There is no version PR. Generated build artifacts should be ignored by the caller repository.

### Releasing Infra packages

Infra is one Bun workspace with one root `bun.lock`. Install and verify from the root:

```bash
bun install --frozen-lockfile --ignore-scripts
bun run check
```

Lerna-Lite selects changed packages and applies at least a patch bump, including code changes committed as `refactor:` or `chore:`. `feat:` requests a minor bump; `!` or a `BREAKING CHANGE` footer requests a major bump for stable packages. Documentation and test-only paths are excluded through `ignoreChanges` in `lerna.json`.

After changes reach `main`, CI verifies, runs `release:version`, and runs `release:publish`. Lerna-Lite owns independent versions, changelogs, dependency updates, version commits, and package tags. `syncWorkspaceLock` updates `bun.lock` through Bun with lifecycle scripts and environment-file loading disabled.

Adding a public package under `packages/*` requires no workflow edit. Public packages need `publishConfig.access: "public"` and correct repository metadata. Do not add package-specific release workflows or per-package lockfiles.

Before enabling this flow:

1. Reconcile source versions and release tags with previously published versions. This migration is owner-managed; the tooling setup does not rewrite versions or create historical tags.
2. Manually publish the first version of any package that does not yet exist on npm. [npm-trust's bootstrap instructions](packages/npm-trust/README.md#bootstrap-this-package) cover the new package.
3. Configure every package to trust the common caller. Run npm-trust to replace existing records that have a different repository, workflow, environment, or permissions.

From the Infra root, configure trust using the current source:

```bash
bun --no-env-file packages/npm-trust/src/index.ts --file release-package.yml
```

Never use a successful local check or dry run as evidence that npm OIDC publishing works. A real owner-authorized publication is required. See the Lerna-Lite [version](https://github.com/lerna-lite/lerna-lite/tree/main/packages/version) and [publish](https://github.com/lerna-lite/lerna-lite/tree/main/packages/publish) documentation for the upstream release model.

Run `bun --no-env-file run lint` from the root for type-aware Oxlint across all packages, tests, and GitHub scripts. The command enables `--type-check` to report compiler diagnostics alongside lint rules. `bun --no-env-file run check` runs lint, package builds, and tests in order. sync-env uses tsdown to build its ESM and CommonJS exports and generate declarations with TypeScript 7.

---

## How It All Fits Together

```
  Developer pushes code
       |
       v
  GitHub Actions triggers
       |
       +--- cloudflare-deploy -----> Cloudflare Workers
       |         |
       |         +--- sync-env ----> Secrets + vars synced
       |         +--- vite-env ----> Types generated
       |
       +--- cloudflare-pages ------> Cloudflare Pages
       |
       +--- supabase-deploy -------> Migrations + Edge Functions
       |         |
       |         +--- sync-env ----> Edge function secrets synced
       |
       +--- release-package -------> npm-publish reusable workflow
                                     Verify -> Lerna-Lite version/commit/tag -> OIDC publish
       |
       v
  PR comment with deploy preview URL
```

---

## Project Structure

```
infra/
├── package.json              Private Bun workspace and release scripts
├── bun.lock                  Shared dependency lockfile
├── tsconfig.json             Workspace-wide type information for Oxlint
├── lerna.json                Independent Lerna-Lite versions and release rules
├── packages/
│   ├── sync-env/              Sync env vars to Cloudflare + Supabase
│   │   ├── src/index.ts
│   │   └── package.json
│   ├── env-encrypt/           Compare and encrypt dotenvx env files
│   │   ├── src/index.ts
│   │   └── package.json
│   ├── github-env/            Load env files into GitHub Actions command files
│   │   ├── src/index.ts
│   │   └── package.json
│   ├── stripe-sync/           Stripe <-> Supabase product sync
│   │   ├── src/
│   │   │   ├── index.ts       CLI router (push | pull | webhook)
│   │   │   ├── push.ts        Config -> Stripe
│   │   │   ├── pull.ts        Stripe -> Supabase
│   │   │   ├── webhook.ts     Webhook endpoint management
│   │   │   └── types.ts       Config interfaces
│   │   └── package.json
│   ├── vite-env/              Generate typed VITE_* declarations
│   │   ├── src/index.ts
│   │   └── package.json
│   ├── env-local/             Local Supabase -> matching local env overlay
│   │   ├── src/index.ts
│   │   └── package.json
│   └── npm-trust/             Configure npm trusted publishing in bulk
│       ├── src/
│       └── package.json
├── .github/workflows/
│   ├── cloudflare-deploy.yml         Workers deploy + PR previews
│   ├── cloudflare-pages-deploy.yml   Pages deploy + PR previews
│   ├── cloudflare-pages-cleanup.yml  Clean up Pages previews on PR close
│   ├── cloudflare-workers-cleanup.yml Update Workers preview status
│   ├── supabase-deploy.yml           Migrations + edge functions
│   ├── release-package.yml           Release every public workspace package
│   └── npm-publish.yml               Reusable Lerna-Lite and OIDC workflow
└── docs/
    └── superpowers/                  Design specs and implementation plans
```

---

## Requirements

- [Bun](https://bun.sh) runtime (all packages use `#!/usr/bin/env bun`)
- npm >=11.15.0 and <13.0.0, npm write access, and account-level 2FA (for npm-trust setup)
- A protected caller-repository `npm-publish` environment (for reusable OIDC publishing)
- GitHub rules permitting direct release commits and tags, Lerna-Lite, and registered npm trusted publishers (for releases)
- Cloudflare account + API token (for deploy workflows)
- Supabase project (for Supabase workflows and stripe-sync pull)
- Stripe secret key (for stripe-sync)
- [dotenvx](https://dotenvx.com) encrypted env files (for CI workflows)

---

## Author

**Hariom Sharma** -- [github.com/harryy2510](https://github.com/harryy2510)

## License

MIT
