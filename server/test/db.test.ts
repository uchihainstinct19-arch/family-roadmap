import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import type pg from 'pg'
import { createPool, migrate, tx } from '../db.ts'
import { emptyDatabase } from './helpers.ts'

let a: pg.Pool, b: pg.Pool
before(async () => {
  const url = await emptyDatabase()
  a = createPool(url)
  b = createPool(url)
  await a.query('create table "user" (id text primary key)')
})
after(async () => { await a?.end(); await b?.end() })

test('two servers starting together both succeed', async () => {
  await Promise.all([migrate(a), migrate(b)])
})

test('migrating again changes nothing', async () => {
  await migrate(a)
  const { rows } = await a.query('select name from schema_migration')
  assert.deepEqual(rows.map(r => r.name), ['001_core.sql', '002_setup.sql', '003_missions.sql', '004_review.sql', '005_insight.sql'])
})

test('one wife per family', async () => {
  await a.query(`insert into "user" values ('u1'), ('u2')`)
  const { rows: [f] } = await a.query(`insert into family (public_id, starting_year) values ('p1', 2026) returning id`)
  const add = (user: string) => a.query(`insert into family_member (family_id, user_id, role, name) values ($1, $2, 'wife', 'Ana')`, [f.id, user])
  await add('u1')
  await assert.rejects(add('u2'), { code: '23505' })
})

test('a failed transaction leaves nothing behind', async () => {
  await assert.rejects(tx(a, async c => {
    await c.query(`insert into family (public_id, starting_year) values ('gone', 2026)`)
    throw new Error('stop')
  }), /stop/)
  const { rowCount } = await a.query(`select 1 from family where public_id = 'gone'`)
  assert.equal(rowCount, 0)
})
