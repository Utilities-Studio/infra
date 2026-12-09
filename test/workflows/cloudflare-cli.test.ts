import { afterEach, describe, expect, test } from 'bun:test'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

const actionDir = resolve('.github/actions/cloudflare-deploy')
const workspaces: string[] = []

afterEach(async () => {
	await Promise.all(workspaces.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function runUpload(previewNumber: string, syncSecrets: boolean, skipBuild: boolean) {
	const cwd = await mkdtemp(resolve(tmpdir(), 'infra-cf-test-'))
	workspaces.push(cwd)
	await mkdir(resolve(cwd, 'node_modules/cf/bin'), { recursive: true })
	await writeFile(resolve(cwd, 'node_modules/cf/package.json'), '{"type":"module"}')
	await writeFile(resolve(cwd, 'node_modules/cf/bin/cf'), `
		import { appendFileSync, readFileSync, statSync } from 'node:fs'
		const args = process.argv.slice(2)
		const secretsIndex = args.indexOf('--secrets-file')
		const secretsFile = secretsIndex < 0 ? undefined : args[secretsIndex + 1]
		const secrets = secretsFile && JSON.parse(readFileSync(secretsFile, 'utf8'))
		const permissions = secretsFile && (statSync(secretsFile).mode & 0o777)
		appendFileSync('calls.jsonl', JSON.stringify({ args, secrets, permissions }) + '\\n')
		if (args[0] === 'workers') {
			console.log('Version Preview URL: https://version.example.com')
			console.log('Version Preview Alias URL: https://pr-21.example.com')
		}
	`)
	await writeFile(resolve(cwd, 'package.json'), '{"scripts":{"build":"node build.mjs"}}')
	await writeFile(resolve(cwd, 'build.mjs'), `
		import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
		const args = ['package build', ...process.argv.slice(2)]
		appendFileSync('calls.jsonl', JSON.stringify({ args }) + '\\n')
		const dir = '.cloudflare/output/v1/workers/default'
		mkdirSync(dir, { recursive: true })
		writeFileSync(dir + '/worker.config.json', JSON.stringify({ env: {
			APP_KEY: { type: 'secret' },
			CLOUDFLARE_API_TOKEN: { type: 'secret' },
			PUBLIC_VALUE: { type: 'text' },
		} }))
	`)
	const proc = Bun.spawn(['bash', resolve(actionDir, 'deploy-cf.sh')], {
		cwd,
		env: {
			PATH: process.env.PATH,
			ACTION_DIR: actionDir,
			DEPLOY_MODE: previewNumber ? 'development' : 'production',
			PREVIEW_NUMBER: previewNumber,
			SYNC_SECRETS: String(syncSecrets),
			SKIP_BUILD: String(skipBuild),
			RUNNER_TEMP: cwd,
			GITHUB_OUTPUT: resolve(cwd, 'outputs'),
			APP_KEY: 'test-secret-with-$',
			CLOUDFLARE_API_TOKEN: 'test-ci-token',
			PUBLIC_VALUE: 'test-public',
			UNDECLARED_KEY: 'test-undeclared',
		},
		stderr: 'inherit',
	})
	expect(await proc.exited).toBe(0)
	const records = (await readFile(resolve(cwd, 'calls.jsonl'), 'utf8')).trim().split('\n')
	const calls = records.map((record) => JSON.parse(record))
	expect((await readdir(cwd)).some((name) => name.startsWith('cf-upload.'))).toBe(false)
	return { calls, output: previewNumber ? await readFile(resolve(cwd, 'outputs'), 'utf8') : '' }
}

describe('shared Cloudflare CLI deployment', () => {
	test('runs the package build once in development, uploads an aliased version, and sends only declared app secrets', async () => {
		const { calls, output } = await runUpload('21', true, false)
		expect(calls).toHaveLength(2)
		expect(calls[0].args).toEqual(['package build', '--mode', 'development'])
		expect(calls[1].args.slice(0, 7)).toEqual([
			'workers', 'versions', 'create', '--prebuilt', '--mode', 'development', '--secrets-file'
		])
		expect(calls[1].args.slice(-2)).toEqual(['--preview-alias', 'pr-21'])
		expect(calls[1].secrets).toEqual({ APP_KEY: 'test-secret-with-$' })
		expect(calls[1].permissions).toBe(0o600)
		expect(output).toBe('url=https://pr-21.example.com\n')
	})

	test('uses the native cf build when the package build is skipped', async () => {
		const { calls } = await runUpload('', false, true)
		expect(calls).toEqual([
			{ args: ['build', '--mode', 'production'] },
			{ args: ['deploy', '--prebuilt', '--mode', 'production'] },
		])
	})
})
