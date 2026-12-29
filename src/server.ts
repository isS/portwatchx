import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import type { PortRow } from './scanner.js'
import { scanPorts } from './scanner.js'

export type ScanFn = () => Promise<PortRow[]>

const LOCAL_AUTHORITY = /^(?:127\.0\.0\.1|localhost)(?::[0-9]{1,5})?$/i

function validLocalRequest(url: URL, host: string | undefined, boundPort: (() => number) | undefined): boolean {
  if (url.protocol !== 'http:' || url.username || url.password || !LOCAL_AUTHORITY.test(url.host)) return false
  // Check the raw Host too, including for absolute-form HTTP request targets.
  if (host !== undefined) {
    if (!LOCAL_AUTHORITY.test(host)) return false
    try {
      if (new URL('http://' + host).host !== url.host) return false
    } catch { return false }
  } else if (boundPort) {
    return false
  }
  return !boundPort || Number(url.port || 80) === boundPort()
}

export function createApp(scan: ScanFn = scanPorts, boundPort?: () => number) {
  const app = new Hono()

  app.use('*', async (c, next) => {
    if (!validLocalRequest(new URL(c.req.url), c.req.header('host'), boundPort)) {
      return c.json({ success: false, error: 'local dashboard only' }, 403)
    }
    await next()
  })

  app.get('/api/ports', async (c) => {
    try {
      const ports = await scan()
      const identified = new Set(
        ports.filter(r => r.project_dir).map(r => r.project_dir),
      )
      return c.json({
        success: true,
        data: {
          ports,
          total: ports.length,
          identified_projects: identified.size,
          dev_services: ports.filter(r => r.is_dev_service).length,
          self_pid: process.pid,
          refreshed_at: new Date().toISOString().slice(0, 19),
        },
      })
    } catch (err) {
      return c.json(
        { success: false, error: err instanceof Error ? err.message : 'scan failed' },
        500,
      )
    }
  })

  app.post('/api/kill', async (c) => {
    const origin = c.req.header('origin')
    const fetchSite = c.req.header('sec-fetch-site')
    if ((origin !== undefined && origin !== new URL(c.req.url).origin) ||
        (fetchSite !== undefined && fetchSite !== 'same-origin')) {
      return c.json({ success: false, error: 'same-origin request required' }, 403)
    }
    if (c.req.header('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return c.json({ success: false, error: 'application/json required' }, 415)
    }
    let body: { pid?: unknown; signal?: unknown }
    try {
      body = await c.req.json()
    } catch {
      return c.json({ success: false, error: 'invalid JSON body' }, 400)
    }
    const pid = Number(body.pid)
    if (!Number.isInteger(pid) || pid <= 0) {
      return c.json({ success: false, error: 'invalid pid' }, 400)
    }
    if (pid === process.pid) {
      return c.json({ success: false, error: 'refusing to kill portwatchx itself' }, 400)
    }
    const signal = body.signal === 'SIGKILL' ? 'SIGKILL' : 'SIGTERM'
    try {
      process.kill(pid, signal)
      return c.json({ success: true, data: { pid, signal } })
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      const msg =
        code === 'ESRCH' ? `no such process (pid ${pid})` :
        code === 'EPERM' ? `permission denied (pid ${pid})` :
        err instanceof Error ? err.message : 'kill failed'
      return c.json({ success: false, error: msg }, code === 'ESRCH' ? 404 : 403)
    }
  })

  // Static UI
  const here = dirname(fileURLToPath(import.meta.url))
  const uiRoot = join(here, 'ui')
  app.use('/*', serveStatic({ root: uiRoot }))

  return app
}

export async function startServer(port: number): Promise<{ port: number; close: () => void }> {
  let boundPort = port
  const app = createApp(scanPorts, () => boundPort)
  return new Promise((resolve, reject) => {
    const server = serve({ fetch: app.fetch, port, hostname: '127.0.0.1' }, (info) => {
      boundPort = info.port
      resolve({
        port: info.port,
        close: () => server.close(),
      })
    })
    server.on('error', reject)
  })
}
