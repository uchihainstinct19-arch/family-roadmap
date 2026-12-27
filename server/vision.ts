import type pg from 'pg'
import { tx } from './db.ts'
import { lockFamily, type Member } from './setup.ts'

export type VisionPatch = Partial<{ title: string; statement: string; horizonYear: number | null; valueIds: string[]; skipped: boolean }>
type Refused = { refused: 'locked' | 'changed' } | { invalid: string }

/** Runs a change on the family's vision, once a first value has opened it. */
const onVision = <R>(pool: pg.Pool, m: Member, fn: (c: pg.PoolClient, valueIds: string[]) => Promise<R>): Promise<R | Refused> => tx(pool, async c => {
  await lockFamily(c, m.familyId)
  const { rows } = await c.query<{ id: string }>('select id from family_value where family_id = $1', [m.familyId])
  if (!rows.length) return { refused: 'locked' }
  await c.query('insert into family_vision (family_id) values ($1) on conflict do nothing', [m.familyId])
  return fn(c, rows.map(v => v.id))
})

export const updateVision = (pool: pg.Pool, m: Member, p: VisionPatch) => onVision<Refused | null>(pool, m, async (c, own) => {
  if (p.valueIds?.some(id => !own.includes(id))) return { invalid: 'valueIds' }
  if (p.horizonYear) {
    const { rows: [f] } = await c.query('select starting_year from family where id = $1', [m.familyId])
    if (p.horizonYear < f.starting_year) return { invalid: 'horizonYear' }
  }
  if (p.statement !== undefined) {
    // New wording needs the other partner's agreement again. No wording can have anyone's.
    await c.query(
      `update family_vision set statement = $2, skipped = skipped and $2 = '',
         agreed_by_wife = agreed_by_wife and $2 <> '' and ($3 = 'wife' or statement = $2),
         agreed_by_husband = agreed_by_husband and $2 <> '' and ($3 = 'husband' or statement = $2)
       where family_id = $1`, [m.familyId, p.statement, m.role])
  }
  await c.query(
    `update family_vision set title = coalesce($2, title), value_ids = coalesce($3, value_ids), skipped = coalesce($4, skipped) and statement = '',
       horizon_year = case when $5 then $6 else horizon_year end where family_id = $1`,
    [m.familyId, p.title, p.valueIds, p.skipped, p.horizonYear !== undefined, p.horizonYear ?? null])
  return null
})

/** Marks or withdraws agreement with exactly this wording. */
export const agree = (pool: pg.Pool, m: Member, agreed: boolean, statement: string) => onVision<Refused | null>(pool, m, async c => {
  const { rowCount } = await c.query(
    `update family_vision set agreed_by_${m.role} = $2 where family_id = $1 and (not $2 or (statement = $3 and statement <> ''))`, [m.familyId, agreed, statement])
  return rowCount ? null : { refused: 'changed' }
})

export const addVisionNote = (pool: pg.Pool, m: Member, text: string) => onVision<Refused | null>(pool, m, async c => {
  await c.query(
    'insert into note (family_id, author_id, author_name, author_role, text) select family_id, user_id, name, role, $2 from family_member where user_id = $1', [m.userId, text])
  return null
})

/** What the first bytes say this is. The sender's word is not enough, since it is shown as a picture later. */
export function pictureType(b: Buffer): string | null {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg'
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp'
  return null
}

/** Keeps a picture, or removes it. The version makes each one a new address, so nobody sees the old one. */
export const setPicture = (pool: pg.Pool, m: Member, picture: { data: Buffer; type: string } | null) => onVision<Refused | null>(pool, m, async c => {
  await c.query('update family_vision set image = $2, image_type = $3, image_version = image_version + 1 where family_id = $1', [m.familyId, picture?.data ?? null, picture?.type ?? null])
  return null
})

export async function readPicture(pool: pg.Pool, m: Member): Promise<{ data: Buffer; type: string } | null> {
  const { rows: [v] } = await pool.query('select image as data, image_type as type from family_vision where family_id = $1 and image is not null', [m.familyId])
  return v ?? null
}
