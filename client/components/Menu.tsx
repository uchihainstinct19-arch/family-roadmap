import { useId, useRef, type ReactNode, type ToggleEvent } from 'react'

/** A button that opens a small sheet beside it. The browser closes it on Escape and on a press elsewhere. */
export function Menu({ label, className = 'key sm', button, children }: { label: string; className?: string; button: ReactNode; children: ReactNode }) {
  const id = useId(), opener = useRef<HTMLButtonElement>(null), sheet = useRef<HTMLDivElement>(null)
  const place = (e: ToggleEvent) => {
    if (e.newState !== 'open') return
    const r = opener.current!.getBoundingClientRect(), { style } = sheet.current!, low = r.top > innerHeight / 2, right = r.right > innerWidth / 2
    Object.assign(style, { top: low ? 'auto' : `${r.bottom + 6}px`, bottom: low ? `${innerHeight - r.top + 6}px` : 'auto', left: right ? 'auto' : `${r.left}px`, right: right ? `${innerWidth - r.right}px` : 'auto' })
  }
  return <>
    <button ref={opener} className={className} popoverTarget={id} aria-label={label} title={label}>{button}</button>
    <div ref={sheet} id={id} popover="auto" className="menu" role="group" aria-label={label} onBeforeToggle={place}
      onClick={e => { if ((e.target as Element).closest('a, button')) sheet.current!.hidePopover() }}>{children}</div>
  </>
}

/** One choice of a few, in a menu. */
export function Choice({ on, choose, children }: { on: boolean; choose(): void; children: ReactNode }) {
  return <button className="menu-item" aria-pressed={on} onClick={choose}>{children}</button>
}
