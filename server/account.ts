import type pg from 'pg'
import type { FamilyName, Lang, MemberFamily, Notice } from '../shared/types.ts'
import { memberView } from './member-view.ts'
import { readNotices } from './notices.ts'

export type Me = {
  name: string; email: string | null; anonymous: boolean; language: Lang | null
  family: MemberFamily | null
  notices: Notice[]
  otherStart: { id: string; name: FamilyName; description: string } | null
}

export async function readMe(pool: pg.Pool, userId: string, baseUrl: string): Promise<Me> {
  const [{ rows: [u] }, { rows: [o] }, family, notices] = await Promise.all([
    pool.query('select name, email, "isAnonymous" as anonymous, language from "user" where id = $1', [userId]),
    pool.query('select public_id, name, name_is_auto, description, created_name from family where other_start_of = $1 order by created_at desc limit 1', [userId]),
    memberView(pool, userId, baseUrl),
    readNotices(pool, userId),
  ])
  return {
    name: family?.members[family.role]?.name ?? u.name,
    email: u.email.endsWith('.invalid') ? null : u.email,
    anonymous: Boolean(u.anonymous),
    language: u.language,
    family, notices,
    otherStart: o ? { id: o.public_id, name: o.name_is_auto ? { auto: true, names: [o.created_name] } : { auto: false, text: o.name }, description: o.description } : null,
  }
}
