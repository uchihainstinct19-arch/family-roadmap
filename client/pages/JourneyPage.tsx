import { useMemo } from 'react'
import { deskFamily } from '../../shared/desk.ts'
import { Journey } from '../components/Journey.tsx'
import { RoadmapState } from '../components/RoadmapState.tsx'
import { useFamily } from '../lib/me.tsx'

export function JourneyPage() {
  const family = useFamily()
  const { family: drawn, draft, own } = useMemo(() => deskFamily(family), [family])
  return <Journey family={drawn} draft={draft} own={own} home><RoadmapState family={family} /></Journey>
}
