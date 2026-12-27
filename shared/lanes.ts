import type { PublicMission } from './types.ts'
import { endYear } from './years.ts'

/** 1 is the lane next to the line; the wife's are above it, the husband's below, as negative numbers. */
export type Lane = { lane: number; from: number; to: number }
export type Lanes = Record<string, Lane>

/** How far a branch runs, in pixels, while it leaves the main line or returns to it. */
export const BEND = 44
const NAME = 72

/** A mission of no length still takes the room of a year, so that two of them do not lie on each other. */
const overlap = (a: Lane, b: Lane) => a.from < Math.max(b.to, b.from + 1) && b.from < Math.max(a.to, a.from + 1)

/** Shared missions lie nearest the line, then the short ones, so a mission inside another's time never crosses it. */
export function layoutLanes(missions: PublicMission[], start: number): Lanes {
  const lanes: Lanes = {}
  const placed: Lane[] = []
  const length = (m: PublicMission) => endYear(m) - m.startYear
  for (const m of missions.toSorted((a, b) => Number(b.shared) - Number(a.shared) || length(a) - length(b) || a.startYear - b.startYear)) {
    const side = m.shared || m.by === 'wife' ? 1 : -1
    const from = Math.max(start, m.startYear), own: Lane = { lane: side, from, to: Math.max(from, endYear(m)) }
    const inTheWay = placed.filter(p => Math.sign(p.lane) === side && overlap(p, own)).map(p => Math.abs(p.lane))
    own.lane = side * (1 + Math.max(0, ...inTheWay))
    placed.push(own)
    lanes[m.id] = own
  }
  return lanes
}

/** The distance between lanes, when one side has this many and the canvas is this high. */
export const laneGap = (lanes: number, height: number) => Math.round(Math.min(58, Math.max(34, height / 2 / (lanes + 0.5))))

/** Where each mission's name fits, in pixels from the first year: the widest stretch no branch further out crosses. */
export function placeNames(lanes: Lanes, start: number, pxPerYear: number): Record<string, { x: number; width: number } | null> {
  const x = (year: number) => (year - start) * pxPerYear
  const bend = (l: Lane) => Math.min(BEND, (x(l.to) - x(l.from)) / 2)
  const names: Record<string, { x: number; width: number } | null> = {}
  for (const [id, own] of Object.entries(lanes)) {
    const crossings = Object.values(lanes)
      .filter(o => Math.sign(o.lane) === Math.sign(own.lane) && Math.abs(o.lane) > Math.abs(own.lane))
      .flatMap(o => [[x(o.from), x(o.from) + bend(o)], [x(o.to) - bend(o), x(o.to)]])
      .sort((a, b) => a[0] - b[0])
    const last = x(own.to) - bend(own)
    let at = x(own.from) + bend(own), best = { x: at, width: 0 }
    for (const [a, b] of [...crossings, [last, last]]) {
      const width = Math.min(a, last) - at
      if (width > best.width) best = { x: at, width }
      at = Math.max(at, b)
    }
    names[id] = best.width >= NAME ? best : null
  }
  return names
}
