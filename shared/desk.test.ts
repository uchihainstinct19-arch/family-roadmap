import { test } from 'node:test'
import assert from 'node:assert/strict'
import { comingUp, deskFamily, waitingFor } from './desk.ts'
import { exampleFamilies } from './examples.ts'
import type { MemberFamily, WrittenMission } from './types.ts'

const example = exampleFamilies(en => en)[0]
const written = (id: string, submitted: boolean, over: Partial<WrittenMission> = {}): WrittenMission => ({
  id, title: id, description: '', category: 'home', flag: 'want', must: 1, want: 2, can: 3, startYear: 2027, years: 3,
  valueIds: [], outcome: '', milestones: [], importance: 3, submitted, shared: false, status: 'planned', column: 'want', position: 0, planned: false, dependsOn: null, movedBy: null, ...over,
})
const member = (over: Partial<MemberFamily>): MemberFamily => ({
  ...example, version: null, missions: [], role: 'husband', listed: true, description: '', partnerName: '', notes: {}, invitation: null,
  visionDraft: { title: '', statement: 'Ours', horizonYear: 2045, valueIds: [], skipped: false, agreed: { wife: true, husband: true }, image: null, discussion: [] },
  written: { mine: [], partner: null }, review: { state: 'before', confirmed: { wife: false, husband: false }, changed: true }, talk: {}, activity: [], ...over,
})

test('before publishing, a member’s canvas has what they can read', () => {
  const { family, draft, own } = deskFamily(member({ written: { mine: [written('mine', false, { flag: 'can', column: 'could' }), written('sent', true)], partner: [written('hers', true, { flag: 'must', column: 'must' })] } }))
  assert.equal(draft, true)
  assert.deepEqual(family.missions.map(m => [m.id, m.by, m.column, m.status, m.shared]), [
    ['mine', 'husband', 'could', 'planned', false], ['sent', 'husband', 'want', 'planned', false], ['hers', 'wife', 'must', 'planned', false],
  ])
  assert.deepEqual([...own], ['mine'])
  assert.deepEqual(deskFamily(member({ written: { mine: [], partner: null } })).family.missions, [])
})

test('after publishing, it has the published roadmap only', () => {
  const f = member({ version: example.version, missions: example.missions, written: { mine: [written('mine', false)], partner: [written('hers', true)] } })
  const { family, draft, own } = deskFamily(f)
  assert.deepEqual([family.missions, draft, own.size], [example.missions, false, 0])
})

test('what is waiting', () => {
  const alone = { members: { wife: null, husband: { name: 'Adi' } } }
  const link = (status: 'pending' | 'expired') => ({ status, url: null, expiresAt: '2027-01-01T00:00:00.000Z' })
  assert.deepEqual(waitingFor(member({ ...alone, values: [] })), ['invite', 'family'])
  assert.deepEqual(waitingFor(member({ ...alone, values: [], invitation: link('pending') })), ['family'])
  assert.deepEqual(waitingFor(member({ ...alone, invitation: link('expired') })), ['invite', 'missions'])
  assert.deepEqual(waitingFor(member({})), ['missions'])
  assert.deepEqual(waitingFor(member({ written: { mine: [written('a', true)], partner: null } })), ['ready'])
  // The vision is optional, so it never stands in the way of what the two do together.
  const visionDraft = { ...member({}).visionDraft, statement: '' }, sent = { mine: [written('a', true)], partner: [written('b', true)] }
  const review = { ...member({}).review, state: 'open' as const }
  assert.deepEqual(waitingFor(member({ visionDraft })), ['vision'])
  assert.deepEqual(waitingFor(member({ visionDraft, written: sent })), ['ready', 'vision'])
  assert.deepEqual(waitingFor(member({ visionDraft, written: sent, review })), ['review', 'vision'])
  assert.deepEqual(waitingFor(member({ visionDraft, written: sent, review: { ...review, state: 'finished', changed: false } })), ['vision'])
})

test('what comes next', () => {
  const step = (id: string, after: number, done = false) => ({ id, title: id, after, done })
  const missions = [
    { ...example.missions[0], startYear: 2026, milestones: [step('late', 9), step('past', 0), step('done', 2, true), step('second', 3)] },
    { ...example.missions[1], startYear: 2027, milestones: [step('first', 1), step('third', 4)] },
  ]
  assert.deepEqual(comingUp({ ...example, missions }, 2027).map(c => [c.milestone.id, c.year]), [['first', 2028], ['second', 2029], ['third', 2031]])
})
