import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { client, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t?.close())
beforeEach(() => t.pool.query('delete from family; delete from "user"; delete from verification'))

const one = async (sql: string, args: unknown[] = []) => (await t.pool.query(sql, args)).rows[0]
const total = async (table: string) => Number((await one(`select count(*) from ${table}`)).count)
const userId = async () => (await one('select user_id from family_member order by joined_at desc limit 1')).user_id as string

test('nobody is signed in at first', async () => {
  assert.equal(await client(t).me(), null)
})

test('a name and a role are enough', async () => {
  const ana = client(t)
  const r = await ana.startFamily('Ana', 'wife')
  assert.equal(r.status, 201)
  const { id } = await r.json() as { id: string }
  const me = await ana.me()
  const { family, ...person } = me
  assert.deepEqual(person, { name: 'Ana', email: null, anonymous: true, language: null, notices: [], own: { values: [], missions: [] }, otherStart: null })
  assert.deepEqual([family.id, family.role, family.name, family.members], [id, 'wife', { auto: true, names: ['Ana'] }, { wife: { name: 'Ana' }, husband: null }])
  const f = await one('select * from family')
  assert.equal(f.name_is_auto, true)
  assert.equal(f.listed_in_gallery, true)
})

test('starting twice returns the same family', async () => {
  const ana = client(t)
  await ana.anonymous()
  const rs = await Promise.all([1, 2].map(() => ana.post('/api/families', { name: 'Ana', role: 'wife' })))
  const ids = await Promise.all(rs.map(async r => (await r.json() as any).id))
  assert.deepEqual(rs.map(r => r.status), [201, 201])
  assert.equal(ids[0], ids[1])
  assert.equal(await total('family'), 1)
})

test('starting a family needs an account', async () => {
  assert.equal((await client(t).post('/api/families', { name: 'Ana', role: 'wife' })).status, 401)
})

test('blank or overlong names and unknown roles are refused', async () => {
  const ana = client(t)
  await ana.anonymous()
  const cases: [unknown, string][] = [
    [{ name: '   ', role: 'wife' }, 'name'], [{ name: 'a'.repeat(31), role: 'wife' }, 'name'],
    [{ name: 'A\u0000', role: 'wife' }, 'name'], [{ role: 'wife' }, 'name'],
    [{ name: 'Ana', role: 'child' }, 'role'], [null, 'name'],
  ]
  for (const [body, field] of cases) {
    const r = await ana.post('/api/families', body)
    assert.equal(r.status, 400, JSON.stringify(body))
    assert.deepEqual(await r.json(), { error: 'invalid', field })
  }
  assert.equal(await total('family'), 0)
})

test('names are stored as typed', async () => {
  const zoe = client(t)
  const name = `Zoë 🌱 <b>O'Neil</b>`
  await zoe.startFamily(name, 'wife')
  assert.equal((await zoe.me()).name, name)
})

test('attaching an email keeps the family', async () => {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  const before = await ana.me()
  await ana.signInWithCode('ana@example.com')
  const after = await ana.me()
  assert.deepEqual(after.family, before.family)
  assert.equal(after.name, 'Ana')
  assert.equal(after.anonymous, false)
  assert.equal(after.email, 'ana@example.com')
  assert.equal(await total('"user"'), 1)
})

test('a wrong or expired code changes nothing, and a new one works', async () => {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  const before = await ana.me()
  const code = await ana.requestCode('ana@example.com')
  assert.equal((await ana.enterCode('ana@example.com', code === '000000' ? '111111' : '000000')).ok, false)
  assert.deepEqual(await ana.me(), before)

  const late = await ana.requestCode('ana@example.com')
  await t.pool.query(`update verification set "expiresAt" = now() - interval '1 minute'`)
  assert.equal((await ana.enterCode('ana@example.com', late)).ok, false)
  assert.deepEqual(await ana.me(), before)

  await ana.signInWithCode('ana@example.com')
  assert.deepEqual((await ana.me()).family, before.family)
})

test('codes are not stored in readable form', async () => {
  const ana = client(t)
  const code = await ana.requestCode('ana@example.com')
  const { value } = await one('select value from verification')
  assert.ok(!value.includes(code))
})

