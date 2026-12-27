import type pg from 'pg'
import { tx } from './db.ts'

/** Someone in a family, as the family routes know them. */
export type Member = { userId: string; familyId: string; role: 'wife' | 'husband' }

export type FamilyPatch = Partial<{ listed: boolean; name: string; description: string; startingYear: number; myName: string; partnerName: string }>

/** Holds the family still until the transaction ends, so a change cannot cross with a partner joining. */
export async function lockFamily(c: pg.PoolClient, familyId: string): Promise<{ partnerJoined: boolean }> {
  await c.query('select 1 from family where id = $1 for update', [familyId])
  const { rowCount } = await c.query('select 1 from family_member where family_id = $1', [familyId])
  return { partnerJoined: rowCount === 2 }
}

export const updateFamily = (pool: pg.Pool, m: Member, p: FamilyPatch): Promise<'ok' | 'joined'> => tx(pool, async c => {
  const { partnerJoined } = await lockFamily(c, m.familyId)
  if (p.partnerName !== undefined && partnerJoined) return 'joined'
  await c.query(
    `update family set listed_in_gallery = coalesce($2, listed_in_gallery), name = coalesce($3, name), name_is_auto = coalesce($3 = '', name_is_auto),
       description = coalesce($4, description), starting_year = coalesce($5, starting_year), pending_partner_name = coalesce($6, pending_partner_name),
       created_name = case when created_by = $7 then coalesce($8, created_name) else created_name end
     where id = $1`,
    [m.familyId, p.listed, p.name, p.description, p.startingYear, p.partnerName, m.userId, p.myName])
  if (p.myName !== undefined) await c.query('update family_member set name = $2 where user_id = $1', [m.userId, p.myName])
  return 'ok'
})

/** "I am the husband": the one person here takes the other role. */
export const swapRole = (pool: pg.Pool, m: Member): Promise<'ok' | 'joined'> => tx(pool, async c => {
  if ((await lockFamily(c, m.familyId)).partnerJoined) return 'joined'
  const { rows: [{ role }] } = await c.query(`update family_member set role = case role when 'wife' then 'husband' else 'wife' end where user_id = $1 returning role`, [m.userId])
  // What they agreed to and wrote is still theirs, not the coming partner's.
  await c.query('update family_vision set agreed_by_wife = agreed_by_husband, agreed_by_husband = agreed_by_wife where family_id = $1', [m.familyId])
  await c.query('update note set author_role = $3 where family_id = $1 and author_id = $2', [m.familyId, m.userId, role])
  return 'ok'
})
