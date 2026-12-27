import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Lang, T } from '../../shared/types.ts'

type LangValue = { lang: Lang; setLang(l: Lang): void; t: T; date(iso: string): string }
const LangContext = createContext<LangValue | null>(null)

function firstLanguage(): Lang {
  const saved = localStorage.getItem('lang')
  if (saved === 'en' || saved === 'id') return saved
  return navigator.language.toLowerCase().startsWith('id') ? 'id' : 'en'
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState(firstLanguage)
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  const value = useMemo<LangValue>(() => ({
    lang,
    setLang(l) { localStorage.setItem('lang', l); setLang(l) },
    t: (en, id) => (lang === 'id' ? id : en),
    date: iso => new Date(iso).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
  }), [lang])
  return <LangContext value={value}>{children}</LangContext>
}

export function useLang(): LangValue {
  const v = useContext(LangContext)
  if (!v) throw new Error('useLang needs LangProvider')
  return v
}
