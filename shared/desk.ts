import { stepStates, type StepId } from './steps.ts'
import type { MemberFamily, PublicFamily, PublicMilestone, PublicMission, Role, WrittenMission } from './types.ts'
import { otherRole } from './names.ts'
import { milestoneYear } from './years.ts'

/** A mission as its author wrote it, in the shape of a published one. */
export const asPublic = (by: Role) => ({ importance: _, submitted: _1, position: _2, movedBy: _3, planned: _4, dependsOn: _5, ...m }: WrittenMission): PublicMission => ({ ...m, by })

/**
 * What a member's own canvas draws: the published roadmap, or until there is one, the missions this member can already
 * read. `own` holds the missions nobody else can see yet. Only for the member's own pages, never for the public one.
 */
export function deskFamily(f: MemberFamily): { family: PublicFamily; draft: boolean; own: Set<string> } {
  if (f.version) return { family: f, draft: false, own: new Set() }
  const { mine, partner } = f.written
  return {
    family: { ...f, missions: [...mine.map(asPublic(f.role)), ...(partner ?? []).map(asPublic(otherRole(f.role)))] },
    draft: true,
    own: new Set(mine.filter(m => !m.submitted).map(m => m.id)),
  }
}

/** Each one's missions as they are written now. */
export const writtenBy = ({ role, written: { mine, partner } }: Pick<MemberFamily, 'role' | 'written'>): Record<Role, WrittenMission[]> =>
  role === 'wife' ? { wife: mine, husband: partner ?? [] } : { wife: partner ?? [], husband: mine }

export type BoardMission = WrittenMission & { by: Role }
/** The missions of both in the order they decided on. */
export const boardOf = (f: Pick<MemberFamily, 'role' | 'written'>): BoardMission[] =>
  (['wife', 'husband'] as const).flatMap(by => writtenBy(f)[by].map(m => ({ ...m, by }))).sort((a, b) => a.position - b.position)

/** What this member can do next: the invitation still to send, and the next open step, with a vision still unwritten after it. */
export function waitingFor(f: MemberFamily): ('invite' | StepId)[] {
  const alone = !f.members[otherRole(f.role)] && f.invitation?.status !== 'pending'
  const open = stepStates(f).filter(s => s.state === 'open').map(s => s.id)
  // The vision is optional: once one's own missions are submitted, it no longer stands before what the two do together.
  const next = open[0] === 'vision' && open.length > 1 && open[1] !== 'missions' ? [open[1], open[0]] : open.slice(0, 1)
  return [...(alone ? ['invite' as const] : []), ...next]
}

/** The next three milestones from this year on. */
export const comingUp = (f: Pick<PublicFamily, 'missions'>, year: number): { mission: PublicMission; milestone: PublicMilestone; year: number }[] =>
  f.missions
    .flatMap(mission => mission.milestones.filter(s => !s.done).map(milestone => ({ mission, milestone, year: milestoneYear(mission, milestone) })))
    .filter(c => c.year >= year)
    .sort((a, b) => a.year - b.year)
    .slice(0, 3)
