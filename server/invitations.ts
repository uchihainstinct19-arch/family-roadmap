import { randomBytes } from 'node:crypto'
import type pg from 'pg'
import { otherRole, valueKey } from '../shared/names.ts'
import type { FamilyName, Flag, Invitation, Role } from '../shared/types.ts'
import { tx } from './db.ts'
import { notify } from './notices.ts'
import { lockFamily, type Member } from './setup.ts'

/** Makes a share link that works once within seven days. */
export async function newInvitation(c: pg.PoolClient, familyId: string): Promise<void> {
  await c.query(`update invitation set status = 'revoked' where family_id = $1 and status = 'pending'`, [familyId])
  await c.query('insert into invitation (family_id, token) values ($1, $2)', [familyId, randomBytes(16).toString('base64url')])
}

/** A new link once the old one no longer works. One that still does is kept, since it may have been sent. */
export const createInvitation = (pool: pg.Pool, m: Member): Promise<'ok' | 'joined'> => tx(pool, async c => {
  if ((await lockFamily(c, m.familyId)).partnerJoined) return 'joined'
  const { rowCount } = await c.query(`select 1 from invitation where family_id = $1 and status = 'pending' and expires_at > now()`, [m.familyId])
  if (!rowCount) await newInvitation(c, m.familyId)
  return 'ok'
})

export async function revokeInvitation(pool: pg.Pool, m: Member): Promise<void> {
  await pool.query(`update invitation set status = 'revoked' where family_id = $1 and status = 'pending'`, [m.familyId])
}

/** Who opened the link: nobody known, someone without a family, alone in one, in this one, or already with a partner. */
export type Opener = 'visitor' | 'free' | 'solo' | 'own' | 'partnered'
export type InvitationView = { status: Exclude<Invitation['status'], 'pending'>; you: Opener } | {
  status: 'pending'; you: Opener; inviter: string; inviterRole: Role; familyName: FamilyName; role: Role
  expiresAt: string; suggestedName: string
  brings: { title: string; category: string; flag: Flag; years: number }[]
}

type Db = pg.Pool | pg.PoolClient
const findInvitation = async (db: Db, token: string) => (!/^[\w-]{1,64}$/.test(token) ? undefined : (await db.query(
  `select id, family_id, expires_at, case when status = 'pending' and expires_at <= now() then 'expired' else status end as status
   from invitation where token = $1`, [token])).rows[0])

async function findOpener(db: Db, userId: string | null, familyId: string): Promise<{ you: Opener; soloFamily: string | null; name: string | null }> {
  if (!userId) return { you: 'visitor', soloFamily: null, name: null }
  const { rows: [m] } = await db.query(
    `select m.family_id, m.name, (select count(*)::int from family_member x where x.family_id = m.family_id) as people
     from family_member m where m.user_id = $1`, [userId])
  if (!m) return { you: 'free', soloFamily: null, name: null }
  if (m.family_id === familyId) return { you: 'own', soloFamily: null, name: m.name }
  return m.people === 1 ? { you: 'solo', soloFamily: m.family_id, name: m.name } : { you: 'partnered', soloFamily: null, name: m.name }
}

/** The missions that come along: those of a family of one, or those written before having any family. */
const COMING = 'm.owner_user_id = $1 and m.family_id is not distinct from $2::uuid'

export async function readInvitation(pool: pg.Pool, token: string, userId: string | null): Promise<InvitationView | null> {
  const inv = await findInvitation(pool, token)
  if (!inv) return null
  const { you, soloFamily, name } = await findOpener(pool, userId, inv.family_id)
  if (inv.status !== 'pending') return { status: inv.status, you }
  const { rows: [f] } = await pool.query(
    `select f.name, f.name_is_auto, f.pending_partner_name, m.name as inviter, m.role
     from family f join family_member m on m.family_id = f.id where f.id = $1`, [inv.family_id])
  const { rows: brings } = you === 'free' || you === 'solo'
    ? await pool.query(`select title, category, classification as flag, years from mission m where ${COMING} order by created_at, id`, [userId, soloFamily])
    : { rows: [] }
  const partner: string = f.pending_partner_name
  return {
    status: 'pending', you, inviter: f.inviter, inviterRole: f.role, role: otherRole(f.role),
    familyName: f.name_is_auto ? { auto: true, names: [f.inviter, partner].filter(Boolean) } : { auto: false, text: f.name },
    expiresAt: inv.expires_at.toISOString(), suggestedName: (you === 'solo' && name) || partner, brings,
  }
}

