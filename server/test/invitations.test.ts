import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { seedFamily } from '../seed.ts'
import { client, signInAs, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t.close())
beforeEach(() => t.pool.query('delete from family; delete from "user"; delete from verification'))

type Client = ReturnType<typeof client>
const rows = async (sql: string, args: unknown[] = []) => (await t.pool.query(sql, args)).rows
const answer = async (r: Response) => [r.status, r.status === 204 ? null : await r.json()]
const token = async (c: Client) => (await c.me()).family.invitation.url.split('/join/')[1] as string
const join = async (c: Client, link: string, body: object = { name: 'Ben', role: 'husband' }) => answer(await c.post(`/api/invitations/${link}/accept`, body))
const look = async (c: Client, link: string) => answer(await c.get(`/api/invitations/${link}`))

async function inviter() {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  return { ana, link: await token(ana) }
}
async function person() {
  const c = client(t)
  await c.anonymous()
  return c
}
/** A family of one with two values and some missions that use them. */
async function soloFamily(missions = 3) {
  const ben = client(t)
  await ben.startFamily('Benny', 'husband')
  const [{ id: familyId, created_by: userId }] = await rows(`select * from family where created_name = 'Benny'`)
  await t.pool.query(`insert into family_value (family_id, preset_key, name, quadrant, note) values ($1, 'faith', 'Faith', 'do', 'old'), ($1, null, 'Musik', 'do', 'old')`, [familyId])
  await t.pool.query(`insert into mission (owner_user_id, family_id, title, start_year) select $1, $2, 'Mission ' || n, 2027 from generate_series(1, $3) n`, [userId, familyId, missions])
  await t.pool.query('insert into mission_value select m.id, v.id from mission m, family_value v where m.family_id = $1 and v.family_id = $1', [familyId])
  return { ben, familyId, userId }
}

test('a new family has a link that works for seven days', async () => {
  const { ana, link } = await inviter()
  assert.match(link, /^[\w-]{22}$/)
  const { expiresAt } = (await ana.me()).family.invitation
  assert.ok(Math.abs(Date.parse(expiresAt) - Date.now() - 7 * 86_400_000) < 60_000)
})

test('a partner joins from the link and the inviter is told', async () => {
  const { ana, link } = await inviter()
  await ana.patch('/api/family', { partnerName: 'Benjamin' })
  const ben = await person()
  assert.deepEqual(await join(ben, link), [200, { missions: 0, values: 0 }])
  const [a, b] = [await ana.me(), await ben.me()]
  assert.equal(b.family.id, a.family.id)
  assert.equal(b.name, 'Ben')
  assert.deepEqual(a.family.members, { wife: { name: 'Ana' }, husband: { name: 'Ben' } })
  assert.equal(a.family.partnerName, '')
  assert.equal(a.family.invitation.status, 'accepted')
  assert.deepEqual(a.notices.map((n: any) => [n.type, n.params, n.read]), [['joined', { name: 'Ben', missions: 0, values: 0 }, false]])
  assert.deepEqual(b.notices, [])
  assert.equal((await ana.post('/api/me/notices/read')).status, 204)
  assert.equal((await ana.me()).notices[0].read, true)
})

test('two people accepting at once: one gets in', async () => {
  const { link } = await inviter()
  const people = await Promise.all([person(), person()])
  const answers = await Promise.all(people.map(p => join(p, link)))
  assert.deepEqual(answers.map(a => a[0]).sort(), [200, 409])
  assert.equal((await rows('select * from family_member')).length, 2)
})

test('accepting twice is not an error', async () => {
  const { ana, link } = await inviter()
  const ben = await person()
  const answers = await Promise.all([join(ben, link), join(ben, link)])
  assert.deepEqual(answers, [[200, { missions: 0, values: 0 }], [200, { missions: 0, values: 0 }]])
  assert.equal((await rows('select * from family_member')).length, 2)
  assert.equal((await ana.me()).notices.length, 1)
})

test('two people accepting each other’s links end in one family', async () => {
  const { ana, link } = await inviter()
  const { ben } = await soloFamily(0)
  const answers = await Promise.all([join(ben, link), join(ana, await token(ben), { name: 'Ana', role: 'wife' })])
  assert.deepEqual(answers.map(a => a[0]).sort(), [200, 409])
  assert.equal((await ana.me()).family.id, (await ben.me()).family.id)
  assert.equal((await rows('select * from family')).length, 1)
})

