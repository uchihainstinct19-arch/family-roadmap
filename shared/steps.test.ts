import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stepStates } from './steps.ts'

const states = (values: number, vision: { statement?: string; skipped?: boolean } = {}) =>
  Object.fromEntries(stepStates({ values: Array(values), visionDraft: { statement: '', skipped: false, ...vision } }).map(s => [s.id, s.state]))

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

test('steps from missions on are locked for now', () => {
  const s = states(3, { statement: 'Together' })
  assert.deepEqual(Object.keys(s), ['family', 'vision', 'missions', 'ready', 'compare', 'review', 'plan'])
  for (const id of ['missions', 'ready', 'compare', 'review', 'plan']) assert.equal(s[id], 'locked', id)
})
