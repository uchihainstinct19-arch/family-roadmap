import { useMemo } from 'react'
import type { AlignmentFacts } from '../../shared/alignment.ts'
import { horizonYear } from '../../shared/names.ts'
import type { PublicValue } from '../../shared/types.ts'
import { useMe } from './me.tsx'

/** What this member's missions are measured against: the family's values and vision, or only their own values without one. */
export function useFacts(): AlignmentFacts & { values: PublicValue[] } {
  const me = useMe().me!, { family } = me
  return useMemo(() => (family ? { values: family.values, vision: family.vision, horizonYear: horizonYear(family) } : { values: me.own.values, vision: null, horizonYear: null }), [me, family])
}
