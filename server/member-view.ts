import type pg from 'pg'
import { otherRole } from '../shared/names.ts'
import type { Activity, MemberFamily, Note } from '../shared/types.ts'
import { publicView } from './families.ts'
import { readMissions } from './missions.ts'

/** What one partner may see of their own family: everything public, and what only the two of them share. */
export async function memberView(pool: pg.Pool, userId: string, baseUrl: string): Promise<MemberFamily | null> {
  const { rows: [m] } = await pool.query(
    `select f.id, f.listed_in_gallery, f.description, f.pending_partner_name, f.review_state, f.plan_changed, f.confirmed_by_wife, f.confirmed_by_husband, m.role,
       (select p.user_id from family_member p where p.family_id = f.id and p.user_id <> $1) as partner_id
     from family_member m join family f on f.id = m.family_id where m.user_id = $1`, [userId])
  if (!m) return null
  const own = async (sql: string) => (await pool.query(sql, [m.id])).rows
  const [[f], values, [vision], notes, [invitation], mine, theirs, activity] = await Promise.all([
    publicView(pool, [m.id]),
    own(`select id, note from family_value where family_id = $1 and note <> ''`),
    own(`select title, statement, horizon_year, value_ids, skipped, agreed_by_wife, agreed_by_husband,
           case when image is not null then image_version end as image from family_vision where family_id = $1`),
    own(`select n.id, n.mission_id, n.author_role, coalesce(p.name, n.author_name) as name, n.text, n.created_at
         from note n left join family_member p on p.family_id = n.family_id and p.user_id = n.author_id
         where n.family_id = $1 order by n.created_at, n.id`),
    own(`select token, expires_at, case when status = 'pending' and expires_at <= now() then 'expired' else status end as status
         from invitation where family_id = $1 order by created_at desc limit 1`),
    readMissions(pool, { familyId: m.id, ownerId: userId }),
    m.partner_id ? readMissions(pool, { familyId: m.id, ownerId: m.partner_id, forPartner: true }) : [],
    own(`select id, actor_role as by, actor_name as name, type, params, created_at from activity where family_id = $1 order by created_at desc, id desc limit 12`),
  ])
  const partner = otherRole(m.role)
  const partnerName: string = f.members[partner] ? '' : m.pending_partner_name
  const talk: Record<string, Note[]> = {}
  for (const n of notes) (talk[n.mission_id ?? 'vision'] ??= []).push({ id: n.id, by: n.author_role, name: n.name, text: n.text, at: n.created_at.toISOString() })
  const { vision: _, ...aboutMissions } = talk
  const known = new Set(f.values.map(v => v.id))
  return {
    ...f,
    name: f.name.auto && partnerName ? { auto: true, names: [...f.name.names, partnerName] } : f.name,
    role: m.role, listed: m.listed_in_gallery, description: m.description, partnerName,
    notes: Object.fromEntries(values.map(v => [v.id, v.note])),
    invitation: invitation ? {
      status: invitation.status, expiresAt: invitation.expires_at.toISOString(),
      url: invitation.status === 'pending' ? `${baseUrl}/join/${invitation.token}` : null,
    } : null,
    visionDraft: {
      title: vision?.title ?? '', statement: vision?.statement ?? '', horizonYear: vision?.horizon_year ?? null,
      valueIds: (vision?.value_ids ?? []).filter((v: string) => known.has(v)), skipped: vision?.skipped ?? false,
      agreed: { wife: vision?.agreed_by_wife ?? false, husband: vision?.agreed_by_husband ?? false },
      image: vision?.image != null ? `/api/family/vision/image?v=${vision.image}` : null,
      discussion: talk.vision ?? [],
    },
    written: { mine, partner: theirs.length ? theirs : null },
    review: { state: m.review_state, confirmed: { wife: m.confirmed_by_wife, husband: m.confirmed_by_husband }, changed: m.plan_changed },
    talk: aboutMissions,
    activity: activity.map(({ created_at, ...a }) => ({ ...a, at: created_at.toISOString() }) as Activity),
  }
}
