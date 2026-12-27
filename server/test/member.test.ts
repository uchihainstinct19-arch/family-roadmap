import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { seedFamily } from '../seed.ts'
import { client, signInAs, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t.close())
beforeEach(() => t.pool.query('delete from family; delete from "user"; delete from verification'))

test('members see their private fields, visitors do not', async () => {
  const { publicId, userIds } = await seedFamily(t.pool)
  await t.pool.query(`
    insert into invitation (family_id, token) select id, 'PRIVATE-token' from family;
    insert into note (family_id, author_id, author_name, author_role, text) select family_id, user_id, 'PRIVATE-old name', role, 'PRIVATE-talk' from family_member where role = 'husband';
    update family_vision set agreed_by_wife = true, image = 'PRIVATE-image', image_type = 'image/png', image_version = 3`)
  const wife = await signInAs(t, userIds.wife)
  const mine = (await wife.me()).family
  assert.equal(mine.id, publicId)
  assert.equal(mine.role, 'wife')
  assert.equal(mine.listed, true)
  assert.equal(mine.description, 'PRIVATE-description')
  assert.equal(mine.partnerName, '')
  assert.equal(mine.notes[mine.values[0].id], 'PRIVATE-note')
  assert.equal(mine.invitation.status, 'pending')
  assert.equal(mine.invitation.url, 'http://localhost:3300/join/PRIVATE-token')
  assert.deepEqual(mine.visionDraft.agreed, { wife: true, husband: false })
  assert.equal(mine.visionDraft.image, '/api/family/vision/image?v=3')
  assert.deepEqual(mine.visionDraft.discussion.map((n: any) => [n.by, n.name, n.text]), [['husband', mine.members.husband.name, 'PRIVATE-talk']])

  const visitor = client(t)
  const seen = await (await visitor.get(`/api/families/${publicId}`)).text() + await (await visitor.get('/api/gallery')).text()
  assert.match(seen, new RegExp(publicId))
  assert.doesNotMatch(seen, /PRIVATE|token|agreed|discussion|invitation|visionDraft/)
})

test('an invited partner is named to the family only', async () => {
  const ana = client(t)
  const { id } = await (await ana.startFamily('Ana', 'wife')).json() as any
  await t.pool.query(`update family set pending_partner_name = 'Ben'`)
  const mine = (await ana.me()).family
  assert.deepEqual(mine.name, { auto: true, names: ['Ana', 'Ben'] })
  assert.equal(mine.partnerName, 'Ben')
  assert.equal(mine.members.husband, null)
  const seen = await (await client(t).get(`/api/families/${id}`)).json() as any
  assert.deepEqual(seen.name, { auto: true, names: ['Ana'] })
  const gallery = await (await ana.get('/api/gallery')).json() as any
  assert.deepEqual(gallery.own.name, { auto: true, names: ['Ana', 'Ben'] })
})

test('a family that has written nothing yet has an empty draft', async () => {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  await t.pool.query('delete from invitation')
  const mine = (await ana.me()).family
  assert.equal(mine.vision, null)
  assert.equal(mine.invitation, null)
  assert.deepEqual(mine.visionDraft, { title: '', statement: '', horizonYear: null, valueIds: [], skipped: false, agreed: { wife: false, husband: false }, image: null, discussion: [] })
})

test('a link that ran out is told as expired, without its address', async () => {
  const ana = client(t)
  await ana.startFamily('Ana', 'wife')
  await t.pool.query(`delete from invitation; insert into invitation (family_id, token, expires_at) select id, 'old', now() - interval '1 minute' from family`)
  const { invitation } = (await ana.me()).family
  assert.equal(invitation.status, 'expired')
  assert.equal(invitation.url, null)
})

test('a horizon before the starting year counts as the starting year', async () => {
  const { publicId } = await seedFamily(t.pool)
  await t.pool.query('update family_vision set horizon_year = 1999; update family set starting_year = 2030')
  const seen = await (await client(t).get(`/api/families/${publicId}`)).json() as any
  assert.equal(seen.vision.horizonYear, 2030)
})

test('notices are the reader’s own, newest first, twenty at most', async () => {
  const { userIds } = await seedFamily(t.pool)
  for (const role of ['wife', 'husband'] as const) {
    await t.pool.query(`insert into notification (user_id, family_id, type, params, created_at)
      select $1, f.id, 'joined', jsonb_build_object('name', $2::text || n), now() + n * interval '1 minute' from family f, generate_series(1, 25) n`, [userIds[role], role])
  }
  const { notices } = await (await signInAs(t, userIds.wife)).me()
  assert.equal(notices.length, 20)
  assert.deepEqual([notices[0].type, notices[0].params, notices[0].read], ['joined', { name: 'wife25' }, false])
})
