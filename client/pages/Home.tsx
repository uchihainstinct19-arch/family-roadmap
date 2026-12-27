import { FamilyMap } from '../components/FamilyMap.tsx'
import { useFamily } from '../lib/me.tsx'

export function Home() {
  return <FamilyMap family={useFamily()} />
}
