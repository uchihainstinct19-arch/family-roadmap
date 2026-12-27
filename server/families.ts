import { randomInt } from 'node:crypto'
import type pg from 'pg'
import { toCard } from '../shared/names.ts'
import type { FamilyName, GalleryCard, PublicFamily, PublicMission, Role, Status } from '../shared/types.ts'
import { tx } from './db.ts'

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'
export const newPublicId = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')

/** From October on, a new family starts with the coming year. */
const firstYear = (now = new Date()) => now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0)

/** Starts a family, or returns the one this person already has. */
export async function createFamily(pool: pg.Pool, userId: string, input: { name: string; role: Role }): Promise<{ publicId: string }> {
  try {
    return await tx(pool, async c => {
      const publicId = newPublicId()
      const { rows: [f] } = await c.query(
        'insert into family (public_id, starting_year, created_by, created_name) values ($1, $2, $3, $4) returning id', [publicId, firstYear(), userId, input.name])
      await c.query('insert into family_member (family_id, user_id, role, name) values ($1, $2, $3, $4)', [f.id, userId, input.role, input.name])
      return { publicId }
    })
  } catch (e) {
    if ((e as { code?: string }).code !== '23505') throw e
    const { rows: [f] } = await pool.query('select public_id from family f join family_member m on m.family_id = f.id where m.user_id = $1', [userId])
    if (!f) throw e
    return { publicId: f.public_id }
  }
}

/**
 * What anyone may see of these families, in the order asked. The only way family data leaves the server,
 * so every field is named here and nothing is passed through whole. Does not decide who may ask.
 */
export async function publicView(pool: pg.Pool, familyIds: string[]): Promise<PublicFamily[]> {
  if (!familyIds.length) return []
  const all = async (sql: string) => (await pool.query(sql, [familyIds])).rows
  const [families, members, values, visions, versions, missions, milestones] = await Promise.all([
    all('select id, public_id, name, name_is_auto, starting_year from family where id = any($1)'),
    all('select family_id, role, name from family_member where family_id = any($1) order by joined_at, role desc'),
    all('select family_id, id, preset_key, name, quadrant from family_value where family_id = any($1) order by position, id'),
    all('select family_id, title, statement, horizon_year, value_ids from family_vision where family_id = any($1)'),
    all('select distinct on (family_id) family_id, number, published_at, snapshot from roadmap_version where family_id = any($1) order by family_id, number desc'),
    all('select id, status from mission where family_id = any($1)'),
    all('select s.id, s.done from mission_milestone s join mission m on m.id = s.mission_id where m.family_id = any($1)'),
  ])
  const status = new Map<string, Status>(missions.map(m => [m.id, m.status]))
  const done = new Map<string, boolean>(milestones.map(s => [s.id, s.done]))

  return familyIds.flatMap(id => {
    const f = families.find(x => x.id === id)
    if (!f) return []
    const joined = members.filter(m => m.family_id === id)
    const member = (role: Role) => {
      const m = joined.find(x => x.role === role)
      return m ? { name: m.name as string } : null
    }
    const name: FamilyName = f.name_is_auto ? { auto: true, names: joined.map(m => m.name) } : { auto: false, text: f.name }
    const own = values.filter(v => v.family_id === id)
    const known = new Set(own.map(v => v.id))
    const vision = visions.find(v => v.family_id === id && v.statement.trim())
    const version = versions.find(v => v.family_id === id)
    return [{
      id: f.public_id, example: false, name, startingYear: f.starting_year,
      members: { wife: member('wife'), husband: member('husband') },
      vision: vision ? {
        title: vision.title, statement: vision.statement, horizonYear: vision.horizon_year ?? f.starting_year + 20,
        valueIds: vision.value_ids.filter((v: string) => known.has(v)),
      } : null,
      values: own.map(v => ({ id: v.id, presetKey: v.preset_key, name: v.name, quadrant: v.quadrant })),
      // The last version both partners confirmed. Only ticks and status are newer than that.
      missions: ((version?.snapshot ?? []) as PublicMission[]).map(m => ({
        id: m.id, by: m.by, shared: m.shared, title: m.title, description: m.description, category: m.category,
        flag: m.flag, must: m.must, want: m.want, can: m.can, startYear: m.startYear, years: m.years,
        status: status.get(m.id) ?? m.status, column: m.column, valueIds: m.valueIds.filter(v => known.has(v)), outcome: m.outcome,
        milestones: m.milestones.map(s => ({ id: s.id, title: s.title, after: s.after, done: done.get(s.id) ?? s.done })),
      })),
      version: version ? { number: version.number, publishedAt: version.published_at.toISOString() } : null,
    }]
  })
}

