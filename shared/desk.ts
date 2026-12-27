import { stepStates, type StepId } from './steps.ts'
import type { MemberFamily, PublicFamily, PublicMilestone, PublicMission, Role, WrittenMission } from './types.ts'
import { otherRole } from './names.ts'
import { milestoneYear } from './years.ts'

const COLUMN = { must: 'must', want: 'want', can: 'could' } as const

/** A mission as its author wrote it, in the shape of a published one. */
export const asDraft = (by: Role) => ({ importance: _, submitted: __, ...m }: WrittenMission): PublicMission =>
  ({ ...m, by, shared: false, status: 'planned', column: COLUMN[m.flag] })

/**
 * What a member's own canvas draws: the published roadmap, or until there is one, the missions this member can already
 * read. `own` holds the missions nobody else can see yet. Only for the member's own pages, never for the public one.
 */
export function deskFamily(f: MemberFamily): { family: PublicFamily; draft: boolean; own: Set<string> } {
  if (f.version) return { family: f, draft: false, own: new Set() }
  const { mine, partner } = f.written
  return {
    family: { ...f, missions: [...mine.map(asDraft(f.role)), ...(partner ?? []).map(asDraft(otherRole(f.role)))] },
    draft: true,
    own: new Set(mine.filter(m => !m.submitted).map(m => m.id)),
  }
}

/** What this member can do next: the invitation still to send, and the next open step. */
export function waitingFor(f: MemberFamily): ('invite' | StepId)[] {
  const alone = !f.members[otherRole(f.role)] && f.invitation?.status !== 'pending'
  const next = stepStates(f).find(s => s.state === 'open')
  return [...(alone ? ['invite' as const] : []), ...(next ? [next.id] : [])]
}

/** The next three milestones from this year on. */
export const comingUp = (f: Pick<PublicFamily, 'missions'>, year: number): { mission: PublicMission; milestone: PublicMilestone; year: number }[] =>
  f.missions
    .flatMap(mission => mission.milestones.filter(s => !s.done).map(milestone => ({ mission, milestone, year: milestoneYear(mission, milestone) })))
    .filter(c => c.year >= year)
    .sort((a, b) => a.year - b.year)
    .slice(0, 3)