test('used, revoked, expired and unknown links do not open', async () => {
  const { ana, link } = await inviter()
  const ben = await person()
  assert.deepEqual(await look(ben, 'unknown'), [404, { error: 'not_found' }])
  assert.deepEqual(await join(ben, 'unknown'), [404, { error: 'not_found' }])
  for (const damaged of ['%00', 'a%2Fb', '%F0%9F%98%80', 'x'.repeat(400)]) assert.equal((await ben.get(`/api/invitations/${damaged}`)).status, 404, damaged)

  await t.pool.query(`update invitation set expires_at = now() - interval '1 second'`)
  assert.deepEqual(await look(ben, link), [200, { status: 'expired', you: 'free' }])
  assert.deepEqual(await join(ben, link), [409, { error: 'not_open' }])

  assert.equal((await ana.post('/api/family/invitation')).status, 204)
  const second = await token(ana)
  assert.notEqual(second, link)
  assert.equal((await ana.post('/api/family/invitation')).status, 204)
  assert.equal(await token(ana), second, 'a link that still works is kept')
  assert.equal((await ana.del('/api/family/invitation')).status, 204)
  assert.equal((await ana.me()).family.invitation.status, 'revoked')
  assert.deepEqual(await look(client(t), second), [200, { status: 'revoked', you: 'visitor' }])
  assert.deepEqual(await join(ben, second), [409, { error: 'not_open' }])

  await ana.post('/api/family/invitation')
  const third = await token(ana)
  assert.equal((await join(ben, third))[0], 200)
  assert.deepEqual(await look(ben, third), [200, { status: 'accepted', you: 'own' }])
  assert.deepEqual(await join(await person(), third), [409, { error: 'not_open' }])
  assert.deepEqual(await answer(await ana.post('/api/family/invitation')), [409, { error: 'joined' }])
})

test('missions from a solo family come along as submitted', async () => {
  const { ana, link } = await inviter()
  await t.pool.query(`insert into family_value (family_id, preset_key, name, quadrant) select id, 'faith', 'Faith', 'plan' from family`)
  const { ben, familyId, userId } = await soloFamily()
  // Set aside before, from another start: it is theirs to add later, not to bring now.
  await t.pool.query(`insert into mission (owner_user_id, title, start_year) values ($1, 'Set aside', 2027)`, [userId])

  const [, seen] = await look(ben, link) as [number, any]
  assert.equal(seen.you, 'solo')
  assert.deepEqual(seen.brings.map((m: any) => m.title).sort(), ['Mission 1', 'Mission 2', 'Mission 3'])

  assert.deepEqual(await join(ben, link), [200, { missions: 3, values: 1 }])
  const family = (await rows('select id from family'))
  assert.equal(family.length, 1)
  assert.notEqual(family[0].id, familyId)
  const missions = await rows(`select * from mission where title like 'Mission %'`)
  assert.equal(missions.length, 3)
  for (const m of missions) {
    assert.equal(m.family_id, family[0].id)
    assert.ok(m.submitted_at)
  }
  const values = await rows('select name, quadrant, note from family_value order by position, name')
  assert.deepEqual(values.map(v => [v.name, v.quadrant, v.note]), [['Faith', 'plan', ''], ['Musik', null, '']])
  assert.equal((await rows('select * from mission_value')).length, 6)
  assert.equal((await rows(`select family_id from mission where title = 'Set aside'`))[0].family_id, null)
  assert.deepEqual((await ana.me()).notices[0].params, { name: 'Ben', missions: 3, values: 1 })
})

test('a profile without a family brings its missions', async () => {
  const { link } = await inviter()
  const ben = await person()
  const [{ id }] = await rows(`select id from "user" where id not in (select user_id from family_member)`)
  await t.pool.query(`insert into mission (owner_user_id, title, start_year) values ($1, 'Mine', 2027)`, [id])
  await t.pool.query(`insert into family_value (owner_user_id, name) values ($1, 'Musik')`, [id])
  await t.pool.query('insert into mission_value select m.id, v.id from mission m, family_value v')
  assert.deepEqual((await look(ben, link) as any)[1].brings, [{ title: 'Mine', category: 'family', flag: 'want', years: 3 }])
  assert.deepEqual(await join(ben, link), [200, { missions: 1, values: 1 }])
  assert.equal((await rows('select * from family_value where owner_user_id is not null')).length, 0)
})

