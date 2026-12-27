import type { PublicFamily, PublicMilestone, PublicMission } from './types.ts'
import { endYear, milestoneYear } from './years.ts'

export type TimelineItem =
  | { type: 'start' }
  | { type: 'vision' }
  | { type: 'mission'; mission: PublicMission }
  | { type: 'milestone'; mission: PublicMission; milestone: PublicMilestone }
export type TimelineData = {
  start: number; end: number; years: number[]
  /** Missions, the vision and the start come before milestones. */
  items: Record<number, TimelineItem[]>
  /** How many missions are under way in each year. */
  load: { year: number; count: number }[]
}

export function buildTimeline(f: PublicFamily): TimelineData {
  const start = f.startingYear
  const items: Record<number, TimelineItem[]> = {}
  const add = (year: number, item: TimelineItem) => (items[Math.max(start, year)] ??= []).push(item)
  add(start, { type: 'start' })
  for (const mission of f.missions) add(endYear(mission), { type: 'mission', mission })
  if (f.vision) add(f.vision.horizonYear, { type: 'vision' })
  for (const mission of f.missions) for (const milestone of mission.milestones) add(milestoneYear(mission, milestone), { type: 'milestone', mission, milestone })

  const years = Object.keys(items).map(Number).sort((a, b) => a - b)
  const end = Math.max(start + 6, years.at(-1)! + 2)
  const load = Array.from({ length: end - start }, (_, i) => {
    const year = start + i
    return { year, count: f.missions.filter(m => m.startYear <= year && endYear(m) >= year).length }
  })
  return { start, end, years, items, load }
}

/** Pixels before the first year. */
export const PAD = 56
/** Close enough to give every month room. */
export const MAX_PX_PER_YEAR = 1080
export const MONTHS_FROM = 260
/** Room kept after the last year. */
const TAIL = 40

/** The zoom at which every year fits in this many pixels. */
export const fitZoom = (d: TimelineData, visible: number) => Math.max(1, (visible - PAD - TAIL) / (d.end - d.start))

/** The years written above the line: all of them close up, round ones further out. The first is always there. */
export function axisYears(d: TimelineData, pxPerYear: number): number[] {
  const step = [1, 2, 5, 10, 20, 50].find(n => n * pxPerYear >= 52) ?? 100
  const round = Array.from({ length: d.end - d.start }, (_, i) => d.start + 1 + i).filter(y => y % step === 0 && (y - d.start) * pxPerYear >= 48)
  return [d.start, ...round]
}

/** The months written above the line, once there is room for their names. */
export const axisMonths = (d: TimelineData, pxPerYear: number): { year: number; month: number }[] =>
  pxPerYear < MONTHS_FROM ? [] : Array.from({ length: (d.end - d.start) * 12 }, (_, i) => ({ year: d.start + Math.floor(i / 12), month: (i % 12) + 1 }))
