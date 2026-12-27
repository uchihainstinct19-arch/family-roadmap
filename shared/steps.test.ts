import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stepStates } from './steps.ts'

const review = { state: 'before' as 'before' | 'open' | 'finished' | 'skipped', confirmed: { wife: false, husband: false }, changed: true }
const states = (values: number, vision: { statement?: string; skipped?: boolean } = {}, submitted: boolean[] = [], r: Partial<typeof review> = {}) =>
  Object.fromEntries(stepStates({
    values: Array(values), visionDraft: { statement: '', skipped: false, ...vision }, written: { mine: submitted.map(submitted => ({ submitted })) }, review: { ...review, ...r },
  }).map(s => [s.id, s.state]))

test('the vision opens with the first value', () => {
  assert.deepEqual([states(0).family, states(0).vision], ['open', 'locked'])
  assert.deepEqual([states(1).family, states(1).vision], ['done', 'open'])
})

test('a written or skipped vision is done', () => {
  assert.equal(states(1, { statement: 'Together' }).vision, 'done')
  assert.equal(states(1, { statement: '  ' }).vision, 'open')
  assert.equal(states(1, { skipped: true }).vision, 'done')
  assert.equal(states(0, { statement: 'Together' }).vision, 'locked')
})

test('missions open with the first value and are done when all are submitted', () => {
  assert.equal(states(0).missions, 'locked')
  assert.equal(states(1).missions, 'open')
  assert.equal(states(1, {}, [true, false]).missions, 'open')
  assert.equal(states(1, {}, [true, true]).missions, 'done')
  assert.equal(states(0, {}, [true]).missions, 'locked')
})

test('readiness opens with one’s own submission, the rest with the review', () => {
  const after = (r: Partial<typeof review> = {}, submitted = [true]) => { const s = states(3, {}, submitted, r); return ['ready', 'compare', 'review', 'plan'].map(id => s[id]) }
  assert.deepEqual(Object.keys(states(1)), ['family', 'vision', 'missions', 'ready', 'compare', 'review', 'plan'])
  assert.deepEqual(after({}, [false]), ['locked', 'locked', 'locked', 'locked'])
  assert.deepEqual(after(), ['open', 'locked', 'locked', 'locked'])
  assert.deepEqual(after({ state: 'open' }), ['done', 'done', 'open', 'locked'])
  for (const state of ['finished', 'skipped'] as const) assert.deepEqual(after({ state }), ['done', 'done', 'done', 'open'])
  assert.deepEqual(after({ state: 'finished', changed: false }), ['done', 'done', 'done', 'done'])
})
