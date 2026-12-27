import { useRef, useState } from 'react'
import { useToast } from '../components/Toast.tsx'
import { useLang } from './lang.tsx'

/** Several things chosen from a list. A choice shows at once and the whole list is saved. `of` says what they are chosen for. */
export function useToggles(of: string, saved: string[], save: (ids: string[]) => Promise<unknown>): [string[], (id: string) => void] {
  const { t } = useLang(), toast = useToast()
  /** What was just clicked, until the server has it. */
  const [now, setNow] = useState<{ of: string; ids: string[] } | null>(null)
  const turn = useRef(0)
  const ids = now?.of === of ? now.ids : saved
  return [ids, async id => {
    const next = ids.includes(id) ? ids.filter(v => v !== id) : [...ids, id], mine = ++turn.current
    setNow({ of, ids: next })
    await save(next).catch(() => toast(t('That was not saved. Try again.', 'Belum tersimpan. Coba lagi.')))
    if (mine === turn.current) setNow(null)
  }]
}
