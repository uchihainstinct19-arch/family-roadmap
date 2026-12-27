import type pg from 'pg'
import { presetNamed, valueKey } from '../shared/names.ts'
import type { Quadrant } from '../shared/types.ts'
import { tx } from './db.ts'
import { lockWriter, type Writer } from './missions.ts'
import { lockFamily, type Member } from './setup.ts'

const MOST = 30

/** Adds a value to the family, or to the person's own list when they have none. */
export const addValue = (pool: pg.Pool, w: Writer, name: string): Promise<{ id: string } | 'duplicate' | 'full'> => tx(pool, async c => {
  const place = [w.familyId, w.familyId ? null : w.userId]
  if (w.familyId) await lockFamily(c, w.familyId)
  else await lockWriter(c, w.userId)
  const { rows } = await c.query(
    'select preset_key as "presetKey", name, position from family_value where family_id is not distinct from $1::uuid and owner_user_id is not distinct from $2', place)
  const preset = presetNamed(name)
  const value = { presetKey: preset?.key ?? null, name: preset?.en ?? name }
  if (rows.some(v => valueKey(v) === valueKey(value))) return 'duplicate'
  if (rows.length >= MOST) return 'full'
  const { rows: [{ id }] } = await c.query('insert into family_value (family_id, owner_user_id, preset_key, name, position) values ($1, $2, $3, $4, $5) returning id',
    [...place, value.presetKey, value.name, Math.max(-1, ...rows.map(v => v.position)) + 1])
  return { id }
})

export async function writeValueNote(pool: pg.Pool, m: Member, id: string, note: string): Promise<boolean> {
  return Boolean((await pool.query('update family_value set note = $3 where id = $1 and family_id = $2', [id, m.familyId, note])).rowCount)
}

/** Puts a value in a square, or none, in front of another value or last. False when either is not there. */
export const moveValue = (pool: pg.Pool, m: Member, id: string, quadrant: Quadrant | null, before: string | null): Promise<boolean> => tx(pool, async c => {
  await lockFamily(c, m.familyId)
  const { rows } = await c.query<{ id: string }>('select id from family_value where family_id = $1 order by position, id', [m.familyId])
  const all = rows.map(v => v.id)
  if (!all.includes(id) || (before && !all.includes(before))) return false
  const order = before === id ? all : all.filter(v => v !== id)
  if (before !== id) order.splice(before ? order.indexOf(before) : order.length, 0, id)
  await c.query('update family_value v set position = o.n - 1 from unnest($1::uuid[]) with ordinality o(id, n) where v.id = o.id', [order])
  await c.query('update family_value set quadrant = $2 where id = $1', [id, quadrant])
  return true
})

export const removeValue = (pool: pg.Pool, m: Member, id: string): Promise<boolean> => tx(pool, async c => {
  const { rowCount } = await c.query('delete from family_value where id = $1 and family_id = $2', [id, m.familyId])
  if (!rowCount) return false
  await c.query('update family_vision set value_ids = array_remove(value_ids, $2) where family_id = $1', [m.familyId, id])
  return true
})

export async function removeOwnValue(pool: pg.Pool, userId: string, id: string): Promise<boolean> {
  return Boolean((await pool.query('delete from family_value where id = $1 and owner_user_id = $2', [id, userId])).rowCount)
}