test('signing in elsewhere finds the family', async () => {
  const laptop = client(t), phone = client(t)
  await laptop.startFamily('Ana', 'wife')
  await laptop.signInWithCode('ana@example.com')
  await phone.signInWithCode('ana@example.com')
  assert.deepEqual((await phone.me()).family, (await laptop.me()).family)
})

async function secondStart() {
  const home = client(t)
  await home.startFamily('Ana', 'wife')
  await home.signInWithCode('ana@example.com')
  const first = (await home.me()).family.id as string

  const other = client(t)
  await other.startFamily('Ana again', 'wife')
  const temporary = await userId()
  const f = await one('select family_id from family_member where user_id = $1', [temporary])
  const v = await one(`insert into family_value (family_id, preset_key, name) values ($1, 'faith', 'Faith') returning id`, [f.family_id])
  const m = await one(`insert into mission (owner_user_id, family_id, title, start_year, submitted_at, planned) values ($1, $2, 'Learn to sail', 2027, now(), true) returning id`, [temporary, f.family_id])
  await t.pool.query('insert into mission_value values ($1, $2)', [m.id, v.id])
  return { first, other, familyId: f.family_id as string, missionId: m.id as string }
}

test('an existing family wins over a new start, and nothing is lost', async () => {
  const { first, other, familyId, missionId } = await secondStart()
  await other.signInWithCode('ana@example.com')
  const me = await other.me()
  assert.equal(me.family.id, first)
  assert.deepEqual(me.otherStart, { id: (await one('select public_id from family where id = $1', [familyId])).public_id, name: { auto: true, names: ['Ana again'] }, description: '' })

  const owner = await one(`select id from "user" where email = 'ana@example.com'`)
  const m = await one('select * from mission where id = $1', [missionId])
  assert.equal(m.owner_user_id, owner.id)
  assert.equal(m.family_id, null)
  assert.equal(m.submitted_at, null)
  assert.equal(m.planned, false)
  const v = await one('select v.* from mission_value mv join family_value v on v.id = mv.family_value_id where mission_id = $1', [missionId])
  assert.equal(v.preset_key, 'faith')
  assert.equal(v.owner_user_id, owner.id)
  assert.equal(v.family_id, null)
  assert.equal((await one('select listed_in_gallery from family where id = $1', [familyId])).listed_in_gallery, false)

  assert.equal((await other.del(`/api/other-start/${me.otherStart.id}`)).status, 204)
  assert.equal((await other.me()).otherStart, null)
  assert.equal(await total('family'), 1)
  assert.equal(await total('mission'), 1)
  assert.equal(await total('mission_value'), 1)
})

test('a new start with a partner stays with the partner', async () => {
  const { other, familyId, missionId } = await secondStart()
  await t.pool.query(`insert into "user" (id, name, email, "emailVerified") values ('ben', 'Ben', 'ben@example.com', true)`)
  await t.pool.query(`insert into family_member (family_id, user_id, role, name) values ($1, 'ben', 'husband', 'Ben')`, [familyId])
  const shared = await one(`insert into mission (owner_user_id, family_id, title, start_year, shared) select owner_user_id, family_id, 'Ours', 2027, true from mission where id = $1 returning id`, [missionId])
  await other.signInWithCode('ana@example.com')

  assert.equal((await other.me()).otherStart, null)
  const f = await one('select * from family where id = $1', [familyId])
  // The published roadmap comes down when a partner leaves; the one who stays can show the family again.
  assert.equal(f.listed_in_gallery, false)
  assert.equal(f.other_start_of, null)
  const { rows } = await t.pool.query('select user_id from family_member where family_id = $1', [familyId])
  assert.deepEqual(rows, [{ user_id: 'ben' }])
  const kept = await one('select * from mission where id = $1', [shared.id])
  assert.equal(kept.owner_user_id, 'ben')
  assert.equal(kept.family_id, familyId)
})

test('writes from another site are refused', async () => {
  const ana = client(t)
  await ana.anonymous()
  for (const origin of ['https://evil.example', null]) {
    const r = await client(t, origin).post('/api/families', { name: 'Ana', role: 'wife' })
    assert.equal(r.status, 403, String(origin))
  }
})

