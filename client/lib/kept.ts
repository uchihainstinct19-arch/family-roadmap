import { useSyncExternalStore } from 'react'

/** One of a few choices, remembered by the browser and shared by everything that shows it. The first counts until one is made. */
function kept<V extends string>(storage: Storage, key: string, [first, ...others]: [V, ...V[]], chosen?: (v: V) => void) {
  const told = new Set<() => void>()
  const read = () => { const v = storage.getItem(key) as V; return others.includes(v) ? v : first }
  return {
    use: () => useSyncExternalStore(tell => { told.add(tell); return () => { told.delete(tell) } }, read),
    set(v: V) { storage.setItem(key, v); chosen?.(v); for (const tell of told) tell() },
  }
}

/** `public/theme.js` puts the same choice in place before the first paint. */
export const theme = kept(localStorage, 'theme', ['system', 'light', 'dark'], v => {
  if (v === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = v
})
/** Whose missions stand out. Only how things are shown: what each may read and change stays the same. */
export const view = kept(sessionStorage, 'view', ['both', 'wife', 'husband'])
export const sidebar = kept(localStorage, 'sidebar', ['open', 'slim'])
