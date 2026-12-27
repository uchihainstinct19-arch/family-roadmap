import type pg from 'pg'
import type { Notice } from '../shared/types.ts'

export async function readNotices(pool: pg.Pool, userId: string): Promise<Notice[]> {
  const { rows } = await pool.query(
    'select id, type, params, created_at, read_at from notification where user_id = $1 order by created_at desc, id desc limit 20', [userId])
  return rows.map(n => ({ id: n.id, type: n.type, params: n.params, at: n.created_at.toISOString(), read: n.read_at !== null }))
}

/** Leaves a notice for everyone in the family, except the one who did it. */
export async function notify(c: pg.PoolClient, familyId: string, type: Notice['type'], params: Notice['params'], except?: string): Promise<void> {
  await c.query(
    `insert into notification (user_id, family_id, type, params)
     select user_id, family_id, $2, $3 from family_member where family_id = $1 and user_id is distinct from $4`,
    [familyId, type, JSON.stringify(params), except])
}

export async function markRead(pool: pg.Pool, userId: string): Promise<void> {
  await pool.query('update notification set read_at = now() where user_id = $1 and read_at is null', [userId])
}
