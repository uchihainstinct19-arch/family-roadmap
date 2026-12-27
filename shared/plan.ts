import type { WrittenMission } from './types.ts'
import { endYear } from './years.ts'

export type PlannedMission = Pick<WrittenMission, 'id' | 'title' | 'startYear' | 'years' | 'can' | 'milestones' | 'planned' | 'dependsOn'>
export type PlanWarning =
  | { kind: 'busy' | 'finishing'; years: number[]; count: number }
  | { kind: 'late' | 'hard' | 'unplaced'; missions: PlannedMission[] }
  | { kind: 'early'; mission: PlannedMission; after: PlannedMission }

/** How many missions of the plan are under way in each year, both ends included. */
export const loadByYear = (missions: PlannedMission[], from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => missions.filter(m => m.planned && m.startYear <= from + i && endYear(m) >= from + i).length)

/** Things to look at again. None of them stops anyone. */
export function planWarnings(all: PlannedMission[]): PlanWarning[] {
  const missions = all.filter(m => m.planned), unplaced = all.filter(m => !m.planned)
  const from = Math.min(...missions.map(m => m.startYear)), to = Math.max(...missions.map(endYear))
  const years = missions.length ? Array.from({ length: to - from + 1 }, (_, i) => from + i) : []
  const load = missions.length ? loadByYear(missions, from, to) : [], ends = years.map(y => missions.filter(m => endYear(m) === y).length)
  const over = (kind: 'busy' | 'finishing', counts: number[], limit: number): PlanWarning[] =>
    counts.some(n => n >= limit) ? [{ kind, years: years.filter((_, i) => counts[i] >= limit), count: Math.max(...counts) }] : []
  const those = (kind: 'late' | 'hard' | 'unplaced', found: PlannedMission[]): PlanWarning[] => (found.length ? [{ kind, missions: found }] : [])
  return [
    ...over('busy', load, 5), ...over('finishing', ends, 3),
    ...those('late', missions.filter(m => m.milestones.some(s => s.after > m.years))),
    ...those('hard', missions.filter(m => m.can <= 3 && m.years <= 1)),
    ...missions.flatMap((mission): PlanWarning[] => { const after = all.find(m => m.id === mission.dependsOn); return after && endYear(after) > mission.startYear ? [{ kind: 'early', mission, after }] : [] }),
    ...those('unplaced', unplaced),
  ]
}
