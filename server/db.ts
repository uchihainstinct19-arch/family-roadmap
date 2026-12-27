import { readdir, readFile } from 'node:fs/promises'
import pg from 'pg'

export function createPool(url: string): pg.Pool {
  const pool = new pg.Pool({ connectionString: url })
  // An idle connection can drop while the database restarts. Without a listener that would end the process.
  pool.on('error', e => console.error('database connection lost:', e.message))
  return pool
}

export async function tx<R>(pool: pg.Pool, fn: (c: pg.PoolClient) => Promise<R>): Promise<R> {
  const c = await pool.connect()
  try {
    await c.query('begin')
    const result = await fn(c)
    await c.query('commit')
    return result
  } catch (e) {
    await c.query('rollback')
    throw e
  } finally {
    c.release()
  }
}

const DIR = new URL('./migrations/', import.meta.url)

/** Brings the database up to date. Safe when several servers start at once. */
export async function migrate(pool: pg.Pool, before?: () => Promise<void>): Promise<void> {
  const lock = await pool.connect()
  try {
    await lock.query('select pg_advisory_lock(727001)')
    await before?.()
    await lock.query('create table if not exists schema_migration (name text primary key, applied_at timestamptz not null default now())')
    const { rows } = await lock.query<{ name: string }>('select name from schema_migration')
    const applied = new Set(rows.map(r => r.name))
    for (const name of (await readdir(DIR)).filter(f => f.endsWith('.sql')).sort()) {
      if (applied.has(name)) continue
      const sql = await readFile(new URL(name, DIR), 'utf8')
      await tx(pool, async c => {
        await c.query(sql)
        await c.query('insert into schema_migration (name) values ($1)', [name])
      })
    }
  } finally {
    await lock.query('select pg_advisory_unlock(727001)').catch(() => {})
    lock.release()
  }
}
