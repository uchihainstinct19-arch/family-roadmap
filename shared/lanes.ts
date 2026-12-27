import type { PublicMission } from './types.ts'
import { endAt, endYear, startAt } from './years.ts'

/** 1 is the lane next to the line; the wife's are above it, the husband's below, as negative numbers. */
export type Lane = { lane: number; from: number; to: number }
export type Lanes = Record<string, Lane>

/** How far a branch runs, in pixels, while it leaves the main line or returns to it. */
export const BEND = 36
const NAME = 92

/** A mission of no length still takes the room of a year, so that two of them do not lie on each other. */
const overlap = (a: Lane, b: Lane) => a.from < Math.max(b.to, b.from + 1) && b.from < Math.max(a.to, a.from + 1)

/** Shared missions lie nearest the line, then the short ones, so a mission inside another's time never crosses it. */
export function layoutLanes(missions: PublicMission[], start: number): Lanes {
  const lanes: Lanes = {}
  const placed: Lane[] = []
  const length = (m: PublicMission) => endYear(m) - m.startYear
  for (const m of missions.toSorted((a, b) => Number(b.shared) - Number(a.shared) || length(a) - length(b) || a.startYear - b.startYear)) {
    const side = m.shared || m.by === 'wife' ? 1 : -1
    const from = Math.max(start, startAt(m)), own: Lane = { lane: side, from, to: Math.max(from, endAt(m)) }
    const inTheWay = placed.filter(p => Math.sign(p.lane) === side && overlap(p, own)).map(p => Math.abs(p.lane))
    own.lane = side * (1 + Math.max(0, ...inTheWay))
    placed.push(own)
    lanes[m.id] = own
  }
  return lanes
}

/** The distance between lanes, when one side has this many and the canvas is this high. */
export const laneGap = (lanes: number, height: number) => Math.round(Math.min(72, Math.max(46, height / 2 / (lanes + 0.5))))

type Stretch = [from: number, to: number]

/** The parts of a mission's lane no branch further out crosses, in pixels from the first year. */
export function stretches(lanes: Lanes, id: string, start: number, pxPerYear: number): Stretch[] {
  const x = (year: number) => (year - start) * pxPerYear
  const bend = (l: Lane) => Math.min(BEND, (x(l.to) - x(l.from)) / 2)
  const own = lanes[id], last = x(own.to) - bend(own)
  const crossings = Object.values(lanes)
    .filter(o => Math.sign(o.lane) === Math.sign(own.lane) && Math.abs(o.lane) > Math.abs(own.lane))
    .flatMap(o => [[x(o.from), x(o.from) + bend(o)], [x(o.to) - bend(o), x(o.to)]])
    .sort((a, b) => a[0] - b[0])
  const free: Stretch[] = []
  let at = x(own.from) + bend(own)
  for (const [a, b] of [...crossings, [last, last]]) {
    if (Math.min(a, last) > at) free.push([at, Math.min(a, last)])
    at = Math.max(at, b)
  }
  return free
}

/** Where each mission's name fits: the widest stretch. */
export function placeNames(lanes: Lanes, start: number, pxPerYear: number): Record<string, { x: number; width: number } | null> {
  return Object.fromEntries(Object.keys(lanes).map(id => {
    const [x, to] = stretches(lanes, id, start, pxPerYear).reduce<Stretch>((best, s) => (s[1] - s[0] > best[1] - best[0] ? s : best), [0, 0])
    return [id, to - x >= NAME ? { x, width: to - x } : null]
  }))
}

/** On which side of each milestone, in the order of their years, its name has room: in a free stretch and clear of the others. */
export function placeSteps(free: Stretch[], steps: { x: number; width: number }[]): ('right' | 'left' | null)[] {
  const fits = (from: number, to: number) => free.some(([a, b]) => from >= a && to <= b)
  let last = -Infinity
  return steps.map(({ x, width }, i) => {
    const side = x >= last && fits(x, x + width) && !(steps[i + 1]?.x < x + width) ? 'right' : x - width >= last && fits(x - width, x) ? 'left' : null
    if (side) last = side === 'right' ? x + width : x
    return side
  })
}
