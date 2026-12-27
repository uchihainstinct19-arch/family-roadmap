import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Me } from '../../server/account.ts'
import type { Lang, MemberFamily } from '../../shared/types.ts'
import { api } from './api.ts'
import { useLang } from './lang.tsx'
import { forgetOthers } from './save.ts'

export type AppConfig = {
  /** Where this app lives. The server takes changes from pages at this address only. */
  address: string; showExamples: boolean; google: boolean; facebook: boolean; email: boolean }
type MeValue = {
  me: Me | null; config: AppConfig; loading: boolean; failed: boolean
  /** Reads who is here again. Gives null when nobody is, and throws when the server was not reached. */
  refresh(): Promise<Me | null>
  /** Reads it again quietly, after a change here or by the partner. Gives false, and keeps what is on screen, when that fails. */
  sync(): Promise<boolean>
  /** Changes something, then reads everything again. Gives what `sync` gives; throws when the change was not made. */
  change(path: string, method: string, body?: unknown): Promise<boolean>
  chooseLanguage(l: Lang): void
}
/** Whether this server offers any way to sign in. */
export const hasLogin = (c: AppConfig) => c.google || c.facebook || c.email

const MeContext = createContext<MeValue | null>(null)
const NO_CONFIG: AppConfig = { address: '', showExamples: false, google: false, facebook: false, email: false }

export function MeProvider({ children }: { children: ReactNode }) {
  const { lang, setLang } = useLang()
  const [state, setState] = useState({ me: null as Me | null, config: NO_CONFIG, loading: true, failed: false })

  // Answers can arrive out of order. An older one never replaces a newer one.
  const asked = useRef(0), shown = useRef(0)
  const read = useCallback(async () => {
    const turn = ++asked.current
    const me = await api<Me | null>('/me')
    if (turn < shown.current) return { me, stale: true }
    shown.current = turn
    return { me, stale: false }
  }, [])

  const refresh = useCallback(async () => {
    try {
      const [{ me, stale }, config] = await Promise.all([read(), api<AppConfig>('/config')])
      // Opened at another address of the same server: nothing could be saved there.
      if (config.address && config.address !== location.origin) location.replace(config.address + location.pathname + location.search + location.hash)
      if (stale) return me
      if (me?.language) setLang(me.language)
      setState({ me, config, loading: false, failed: false })
      return me
    } catch (e) {
      // Whoever was here may have changed, so forget them rather than show the wrong person.
      setState(s => ({ ...s, me: null, loading: false, failed: true }))
      throw e
    }
  }, [])
  const sync = useCallback(async () => {
    const answer = await read().catch(() => null)
    if (answer && !answer.stale) setState(s => ({ ...s, me: answer.me }))
    return answer !== null
  }, [read])
  const change = useCallback(async (path: string, method: string, body?: unknown) => {
    await api(path, method, body)
    return sync()
  }, [sync])
  useEffect(() => { refresh().catch(() => {}) }, [refresh])

  const { me } = state
  /** Where changes come from: the family, or one's own list without one. */
  const space = me ? me.family?.id ?? 'own' : null
  useEffect(() => {
    if (!space) return
    forgetOthers(space)
    let source: EventSource | null = null, retry = 0
    const stop = () => { clearTimeout(retry); source?.close(); source = null }
    // Browsers allow few connections to one site, so only a page that can be seen holds one.
    const start = () => {
      stop()
      if (document.hidden) return
      source = new EventSource('/api/events')
      source.addEventListener('open', sync)
      source.addEventListener('changed', sync)
      // It connects again by itself after a break, but gives up when a restarting server answers with an error.
      source.addEventListener('error', () => { if (source?.readyState === EventSource.CLOSED) retry = window.setTimeout(start, 5_000) })
    }
    start()
    document.addEventListener('visibilitychange', start)
    return () => { document.removeEventListener('visibilitychange', start); stop() }
  }, [space, sync])

  useEffect(() => {
    // The first language an account sees becomes its remembered one.
    if (me && !me.language) api('/me', 'PATCH', { language: lang }).catch(() => {})
  }, [me, lang])

  const value = useMemo<MeValue>(() => ({
    ...state, refresh, sync, change,
    chooseLanguage(l) {
      setLang(l)
      if (!state.me) return
      setState(s => ({ ...s, me: s.me && { ...s.me, language: l } }))
      api('/me', 'PATCH', { language: l }).catch(() => {})
    },
  }), [state, refresh, sync, change, setLang])
  return <MeContext value={value}>{children}</MeContext>
}

export function useMe(): MeValue {
  const v = useContext(MeContext)
  if (!v) throw new Error('useMe needs MeProvider')
  return v
}

/** The family of whoever is here. Only for pages inside <Member>. */
export function useFamily(): MemberFamily {
  const family = useMe().me?.family
  if (!family) throw new Error('useFamily needs a member')
  return family
}
