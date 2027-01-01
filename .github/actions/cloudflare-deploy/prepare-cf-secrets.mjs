import { readFileSync, writeFileSync } from 'node:fs'

const worker = JSON.parse(readFileSync('.cloudflare/output/v1/workers/default/worker.config.json', 'utf8'))
const secrets = Object.fromEntries(
  Object.entries(worker.env ?? {})
    .filter(([name, binding]) =>
      binding.type === 'secret' &&
      name !== 'CLOUDFLARE_API_TOKEN' &&
      !name.startsWith('INFISICAL_') &&
      !name.startsWith('DOTENV_PRIVATE_KEY') &&
      Object.hasOwn(process.env, name)
    )
    .map(([name]) => [name, process.env[name]])
)

if (Object.keys(secrets).length > 0) {
  writeFileSync(process.argv[2], JSON.stringify(secrets), { mode: 0o600, flag: 'wx' })
}
