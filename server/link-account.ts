import type pg from 'pg'
import { tx } from './db.ts'
import { notify } from './notices.ts'
import { mergeOwnValues } from './own.ts'

/**
 * Moves everything a name-only account owns to the account the person just signed in with.
 * Gives the family they left a partner in, if any. When the login belongs to that partner, nothing changes.
 */
export async function linkAccount(pool: pg.Pool, from: string, to: string): Promise<{ left: string | null } | 'partners_login'> {
  if (from === to) return { left: null }
  return tx(pool, async c => {
    const { rows: [settled] } = await c.query<{ family_id: string }>('select family_id from family_member where user_id = $1', [to])
    const { rows: [start] } = await c.query<{ family_id: string }>('select family_id from family_member where user_id = $1', [from])
    if (settled && settled.family_id === start?.family_id) return 'partners_login'
    await c.query('update "user" set language = coalesce(language, (select language from "user" where id = $1)) where id = $2', [from, to])

    let left: string | null = null
    if (settled && start) {
      const partner = await setAside(c, start.family_id, from, to)
      if (partner) {
        left = start.family_id
        await notify(c, settled.family_id, 'moved', { name: partner }, { only: to })
      }
    }
    else await c.query('update family_member set user_id = $2 where user_id = $1', [from, to])

    await c.query('update mission set owner_user_id = $2 where owner_user_id = $1', [from, to])
    await c.query('update family_value set owner_user_id = $2 where owner_user_id = $1', [from, to])
    await mergeOwnValues(c, to)
    await c.query('update family set created_by = $2 where created_by = $1', [from, to])
    await c.query('update notification set user_id = $2 where user_id = $1', [from, to])
    await c.query('update note set author_id = $2 where author_id = $1', [from, to])
    return { left }
  })
}

/** What becomes of a family once one of the two has left it: the other keeps it, and the missions of both. */
export async function stayBehind(c: pg.PoolClient, familyId: string, from: string, partner: { user_id: string; role: 'wife' | 'husband' }): Promise<void> {
  await c.query('update mission set owner_user_id = $3 where family_id = $1 and owner_user_id = $2 and shared', [familyId, from, partner.user_id])
  // Published versions hold the missions of the person who left, so the roadmap comes down.
  await c.query('delete from roadmap_version where family_id = $1', [familyId])
  // Deciding together starts again with the next partner.
  await c.query(`update family set review_state = 'before', confirmed_by_wife = false, confirmed_by_husband = false, plan_changed = true, listed_in_gallery = false where id = $1`, [familyId])
  await c.query('delete from activity where family_id = $1', [familyId])
  await c.query(`update family_vision set agreed_by_${partner.role === 'wife' ? 'husband' : 'wife'} = false where family_id = $1`, [familyId])
}

/** The person already has a family. Their missions leave the new one, and it waits for them or stays with a partner, whose name this gives. */
async function setAside(c: pg.PoolClient, familyId: string, from: string, to: string): Promise<string | null> {
  const { rows: [left] } = await c.query<{ role: 'wife' | 'husband'; name: string }>('delete from family_member where user_id = $1 returning role, name', [from])
  // Notes stay under the name they were written with; notices were about being in that family.
  await c.query('update note set author_name = $3 where family_id = $1 and author_id = $2', [familyId, from, left.name])
  await c.query('delete from notification where family_id = $1 and user_id = $2', [familyId, from])
  await c.query(`update invitation set status = 'revoked' where family_id = $1 and status = 'pending'`, [familyId])
  const { rows: [partner] } = await c.query<{ user_id: string; role: 'wife' | 'husband'; name: string }>('select user_id, role, name from family_member where family_id = $1', [familyId])
  if (partner) {
    await stayBehind(c, familyId, from, partner)
    await notify(c, familyId, 'left', { name: left.name })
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
  return partner?.name ?? null
}
