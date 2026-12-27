import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareValues, dimensions, insights, pairUp } from './compare.ts'
import type { WrittenMission } from './types.ts'

const m = (id: string, over: Partial<WrittenMission> = {}): WrittenMission => ({
  id, title: id, description: '', category: 'home', flag: 'want', must: 4, want: 6, can: 5, startYear: 2027, years: 3, valueIds: [], outcome: '', milestones: [],
  importance: 3, submitted: true, shared: false, status: 'planned', column: 'want', position: 0, planned: false, dependsOn: null, movedBy: null, ...over,
})
const values = ['faith', 'love', 'health'].map(id => ({ id, presetKey: id, name: id, quadrant: 'do' as const }))
const facts = { values, vision: null, horizonYear: 2046 }

test('each mission faces at most one other, the closest first', () => {
  const hers = [m('a', { category: 'home' }), m('b', { category: 'travel', valueIds: ['love'] })]
  const his = [m('x', { category: 'home', valueIds: ['love'] }), m('y', { category: 'home' }), m('z', { category: 'career' })]
  const { pairs, alone } = pairUp(hers, his)
  assert.deepEqual(pairs.map(p => [p.hers.id, p.his.id, p.link]), [['a', 'y', { category: 'home' }], ['b', 'x', { value: 'love' }]])
  assert.deepEqual([alone.wife.map(x => x.id), alone.husband.map(x => x.id)], [[], ['z']])
})

test('six measures from 0 to 100, also for nobody', () => {
  const six = dimensions([m('a', { must: 10, want: 0, can: 5, importance: 5, years: 20 })], facts)
  assert.deepEqual(six.map(d => d.key), ['alignment', 'personal', 'must', 'want', 'can', 'impact'])
  assert.deepEqual(six.slice(1).map(d => d.value), [100, 100, 0, 50, 100])
  assert.ok(dimensions([], facts).every(d => d.value === 0))
})

test('values both serve, only she, only he', () => {
  assert.deepEqual(compareValues([m('a', { valueIds: ['faith', 'love'] })], [m('x', { valueIds: ['love', 'health'] })]), { both: ['love'], wife: ['faith'], husband: ['health'] })
})

test('insights name what is shared, and never call a difference bad', () => {
  const en = (a: string) => a
  const all = insights({
    hers: [m('Our home', { category: 'home', flag: 'must', valueIds: ['faith'] })], his: [m('A house', { category: 'home', flag: 'can', valueIds: ['faith'] }), m('Bakery', { category: 'career', flag: 'must' })],
    values, names: { wife: 'Ana', husband: 'Ben' },
  }, en)
  const kinds = all.map(i => i.kind)
  for (const k of ['strong', 'ambition', 'different', 'conflict', 'opportunity'] as const) assert.ok(kinds.includes(k), k)
  for (const i of all) assert.doesNotMatch(i.title + i.text, /wrong|bad|problem|fail/i)
  assert.deepEqual(insights({ hers: [], his: [], values: [], names: { wife: 'Ana', husband: 'Ben' } }, en), [])
})
