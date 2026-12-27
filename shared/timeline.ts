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
export const MAX_PX_PER_YEAR = 320
/** From the top of the timeline down to its line. */
const LINE = 96
const GAP = 12
/** Caption sizes far out, midway and close up. */
const DETAIL = [
  { min: 78, max: 128, rows: 3, rowHeight: 62, captionHeight: 56 },
  { min: 104, max: 156, rows: 2, rowHeight: 92, captionHeight: 78 },
  { min: 128, max: 190, rows: 2, rowHeight: 112, captionHeight: 92 },
]

/** Room kept after the last year. */
const TAIL = 40

/** The zoom at which every year and every caption fits in this many pixels. */
export const fitZoom = (d: TimelineData, visible: number) =>
  Math.max(1, Math.min((visible - PAD - TAIL) / (d.end - d.start), (visible - PAD - DETAIL[0].min) / Math.max(1, d.years.at(-1)! - d.start)))

/** row is -1 where the caption is hidden; its dot still opens the year. */
export type CaptionLayout = { detail: 0 | 1 | 2; row: Record<number, number>; width: Record<number, number>; height: number }

/**
 * Captions hang left-aligned from their dots. Working right to left, a caption is narrowed to end before the next
 * one, and only when that leaves too little room does it drop a row, so no stem ever crosses a caption.
 */
export function layoutCaptions(d: TimelineData, pxPerYear: number): CaptionLayout {
  const detail = pxPerYear >= 140 ? 2 : pxPerYear >= 64 ? 1 : 0
  const size = DETAIL[detail]
  const row: Record<number, number> = {}, width: Record<number, number> = {}
  const placed: { x: number; row: number }[] = []
  for (const year of d.years.toReversed()) {
    const x = (year - d.start) * pxPerYear
    row[year] = -1
    width[year] = size.max
    if (detail < 2 && d.items[year].every(i => i.type === 'milestone')) continue
    const r = 1 + Math.max(-1, ...placed.filter(p => p.x - x < size.min + GAP).map(p => p.row))
    if (r > size.rows) continue
    const next = Math.min(...placed.filter(p => p.row >= r).map(p => p.x))
    row[year] = r
    width[year] = Math.max(size.min, Math.floor(Math.min(size.max, next - x - GAP, (d.end - year) * pxPerYear + TAIL)))
    placed.push({ x, row: r })
  }
  const deepest = Math.max(0, ...Object.values(row))
  return { detail, row, width, height: Math.max(290, LINE + 80 + deepest * size.rowHeight + size.captionHeight) }
}
