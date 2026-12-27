import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import type { GalleryCard, PublicFamily } from '../../shared/types.ts'
import { seedFamily } from '../seed.ts'
import { client, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t?.close())
beforeEach(() => t.pool.query('truncate "user", family, verification cascade'))

type Gallery = { own: (GalleryCard & { listed: boolean }) | null; cards: GalleryCard[]; next: string | null }
const gallery = async (c: ReturnType<typeof client>, cursor = '') => (await c.get(`/api/gallery${cursor && `?cursor=${cursor}`}`)).json() as Promise<Gallery>
const family = async (id: string) => (await client(t).get(`/api/families/${id}`)).json() as Promise<PublicFamily>

function paths(v: unknown, at = ''): string[] {
  if (Array.isArray(v)) return v.flatMap(x => paths(x, `${at}[]`))
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => paths(x, at ? `${at}.${k}` : k))
  return [at]
}

/** Signs a browser in as someone the seed created. */
async function signInAs(userId: string) {
  const c = client(t)
  const { rows: [u] } = await t.pool.query('select email from "user" where id = $1', [userId])
  await c.signInWithCode(u.email)
  return c
}

test('only the allowed fields leave the server', async () => {
  const { publicId } = await seedFamily(t.pool)
  const body = await (await client(t).get(`/api/families/${publicId}`)).text()
  assert.deepEqual([...new Set(paths(JSON.parse(body)))].sort(), [
    'example', 'id', 'members.husband.name', 'members.wife.name',
    'missions[].by', 'missions[].can', 'missions[].category', 'missions[].column', 'missions[].description', 'missions[].flag',
    'missions[].id', 'missions[].milestones[].after', 'missions[].milestones[].done', 'missions[].milestones[].id', 'missions[].milestones[].title',
    'missions[].must', 'missions[].outcome', 'missions[].shared', 'missions[].startYear', 'missions[].status', 'missions[].title',
    'missions[].valueIds[]', 'missions[].want', 'missions[].years',
    'name.auto', 'name.text', 'startingYear',
    'values[].id', 'values[].name', 'values[].presetKey', 'values[].quadrant',
    'version.number', 'version.publishedAt',
    'vision.horizonYear', 'vision.statement', 'vision.title', 'vision.valueIds[]',
  ])
  assert.ok(!body.includes('PRIVATE-'), 'private text')
  assert.ok(!body.includes('@'), 'email address')
})

test('gallery cards hold nothing private either', async () => {
  await seedFamily(t.pool)
  const body = await (await client(t).get('/api/gallery')).text()
  assert.match(body, /Santoso/)
  assert.ok(!body.includes('PRIVATE-') && !body.includes('@'))
})

test('unpublished missions are not public', async () => {
  const { publicId } = await seedFamily(t.pool, { published: false })
  const f = await family(publicId)
  assert.deepEqual(f.missions, [])
  assert.equal(f.version, null)
  const [card] = (await gallery(client(t))).cards
  assert.deepEqual(card.missionEnds, [])
  assert.equal(card.published, false)
})

test('the last version is what shows, with live ticks and status', async () => {
  const { publicId } = await seedFamily(t.pool)
  const m = (await family(publicId)).missions.find(x => x.title === 'Build our family home')!
  await t.pool.query(`update mission set title = 'PRIVATE-new title', start_year = 2040, status = 'active' where id = $1`, [m.id])
  await t.pool.query('update mission_milestone set done = true, title = $2 where id = $1', [m.milestones[0].id, 'PRIVATE-new step'])
  const now = (await family(publicId)).missions.find(x => x.id === m.id)!
  assert.deepEqual(now, { ...m, status: 'active', milestones: m.milestones.map((s, i) => i ? s : { ...s, done: true }) })
})

test('a deleted value disappears from published missions', async () => {
  const { publicId } = await seedFamily(t.pool)
  const faith = (await family(publicId)).values.find(v => v.presetKey === 'faith')!
  await t.pool.query('delete from family_value where id = $1', [faith.id])
  const f = await family(publicId)
  assert.ok(f.missions.length && f.missions.every(m => !m.valueIds.includes(faith.id)))
  assert.ok(!f.vision!.valueIds.includes(faith.id))
})

test('a partner who has not joined is not named', async () => {
  const { publicId } = await seedFamily(t.pool, { partner: false, published: false })
  await t.pool.query(`update family set pending_partner_name = 'PRIVATE-Ben', name_is_auto = true`)
  const f = await family(publicId)
  assert.equal(f.members.husband, null)
  assert.deepEqual(f.name, { auto: true, names: ['Maya'] })
})

