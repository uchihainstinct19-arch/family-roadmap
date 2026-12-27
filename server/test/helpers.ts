import pg from 'pg'
import { createApp } from '../app.ts'
import { readConfig } from '../config.ts'
import { createPool } from '../db.ts'

const TEST_URL = process.env.TEST_DATABASE_URL ?? 'postgres://roadmap:roadmap@127.0.0.1:5435/roadmap_test'

/** An empty test database. Refuses any database whose name does not end in _test. */
export async function emptyDatabase(): Promise<string> {
  const name = new URL(TEST_URL).pathname.slice(1)
  if (!name.endsWith('_test')) throw new Error(`Refusing to empty "${name}": the test database name must end in _test`)
  const admin = new URL(TEST_URL)
  admin.pathname = '/postgres'
  const a = new pg.Client({ connectionString: admin.href })
  await a.connect()
  const found = await a.query('select 1 from pg_database where datname = $1', [name])
  if (!found.rowCount) await a.query(`create database ${pg.escapeIdentifier(name)}`)
  await a.end()
  const c = new pg.Client({ connectionString: TEST_URL })
  await c.connect()
  await c.query('drop schema public cascade; create schema public')
  await c.end()
  return TEST_URL
}

export type TestApp = {
  app: ReturnType<typeof createApp>
  pool: pg.Pool
  codes: Map<string, string>
  close(): Promise<void>
}

export async function testApp(env: NodeJS.ProcessEnv = {}): Promise<TestApp> {
  const config = readConfig({
    DATABASE_URL: await emptyDatabase(),
    BETTER_AUTH_SECRET: 'test-secret-'.repeat(4),
    BETTER_AUTH_URL: 'http://localhost:3300',
    ...env,
  })
  const pool = createPool(config.databaseUrl)
  const codes = new Map<string, string>()
  const app = createApp({ config, pool, sendCode: async (to, code) => { codes.set(to, code) } })
  return { app, pool, codes, close: () => pool.end() }
}
