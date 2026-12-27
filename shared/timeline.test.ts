import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exampleFamilies } from './examples.ts'
import { axisMonths, axisYears, buildTimeline, fitZoom, PAD } from './timeline.ts'
import type { PublicFamily, PublicMission } from './types.ts'
import { monthAt } from './years.ts'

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

test('an empty family still has a journey', () => {
  const d = buildTimeline(family([]))
  assert.deepEqual(d.years, [2026])
  assert.equal(d.end, 2032)
  assert.deepEqual(d.items[2026], [{ type: 'start' }])
})

test('twelve missions ending in one year share one entry', () => {
  const d = buildTimeline(family(Array.from({ length: 12 }, (_, i) => mission({ id: `m${i}`, startYear: 2027, years: 3 }))))
  assert.deepEqual(d.years, [2026, 2030])
  assert.equal(d.items[2030].length, 12)
})

test('the whole journey fits', () => {
  const long = { ...examples[0], vision: { ...examples[0].vision!, horizonYear: examples[0].startingYear + 90 } }
  for (const f of [...examples, long, family([])]) {
    const d = buildTimeline(f)
    for (const visible of [286, 600, 1100, 1700]) {
      const px = fitZoom(d, visible)
      assert.ok(PAD + (d.end - d.start) * px <= visible, `${f.id} at ${visible}`)
      assert.ok(px >= 1)
    }
  }
})

test('the years written above the line keep apart', () => {
  const d = buildTimeline({ ...family([]), startingYear: 2024, vision: { ...examples[0].vision!, horizonYear: 2044 } })
  assert.deepEqual(axisYears(d, 100).slice(0, 3), [2024, 2025, 2026])
  assert.deepEqual(axisYears(d, 12), [2024, 2030, 2035, 2040, 2045])
  for (const px of [1, 5, 12, 30, 46, 100, 320]) {
    const years = axisYears(d, px)
    assert.equal(years[0], 2024)
    for (const [i, y] of years.slice(1).entries()) assert.ok((y - years[i]) * px >= 48, `${years[i]} and ${y} at ${px}`)
  }
})

test('close up, each year is split into its months', () => {
  const d = buildTimeline(family([]))
  assert.deepEqual(axisMonths(d, 250), [])
  const months = axisMonths(d, 480)
  assert.equal(months.length, (d.end - d.start) * 12)
  assert.deepEqual(months.slice(0, 2), [{ year: 2026, month: 1 }, { year: 2026, month: 2 }])
})

test('a month moves something within its year, and none leaves it at the start', () => {
  assert.equal(monthAt(2027, 7), 2027.5)
  assert.equal(monthAt(2027, null), 2027)
  assert.equal(monthAt(2027), 2027)
})
