import type { MemberFamily, Review, WrittenMission } from './types.ts'

export type StepId = 'family' | 'vision' | 'missions' | 'ready' | 'compare' | 'review' | 'plan'
export type Step = { id: StepId; state: 'done' | 'open' | 'locked' }
type StepFacts = {
  values: unknown[]; visionDraft: Pick<MemberFamily['visionDraft'], 'statement' | 'skipped'>; written: { mine: Pick<WrittenMission, 'submitted'>[] }
  review: Review
}

/** Someone's missions count as submitted when there is one, and none is still a draft. */
export const isSubmitted = (missions: Pick<WrittenMission, 'submitted'>[]) => missions.length > 0 && missions.every(m => m.submitted)

/** Whether the two of them have begun to decide together. From then on every mission belongs to both. */
export const begun = (f: { review: Review }) => f.review.state !== 'before'

/** Which guided steps are finished, open or still closed. A joined member always has a name, so a value is enough. */
export function stepStates(f: StepFacts): Step[] {
  const ready = f.values.length > 0, sent = isSubmitted(f.written.mine), { state, changed } = f.review, together = begun(f)
  return [
    { id: 'family', state: ready ? 'done' : 'open' },
    { id: 'vision', state: !ready ? 'locked' : f.visionDraft.statement.trim() || f.visionDraft.skipped ? 'done' : 'open' },
    { id: 'missions', state: !ready ? 'locked' : sent ? 'done' : 'open' },
    { id: 'ready', state: together ? 'done' : ready && sent ? 'open' : 'locked' },
    { id: 'compare', state: together ? 'done' : 'locked' },
    { id: 'review', state: !together ? 'locked' : state === 'open' ? 'open' : 'done' },
    { id: 'plan', state: !together || state === 'open' ? 'locked' : changed ? 'open' : 'done' },
  ]
}
