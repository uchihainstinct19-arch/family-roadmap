import { useMemo } from 'react'
import { deskFamily } from '../../shared/desk.ts'
import { RoadmapState } from '../components/FamilyMap.tsx'
import { Journey } from '../components/Journey.tsx'
import { useFamily } from '../lib/me.tsx'

export function Home() {
  const family = useFamily()
  const { family: drawn, draft, own } = useMemo(() => deskFamily(family), [family])
  return <Journey family={drawn} draft={draft} own={own} home><RoadmapState family={family} /></Journey>
}
