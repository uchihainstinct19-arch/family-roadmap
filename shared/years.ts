import type { PublicMission, T } from './types.ts'

export const endYear = (m: Pick<PublicMission, 'startYear' | 'years'>) => m.startYear + Math.max(0, m.years)
export const milestoneYear = (m: Pick<PublicMission, 'startYear'>, s: { after: number }) => m.startYear + Math.max(0, s.after)

/** How long a mission may take. Shown everywhere instead of a target year. */
export const duration = (n: number, t: T) =>
  n <= 0 ? t('under a year', 'kurang dari setahun') : t(`≈ ${n} ${n === 1 ? 'year' : 'years'}`, `± ${n} tahun`)
export const durationShort = (n: number, t: T) =>
  n <= 0 ? t('< 1 yr', '< 1 thn') : t(`${n} yr${n === 1 ? '' : 's'}`, `${n} thn`)

export function progress(m: Pick<PublicMission, 'status' | 'milestones'>): number {
  if (!m.milestones.length) return m.status === 'done' ? 1 : 0
  return m.milestones.filter(s => s.done).length / m.milestones.length
}
