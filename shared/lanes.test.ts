import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exampleFamilies } from './examples.ts'
import { BEND, laneGap, layoutLanes, placeNames, placeSteps, type Lanes } from './lanes.ts'
import type { PublicMission } from './types.ts'

const examples = exampleFamilies(en => en)
const mission = (id: string, startYear: number, years: number, over: Partial<PublicMission> = {}): PublicMission =>
  ({ ...examples[0].missions[0], id, by: 'wife', shared: false, startYear, years, ...over })
const many = Array.from({ length: 20 }, (_, i) => mission(`m${i}`, 2026 + (i % 7), 1 + ((i * 5) % 14)))
const laneOf = (l: Lanes) => Object.fromEntries(Object.entries(l).map(([id, { lane }]) => [id, lane]))

test('missions that overlap never share a lane', () => {
  for (const [start, missions] of [...examples.map(f => [f.startingYear, f.missions] as const), [2026, many] as const]) {
    const lanes = Object.values(layoutLanes(missions, start))
    for (const a of lanes) for (const b of lanes) {
      if (a !== b && a.lane === b.lane) assert.ok(a.to <= b.from || b.to <= a.from, `${a.from}-${a.to} and ${b.from}-${b.to} share lane ${a.lane}`)
    }
  }
})

test('a mission inside another’s time lies nearer the line', () => {
  assert.deepEqual(laneOf(layoutLanes([mission('long', 2026, 14), mission('short', 2027, 3)], 2026)), { short: 1, long: 2 })
})

test('one that starts when another ends shares its lane', () => {
  assert.deepEqual(laneOf(layoutLanes([mission('a', 2026, 3), mission('b', 2029, 4)], 2026)), { a: 1, b: 1 })
})

test('the wife’s are above, the husband’s below, shared ones nearest', () => {
  const l = laneOf(layoutLanes([mission('hers', 2027, 1), mission('ours', 2026, 9, { by: 'husband', shared: true }), mission('his', 2027, 1, { by: 'husband' })], 2026))
  assert.deepEqual(l, { hers: 2, ours: 1, his: -1 })
})

test('zero years and years before the start stay on the canvas', () => {
  const l = layoutLanes([mission('old', 2020, 0), mission('now', 2026, 0), mission('running', 2024, 6)], 2026)
  assert.deepEqual([l.old.from, l.old.to, l.running.from, l.running.to], [2026, 2026, 2026, 2030])
  assert.equal(new Set(Object.values(l).map(x => x.lane)).size, 3, 'nothing lies on something else')
})

test('names never lie under another branch', () => {
  for (const [start, missions] of [...examples.map(f => [f.startingYear, f.missions] as const), [2026, many] as const]) {
    const lanes = layoutLanes(missions, start)
    for (const px of [6, 20, 46, 100, 320]) {
      const names = placeNames(lanes, start, px)
      for (const [id, name] of Object.entries(names)) {
        if (!name) continue
        const own = lanes[id]
        assert.ok(name.width >= 72)
        assert.ok(name.x >= (own.from - start) * px && name.x + name.width <= (own.to - start) * px, 'on its own branch')
        for (const [other, o] of Object.entries(lanes)) {
          if (other === id || Math.sign(o.lane) !== Math.sign(own.lane) || Math.abs(o.lane) < Math.abs(own.lane)) continue
          for (const [a, b] of [[(o.from - start) * px, (o.from - start) * px + BEND], [(o.to - start) * px - BEND, (o.to - start) * px]]) {
            if (o.to > o.from) assert.ok(name.x + name.width <= Math.max(a, (o.from - start) * px) || name.x >= Math.min(b, (o.to - start) * px), `${id} at ${px} is crossed by ${other}`)
          }
        }
      }
    }
  }
})

test('a name takes the widest free stretch, and none when there is too little room', () => {
  const lanes = layoutLanes([mission('inner', 2026, 10), mission('outer', 2028, 12)], 2026)
  const at = placeNames(lanes, 2026, 100).inner!
  assert.deepEqual([at.x, at.x + at.width], [200 + BEND, 1000 - BEND])
  assert.equal(placeNames(lanes, 2026, 10).inner, null)
})

test('lanes move closer before they need more room', () => {
  assert.equal(laneGap(2, 500), 72)
  assert.ok(laneGap(4, 500) < 72 && laneGap(4, 500) > 46)
  assert.equal(laneGap(12, 500), 46)
})

test('a milestone’s name lies beside it where there is room', () => {
  // Free from 100 to 300; the mission's name takes what is before.
  const at = (beads: [number, number][]) => placeSteps([[100, 300]], beads.map(([x, width]) => ({ x, width })))
  assert.deepEqual(at([[110, 60], [200, 60]]), ['right', 'right'])
  assert.deepEqual(at([[90, 60], [200, 60]]), [null, 'right'], 'not under the mission’s name')
  assert.deepEqual(at([[290, 80]]), ['left'], 'at the end it turns to the other side')
  assert.deepEqual(at([[110, 100], [290, 80]]), ['right', 'left'])
  assert.deepEqual(at([[110, 120], [290, 80]]), ['right', null], 'not over the one before')
  assert.deepEqual(at([[110, 100], [200, 60]]), [null, 'right'], 'not over the next one')
})

test('a mission leaves the line in its month', () => {
  const { a } = layoutLanes([mission('a', 2027, 3, { startMonth: 7 })], 2026)
  assert.deepEqual([a.from, a.to], [2027.5, 2030.5])
})