test('the language is remembered', async () => {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  assert.equal((await ana.patch('/api/me', { language: 'id' })).status, 204)
  assert.equal((await ana.me()).language, 'id')
  assert.equal((await ana.patch('/api/me', { language: 'fr' })).status, 400)
  await ana.signInWithCode('ana@example.com')
  assert.equal((await ana.me()).language, 'id')
})

test('sessions last a year', async () => {
  await client(t).startFamily('Ana', 'wife')
  const { days } = await one(`select extract(day from "expiresAt" - now())::int as days from session`)
  assert.ok(days >= 364, String(days))
})

test('unconfigured logins are off', async () => {
  const r = await client(t).get('/api/config')
  assert.deepEqual(await r.json(), { address: 'http://localhost:3300', showExamples: true, google: false, facebook: false, email: true })
})

test('using the app renews the sign-in cookie', async () => {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  assert.equal((await ana.get('/api/me')).headers.get('set-cookie'), null)
  await t.pool.query(`update session set "expiresAt" = now() + interval '300 days'`)
  assert.match((await ana.get('/api/me')).headers.get('set-cookie') ?? '', /session_token=.*Max-Age=31536000/)
})

test('making accounts in bulk is stopped, whatever address the visitor claims', async () => {
  const limited = await testApp({ RATE_LIMIT: 'true' })
  try {
    const statuses: number[] = []
    for (let i = 0; i < 61; i++) {
      const r = await limited.app.request('/api/auth/sign-in/anonymous', {
        method: 'POST', body: '{}', headers: { origin: 'http://localhost:3300', 'content-type': 'application/json', 'x-real-ip': `203.0.113.${i}` },
      })
      statuses.push(r.status)
    }
    assert.deepEqual([...new Set(statuses.slice(0, 60))], [200])
    assert.equal(statuses[60], 429)
  } finally {
    await limited.close()
  }
})

test('people sharing one connection can sign in at the same time', async () => {
  const limited = await testApp({ RATE_LIMIT: 'true' })
  try {
    for (let i = 0; i < 12; i++) await client(limited).signInWithCode(`guest${i}@example.com`)
  } finally {
    await limited.close()
  }
})

test('a code that could not be sent is an error', async () => {
  let working = false
  const broken = await testApp({}, async () => { if (!working) throw new Error('Resend answered 403') })
  try {
    const ask = () => client(broken).post('/api/auth/email-otp/send-verification-otp', { email: 'ana@example.com', type: 'sign-in' })
    const r = await ask()
    assert.equal(r.status, 502)
    assert.equal((await r.json() as any).code, 'MAIL_FAILED')
    working = true
    assert.equal((await ask()).status, 200)
  } finally {
    await broken.close()
  }
})

test('names nobody can see are refused, emoji are not', async () => {
  const ana = client(t)
  await ana.anonymous()
  for (const name of ['\u200B', '\u2060\u00AD', '\u3164', 'Ana\u202E', '\u2066Ana']) {
    assert.equal((await ana.post('/api/families', { name, role: 'wife' })).status, 400, JSON.stringify(name))
  }
  assert.equal((await ana.post('/api/families', { name: '👩‍👧 Ana', role: 'wife' })).status, 201)
  assert.equal((await ana.me()).name, '👩‍👧 Ana')
})

test('only the set-aside family that was named is removed', async () => {
  const { other } = await secondStart()
  await other.signInWithCode('ana@example.com')
  const first = (await other.me()).otherStart.id
  const third = client(t)
  await third.startFamily('Third', 'wife')
  await third.signInWithCode('ana@example.com')
  const shown = (await third.me()).otherStart
  assert.deepEqual(shown.name.names, ['Third'])
  assert.equal((await client(t).del(`/api/other-start/${first}`)).status, 401)
  const stranger = client(t)
  await stranger.anonymous()
  await stranger.del(`/api/other-start/${first}`)
  await third.del(`/api/other-start/${shown.id}`)
  assert.equal((await third.me()).otherStart.id, first)
})

test('an oversized request is refused', async () => {
  const ana = client(t)
  await ana.anonymous()
  assert.equal((await ana.post('/api/families', { name: 'Ana', role: 'wife', x: 'x'.repeat(200_000) })).status, 413)
  assert.equal((await ana.post('/api/auth/sign-in/anonymous', { x: 'x'.repeat(200_000) })).status, 413)
})

