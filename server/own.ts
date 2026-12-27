import type pg from 'pg'
import type { PublicValue, WrittenMission } from '../shared/types.ts'
import { readMissions } from './missions.ts'

/** What someone has outside any family: all they wrote before having one, or what was set aside from another start. */
export type Own = { values: PublicValue[]; missions: WrittenMission[] }

export async function readOwn(pool: pg.Pool, userId: string): Promise<Own> {
  const [{ rows: values }, missions] = await Promise.all([
    pool.query('select id, preset_key as "presetKey", name, quadrant from family_value where owner_user_id = $1 order by position, id', [userId]),
    readMissions(pool, { familyId: null, ownerId: userId }),
  ])
  return { values, missions }
}
