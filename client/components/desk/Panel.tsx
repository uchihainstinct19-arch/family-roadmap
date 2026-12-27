import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useDesk } from '../../lib/desk.tsx'
import { useLang } from '../../lib/lang.tsx'
import { slideIn } from '../../lib/motion.ts'
import { useScreen } from '../../lib/screen.ts'

/**
 * The right panel. On a wide screen it is part of the page. On others it lies over the page and holds the focus.
 * It is one element for both, so turning a tablet keeps what is being typed.
 */
export function Panel({ label, open, wide, children }: { label: string; open: boolean; wide?: boolean; children: ReactNode }) {
  const { t } = useLang()
  const { clear, selection, filled } = useDesk()
  const screen = useScreen(), over = screen !== 'desktop'
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // What had the focus may have been in the panel and be gone from it.
    if (open && (over ? !box.current!.contains(document.activeElement) : document.activeElement === document.body)) box.current!.focus({ preventScroll: true })
  }, [open, over, selection])
  // From the side no further than the margin beside it, so it never starts outside the window.
  useLayoutEffect(() => { if (open) slideIn(box.current!, screen === 'phone' ? '0,60px' : '14px,0') }, [open])
  if (over && !open) return null
  return <>
    {over && <div className="scrim" onClick={() => clear(true)} />}
    <div ref={box} data-panel="" hidden={!open && !filled} data-open={open || undefined} className={`side slab ${wide ? 'wide' : ''}`} tabIndex={-1} aria-label={label} role={over ? 'dialog' : 'complementary'} aria-modal={over || undefined}>
      {open && <button className="ic x" onClick={() => clear()} aria-label={t('Close', 'Tutup')}>×</button>}
      {children}
    </div>
  </>
}

/**
 * What a page keeps in the right panel while nothing is selected. Where there is no such place, it stays on the page.
 * It lives in a box of its own that is carried from one to the other, so turning a tablet keeps what is being typed.
 */
export function Aside({ children }: { children: ReactNode }) {
  const { slot, setFilled } = useDesk()
  const beside = useScreen() === 'desktop'
  const here = useRef<HTMLDivElement>(null)
  const [box] = useState(() => Object.assign(document.createElement('div'), { className: 'aside' }))
  // Asked before the page changes, because what is moved loses the focus.
  const active = document.activeElement, held = box.contains(active) ? active as HTMLElement : null
  useLayoutEffect(() => {
    const place = beside ? slot : here.current
    if (!place) return
    place.append(box)
    held?.focus({ preventScroll: true })
  }, [beside, slot])
  useLayoutEffect(() => () => box.remove(), [])
  useLayoutEffect(() => {
    setFilled(beside)
    return () => setFilled(false)
  }, [beside])
  return <><div ref={here} className="aside" />{createPortal(children, box)}</>
}