test('a family that was set aside cannot be joined', async () => {
  const { other, familyId } = await secondStart()
  const link = (await other.me()).family.invitation.url.split('/join/')[1]
  await other.signInWithCode('ana@example.com')
  assert.equal((await one('select status from invitation where family_id = $1', [familyId])).status, 'revoked')
  const ben = client(t)
  await ben.anonymous()
  assert.equal((await ben.post(`/api/invitations/${link}/accept`, { name: 'Ben', role: 'husband' })).status, 409)
})

test('signing in keeps notices and notes', async () => {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  await t.pool.query(`
    insert into notification (user_id, family_id, type) select user_id, family_id, 'declined' from family_member;
    insert into note (family_id, author_id, author_name, author_role, text) select family_id, user_id, 'x', role, 'Hello' from family_member`)
  await ana.signInWithCode('ana@example.com')
  await ana.patch('/api/family', { myName: 'Anna' })
  const me = await ana.me()
  assert.equal(me.notices.length, 1)
  assert.deepEqual(me.family.visionDraft.discussion.map((n: any) => n.name), ['Anna'])
})

test('leaving a partner clears the agreement and that family’s notices', async () => {
  const { other, familyId } = await secondStart()
  await t.pool.query(`insert into notification (user_id, family_id, type) select user_id, family_id, 'declined' from family_member where family_id = $1`, [familyId])
  await t.pool.query(`insert into "user" (id, name, email, "emailVerified") values ('ben', 'Ben', 'ben@example.com', true)`)
  await t.pool.query(`insert into family_member (family_id, user_id, role, name) values ($1, 'ben', 'husband', 'Ben')`, [familyId])
  await t.pool.query('insert into family_vision (family_id, statement, agreed_by_wife, agreed_by_husband) values ($1, \'Together\', true, true)', [familyId])
  await other.signInWithCode('ana@example.com')
  const v = await one('select * from family_vision where family_id = $1', [familyId])
  assert.deepEqual([v.agreed_by_wife, v.agreed_by_husband], [false, true])
  assert.deepEqual((await other.me()).notices.map((n: any) => n.type), ['moved'])
})

/** Ana's family with Ben in it, who has no login yet. */
async function couple() {
  const ana = client(t), ben = client(t)
  await ana.startFamily('Ana', 'wife')
  await ben.anonymous()
  const { id, invitation } = (await ana.me()).family
  assert.equal((await ben.post(`/api/invitations/${invitation.url.split('/join/')[1]}/accept`, { name: 'Ben', role: 'husband' })).status, 200)
  return { ana, ben, familyId: (await one('select id from family where public_id = $1', [id])).id as string }
}

test('a partner who signs in to an older family is not gone without a word', async () => {
  const old = client(t)
  await old.startFamily('Benny', 'husband')
  await old.signInWithCode('ben@example.com')
  const { ana, ben, familyId } = await couple()
  let told = 0
  t.hub.add(familyId, { send: () => { told++ }, close() {} })
  const { rows: [{ user_id: userId }] } = await t.pool.query(`select user_id from family_member where family_id = $1 and role = 'husband'`, [familyId])
  t.hub.add(familyId, { userId, send: () => assert.fail('the page of the one who leaves is told by its own login'), close() {} })
  await ben.signInWithCode('ben@example.com')

  const mine = await ben.me(), hers = await ana.me()
  assert.equal(mine.name, 'Benny')
  assert.deepEqual([mine.notices[0].type, mine.notices[0].params], ['moved', { name: 'Ana' }])
  assert.equal(hers.family.members.husband, null)
  assert.deepEqual([hers.notices[0].type, hers.notices[0].params], ['left', { name: 'Ben' }])
  assert.equal(told, 1)
})

test('one login cannot be both partners', async () => {
  const { ana, ben } = await couple()
  await ana.signInWithCode('us@example.com')
  const r = await ben.enterCode('us@example.com', await ben.requestCode('us@example.com'))
  assert.equal(r.status, 409)
  assert.equal((await r.json() as any).code, 'PARTNERS_LOGIN')
  assert.equal((await ben.me()).name, 'Ben')
  assert.equal((await ana.me()).family.members.husband.name, 'Ben')
  await ben.signInWithCode('ben@example.com')
  assert.equal((await ben.me()).family.members.wife.name, 'Ana')
})
