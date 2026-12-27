import type pg from 'pg'
import { tx } from './db.ts'

/** Moves everything a name-only account owns to the account the person just signed in with. */
export async function linkAccount(pool: pg.Pool, from: string, to: string): Promise<void> {
  if (from === to) return
  await tx(pool, async c => {
    await c.query('update "user" set language = coalesce(language, (select language from "user" where id = $1)) where id = $2', [from, to])
    const { rowCount: settled } = await c.query('select 1 from family_member where user_id = $1', [to])
    const { rows: [start] } = await c.query<{ family_id: string }>('select family_id from family_member where user_id = $1', [from])

    if (settled && start) await setAside(c, start.family_id, from, to)
    else await c.query('update family_member set user_id = $2 where user_id = $1', [from, to])

    await c.query('update mission set owner_user_id = $2 where owner_user_id = $1', [from, to])
    await c.query('update family_value set owner_user_id = $2 where owner_user_id = $1', [from, to])
    await c.query('update family set created_by = $2 where created_by = $1', [from, to])
    await c.query('update notification set user_id = $2 where user_id = $1', [from, to])
    await c.query('update note set author_id = $2 where author_id = $1', [from, to])
  })
}

/** The person already has a family. Their missions leave the new one, and it waits for them or stays with a partner. */
async function setAside(c: pg.PoolClient, familyId: string, from: string, to: string): Promise<void> {
  const { rows: [left] } = await c.query<{ role: 'wife' | 'husband'; name: string }>('delete from family_member where user_id = $1 returning role, name', [from])
  // Notes stay under the name they were written with; notices were about being in that family.
  await c.query('update note set author_name = $3 where family_id = $1 and author_id = $2', [familyId, from, left.name])
  await c.query('delete from notification where family_id = $1 and user_id = $2', [familyId, from])
  await c.query(`update invitation set status = 'revoked' where family_id = $1 and status = 'pending'`, [familyId])
  const { rows: [partner] } = await c.query<{ user_id: string }>('select user_id from family_member where family_id = $1', [familyId])
  if (partner) {
    await c.query('update mission set owner_user_id = $3 where family_id = $1 and owner_user_id = $2 and shared', [familyId, from, partner.user_id])
    // Published versions hold the missions of the person who left, so the roadmap comes down.
    await c.query('delete from roadmap_version where family_id = $1', [familyId])
    await c.query('update family set listed_in_gallery = false where id = $1', [familyId])
    await c.query(`update family_vision set agreed_by_${left.role} = false where family_id = $1`, [familyId])
  } else {
    await c.query('update family set other_start_of = $2, listed_in_gallery = false where id = $1', [familyId, to])
  }

  const { rows: values } = await c.query<{ id: string }>(
    `select distinct v.id from family_value v join mission_value mv on mv.family_value_id = v.id join mission m on m.id = mv.mission_id
     where m.owner_user_id = $1 and m.family_id = $2`, [from, familyId])
  for (const v of values) {
    await c.query(
      `with copy as (
         insert into family_value (owner_user_id, preset_key, name, note) select $1, preset_key, name, note from family_value where id = $2 returning id)
       update mission_value set family_value_id = (select id from copy)
       where family_value_id = $2 and mission_id in (select id from mission where owner_user_id = $3 and family_id = $4)`,
      [to, v.id, from, familyId])
  }
  await c.query(
    'update mission set family_id = null, submitted_at = null, planned = false, depends_on = null where owner_user_id = $1 and family_id = $2',
    [from, familyId])
}
