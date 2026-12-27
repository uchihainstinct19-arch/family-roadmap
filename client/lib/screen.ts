import { useSyncExternalStore } from 'react'

export type Screen = 'phone' | 'tablet' | 'desktop'
const wide = matchMedia('(min-width:1200px)'), middle = matchMedia('(min-width:760px)')

export const useScreen = (): Screen => useSyncExternalStore(
  changed => {
    for (const q of [wide, middle]) q.addEventListener('change', changed)
    return () => { for (const q of [wide, middle]) q.removeEventListener('change', changed) }
  },
  () => (wide.matches ? 'desktop' : middle.matches ? 'tablet' : 'phone'),
)
