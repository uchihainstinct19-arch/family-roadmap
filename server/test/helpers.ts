import { basename } from 'node:path'
import pg from 'pg'
import { createApp } from '../app.ts'
import { readConfig } from '../config.ts'
import { createAuth, migrateAuth } from '../auth.ts'
import { createPool, migrate } from '../db.ts'
import { createHub, type Hub } from '../live.ts'
import type { SendCode } from '../mail.ts'

const SERVER = process.env.TEST_DATABASE_URL ?? 'postgres://roadmap:roadmap@127.0.0.1:5435/roadmap_test'

/** Each test file has its own database, so that files can run side by side. */
const own = new URL(SERVER)
own.pathname = `/roadmap_${basename(process.argv[1] ?? '').split('.')[0]}_test`
export const TEST_URL = own.href

/** An empty test database. Refuses any database whose name does not end in _test. */
export async function emptyDatabase(url = TEST_URL): Promise<string> {
  const name = new URL(url).pathname.slice(1)
  if (!name.endsWith('_test')) throw new Error(`Refusing to empty "${name}": the test database name must end in _test`)
  const admin = new URL(url)
  admin.pathname = '/postgres'
  const a = new pg.Client({ connectionString: admin.href })
  await a.connect()
  const found = await a.query('select 1 from pg_database where datname = $1', [name])
  if (!found.rowCount) await a.query(`create database ${pg.escapeIdentifier(name)}`)
  // Nothing here is worth keeping, so tests need not wait for the disk.
  await a.query(`alter database ${pg.escapeIdentifier(name)} set synchronous_commit = off`)
  await a.end()
  const c = new pg.Client({ connectionString: url })
  await c.connect()
  await c.query('drop schema public cascade; create schema public')
  await c.end()
  return url
}

export type TestApp = {
  app: ReturnType<typeof createApp>
  pool: pg.Pool
  hub: Hub
  codes: Map<string, string>
  close(): Promise<void>
}

export async function testApp(env: NodeJS.ProcessEnv = {}, send?: SendCode): Promise<TestApp> {
  const config = readConfig({
    DATABASE_URL: await emptyDatabase(),
    BETTER_AUTH_SECRET: 'test-secret-'.repeat(4),
    BETTER_AUTH_URL: 'http://localhost:3300',
    MAIL_LOG_CODES: 'true',
    RATE_LIMIT: 'false',
    ...env,
  })
  const pool = createPool(config.databaseUrl)
  pool.options.max = 5
  const codes = new Map<string, string>()
  const hub = createHub()
  const auth = createAuth(config, pool, send ?? (async (to, code) => { codes.set(to, code) }), hub)
  await migrate(pool, () => migrateAuth(auth))
  const app = createApp({ config, pool, auth, hub })
  return { app, pool, hub, codes, close: () => pool.end() }
}

/** A browser: keeps its own cookies and sends the app's address as its origin. */
export function client(t: TestApp, origin: string | null = 'http://localhost:3300') {
  const jar = new Map<string, string>()
  async function send(method: string, path: string, body?: unknown) {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') })
    if (origin) headers.set('origin', origin)
    if (body !== undefined) headers.set('content-type', Buffer.isBuffer(body) ? 'image/png' : 'application/json')
    const r = await t.app.request(path, { method, headers, body: Buffer.isBuffer(body) ? new Uint8Array(body) : body === undefined ? undefined : JSON.stringify(body) })
    for (const line of r.headers.getSetCookie()) {
      const [pair, ...attributes] = line.split(';')
      const at = pair.indexOf('=')
      const gone = attributes.some(a => /max-age=0$/i.test(a.trim()))
      if (gone) jar.delete(pair.slice(0, at))
      else jar.set(pair.slice(0, at), pair.slice(at + 1))
    }
    return r
  }
  const self = {
    get: (path: string) => send('GET', path),
    post: (path: string, body: unknown = {}) => send('POST', path, body),
    patch: (path: string, body: unknown) => send('PATCH', path, body),
    put: (path: string, body: Buffer) => send('PUT', path, body),
    del: (path: string) => send('DELETE', path),
    me: async () => (await self.get('/api/me')).json() as Promise<any>,
    async anonymous() {
      const r = await self.post('/api/auth/sign-in/anonymous')
      if (!r.ok) throw new Error(`anonymous sign-in: ${r.status} ${await r.text()}`)
    },
    async startFamily(name: string, role: string) {
      await self.anonymous()
      return self.post('/api/families', { name, role })
    },
    async requestCode(email: string) {
      const r = await self.post('/api/auth/email-otp/send-verification-otp', { email, type: 'sign-in' })
      if (!r.ok) throw new Error(`send code: ${r.status} ${await r.text()}`)
      return t.codes.get(email)!
    },
    enterCode: (email: string, otp: string) => self.post('/api/auth/sign-in/email-otp', { email, otp }),
    async signInWithCode(email: string) {
      const r = await self.enterCode(email, await self.requestCode(email))
      if (!r.ok) throw new Error(`sign in: ${r.status} ${await r.text()}`)
    },
  }
  return self
}

/** Signs a browser in as someone the seed created. */
export async function signInAs(t: TestApp, userId: string) {
  const c = client(t)
  const { rows: [u] } = await t.pool.query('select email from "user" where id = $1', [userId])
  await c.signInWithCode(u.email)
  return c
}
