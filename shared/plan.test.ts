import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadByYear, planWarnings } from './plan.ts'
import type { PlannedMission } from './plan.ts'

const m = (id: string, startYear: number, years: number, over: Partial<PlannedMission> = {}): PlannedMission =>
  ({ id, title: id, startYear, years, can: 6, milestones: [], planned: true, dependsOn: null, ...over })
const kinds = (all: PlannedMission[]) => planWarnings(all).map(w => w.kind)

test('a calm plan has no warnings', () => {
  assert.deepEqual(planWarnings([m('a', 2027, 3), m('b', 2028, 4)]), [])
})
test('each gentle warning', () => {
  assert.deepEqual(kinds([1, 2, 3, 4, 5].map(n => m(String(n), 2027, n))), ['busy'])
  assert.deepEqual(planWarnings([1, 2, 3].map(n => m(String(n), 2030 - n, n))), [{ kind: 'finishing', years: [2030], count: 3 }])
  assert.deepEqual(kinds([m('a', 2027, 2, { milestones: [{ id: 's', title: '', after: 3, done: false }] })]), ['late'])
  assert.deepEqual(kinds([m('a', 2027, 1, { can: 3 })]), ['hard'])
  assert.deepEqual(kinds([m('a', 2027, 4), m('b', 2029, 4, { dependsOn: 'a' })]), ['early'])
  assert.deepEqual(kinds([m('a', 2027, 4), m('b', 2031, 4, { dependsOn: 'a' })]), [])
  assert.deepEqual(kinds([m('a', 2027, 4, { planned: false })]), ['unplaced'])
})
test('how many are under way in each year', () => {
  assert.deepEqual(loadByYear([m('a', 2027, 1), m('b', 2028, 0), m('c', 2027, 5, { planned: false })], 2026, 2029), [0, 1, 2, 0])
})
