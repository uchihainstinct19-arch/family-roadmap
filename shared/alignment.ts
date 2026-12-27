import type { PublicValue, WrittenMission } from './types.ts'
import { endYear } from './years.ts'

const WEIGHTS = { vision: 30, values: 20, importance: 20, feasibility: 15, time: 15 }
export type Factor = keyof typeof WEIGHTS
export type AlignmentFacts = {
  values: Pick<PublicValue, 'id' | 'quadrant'>[]
  /** Null when none is written: then it does not count, and the other factors weigh more. */
  vision: { valueIds: string[] } | null
  horizonYear: number | null
}
/** Each part is from 0 to 1, the total from 0 to 100. */
export type Alignment = { parts: { factor: Factor; part: number }[]; total: number; level: 1 | 2 | 3 }

/** How well a mission fits what the family wants. */
export function alignment(m: Pick<WrittenMission, 'valueIds' | 'importance' | 'can' | 'startYear' | 'years'>, { values, vision, horizonYear }: AlignmentFacts): Alignment {
  const served = values.filter(v => m.valueIds.includes(v.id))
  const named = served.filter(v => vision?.valueIds.includes(v.id)).length
  const part: Record<Factor, number> = {
    vision: named ? Math.min(1, 0.6 + 0.2 * named) : served.length ? 0.45 : 0.2,
    values: Math.min(1, served.reduce((sum, v) => sum + (v.quadrant === 'do' || v.quadrant === 'plan' ? 1 : 0.6), 0) / 2),
    importance: m.importance / 5,
    feasibility: m.can / 10,
    time: horizonYear === null || endYear(m) <= horizonYear ? 1 : 0.55,
  }
  const factors = (Object.keys(WEIGHTS) as Factor[]).filter(f => f !== 'vision' || vision)
  const sum = (of: (f: Factor) => number) => factors.reduce((s, f) => s + of(f), 0)
  const total = Math.round(100 * sum(f => part[f] * WEIGHTS[f]) / sum(f => WEIGHTS[f]))
  return { parts: factors.map(factor => ({ factor, part: part[factor] })), total, level: total >= 75 ? 3 : total >= 55 ? 2 : 1 }
}
