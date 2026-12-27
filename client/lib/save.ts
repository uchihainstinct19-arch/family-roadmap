import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from './api.ts'

export type SaveState = 'idle' | 'saving' | 'saved' | 'failed' | 'refused'
const PAUSE = 600, RETRY = 5_000

/**
 * A text that saves itself shortly after typing stops, on leaving the field and on leaving the page.
 * What someone is typing is never replaced: a value from elsewhere waits until they have left the field and it is saved.
 * `save` gives false when it worked but the newest value could not be read back.
 */
export function useSaved(value: string, save: (text: string) => Promise<boolean>) {
  /** What the field shows instead of `value`, or null to follow it. */
  const [draft, setDraft] = useState<string | null>(null)
  const [state, setState] = useState<SaveState>('idle')
  const now = useRef({ text: '', dirty: false, busy: false, focused: false, fresh: true, mounted: true, timer: 0, save, run: Promise.resolve() })
  now.current.save = save

  /** Shows the shared value again, unless there is a reason to keep the draft. */
  const follow = useCallback(() => {
    const n = now.current
    if (!n.focused && !n.dirty && !n.busy && n.fresh) setDraft(null)
  }, [])

  const send = useCallback(async (): Promise<void> => {
    const n = now.current
    n.dirty = false
    n.busy = true
    setState('saving')
    try {
      n.fresh = await n.save(n.text)
      n.busy = false
      if (n.dirty) return send()
      setState('saved')
      follow()
    } catch (e) {
      n.busy = false
      if (n.dirty) return send()
      if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429) { setState('refused'); return }
      n.dirty = true
      setState('failed')
      if (n.mounted) n.timer = window.setTimeout(() => flushRef.current(), RETRY)
    }
  }, [follow])

  /** Sends what is waiting, and is done when nothing is on its way any more. */
  const flush = useCallback((): Promise<void> => {
    const n = now.current
    clearTimeout(n.timer)
    if (n.dirty && !n.busy) n.run = send()
    return n.run
  }, [send])
  const flushRef = useRef(flush)

  useEffect(() => { now.current.fresh = true; follow() }, [value, follow])
  useEffect(() => {
    const n = now.current
    n.mounted = true
    const leaving = () => { if (document.hidden) flush() }
    // Only when saving failed is there something to lose.
    const ask = (e: BeforeUnloadEvent) => { if (n.dirty && !navigator.onLine) e.preventDefault() }
    document.addEventListener('visibilitychange', leaving)
    addEventListener('pagehide', flush)
    addEventListener('online', flush)
    addEventListener('beforeunload', ask)
    return () => {
      n.mounted = false
      document.removeEventListener('visibilitychange', leaving)
      removeEventListener('pagehide', flush)
      removeEventListener('online', flush)
      removeEventListener('beforeunload', ask)
      flush()
    }
  }, [flush])

  return {
    text: draft ?? value, state, flush,
    onChange(text: string) {
      const n = now.current
      n.text = text
      n.dirty = true
      setDraft(text)
      setState('idle')
      clearTimeout(n.timer)
      n.timer = window.setTimeout(flush, PAUSE)
    },
    onFocus() {
      now.current.focused = true
      setDraft(d => d ?? value)
    },
    onBlur() {
      now.current.focused = false
      if (now.current.dirty) flush()
      else follow()
    },
  }
}
