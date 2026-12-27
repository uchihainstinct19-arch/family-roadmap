import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Me } from '../../server/account.ts'
import type { Lang } from '../../shared/types.ts'
import { api } from './api.ts'
import { useLang } from './lang.tsx'

export type AppConfig = { showExamples: boolean; google: boolean; facebook: boolean; email: boolean }
type MeValue = {
  me: Me | null; config: AppConfig; loading: boolean; failed: boolean
  refresh(): Promise<void>
  chooseLanguage(l: Lang): void
}
const MeContext = createContext<MeValue | null>(null)
const NO_CONFIG: AppConfig = { showExamples: false, google: false, facebook: false, email: false }

export function MeProvider({ children }: { children: ReactNode }) {
  const { lang, setLang } = useLang()
  const [state, setState] = useState({ me: null as Me | null, config: NO_CONFIG, loading: true, failed: false })

  const refresh = useCallback(async () => {
    try {
      const [me, config] = await Promise.all([api<Me | null>('/me'), api<AppConfig>('/config')])
      if (me?.language) setLang(me.language)
      setState({ me, config, loading: false, failed: false })
    } catch {
      setState(s => ({ ...s, loading: false, failed: true }))
    }
  }, [])
  useEffect(() => { refresh() }, [refresh])

  const { me } = state
  useEffect(() => {
    // The first language an account sees becomes its remembered one.
    if (me && !me.language) api('/me', 'PATCH', { language: lang }).catch(() => {})
  }, [me, lang])

  const value = useMemo<MeValue>(() => ({
    ...state, refresh,
    chooseLanguage(l) {
      setLang(l)
      if (!state.me) return
      setState(s => ({ ...s, me: s.me && { ...s.me, language: l } }))
      api('/me', 'PATCH', { language: l }).catch(() => {})
    },
  }), [state, refresh, setLang])
  return <MeContext value={value}>{children}</MeContext>
}

export function useMe(): MeValue {
  const v = useContext(MeContext)
  if (!v) throw new Error('useMe needs MeProvider')
  return v
}
