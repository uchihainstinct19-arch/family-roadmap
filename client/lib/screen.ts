import { useSyncExternalStore } from 'react'

export type Screen = 'phone' | 'tablet' | 'desktop'
const wide = matchMedia('(min-width:1200px)'), middle = matchMedia('(min-width:760px)')

// All are told in one go, so that nothing on the page is drawn for one size while the rest is still drawn for another.
const told = new Set<() => void>()
for (const q of [wide, middle]) q.addEventListener('change', () => { for (const tell of told) tell() })

export const useScreen = (): Screen => useSyncExternalStore(
  changed => {
    told.add(changed)
    return () => { told.delete(changed) }
  },
  () => (wide.matches ? 'desktop' : middle.matches ? 'tablet' : 'phone'),
)