export type Joined = { familyId: string; closedFamily: string | null; missions: number; values: number }

export const acceptInvitation = (pool: pg.Pool, token: string, userId: string, input: { name: string; role: Role }): Promise<Joined | 'not_found' | 'not_open' | 'partnered' | 'own' | 'changed'> =>
  tx(pool, async c => {
    const seen = await findInvitation(c, token)
    if (!seen) return 'not_found'
    const familyId: string = seen.family_id
    const before = await findOpener(c, userId, familyId)
    // Both families stay locked in the same order, so two people accepting each other's links wait instead of blocking.
    await c.query('select id from family where id = any($1::uuid[]) order by id for update', [[familyId, before.soloFamily].filter(Boolean)])

    const { you, soloFamily } = await findOpener(c, userId, familyId)
    const { rows: members } = await c.query<{ role: Role }>('select role from family_member where family_id = $1', [familyId])
    if (you === 'own') return members.length === 2 ? { familyId, closedFamily: null, missions: 0, values: 0 } : 'own'
    if (you === 'partnered') return 'partnered'
    if (soloFamily !== before.soloFamily || members.length !== 1) return 'not_open'
    const open = (await findInvitation(c, token))?.status === 'pending'
    if (open && otherRole(members[0].role) !== input.role) return 'changed'
    // The link may be revoked or declined at this very moment, so taking it is one step.
    const { rowCount: taken } = await c.query(
      `update invitation set status = 'accepted' where id = $1 and status = 'pending' and expires_at > now()`, [seen.id])
    if (!taken) return 'not_open'

    const values = await bringValues(c, userId, soloFamily, familyId)
    const { rowCount: missions } = await c.query(
      `update mission m set family_id = $3, submitted_at = coalesce(submitted_at, now()), planned = false where ${COMING}`, [userId, soloFamily, familyId])
    if (soloFamily) await c.query('delete from family where id = $1', [soloFamily])
    await c.query('insert into family_member (family_id, user_id, role, name) values ($1, $2, $3, $4)', [familyId, userId, input.role, input.name])
    await c.query(`update family set pending_partner_name = '' where id = $1`, [familyId])
    await notify(c, familyId, 'joined', { name: input.name, missions: missions ?? 0, values }, { except: userId })
    return { familyId, closedFamily: soloFamily, missions: missions ?? 0, values }
  })

/** Points the coming missions at the family's own values. Those it lacks are added, not placed yet. Gives how many. */
async function bringValues(c: pg.PoolClient, userId: string, soloFamily: string | null, familyId: string): Promise<number> {
  type Row = { id: string; preset_key: string | null; name: string; position: number }
  const key = (v: Row) => valueKey({ presetKey: v.preset_key, name: v.name })
  const { rows: there } = await c.query<Row>('select id, preset_key, name, position from family_value where family_id = $1', [familyId])
  const known = new Map(there.map(v => [key(v), v.id]))
  let position = Math.max(-1, ...there.map(v => v.position)), added = 0
  const { rows: used } = await c.query<Row>(
    `select id, preset_key, name, position from family_value v
     where exists (select 1 from mission_value x join mission m on m.id = x.mission_id where x.family_value_id = v.id and ${COMING})
     order by position, id`, [userId, soloFamily])
  for (const v of used) {
    let to = known.get(key(v))
    if (!to) {
      const { rows: [created] } = await c.query(
        'insert into family_value (family_id, preset_key, name, position) values ($1, $2, $3, $4) returning id', [familyId, v.preset_key, v.name, ++position])
      to = created.id as string
      known.set(key(v), to)
      added++
    }
    await c.query('insert into mission_value select mission_id, $2 from mission_value where family_value_id = $1 on conflict do nothing', [v.id, to])
    await c.query('delete from family_value where id = $1', [v.id])
  }
  return added
}

export const declineInvitation = (pool: pg.Pool, token: string, userId: string | null): Promise<{ familyId: string } | 'not_found' | 'not_open' | 'own'> =>
  tx(pool, async c => {
    const inv = await findInvitation(c, token)
    if (!inv) return 'not_found'
    if ((await findOpener(c, userId, inv.family_id)).you === 'own') return 'own'
    const { rowCount } = await c.query(
      `update invitation set status = 'declined' where id = $1 and status = 'pending' and expires_at > now()`, [inv.id])
    if (!rowCount) return 'not_open'
    await notify(c, inv.family_id, 'declined', {})
    return { familyId: inv.family_id }
  })
