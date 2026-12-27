import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { isSubmitted } from '../../shared/steps.ts'
import { useToast } from '../components/Toast.tsx'
import { api, ApiError } from './api.ts'
import { useLang } from './lang.tsx'
import { useMe } from './me.tsx'

export type Selection =
  | { kind: 'mission'; id: string } | { kind: 'milestone'; mission: string; id: string }
  | { kind: 'year'; year: number } | { kind: 'value'; id: string } | { kind: 'news' }
  /** Someone asked for a new mission while none can be written. */
  | { kind: 'unwritable' }
export const missionOf = (s: Selection | null) => (s?.kind === 'mission' ? s.id : s?.kind === 'milestone' ? s.mission : null)

type Step = { at: Selection; opener: Element | null }
type Desk = {
  selection: Selection | null
  /** Shows something in the right panel. `within` keeps what it was chosen from, so that letting go leads back there. */
  select(s: Selection, how?: { within?: boolean }): void
  /** Lets go, back to what it was chosen from, or of everything. */
  clear(all?: boolean): void
  /** Whether this member can write a mission now, and if not, why. */
  writing: 'open' | 'no-values' | 'submitted'
  /** Starts a new mission and opens it, or says why that cannot be done. */
  write(): void
  /** Adds a milestone to one's own mission and opens it. */
  addStep(mission: string): void
  /** A mission is being started. */
  busy: boolean
  /** Where a page puts what belongs in the right panel while nothing is selected. */
  slot: HTMLElement | null; setSlot(e: HTMLElement | null): void
  /** Where a page puts what is selected on it, when only that page knows how to show it. */
  detail: HTMLElement | null; setDetail(e: HTMLElement | null): void
  /** The left panel, while visiting another family. */
  rail: HTMLElement | null; setRail(e: HTMLElement | null): void
  /** Whether the page put something in the slot. */
  filled: boolean; setFilled(yes: boolean): void
}
const DeskContext = createContext<Desk | null>(null)

/** What is selected on the page one is on. Another page starts with nothing selected. */
export function DeskProvider({ children }: { children: ReactNode }) {
  const { t } = useLang()
  const { me, sync } = useMe()
  const toast = useToast()
  const { pathname } = useLocation()
  const [state, setState] = useState<{ path: string; steps: Step[] }>({ path: pathname, steps: [] })
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const [detail, setDetail] = useState<HTMLElement | null>(null)
  const [rail, setRail] = useState<HTMLElement | null>(null)
  const [filled, setFilled] = useState(false)
  const [busy, setBusy] = useState(false)
  const working = useRef(false), here = useRef(pathname)
  here.current = pathname
  const steps = state.path === pathname ? state.steps : []
  const back = useRef<Element | null>(null)
  useEffect(() => {
    if (back.current?.isConnected) (back.current as HTMLElement).focus({ preventScroll: true })
    back.current = null
  }, [steps.length])

  const family = me?.family
  const writing = family && isSubmitted(family.written.mine) ? 'submitted' : family && !family.values.length ? 'no-values' : 'open'

  const desk = useMemo<Desk>(() => {
    const select: Desk['select'] = (at, { within = false } = {}) => setState({ path: pathname, steps: [...(within ? steps : []), { at, opener: document.activeElement }] })
    /** One at a time, so that pressing twice makes one. */
    async function make(path: string, full: string, show: (id: string) => void) {
      if (working.current) return
      working.current = true
      setBusy(true)
      try {
        const { id } = await api<{ id: string }>(path, 'POST')
        // Whoever went on to another page meanwhile finds it among their missions.
        if (await sync() && here.current === pathname) show(id)
      } catch (e) {
        toast(e instanceof ApiError && e.code === 'full' ? full : t('That did not work. Try again.', 'Tidak berhasil. Coba lagi.'))
      }
      working.current = false
      setBusy(false)
    }
    return {
      selection: steps.at(-1)?.at ?? null, select,
      clear(all = false) {
        const left = all ? [] : steps.slice(0, -1)
        back.current = steps[left.length]?.opener ?? null
        setState({ path: pathname, steps: left })
      },
      writing, busy,
      write() {
        if (writing !== 'open') return select({ kind: 'unwritable' })
        const opener = document.activeElement
        make('/missions', t('A hundred missions is the most. Delete one to write another.', 'Paling banyak seratus misi. Hapus satu untuk menulis yang lain.'),
          id => setState({ path: pathname, steps: [{ at: { kind: 'mission', id }, opener }] }))
      },
      addStep(mission) {
        make(`/missions/${mission}/milestones`, t('Thirty milestones is the most.', 'Paling banyak tiga puluh milestone.'),
          id => setState(s => ({ ...s, steps: [...s.steps.slice(0, -1), { opener: s.steps.at(-1)?.opener ?? null, at: { kind: 'milestone', mission, id } }] })))
      },
      slot, setSlot, detail, setDetail, rail, setRail, filled, setFilled,
    }
  }, [state, pathname, slot, detail, rail, filled, writing, busy, t, sync])
  return <DeskContext value={desk}>{children}</DeskContext>
}

export function useDesk(): Desk {
  const v = useContext(DeskContext)
  if (!v) throw new Error('useDesk needs DeskProvider')
  return v
}
