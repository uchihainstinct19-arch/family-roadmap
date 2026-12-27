import type { MemberFamily, WrittenMission } from './types.ts'

export type StepId = 'family' | 'vision' | 'missions' | 'ready' | 'compare' | 'review' | 'plan'
export type Step = { id: StepId; state: 'done' | 'open' | 'locked' }
type StepFacts = {
  values: unknown[]; visionDraft: Pick<MemberFamily['visionDraft'], 'statement' | 'skipped'>; written: { mine: Pick<WrittenMission, 'submitted'>[] }
}

/** Someone's missions count as submitted when there is one, and none is still a draft. */
export const isSubmitted = (missions: Pick<WrittenMission, 'submitted'>[]) => missions.length > 0 && missions.every(m => m.submitted)

/** Which guided steps are finished, open or still closed. A joined member always has a name, so a value is enough. */
export function stepStates(f: StepFacts): Step[] {
  const ready = f.values.length > 0
  return [
    { id: 'family', state: ready ? 'done' : 'open' },
    { id: 'vision', state: !ready ? 'locked' : f.visionDraft.statement.trim() || f.visionDraft.skipped ? 'done' : 'open' },
    { id: 'missions', state: !ready ? 'locked' : isSubmitted(f.written.mine) ? 'done' : 'open' },
    // These pages come in later phases.
    ...(['ready', 'compare', 'review', 'plan'] as const).map(id => ({ id, state: 'locked' as const })),
  ]
}
