import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Lang, T } from '../../shared/types.ts'

type LangValue = { lang: Lang; setLang(l: Lang): void; t: T; date(iso: string): string; ago(iso: string): string }
const LangContext = createContext<LangValue | null>(null)

function firstLanguage(): Lang {
  const saved = localStorage.getItem('lang')
  if (saved === 'en' || saved === 'id') return saved
  return navigator.language.toLowerCase().startsWith('id') ? 'id' : 'en'
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState(firstLanguage)
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  const value = useMemo<LangValue>(() => {
    const t: T = (en, id) => (lang === 'id' ? id : en)
    const date = (iso: string) => new Date(iso).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    return {
      lang, t, date,
      setLang(l) { localStorage.setItem('lang', l); setLang(l) },
      ago(iso) {
        const s = (Date.now() - Date.parse(iso)) / 1000
        if (s < 60) return t('just now', 'baru saja')
        if (s < 3600) return `${Math.floor(s / 60)} ${t('min ago', 'mnt lalu')}`
        return s < 86400 ? `${Math.floor(s / 3600)} ${t('h ago', 'jam lalu')}` : date(iso)
      },
    }
  }, [lang])
  return <LangContext value={value}>{children}</LangContext>
}

export function useLang(): LangValue {
  const v = useContext(LangContext)
  if (!v) throw new Error('useLang needs LangProvider')
  return v
}
