import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'

export type Selection =
  | { kind: 'mission'; id: string } | { kind: 'milestone'; mission: string; id: string }
  | { kind: 'year'; year: number } | { kind: 'value'; id: string } | { kind: 'news' }
type Step = { at: Selection; opener: Element | null }
type Desk = {
  selection: Selection | null
  /** Shows something in the right panel. `within` keeps what it was chosen from, so that letting go leads back there. */
  select(s: Selection, how?: { within?: boolean }): void
  clear(): void
  /** Where a page puts what belongs in the right panel while nothing is selected. */
  slot: HTMLElement | null; setSlot(e: HTMLElement | null): void
  /** Whether the page put something there. */
  filled: boolean; setFilled(yes: boolean): void
}
const DeskContext = createContext<Desk | null>(null)

/** What is selected on the page one is on. Another page starts with nothing selected. */
export function DeskProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const [state, setState] = useState<{ path: string; steps: Step[] }>({ path: pathname, steps: [] })
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const [filled, setFilled] = useState(false)
  const steps = state.path === pathname ? state.steps : []
  const back = useRef<Element | null>(null)
  useEffect(() => {
    if (back.current?.isConnected) (back.current as HTMLElement).focus({ preventScroll: true })
    back.current = null
  }, [steps.length])

  const desk = useMemo<Desk>(() => ({
    selection: steps.at(-1)?.at ?? null,
    select: (at, { within = false } = {}) => setState({ path: pathname, steps: [...(within ? steps : []), { at, opener: document.activeElement }] }),
    clear() {
      back.current = steps.at(-1)?.opener ?? null
      setState({ path: pathname, steps: steps.slice(0, -1) })
    },
    slot, setSlot, filled, setFilled,
  }), [state, pathname, slot, filled])
  return <DeskContext value={desk}>{children}</DeskContext>
}

export function useDesk(): Desk {
  const v = useContext(DeskContext)
  if (!v) throw new Error('useDesk needs DeskProvider')
  return v
}