test('someone with a partner cannot join another family', async () => {
  const { link } = await inviter()
  const { userIds } = await seedFamily(t.pool)
  const other = await signInAs(t, userIds.husband)
  assert.equal((await look(other, link) as any)[1].you, 'partnered')
  const before = await other.me()
  assert.deepEqual(await join(other, link), [409, { error: 'partnered' }])
  assert.deepEqual(await other.me(), before)
})

test('one’s own link cannot be used', async () => {
  const { ana, link } = await inviter()
  assert.equal((await look(ana, link) as any)[1].you, 'own')
  assert.deepEqual(await join(ana, link), [409, { error: 'own' }])
  assert.deepEqual(await answer(await ana.post(`/api/invitations/${link}/decline`)), [409, { error: 'own' }])
})

test('the link shows only what an invited person needs', async () => {
  const { userIds } = await seedFamily(t.pool, { partner: false })
  const wife = await signInAs(t, userIds.wife)
  await wife.patch('/api/family', { partnerName: 'Ben' })
  await wife.post('/api/family/invitation')
  const { family } = await wife.me()
  const [status, seen] = await look(client(t), await token(wife)) as [number, any]
  assert.equal(status, 200)
  assert.deepEqual(seen, {
    status: 'pending', you: 'visitor', inviter: family.members.wife.name, inviterRole: 'wife', familyName: family.name, role: 'husband',
    expiresAt: family.invitation.expiresAt, suggestedName: 'Ben', brings: [],
  })
})

test('declining needs no account, closes the link and tells the inviter', async () => {
  const { ana, link } = await inviter()
  assert.equal((await client(t).post(`/api/invitations/${link}/decline`)).status, 204)
  const me = await ana.me()
  assert.equal(me.family.invitation.status, 'declined')
  assert.deepEqual(me.notices.map((n: any) => [n.type, n.params]), [['declined', {}]])
  assert.deepEqual(await answer(await client(t).post(`/api/invitations/${link}/decline`)), [409, { error: 'not_open' }])
  assert.deepEqual(await join(await person(), link), [409, { error: 'not_open' }])
})

test('a link revoked at the moment of joining either works or does not', async () => {
  for (let i = 0; i < 8; i++) {
    const { ana, link } = await inviter()
    const ben = await person()
    const [[status]] = await Promise.all([join(ben, link), ana.del('/api/family/invitation')])
    const { family } = await ana.me()
    assert.deepEqual([family.members.husband !== null, family.invitation.status], status === 200 ? [true, 'accepted'] : [false, 'revoked'])
  }
})

test('a swapped role is noticed before joining', async () => {
  const { ana, link } = await inviter()
  const ben = await person()
  await ana.post('/api/family/swap-role')
  assert.deepEqual(await join(ben, link), [409, { error: 'changed' }])
  assert.equal((await look(ben, link) as any)[1].role, 'wife')
  assert.equal((await join(ben, link, { name: 'Ben', role: 'wife' }))[0], 200)
})

test('joining needs an account and a usable name', async () => {
  const { link } = await inviter()
  assert.deepEqual(await join(client(t), link), [401, { error: 'sign_in' }])
  assert.deepEqual(await join(await person(), link, { name: ' ', role: 'husband' }), [400, { error: 'invalid', field: 'name' }])
  assert.deepEqual(await join(await person(), link, { name: 'Ben', role: 'child' }), [400, { error: 'invalid', field: 'role' }])
})

test('guessing links is slowed down', async () => {
  const limited = await testApp({ RATE_LIMIT: 'true' })
  try {
    const statuses: number[] = []
    for (let i = 0; i < 61; i++) statuses.push((await client(limited).get('/api/invitations/guess')).status)
    assert.deepEqual([...new Set(statuses.slice(0, 60))], [404])
    assert.equal(statuses[60], 429)
  } finally {
    await limited.close()
  }
})
