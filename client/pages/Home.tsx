import type { OwnFamily } from '../../server/families.ts'
import { FamilyMap } from '../components/FamilyMap.tsx'
import { LoadState } from '../components/LoadState.tsx'
import { useLoad } from '../lib/load.ts'

export function Home() {
  const { state, load } = useLoad<OwnFamily>('/family')
  return typeof state === 'string' ? <LoadState state={state} retry={load} /> : <FamilyMap family={state} />
}
