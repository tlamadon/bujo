import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createIdentityResolver, loadAccessConfig } from './auth.js'
import { cacheControlFor } from './static.js'

const app = new Hono()

const COUCHDB_USER = process.env.COUCHDB_USER ?? 'admin'
const COUCHDB_PASSWORD = process.env.COUCHDB_PASSWORD ?? 'changeme'
const COUCHDB_URL = (process.env.COUCHDB_URL ?? 'http://couchdb:5984').replace(/\/+$/, '')
const COUCHDB_AUTH = 'Basic ' + Buffer.from(`${COUCHDB_USER}:${COUCHDB_PASSWORD}`).toString('base64')

function couchHeaders(contentType?: string): Record<string, string> {
  return {
    'Authorization': COUCHDB_AUTH,
    'Content-Type': contentType ?? 'application/json',
  }
}

// Browser logins are identified by Cloudflare's email header, as before.
// Service tokens (the CLI) are accepted only when configured — see auth.ts.
const accessConfig = loadAccessConfig(process.env)
const resolveUserId = createIdentityResolver(accessConfig)
if (accessConfig) {
  console.log(`Service tokens enabled: ${accessConfig.serviceTokens.size} mapped, issuer ${accessConfig.issuer}`)
}

function getUserId(c: { req: { header: (name: string) => string | undefined } }): Promise<string | null> {
  return resolveUserId((name) => c.req.header(name))
}

/**
 * The answer to a write nobody can be named for. The `reason` is what the app
 * and the CLI show the user, so it says what is missing rather than just "no".
 */
const NO_IDENTITY = {
  error: 'unauthorized',
  reason:
    'No signed-in user on this request, so nothing can be saved. The server learns who you are from ' +
    'Cloudflare Access (the Cf-Access-Authenticated-User-Email header, or a mapped service token): ' +
    'open the app through its Access-protected address and log in.',
}

function injectUserId<T extends Record<string, unknown>>(doc: T, userId: string): T {
  // Skip internal PouchDB replication checkpoint docs
  if (typeof doc._id === 'string' && doc._id.startsWith('_local/')) return doc
  return { ...doc, userId }
}

// POST /bujo/_bulk_docs — the main write path for PouchDB replication
app.post('/couchdb/bujo/_bulk_docs', async (c) => {
  const userId = await getUserId(c)
  if (!userId) return c.json(NO_IDENTITY, 401)

  const body = await c.req.json()
  if (Array.isArray(body.docs)) {
    body.docs = body.docs.map((doc: Record<string, unknown>) => injectUserId(doc, userId))
  }

  const resp = await fetch(`${COUCHDB_URL}/bujo/_bulk_docs`, {
    method: 'POST',
    headers: couchHeaders(),
    body: JSON.stringify(body),
  })
  return new Response(resp.body, { status: resp.status, headers: resp.headers })
})

// PUT /bujo/{docid} — individual doc writes
app.put('/couchdb/bujo/:docid', async (c) => {
  const docid = c.req.param('docid')

  // _local/ docs are PouchDB replication checkpoints — pass through
  if (docid.startsWith('_local/')) {
    const resp = await fetch(`${COUCHDB_URL}/bujo/${encodeURIComponent(docid)}`, {
      method: 'PUT',
      headers: couchHeaders(),
      body: await c.req.text(),
    })
    return new Response(resp.body, { status: resp.status, headers: resp.headers })
  }

  const userId = await getUserId(c)
  if (!userId) return c.json(NO_IDENTITY, 401)

  const body = await c.req.json()
  const modified = injectUserId(body, userId)

  const resp = await fetch(`${COUCHDB_URL}/bujo/${encodeURIComponent(docid)}`, {
    method: 'PUT',
    headers: couchHeaders(),
    body: JSON.stringify(modified),
  })
  return new Response(resp.body, { status: resp.status, headers: resp.headers })
})

// All other requests — proxy through unchanged
app.all('/couchdb/*', async (c) => {
  const path = c.req.path.replace(/^\/couchdb/, '')
  const url = `${COUCHDB_URL}${path}${new URL(c.req.url).search}`

  const resp = await fetch(url, {
    method: c.req.method,
    headers: couchHeaders(c.req.header('content-type')),
    body: ['GET', 'HEAD'].includes(c.req.method) ? undefined : await c.req.text(),
  })
  return new Response(resp.body, { status: resp.status, headers: resp.headers })
})

// Serve static files from the built SPA, each saying how long it may be
// kept: without that, a cache in front of the server holds on to `sw.js`
// and the app never learns of a new version (see static.ts).
const withCacheControl = (path: string, c: { header: (name: string, value: string) => void }) => {
  c.header('Cache-Control', cacheControlFor(path))
}
app.use('/*', serveStatic({ root: './public', onFound: withCacheControl }))

// SPA fallback — serve index.html for any non-file route
app.use('/*', serveStatic({ root: './public', path: 'index.html', onFound: withCacheControl }))

const port = Number(process.env.PORT ?? 3000)
console.log(`Server listening on port ${port}`)
serve({ fetch: app.fetch, port })
