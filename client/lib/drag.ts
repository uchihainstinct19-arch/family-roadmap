import { useEffect, useRef, type RefObject } from 'react'

/**
 * Drag and drop with mouse, pen and finger, inside one container. Things to drag carry `data-drag` with their id,
 * places to drop carry `data-drop` with theirs. `before` is the thing it was dropped in front of, if any, and `at` is where it
 * was let go.
 */
export function useDrag<E extends HTMLElement>(onDrop: (id: string, zone: string, before: string | null, at: DOMRect) => void): RefObject<E | null> {
  const box = useRef<E>(null)
  const drop = useRef(onDrop)
  drop.current = onDrop

  useEffect(() => {
    type Held = { src: HTMLElement; id: string; pointer: number; x: number; y: number; ghost: HTMLElement | null; ox: number; oy: number; zone: HTMLElement | null; before: HTMLElement | null }
    let held: Held | null = null

    const mark = (d: Held, key: 'zone' | 'before', el: HTMLElement | null, look: string) => {
      if (d[key] === el) return
      d[key]?.classList.remove(look)
      el?.classList.add(look)
      d[key] = el
    }
    function down(e: PointerEvent) {
      if (held || (e.pointerType === 'mouse' && e.button !== 0)) return
      const src = (e.target as Element).closest<HTMLElement>('[data-drag]')
      if (src && box.current?.contains(src)) held = { src, id: src.dataset.drag!, pointer: e.pointerId, x: e.clientX, y: e.clientY, ghost: null, ox: 0, oy: 0, zone: null, before: null }
    }
    function move(e: PointerEvent) {
      const d = held
      if (!d || e.pointerId !== d.pointer) return
      if (!d.ghost) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return
        const r = d.src.getBoundingClientRect(), g = d.src.cloneNode(true) as HTMLElement
        g.classList.add('drag-ghost')
        g.removeAttribute('data-drag')
        g.setAttribute('aria-hidden', 'true')
        g.style.width = `${r.width}px`
        g.style.height = `${r.height}px`
        Object.assign(d, { ghost: g, ox: d.x - r.left, oy: d.y - r.top })
        document.body.append(g)
        d.src.classList.add('dragging')
        document.body.classList.add('is-dragging')
      }
      d.ghost!.style.transform = `translate(${e.clientX - d.ox}px,${e.clientY - d.oy}px) rotate(1.5deg)`
      const under = document.elementFromPoint(e.clientX, e.clientY)
      const zone = under?.closest<HTMLElement>('[data-drop]') ?? null
      const inside = zone && box.current?.contains(zone) ? zone : null
      const over = under?.closest<HTMLElement>('[data-drag]') ?? null
      mark(d, 'zone', inside, 'drop-on')
      mark(d, 'before', over && over !== d.src && inside?.contains(over) ? over : null, 'drop-before')
      // Squares can be off the screen on a phone.
      const by = e.clientY < 90 ? -12 : e.clientY > innerHeight - 120 ? 12 : 0
      if (by) for (const s of [window, document.getElementById('view')]) s?.scrollBy(0, by)
    }
    let at = new DOMRect()
    function letGo(): Held | null {
      const d = held
      held = null
      if (!d?.ghost) return null
      at = d.ghost.getBoundingClientRect()
      d.ghost.remove()
      d.src.classList.remove('dragging')
      document.body.classList.remove('is-dragging')
      d.zone?.classList.remove('drop-on')
      d.before?.classList.remove('drop-before')
      return d
    }
    function up(e: PointerEvent) {
      if (held && e.pointerId !== held.pointer) return
      const d = letGo()
      if (!d) return
      // The browser sends a click after this, which would also select what was dropped.
      const swallow = (c: Event) => { c.stopPropagation(); c.preventDefault() }
      addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => removeEventListener('click', swallow, { capture: true }), 50)
      if (d.zone) drop.current(d.id, d.zone.dataset.drop!, d.before?.dataset.drag ?? null, at)
    }
    const cancel = () => { letGo() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') letGo() }

    document.addEventListener('pointerdown', down)
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', cancel)
    addEventListener('keydown', key)
    return () => {
      letGo()
      document.removeEventListener('pointerdown', down)
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', cancel)
      removeEventListener('keydown', key)
    }
  }, [])
  return box
}
