import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'

test('npm package includes the exact files referenced by its README', (t) => {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const readme = readFileSync(join(root, 'README.md'), 'utf8')
  const paths = new Set([...readme.matchAll(/\]\(([^)\s]+)(?:\s+[^)]*)?\)/g)]
    .map(([, href]) => href.replace(/^<|>$/g, ''))
    .filter(href => !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(href))
    .map(href => posix.normalize(decodeURIComponent(href.split(/[?#]/, 1)[0]))))

  const temp = mkdtempSync(join(tmpdir(), 'portwatchx-pack-test-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  const [pack] = JSON.parse(execFileSync('npm', [
    'pack', '--offline', '--ignore-scripts', '--json', '--pack-destination', temp,
  ], { cwd: root, encoding: 'utf8' }))
  const packed = new Set(pack.files.map((file: { path: string }) => file.path))
  const independentlyMissing = [...paths].filter(path => !packed.has(path))
  assert.deepEqual(independentlyMissing, [], 'README references missing from the npm package')
  const archive = join(temp, pack.filename)
  assert.deepEqual(execFileSync('tar', ['-xOf', archive, 'package/README.md']), readFileSync(join(root, 'README.md')))
  for (const path of paths) {
    assert.ok(!posix.isAbsolute(path) && !path.startsWith('../'), 'README path must stay inside the package')
    const actual = execFileSync('tar', ['-xOf', archive, 'package/' + path])
    assert.deepEqual(actual, readFileSync(join(root, path)), path + ' differs from the source file')
  }
})