/** A listed family, or any family the reader belongs to. Null looks the same for hidden and unknown. */
export async function readFamily(pool: pg.Pool, publicId: string, userId: string | null): Promise<PublicFamily | null> {
  if (!/^[a-z0-9]{10}$/.test(publicId)) return null
  const { rows } = await pool.query(
    `select id from family f where public_id = $1 and ((listed_in_gallery and other_start_of is null)
       or exists (select 1 from family_member m where m.family_id = f.id and m.user_id = $2))`, [publicId, userId])
  return (await publicView(pool, rows.map(r => r.id)))[0] ?? null
}

export type OwnFamily = PublicFamily & { listed: boolean; role: Role }

export async function readOwnFamily(pool: pg.Pool, userId: string): Promise<OwnFamily | null> {
  const { rows: [m] } = await pool.query(
    'select f.id, f.listed_in_gallery, m.role from family_member m join family f on f.id = m.family_id where m.user_id = $1', [userId])
  if (!m) return null
  const [f] = await publicView(pool, [m.id])
  return { ...f, listed: m.listed_in_gallery, role: m.role }
}

export async function setListed(pool: pg.Pool, userId: string, listed: boolean): Promise<boolean> {
  const { rowCount } = await pool.query(
    'update family set listed_in_gallery = $2 where id = (select family_id from family_member where user_id = $1)', [userId, listed])
  return Boolean(rowCount)
}

const PAGE = 24
export type Gallery = { own: (GalleryCard & { listed: boolean }) | null; cards: GalleryCard[]; next: string | null }

/** Time in whole microseconds, because a JavaScript date would round it and skip or repeat families. */
function readCursor(cursor: string): [time: string, id: string] | null {
  try {
    const [time, id] = JSON.parse(Buffer.from(cursor, 'base64url').toString())
    return /^\d{1,16}$/.test(time) && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) ? [time, id] : null
  } catch {
    return null
  }
}

/** One page of the gallery, newest first. Null when the cursor is damaged. */
export async function readGallery(pool: pg.Pool, userId: string | null, cursor?: string): Promise<Gallery | null> {
  const from = cursor ? readCursor(cursor) : null
  if (cursor && !from) return null
  const { rows } = await pool.query(
    `select id, (extract(epoch from created_at) * 1000000)::bigint::text as time from family f
     where listed_in_gallery and other_start_of is null
       and not exists (select 1 from family_member m where m.family_id = f.id and m.user_id = $1)
       and ($2::bigint is null or (created_at, id) < (timestamptz 'epoch' + $2::bigint * interval '1 microsecond', $3::uuid))
     order by created_at desc, id desc limit $4`, [userId, from?.[0] ?? null, from?.[1] ?? null, PAGE + 1])
  const page = rows.slice(0, PAGE), last = page.at(-1)
  const own = userId ? await readOwnFamily(pool, userId) : null
  return {
    own: own && { ...toCard(own), listed: own.listed },
    cards: (await publicView(pool, page.map(r => r.id))).map(toCard),
    next: rows.length > PAGE ? Buffer.from(JSON.stringify([last.time, last.id])).toString('base64url') : null,
  }
}
