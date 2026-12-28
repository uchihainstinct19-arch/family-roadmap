import type pg from 'pg'
import { tx } from './db.ts'
import { stayBehind } from './link-account.ts'
import { lockWriter } from './missions.ts'
import { notify } from './notices.ts'

/** Deletes a person and what is theirs. A partner keeps the family; without one it goes too. Gives the family they were in, if any. */
export const forget = (pool: pg.Pool, userId: string): Promise<string | null> =>
  tx(pool, async c => {
    await lockWriter(c, userId)
    const { rows: [seen] } = await c.query<{ family_id: string }>('select family_id from family_member where user_id = $1', [userId])
    const familyId = seen?.family_id ?? null
    if (familyId) {
      // Both may leave at the same moment. The second one then finds nobody else.
      await c.query('select 1 from family where id = $1 for update', [familyId])
      await c.query('delete from family_member where user_id = $1', [userId])
      const { rows: [partner] } = await c.query<{ user_id: string; role: 'wife' | 'husband'; name: string }>('select user_id, role, name from family_member where family_id = $1', [familyId])
      if (partner) {
        await stayBehind(c, familyId, userId, partner)
        // The notices so far carry the name of the one who leaves.
        await c.query('delete from notification where family_id = $1', [familyId])
        await notify(c, familyId, 'left', {})
        await c.query('update family set created_name = $2 where id = $1 and created_by = $3', [familyId, partner.name, userId])
      } else await c.query('delete from family where id = $1', [familyId])
    }
    // Families they were in before may still know them as the one who began.
    await c.query(`update family set created_name = '' where created_by = $1 and id is distinct from $2`, [userId, familyId])
    await c.query('delete from note where author_id = $1', [userId])
    await c.query('delete from verification using "user" u where u.id = $1 and right(identifier, length(email)) = email', [userId])
    await c.query('delete from "user" where id = $1', [userId])
    return familyId
  })
