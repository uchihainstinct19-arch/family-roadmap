import type pg from 'pg'
import type { FamilyName, Lang, Role } from '../shared/types.ts'

export type Me = {
  name: string; email: string | null; anonymous: boolean; language: Lang | null
  family: { id: string; role: Role } | null
  otherStart: { name: FamilyName; description: string } | null
}

export async function readMe(pool: pg.Pool, userId: string): Promise<Me> {
  const { rows: [u] } = await pool.query(
    `select u.name, u.email, u."isAnonymous" as anonymous, u.language, m.name as member_name, m.role, f.public_id
     from "user" u left join family_member m on m.user_id = u.id left join family f on f.id = m.family_id where u.id = $1`, [userId])
  const { rows: [o] } = await pool.query(
    'select name, name_is_auto, description, created_name from family where other_start_of = $1 order by created_at desc limit 1', [userId])
  return {
    name: u.member_name ?? u.name,
    email: u.email.endsWith('.invalid') ? null : u.email,
    anonymous: Boolean(u.anonymous),
    language: u.language,
    family: u.public_id ? { id: u.public_id, role: u.role } : null,
    otherStart: o ? { name: o.name_is_auto ? { auto: true, names: [o.created_name] } : { auto: false, text: o.name }, description: o.description } : null,
  }
}
