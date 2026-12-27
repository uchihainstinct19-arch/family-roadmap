import type { PublicMission, T } from './types.ts'

export const endYear = (m: Pick<PublicMission, 'startYear' | 'years'>) => m.startYear + Math.max(0, m.years)
export const milestoneYear = (m: Pick<PublicMission, 'startYear'>, s: { after: number }) => m.startYear + Math.max(0, s.after)

/** A month as a place within its year: July 2027 is 2027.5. Without a month it is where the year begins. */
export const monthAt = (year: number, month?: number | null) => year + ((month ?? 1) - 1) / 12
export const startAt = (m: Pick<PublicMission, 'startYear' | 'startMonth'>) => monthAt(m.startYear, m.startMonth)
export const endAt = (m: Pick<PublicMission, 'startYear' | 'startMonth' | 'years'>) => startAt(m) + Math.max(0, m.years)
export const milestoneAt = (m: Pick<PublicMission, 'startYear'>, s: { after: number; month?: number | null }) => monthAt(milestoneYear(m, s), s.month)
export const monthName = (month: number, t: T) => t('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec', 'Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des').split(' ')[month - 1]
/** “2027”, or “Apr 2027” where the month is known. */
export const yearAndMonth = (year: number, month: number | null | undefined, t: T) => (month ? `${monthName(month, t)} ${year}` : String(year))

/** How long a mission may take. Shown everywhere instead of a target year. */
export const duration = (n: number, t: T) =>
  n <= 0 ? t('under a year', 'kurang dari setahun') : t(`≈ ${n} ${n === 1 ? 'year' : 'years'}`, `± ${n} tahun`)
export const durationShort = (n: number, t: T) =>
  n <= 0 ? t('< 1 yr', '< 1 thn') : t(`${n} yr${n === 1 ? '' : 's'}`, `${n} thn`)

export function progress(m: Pick<PublicMission, 'status' | 'milestones'>): number {
  if (!m.milestones.length) return m.status === 'done' ? 1 : 0
  return m.milestones.filter(s => s.done).length / m.milestones.length
}
