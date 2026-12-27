import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exampleFamilies } from './examples.ts'
import { buildTimeline, fitZoom, layoutCaptions, PAD } from './timeline.ts'
import type { PublicFamily, PublicMission } from './types.ts'

const examples = exampleFamilies(en => en)
const mission = (over: Partial<PublicMission>): PublicMission => ({ ...examples[0].missions[0], milestones: [], ...over })
const family = (missions: PublicMission[]): PublicFamily => ({ ...examples[0], startingYear: 2026, vision: null, missions })

test('missions sit at their end year, milestones at theirs', () => {
  const m = mission({ startYear: 2027, years: 3, milestones: [{ id: 's', title: 'First step', after: 1, done: false }] })
  const d = buildTimeline(family([m]))
  assert.deepEqual(d.years, [2026, 2028, 2030])
  assert.deepEqual(d.items[2030], [{ type: 'mission', mission: m }])
  assert.deepEqual(d.items[2028], [{ type: 'milestone', mission: m, milestone: m.milestones[0] }])
  assert.equal(d.end, 2032)
  assert.deepEqual(d.load.filter(l => l.count).map(l => l.year), [2027, 2028, 2029, 2030])
})

test('missions and the vision come before milestones', () => {
  const step = mission({ id: 'a', startYear: 2027, years: 9, milestones: [{ id: 's', title: 'Step', after: 3, done: false }] })
  const d = buildTimeline(family([step, mission({ id: 'b', startYear: 2027, years: 3 })]))
  assert.deepEqual(d.items[2030].map(i => i.type), ['mission', 'milestone'])
})

test('nothing sits before the starting year', () => {
  const d = buildTimeline(family([mission({ startYear: 2020, years: 1 })]))
  assert.deepEqual(d.years, [2026])
})

test('captions never overlap', () => {
  for (const f of examples) {
    const d = buildTimeline(f)
    for (const px of [6, 20, 46, 64, 100, 140, 320]) {
      const { row, width } = layoutCaptions(d, px)
      const shown = d.years.filter(y => row[y] >= 0)
      for (const a of shown) for (const b of shown) {
        // b is to the right and level with a, or its stem passes through a's row
        if (b > a && row[b] >= row[a]) assert.ok((a - b) * px + width[a] <= 0, `${f.id} at ${px}: ${a} runs into ${b}`)
      }
      for (const y of shown) assert.ok(width[y] >= 78, `${f.id} at ${px}: ${y} is too narrow to read`)
    }
  }
})

test('far out, only missions have captions', () => {
  const d = buildTimeline(examples[0])
  const small = d.years.filter(y => d.items[y].every(i => i.type === 'milestone'))
  assert.ok(small.length)
  assert.ok(small.every(y => layoutCaptions(d, 46).row[y] === -1))
  assert.ok(small.some(y => layoutCaptions(d, 140).row[y] >= 0))
})

test('an empty family still has a journey', () => {
  const d = buildTimeline(family([]))
  assert.deepEqual(d.years, [2026])
  assert.equal(d.end, 2032)
  assert.deepEqual(d.items[2026], [{ type: 'start' }])
})

test('twelve missions ending in one year share one entry and one caption', () => {
  const d = buildTimeline(family(Array.from({ length: 12 }, (_, i) => mission({ id: `m${i}`, startYear: 2027, years: 3 }))))
  assert.deepEqual(d.years, [2026, 2030])
  assert.equal(d.items[2030].length, 12)
  assert.equal(Object.keys(layoutCaptions(d, 100).row).length, 2)
})

test('the whole journey fits, captions included', () => {
  const long = { ...examples[0], vision: { ...examples[0].vision!, horizonYear: examples[0].startingYear + 90 } }
  for (const f of [...examples, long, family([])]) {
    const d = buildTimeline(f)
    for (const visible of [286, 600, 1100, 1700]) {
      const px = fitZoom(d, visible), { row, width } = layoutCaptions(d, px)
      assert.ok(PAD + (d.end - d.start) * px <= visible, `${f.id} at ${visible}`)
      for (const y of d.years) if (row[y] >= 0) assert.ok(PAD + (y - d.start) * px + width[y] <= visible, `${f.id} at ${visible}: ${y}`)
    }
  }
})
