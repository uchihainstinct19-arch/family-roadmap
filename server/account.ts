import type pg from 'pg'
import type { FamilyName, Lang, Role } from '../shared/types.ts'

export type Me = {
  name: string; email: string | null; anonymous: boolean; language: Lang | null
  family: { id: string; role: Role; name: FamilyName; members: Record<Role, { name: string } | null> } | null
  otherStart: { id: string; name: FamilyName; description: string } | null
}

export async function readMe(pool: pg.Pool, userId: string): Promise<Me> {
  const { rows: [u] } = await pool.query(
    `select u.name, u.email, u."isAnonymous" as anonymous, u.language, m.name as member_name, m.role, f.public_id
     from "user" u left join family_member m on m.user_id = u.id left join family f on f.id = m.family_id where u.id = $1`, [userId])
  const { rows: [o] } = await pool.query(
    'select public_id, name, name_is_auto, description, created_name from family where other_start_of = $1 order by created_at desc limit 1', [userId])
  const own = u.public_id ? (await pool.query(
    `select f.name, f.name_is_auto, m.role, m.name as member_name from family f join family_member m on m.family_id = f.id
     where f.public_id = $1 order by m.joined_at, m.role desc`, [u.public_id])).rows : []
  const member = (role: Role) => {
    const m = own.find(x => x.role === role)
    return m ? { name: m.member_name as string } : null
  }
  return {
    name: u.member_name ?? u.name,
    email: u.email.endsWith('.invalid') ? null : u.email,
    anonymous: Boolean(u.anonymous),
    language: u.language,
    family: own.length ? {
      id: u.public_id, role: u.role, members: { wife: member('wife'), husband: member('husband') },
      name: own[0].name_is_auto ? { auto: true, names: own.map(m => m.member_name) } : { auto: false, text: own[0].name },
    } : null,
    otherStart: o ? { id: o.public_id, name: o.name_is_auto ? { auto: true, names: [o.created_name] } : { auto: false, text: o.name }, description: o.description } : null,
  }
}
