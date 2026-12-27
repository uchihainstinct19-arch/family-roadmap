import { animate } from 'motion/mini'
import { useLayoutEffect, useRef, type RefObject } from 'react'

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Something that opens comes in from where it belongs. */
export function slideIn(e: Element, from: string) {
  if (!reduced()) animate(e, { transform: [`translate(${from})`, 'none'], opacity: [0, 1] }, { duration: 0.24, ease: [0.2, 0.7, 0.2, 1] })
}

/**
 * Cards inside `root`, found by the attribute `mark`, slide to their new places whenever `order` changes.
 * The returned function says where one of them comes from instead, such as from under the finger that dropped it.
 */
export function useSettle(root: RefObject<HTMLElement | null>, mark: string, order: string) {
  const was = useRef(new Map<string, { x: number; y: number }>()).current, last = useRef(order)
  // Measured from the box around them, so that scrolling does not count as moving.
  const place = (r: DOMRect) => { const o = root.current!.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top } }
  useLayoutEffect(() => {
    const changed = last.current !== order
    last.current = order
    const now = [...root.current!.querySelectorAll(`[${mark}]`)].map(e => ({ e, id: e.getAttribute(mark)!, ...place(e.getBoundingClientRect()) }))
    for (const { e, id, x, y } of now) {
      const from = was.get(id)
      // With a little more than needed, then back.
      if (changed && from && !reduced() && Math.hypot(from.x - x, from.y - y) > 1) animate(e, { transform: [`translate(${from.x - x}px,${from.y - y}px)`, 'none'] }, { duration: 0.32, ease: [0.3, 1.25, 0.5, 1] })
      was.set(id, { x, y })
    }
  })
  return (id: string, r: DOMRect) => { was.set(id, place(r)) }
}
