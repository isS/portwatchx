import test from 'node:test'
import assert from 'node:assert'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { Server } from 'node:net'
import { createApp, startServer } from '../src/server.ts'
import type { PortRow } from '../src/scanner.ts'

// Intercept the actual Node boundary before it can open a socket, even on regression.
test('dashboard explicitly requests IPv4 loopback, never a wildcard interface', async (t) => {
  const stopped = new Error('fixture: binding intercepted')
  const bind = t.mock.method(Server.prototype, 'listen', () => { throw stopped })
  await assert.rejects(startServer(0), err => err === stopped)
  assert.strictEqual(bind.mock.callCount(), 1)
  assert.strictEqual(bind.mock.calls[0].arguments[1], '127.0.0.1')
})

const stubRows: PortRow[] = [
  {
    process: 'node', pid: 1, user: 'u',
    protocol: 'TCP', address: '127.0.0.1', port: 3000,
    command: 'node server.js', cwd: '/tmp/app', project_dir: '/tmp/app',
    project_name: 'app', has_project_marker: true, uptime_seconds: 3600, is_dev_service: true,
  },
]

test('dashboard local requests require the actual local authority', async () => {
  let scans = 0
  const app = createApp(async () => { scans++; return [] }, () => 7575)
  for (const [url, host] of [
    ['http://outside.invalid:7575/api/ports', 'outside.invalid:7575'],
    ['http://127.0.0.1:7575/api/ports', 'outside.invalid:7575'],
    ['http://127.0.0.1:7576/api/ports', '127.0.0.1:7576'],
    ['http://127.0.0.1:7575/api/ports', undefined],
  ] as const) {
    const result = await app.request(new Request(url, { headers: host ? { host } : {} }))
    assert.strictEqual(result.status, 403)
  }
  assert.strictEqual(scans, 0)
  for (const host of ['127.0.0.1:7575', 'localhost:7575']) {
    const result = await app.request(new Request('http://' + host + '/api/ports', { headers: { host } }))
    assert.strictEqual(result.status, 200)
  }
  assert.strictEqual(scans, 2)
})

test('dashboard management requests require local JSON and same-origin browser requests', async (t) => {
  const signal = t.mock.method(process, 'kill', () => true)
  const app = createApp(async () => [], () => 7575)
  const host = '127.0.0.1:7575'
  const result = (headers: Record<string, string>) => app.request(new Request('http://' + host + '/api/kill', {
    method: 'POST',
    headers: { host, 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ pid: 42 }),
  }))
  assert.strictEqual((await result({ 'content-type': 'text/plain' })).status, 415)
  assert.strictEqual((await result({ origin: 'http://outside.invalid' })).status, 403)
  assert.strictEqual((await result({ 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.strictEqual((await result({ origin: 'null' })).status, 403)
  assert.strictEqual(signal.mock.callCount(), 0)
  assert.strictEqual((await result({
    origin: 'http://' + host,
    'sec-fetch-site': 'same-origin',
    'content-type': 'application/json; charset=utf-8',
  })).status, 200)
  assert.strictEqual((await result({})).status, 200)
  assert.strictEqual(signal.mock.callCount(), 2)
})

test('GET /api/ports returns the scanner output', async () => {
  const app = createApp(async () => stubRows)
  const res = await app.request('/api/ports')
  assert.strictEqual(res.status, 200)
  const body = await res.json() as any
  assert.strictEqual(body.success, true)
  assert.strictEqual(body.data.total, 1)
  assert.strictEqual(body.data.dev_services, 1)
  assert.strictEqual(body.data.identified_projects, 1)
  assert.strictEqual(body.data.self_pid, process.pid)
  assert.deepStrictEqual(body.data.ports, stubRows)
})

test('GET /api/ports handles scanner errors', async () => {
  const app = createApp(async () => { throw new Error('lsof missing') })
  const res = await app.request('/api/ports')
  assert.strictEqual(res.status, 500)
  const body = await res.json() as any
  assert.strictEqual(body.success, false)
})

function killReq(body: unknown) {
  return new Request('http://localhost/api/kill', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

test('POST /api/kill rejects an invalid pid', async () => {
  const app = createApp(async () => stubRows)
  const res = await app.request(killReq({ pid: 'abc' }))
  assert.strictEqual(res.status, 400)
  assert.strictEqual((await res.json() as any).success, false)
})

test('POST /api/kill refuses to kill itself', async () => {
  const app = createApp(async () => stubRows)
  const res = await app.request(killReq({ pid: process.pid }))
  assert.strictEqual(res.status, 400)
  assert.match((await res.json() as any).error, /itself/)
})

test('POST /api/kill reports a missing process', async () => {
  const app = createApp(async () => stubRows)
  // pid 0x7fffffff is virtually guaranteed not to exist
  const res = await app.request(killReq({ pid: 2147483647 }))
  assert.strictEqual(res.status, 404)
  assert.strictEqual((await res.json() as any).success, false)
})

test('POST /api/kill terminates a live process', async () => {
  const app = createApp(async () => stubRows)
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'])
  const exited = once(child, 'exit')
  const res = await app.request(killReq({ pid: child.pid }))
  assert.strictEqual(res.status, 200)
  assert.strictEqual((await res.json() as any).success, true)
  const [code, signal] = await exited
  assert.strictEqual(signal, 'SIGTERM')
  assert.strictEqual(code, null)
})
