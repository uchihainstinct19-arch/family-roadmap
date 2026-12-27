import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from './api.ts'

/** Loads something from the API: 'loading', 'missing' or 'failed' until it is there. A null path loads nothing. */
export function useLoad<R extends object>(path: string | null) {
  const [state, setState] = useState<R | 'loading' | 'missing' | 'failed'>('loading')
  const load = useCallback(() => {
    if (!path) return
    let current = true
    setState('loading')
    api<R>(path).then(r => { if (current) setState(r) }, e => { if (current) setState(e instanceof ApiError && e.status === 404 ? 'missing' : 'failed') })
    return () => { current = false }
  }, [path])
  useEffect(load, [load])
  return { state, load }
}
