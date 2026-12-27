import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exampleFamilies } from './examples.ts'
import { familyName, noticeLink, noticeText, toCard, valueName } from './names.ts'
import type { FamilyName, T } from './types.ts'
import { duration, endYear, milestoneYear, progress } from './years.ts'

const en: T = a => a
const id: T = (_, b) => b

test('durations, never target years', () => {
  assert.equal(duration(3, en), '≈ 3 years')
  assert.equal(duration(1, en), '≈ 1 year')
  assert.equal(duration(3, id), '± 3 tahun')
  assert.equal(duration(0, en), 'under a year')
  assert.equal(duration(0, id), 'kurang dari setahun')
})

test('years are counted from the start', () => {
  assert.equal(endYear({ startYear: 2027, years: 3 }), 2030)
  assert.equal(milestoneYear({ startYear: 2027 }, { after: 1 }), 2028)
})

test('progress is the share of milestones done', () => {
  const s = (done: boolean) => ({ id: '', title: '', after: 0, done })
  assert.equal(progress({ status: 'active', milestones: [s(true), s(false)] }), 0.5)
  assert.equal(progress({ status: 'done', milestones: [] }), 1)
  assert.equal(progress({ status: 'active', milestones: [] }), 0)
})

test('automatic names follow the reader', () => {
  const n: FamilyName = { auto: true, names: ['Ana', 'Ben'] }
  assert.equal(familyName(n, en), 'The Ana & Ben Family')
  assert.equal(familyName(n, id), 'Keluarga Ana & Ben')
  assert.equal(familyName({ auto: true, names: ['Ana'] }, en), 'The Ana Family')
  assert.equal(familyName({ auto: false, text: 'Us' }, id), 'Us')
})

test('preset values translate, typed ones do not', () => {
  const v = { id: '1', quadrant: null }
  assert.equal(valueName({ ...v, presetKey: 'faith', name: 'Faith' }, id), 'Iman')
  assert.equal(valueName({ ...v, presetKey: null, name: 'Humour' }, id), 'Humour')
})

test('cards show three values, count the rest, fall back to 20 years', () => {
  const f = exampleFamilies(en)[0]
  const c = toCard({ ...f, vision: null })
  assert.equal(c.values.length, 3)
  assert.equal(c.valueCount, f.values.length)
  assert.equal(c.horizonYear, f.startingYear + 20)
  assert.equal(c.missionEnds.length, f.missions.length)
})

test('card values follow the squares, important ones first', () => {
  const f = exampleFamilies(en)[0]
  const mixed = [...f.values].reverse()
  assert.ok(toCard({ ...f, values: mixed }).values.every(v => v.quadrant === 'do'))
})

test('examples keep the same ids in both languages', () => {
  const ids = (t: T) => exampleFamilies(t).flatMap(f => [f.id, ...f.missions.flatMap(m => [m.id, ...m.milestones.map(s => s.id)])])
  assert.deepEqual(ids(en), ids(id))
  assert.equal(new Set(ids(en)).size, ids(en).length)
})

test('examples are complete and point only at their own values', () => {
  const families = exampleFamilies(id)
  assert.deepEqual(families.map(f => f.id), ['example-santoso', 'example-wijaya', 'example-hartono', 'example-siregar', 'example-tan', 'example-lestari'])
  for (const f of families) {
    const known = new Set(f.values.map(v => v.id))
    for (const m of f.missions) assert.ok(m.valueIds.length && m.valueIds.every(v => known.has(v)), m.title)
  }
})

test('a notice reads well for any number', () => {
  const joined = (missions: number, values: number) => ({ type: 'joined' as const, params: { name: 'Ben', missions, values } })
  assert.equal(noticeText(joined(0, 0), en), 'Ben joined the family.')
  assert.equal(noticeText(joined(1, 0), en), 'Ben joined with 1 mission.')
  assert.equal(noticeText(joined(3, 1), en), 'Ben joined with 3 missions and 1 new value.')
  assert.equal(noticeText(joined(3, 2), id), 'Ben bergabung membawa 3 misi dan 2 nilai baru.')
})

test('a notice about missions leads to them', () => {
  const submitted = { type: 'submitted', params: { name: 'Ben', missions: 3 } } as const
  assert.equal(noticeText(submitted, en), 'Ben submitted 3 missions.')
  assert.equal(noticeText({ ...submitted, params: { name: 'Ben', missions: 1 } }, en), 'Ben submitted 1 mission.')
  assert.equal(noticeText(submitted, id), 'Ben mengirim 3 misi.')
  assert.equal(noticeLink(submitted), '/missions')
  assert.equal(noticeLink({ type: 'joined', params: { name: 'Ben', missions: 2, values: 0 } }), '/missions')
  assert.equal(noticeLink({ type: 'joined', params: { name: 'Ben', missions: 0, values: 0 } }), '/family')
  assert.equal(noticeLink({ type: 'declined', params: {} }), '/family')
})
