import type { MemberFamily } from './types.ts'

export type StepId = 'family' | 'vision' | 'missions' | 'ready' | 'compare' | 'review' | 'plan'
export type Step = { id: StepId; state: 'done' | 'open' | 'locked' }
type StepFacts = { values: unknown[]; visionDraft: Pick<MemberFamily['visionDraft'], 'statement' | 'skipped'> }

/** Which guided steps are finished, open or still closed. A joined member always has a name, so a value is enough. */
export function stepStates(f: StepFacts): Step[] {
  const ready = f.values.length > 0
  return [
    { id: 'family', state: ready ? 'done' : 'open' },
    { id: 'vision', state: !ready ? 'locked' : f.visionDraft.statement.trim() || f.visionDraft.skipped ? 'done' : 'open' },
    // These pages come in later phases.
    ...(['missions', 'ready', 'compare', 'review', 'plan'] as const).map(id => ({ id, state: 'locked' as const })),
  ]
}