test('hidden and unknown look the same', async () => {
  const { publicId, userIds } = await seedFamily(t.pool, { listed: false })
  const answers = await Promise.all([publicId, 'abcdefghjk', '%00', '%ff', "x'--"].map(async id => {
    const r = await client(t).get(`/api/families/${id}`)
    return [r.status, await r.text()]
  }))
  for (const a of answers) assert.deepEqual(a, [404, '{"error":"not_found"}'])
  assert.deepEqual((await gallery(client(t))).cards, [])
  assert.equal((await (await signInAs(userIds.wife)).get(`/api/families/${publicId}`)).status, 200)
})

test('either partner can hide the family, nobody else', async () => {
  const { publicId, userIds } = await seedFamily(t.pool)
  const adi = await signInAs(userIds.husband)
  assert.equal((await client(t).patch('/api/family', { listed: false })).status, 401)
  assert.equal((await adi.patch('/api/family', { listed: 'no' })).status, 400)
  assert.equal((await adi.patch('/api/family', { listed: false })).status, 204)
  assert.deepEqual((await gallery(client(t))).cards, [])
  const own = (await gallery(adi)).own!
  assert.equal(own.id, publicId)
  assert.equal(own.listed, false)
  assert.equal((await adi.patch('/api/family', { listed: true })).status, 204)
  assert.equal((await gallery(client(t))).cards.length, 1)
})

test('someone without a family cannot change one', async () => {
  await seedFamily(t.pool)
  const c = client(t)
  await c.anonymous()
  assert.equal((await c.patch('/api/family', { listed: false })).status, 404)
  assert.equal((await c.get('/api/family')).status, 404)
})

test('a member reads their own family', async () => {
  const { publicId, userIds } = await seedFamily(t.pool, { listed: false })
  const f = await (await (await signInAs(userIds.husband)).get('/api/family')).json() as any
  assert.equal(f.id, publicId)
  assert.equal(f.role, 'husband')
  assert.equal(f.listed, false)
})

test('my family is listed once', async () => {
  const { publicId, userIds } = await seedFamily(t.pool)
  const g = await gallery(await signInAs(userIds.wife))
  assert.equal(g.own?.id, publicId)
  assert.deepEqual(g.cards, [])
})

test('paging never skips or repeats', async () => {
  await t.pool.query(`insert into family (public_id, starting_year, name, name_is_auto, created_at)
    select 'f' || lpad(n::text, 9, '0'), 2026, 'Family ' || n, false, '2026-12-01 10:00:00.123456+00' from generate_series(1, 50) n`)
  const seen: string[] = [], sizes: number[] = []
  let cursor: string | null = ''
  while (cursor !== null) {
    const page: Gallery = await gallery(client(t), cursor)
    sizes.push(page.cards.length)
    seen.push(...page.cards.map(c => c.id))
    cursor = page.next
  }
  assert.deepEqual(sizes, [24, 24, 2])
  assert.equal(new Set(seen).size, 50)
})

test('a damaged cursor is refused', async () => {
  const dashes = Buffer.from(JSON.stringify(['1', '-'.repeat(36)])).toString('base64url')
  for (const cursor of ['junk', '%00', dashes, Buffer.from('["a","b"]').toString('base64url'), Buffer.from('null').toString('base64url')]) {
    assert.equal((await client(t).get(`/api/gallery?cursor=${cursor}`)).status, 400, cursor)
  }
})

test('a family kept as another start is not public', async () => {
  const { publicId, userIds } = await seedFamily(t.pool)
  await t.pool.query('update family set other_start_of = $1', [userIds.wife])
  assert.equal((await client(t).get(`/api/families/${publicId}`)).status, 404)
  assert.deepEqual((await gallery(client(t))).cards, [])
})

test('responses carry the protective headers', async () => {
  const { publicId } = await seedFamily(t.pool)
  const page = await client(t).get(`/f/${publicId}`)
  const csp = page.headers.get('content-security-policy')!
  for (const rule of ["default-src 'self'", "img-src 'self' data: blob:", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'"]) assert.ok(csp.includes(rule), rule)
  assert.ok(!csp.includes('unsafe'))
  assert.equal(page.headers.get('x-robots-tag'), 'noindex')
  const data = await client(t).get(`/api/families/${publicId}`)
  assert.equal(data.headers.get('x-robots-tag'), 'noindex')
  assert.equal(data.headers.get('cache-control'), 'no-store')
  assert.equal((await client(t).get('/gallery')).headers.get('x-robots-tag'), null)
})

test('a new version of the page reaches people at once', async () => {
  for (const path of ['/', '/gallery', '/f/abcdefghjk']) {
    const r = await client(t).get(path)
    assert.match(r.headers.get('content-type') ?? '', /text\/html/)
    assert.equal(r.headers.get('cache-control'), 'no-cache', path)
  }
  assert.equal((await client(t).get('/assets/index-gone.js')).status, 404)
})
