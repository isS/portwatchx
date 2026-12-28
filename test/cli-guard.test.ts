import test from 'node:test'
import assert from 'node:assert'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const run = promisify(execFile)

test(
  'tray subcommand fails cleanly on Linux',
  { skip: process.platform === 'darwin' },
  async () => {
    try {
      await run('npm', ['run', 'dev', '--silent', '--', 'tray'])
      assert.fail('expected non-zero exit')
    } catch (err: any) {
      assert.strictEqual(err.code, 1)
      assert.match(err.stderr, /Tray is macOS only/)
    }
  },
)

// Run the exact source CLI from a different directory; metadata must be relative to the app.
test('CLI version matches the package metadata outside the project directory', async () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url))
  const { stdout, stderr } = await run(process.execPath, ['--import', import.meta.resolve('tsx'), cli, '--version'], { cwd: tmpdir() })
  assert.strictEqual(stdout.trim(), manifest.version)
  assert.strictEqual(stderr, '')
})
