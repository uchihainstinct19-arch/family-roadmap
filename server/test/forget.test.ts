import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { client, testApp, type TestApp } from './helpers.ts'

let t: TestApp
before(async () => { t = await testApp() })
after(() => t?.close())
beforeEach(() => t.pool.query('delete from family; delete from "user"; delete from verification'))

/** Every row of every table as text, to look for what should be gone. */
async function everything() {
  const { rows } = await t.pool.query(`select table_name from information_schema.tables where table_schema = 'public'`)
  return (await Promise.all(rows.map(async r => `${r.table_name}: ${JSON.stringify((await t.pool.query(`select * from "${r.table_name}"`)).rows)}`))).join('\n')
}
const mission = async (c: ReturnType<typeof client>, title: string) => {
  const { id } = await (await c.post('/api/missions')).json() as any
  assert.ok((await c.patch(`/api/missions/${id}`, { title })).ok)
  return id as string
}

test('only whoever is signed in can delete, and only from this site', async () => {
  assert.equal((await client(t).del('/api/me')).status, 401)
  const c = client(t)
  await c.startFamily('Ana', 'wife')
  assert.equal((await client(t, 'https://evil.example').del('/api/me')).status, 403)
  assert.ok(await c.me())
})

test('someone alone takes the whole family along', async () => {
  const c = client(t)
  await c.startFamily('Anastasia', 'wife')
  await c.post('/api/family/values', { name: 'Music' })
  await mission(c, 'Learn the cello')
  await c.signInWithCode('anastasia@example.com')
  await c.requestCode('anastasia@example.com')
  assert.equal((await c.del('/api/me')).status, 204)
  assert.equal(await c.me(), null)
  assert.doesNotMatch(await everything(), /anastasia|cello|Music/i)
  assert.equal((await t.pool.query('select 1 from family')).rowCount, 0)
})

test('someone without a family can delete too', async () => {
  const c = client(t)
  await c.anonymous()
  await mission(c, 'Learn the cello')
  assert.equal((await c.del('/api/me')).status, 204)
  assert.equal((await t.pool.query('select 1 from "user" union all select 1 from mission')).rowCount, 0)
})

test('a partner keeps the family, their own missions and those of both, and nothing else of the one who left', async () => {
  const ana = client(t), ben = client(t)
  await ana.startFamily('Anastasia', 'wife')
  await ana.post('/api/family/values', { name: 'Music' })
  const { invitation, id } = (await ana.me()).family
  await ben.anonymous()
  await ben.post(`/api/invitations/${invitation.url.split('/join/')[1]}/accept`, { name: 'Ben', role: 'husband' })
  await mission(ana, 'Learn the cello')
  const both = await mission(ana, 'See Japan')
  await mission(ben, 'Run a marathon')
  await t.pool.query('update mission set shared = true where id = $1', [both])
  await t.pool.query(`
    insert into note (family_id, author_id, author_name, author_role, text) select family_id, user_id, name, role, 'Note by ' || name from family_member;
    insert into family_vision (family_id, statement, agreed_by_wife, agreed_by_husband) select id, 'Together', true, true from family;
    insert into roadmap_version (family_id, number, confirmed_by_wife, confirmed_by_husband, snapshot) select id, 1, true, true, '[{"title":"Learn the cello"}]' from family;
    insert into activity (family_id, actor_name, actor_role, type) select family_id, name, role, 'finished' from family_member;
    insert into notification (user_id, family_id, type, params) select user_id, family_id, 'published', '{"name":"Anastasia","number":1}' from family_member where role = 'husband'`)
  const { rows: [{ family_id: space }] } = await t.pool.query('select family_id from family_member limit 1')
  let told = 0
  t.hub.add(space, { send: () => { told++ }, close() {} })

  assert.equal((await ana.del('/api/me')).status, 204)
  assert.equal(await ana.me(), null)
  assert.ok(told >= 1)
  const { family, notices } = await ben.me()
  assert.equal(family.id, id)
  assert.deepEqual([family.members.wife, family.members.husband.name, family.listed, family.version], [null, 'Ben', false, null])
  assert.deepEqual(notices.map((n: any) => [n.type, n.params]), [['left', {}]])
  assert.deepEqual((await t.pool.query('select title from mission order by title')).rows.map(m => m.title), ['Run a marathon', 'See Japan'])
  assert.deepEqual((await t.pool.query('select text from note')).rows, [{ text: 'Note by Ben' }])
  assert.doesNotMatch(await everything(), /anastasia|cello/i)

  // The other one can go as well, and then nothing is left.
  assert.equal((await ben.del('/api/me')).status, 204)
  assert.equal((await t.pool.query('select 1 from family union all select 1 from "user" union all select 1 from mission')).rowCount, 0)
})

test('both leaving at the same moment leaves nothing behind', async () => {
  const ana = client(t), ben = client(t)
  await ana.startFamily('Ana', 'wife')
  await ben.anonymous()
  await ben.post(`/api/invitations/${(await ana.me()).family.invitation.url.split('/join/')[1]}/accept`, { name: 'Ben', role: 'husband' })
  assert.deepEqual((await Promise.all([ana.del('/api/me'), ben.del('/api/me')])).map(r => r.status), [204, 204])
  assert.equal((await t.pool.query('select 1 from family union all select 1 from "user"')).rowCount, 0)
})

// The FAQ promises that nothing is shared or sold. Another address here means that the promise has to be looked at again.
test('the app talks to nobody but the service that sends login codes', () => {
  const root = new URL('../../', import.meta.url), found = new Set<string>()
  for (const dir of ['server', 'client', 'shared']) {
    for (const file of readdirSync(new URL(dir, root), { recursive: true, encoding: 'utf8' })) {
      if (!/\.(tsx?|css|html|js|sql)$/.test(file) || /^(dist|test)\//.test(file)) continue
      for (const [, host] of readFileSync(new URL(`${dir}/${file}`, root), 'utf8').matchAll(/(?:https?|wss?):\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) found.add(host)
    }
  }
  assert.deepEqual([...found].filter(h => !h.endsWith('example.com')), ['api.resend.com'])
})
