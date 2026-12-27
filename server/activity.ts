import type pg from 'pg'
import type { Activity } from '../shared/types.ts'
import type { Member } from './setup.ts'

/** Writes down what someone did, under the name they have now. */
export const logActivity = (c: pg.PoolClient, m: Member, type: Activity['type'], params: Activity['params'] = {}) =>
  c.query(
    `insert into activity (family_id, actor_name, actor_role, type, params) select family_id, name, role, $2, $3 from family_member where user_id = $1`, [m.userId, type, JSON.stringify(params)])
