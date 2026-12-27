import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alignment, type Alignment, type AlignmentFacts, type Factor } from './alignment.ts'

const facts: AlignmentFacts = {
  values: [{ id: 'a', quadrant: 'do' }, { id: 'b', quadrant: 'plan' }, { id: 'c', quadrant: 'share' }, { id: 'd', quadrant: null }],
  vision: { valueIds: ['a', 'b'] }, horizonYear: 2047,
}
const m = { valueIds: ['a', 'b'], importance: 5, can: 10, startYear: 2027, years: 3 }
const middle = { ...m, valueIds: ['a'], importance: 4, can: 5 }
const score = (a: Alignment) => [a.total, a.level]
const part = (a: Alignment, f: Factor) => a.parts.find(p => p.factor === f)?.part
const near = (actual: number | undefined, expected: number) => assert.ok(Math.abs(actual! - expected) < 1e-9, `${actual} is not ${expected}`)

test('a mission that meets everything is strong', () => assert.deepEqual(score(alignment(m, facts)), [100, 3]))

test('a mission that meets little is loose', () =>
  assert.deepEqual(score(alignment({ valueIds: [], importance: 1, can: 0, startYear: 2045, years: 10 }, facts)), [18, 1]))

test('in between it is good', () => assert.deepEqual(score(alignment(middle, { ...facts, vision: { valueIds: [] } })), [62, 2]))

test('values in the important squares count in full, the others less', () => {
  const values = (...valueIds: string[]) => part(alignment({ ...m, valueIds }, facts), 'values')
  near(values('a'), 0.5)
  near(values('b'), 0.5)
  near(values('c'), 0.3)
  near(values('d'), 0.3)
  near(values('a', 'b', 'c'), 1)
})

test('each value the vision names brings a mission closer to it', () => {
  const vision = (...valueIds: string[]) => part(alignment({ ...m, valueIds }, facts), 'vision')
  near(vision(), 0.2)
  near(vision('c'), 0.45)
  near(vision('a'), 0.8)
  near(vision('a', 'b'), 1)
})

test('a skipped vision is left out and the rest is weighted again', () => {
  const none = { ...facts, vision: null }
  assert.deepEqual(score(alignment(middle, none)), [69, 2])
  assert.deepEqual(score(alignment(m, none)), [100, 3])
  assert.deepEqual(alignment(m, none).parts.map(p => p.factor), ['values', 'importance', 'feasibility', 'time'])
})

test('a value the family removed no longer counts', () =>
  assert.deepEqual(alignment({ ...m, valueIds: ['gone'] }, facts), alignment({ ...m, valueIds: [] }, facts)))

test('ending in the horizon year is in time, one year later is not', () => {
  near(part(alignment({ ...m, years: 20 }, facts), 'time'), 1)
  near(part(alignment({ ...m, years: 21 }, facts), 'time'), 0.55)
  near(part(alignment({ ...m, years: 21 }, { ...facts, horizonYear: null }), 'time'), 1)
})
