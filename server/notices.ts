import type pg from 'pg'
import type { Notice } from '../shared/types.ts'

export async function readNotices(pool: pg.Pool, userId: string): Promise<Notice[]> {
  const { rows } = await pool.query(
    'select id, type, params, created_at, read_at from notification where user_id = $1 order by created_at desc, id desc limit 20', [userId])
  return rows.map(n => ({ id: n.id, type: n.type, params: n.params, at: n.created_at.toISOString(), read: n.read_at !== null }))
}
