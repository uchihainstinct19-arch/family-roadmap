import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { buildTimeline, fitZoom, layoutCaptions, MAX_PX_PER_YEAR, PAD, type TimelineItem } from '../../shared/timeline.ts'
import type { PublicFamily, PublicMission, T } from '../../shared/types.ts'
import { statusLabel } from '../../shared/vocabulary.ts'
import { durationShort, progress } from '../../shared/years.ts'
import { useLang } from '../lib/lang.tsx'
import { useToast } from './Toast.tsx'
import { YearPanel } from './YearPanel.tsx'

const ZOOM_MS = 340
const INTRO_MS = 2600
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const glide = (): ScrollBehavior => (reduced() ? 'auto' : 'smooth')
/** Places something d years after the start; --ppy, pixels per year, comes from the timeline. */
const at = (d: number, more?: Record<string, string | number>) => ({ '--d': d, ...more }) as CSSProperties

function title(i: TimelineItem, f: PublicFamily, t: T): string {
  if (i.type === 'mission') return i.mission.title
  if (i.type === 'milestone') return i.milestone.title || t('Milestone', 'Milestone')
  if (i.type === 'vision') return f.vision?.title || t('Our family vision', 'Visi keluarga kami')
  return t('Foundation', 'Fondasi')
}
function subtitle(i: TimelineItem, t: T): string {
  if (i.type === 'mission') return i.mission.outcome || i.mission.description
  if (i.type === 'milestone') return i.mission.title
  if (i.type === 'vision') return t('The horizon we set for our family vision.', 'Cakrawala yang kami tetapkan untuk visi keluarga.')
  return t('Where the journey begins.', 'Tempat perjalanan dimulai.')
}
function yearStatus(items: TimelineItem[]): 'done' | 'active' | null {
  const missions = items.flatMap(i => (i.type === 'mission' ? [i.mission] : []))
  if (missions.length) return missions.every(m => m.status === 'done') ? 'done' : missions.some(m => m.status === 'active' || progress(m) > 0) ? 'active' : null
  return items.every(i => i.type === 'milestone' && i.milestone.done) ? 'done' : null
}

/** The soft curve above the line, one unit wide per year and stretched to fit. */
function loadCurve(load: { count: number }[]): string {
  const top = 40, max = Math.max(1, ...load.map(l => l.count))
  let x = 0, y = top, d = `M0 ${top}`
  const to = (nx: number, ny: number) => {
    const mid = (x + nx) / 2
    d += ` C${mid} ${y} ${mid} ${ny} ${nx} ${ny}`
    x = nx
    y = ny
  }
  load.forEach((l, i) => to(i + 0.5, top - (l.count / max) * 32))
  to(load.length, top)
  return d
}

/** The section heading takes the timeline's controls, so it is passed in as a function. */
export function Timeline({ family, head, onMission }: { family: PublicFamily; head(controls: ReactNode): ReactNode; onMission(m: PublicMission): void }) {
  const { t } = useLang()
  const toast = useToast()
  const data = useMemo(() => buildTimeline(family), [family])
  const span = data.end - data.start
  const now = new Date().getFullYear()

  const root = useRef<HTMLDivElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLSpanElement>(null)
  const caret = useRef<HTMLElement>(null)
  const heaven = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  /** What is on screen right now, and where the zoom is heading. Zooming moves CSS, not React. */
  const zoom = useRef({ now: 46, target: 46, frame: 0 })

  /** The zoom the captions are laid out for. */
  const [ppy, setPpy] = useState(46)
  const captions = useMemo(() => layoutCaptions(data, ppy), [data, ppy])
  const [open, setOpen] = useState<number | null>(null)
  /** Stays while the panel closes, so it does not empty before it has folded. */
  const [shown, setShown] = useState<number | null>(null)
  const [intro, setIntro] = useState(true)
  const selected = open !== null && data.items[open] ? open : null
  const inPanel = shown !== null && data.items[shown] ? shown : null

  const x = (year: number, px = zoom.current.now) => PAD + (year - data.start) * px
  const fit = () => fitZoom(data, scroll.current!.clientWidth)

  /** Keeps the minimap window and the panel's pointer in step with the scroll position. */
  function follow() {
    const sc = scroll.current
    if (!sc || !view.current) return
    view.current.style.left = `${(sc.scrollLeft / sc.scrollWidth) * 100}%`
    view.current.style.width = `${Math.min(100, (sc.clientWidth / sc.scrollWidth) * 100)}%`
    if (!caret.current || inPanel === null) return
    const px = x(inPanel) - sc.scrollLeft
    const offset = sc.getBoundingClientRect().left - caret.current.parentElement!.getBoundingClientRect().left
    caret.current.style.transform = `translateX(${Math.max(10, Math.min(sc.clientWidth - 10, px)) + offset}px) rotate(45deg)`
    caret.current.classList.toggle('off', px < 0 || px > sc.clientWidth)
  }

  /** Zooms so that the year under anchor, in pixels from the left edge, stays where it is. */
  function zoomTo(wanted: number, { anchor = scroll.current!.clientWidth / 2, animate = false, toStart = false } = {}) {
    const sc = scroll.current!, z = zoom.current
    const target = Math.max(Math.min(fit(), z.target), Math.min(MAX_PX_PER_YEAR, wanted))
    const from = z.now, left = sc.scrollLeft
    const show = (px: number, k: number) => {
      // Read every time, so scrolling during a zoom is kept.
      const year = (sc.scrollLeft + anchor - PAD) / z.now
      z.now = px
      root.current!.style.setProperty('--ppy', String(px))
      sc.scrollLeft = toStart ? left * (1 - k) : PAD + year * px - anchor
      follow()
    }
    cancelAnimationFrame(z.frame)
    z.target = target
    if (!animate || reduced() || Math.abs(target - from) < 0.5) {
      show(target, 1)
      setPpy(target)
      return
    }
    // Captions are laid out for the tighter of the two zooms while it moves, so they never collide.
    if (target < from) setPpy(target)
    const began = performance.now()
    const step = (time: number) => {
      const k = Math.min(1, Math.max(0, (time - began) / ZOOM_MS))
      show(k === 1 ? target : from + (target - from) * (1 - (1 - k) ** 3), 1 - (1 - k) ** 3)
      if (k < 1) z.frame = requestAnimationFrame(step)
      else setPpy(target)
    }
    z.frame = requestAnimationFrame(step)
  }
  const zoomRef = useRef(zoomTo)
  zoomRef.current = zoomTo

  useLayoutEffect(() => {
    const first = Math.max(46, fit())
    zoom.current = { now: first, target: first, frame: 0 }
    root.current!.style.setProperty('--ppy', String(first))
    setPpy(first)
    const timer = setTimeout(() => setIntro(false), INTRO_MS)
    return () => { clearTimeout(timer); cancelAnimationFrame(zoom.current.frame) }
  }, [])
  useLayoutEffect(follow)

  useEffect(() => {
    const sc = scroll.current!
    const left = () => sc.getBoundingClientRect().left
    // React listens for wheel and touch passively, which cannot stop the page from moving as well.
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        zoomRef.current(zoom.current.target * (e.deltaY < 0 ? 1.12 : 0.89), { anchor: e.clientX - left() })
        return
      }
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      const max = sc.scrollWidth - sc.clientWidth
      if ((e.deltaY < 0 && sc.scrollLeft <= 0) || (e.deltaY > 0 && sc.scrollLeft >= max - 1)) return
      e.preventDefault()
      sc.scrollLeft += e.deltaY
    }
    let apart = 0
    const spread = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
    const touchStart = (e: TouchEvent) => { if (e.touches.length === 2) apart = spread(e) }
    const touchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !apart) return
      e.preventDefault()
      const next = spread(e)
      zoomRef.current(zoom.current.target * (next / apart), { anchor: (e.touches[0].clientX + e.touches[1].clientX) / 2 - left() })
      apart = next
    }
    sc.addEventListener('wheel', wheel, { passive: false })
    sc.addEventListener('touchstart', touchStart, { passive: true })
    sc.addEventListener('touchmove', touchMove, { passive: false })
    let width = sc.clientWidth
    const resized = new ResizeObserver(() => {
      // The height changes with every zoom, and reacting to that would stop a jump under way.
      // It also fires once more when the page has just been left.
      if (!scroll.current || sc.clientWidth === width) return
      width = sc.clientWidth
      zoomRef.current(Math.max(zoom.current.target, fit()))
    })
    resized.observe(sc)
    return () => {
      sc.removeEventListener('wheel', wheel)
      sc.removeEventListener('touchstart', touchStart)
      sc.removeEventListener('touchmove', touchMove)
      resized.disconnect()
    }
  }, [data])

  useEffect(() => {
    // Dots arrive as they scroll into view.
    const seen = new WeakSet<Element>()
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) { seen.add(e.target); return }
      if (seen.has(e.target)) e.target.classList.add('arrive')
      io.unobserve(e.target)
    }), { root: scroll.current, threshold: 0.9 })
    scroll.current!.querySelectorAll('.tl-dot').forEach(dot => io.observe(dot))
    return () => io.disconnect()
  }, [data])

  const dot = (year: number) => scroll.current?.querySelector<HTMLElement>(`[data-year="${year}"]`)
  function close() {
    if (selected !== null) dot(selected)?.focus({ preventScroll: true })
    setOpen(null)
  }
  useEffect(() => {
    if (selected === null) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) close() }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [selected])

  function choose(year: number) {
    if (year === selected) { setOpen(null); return }
    setOpen(year)
    setShown(year)
    const sc = scroll.current!, px = x(year)
    if (px < sc.scrollLeft + 40 || px > sc.scrollLeft + sc.clientWidth - Math.min(160, sc.clientWidth * 0.3)) sc.scrollTo({ left: px - sc.clientWidth * 0.35, behavior: glide() })
    setTimeout(() => {
      const r = root.current
      if (r && r.querySelector('.tl-detail')!.getBoundingClientRect().top > innerHeight - 220) r.querySelector('.tl')!.scrollIntoView({ block: 'start', behavior: glide() })
    }, 150)
  }

  function jump(to: 'start' | 'now' | 'end') {
    const sc = scroll.current!
    zoomTo(zoom.current.target) // finish a zoom still under way, it would stop the scrolling
    if (to === 'end') {
      sc.scrollTo({ left: sc.scrollWidth, behavior: glide() })
      if (!reduced()) heaven.current!.querySelector('.te-mark')!.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 900, easing: 'ease-out' })
      return
    }
    const left = to === 'start' ? 0 : x(Math.max(data.start, Math.min(data.end, now))) - sc.clientWidth * 0.3
    sc.scrollTo({ left: now < data.start ? 0 : left, behavior: glide() })
    if (to === 'now' && now < data.start) toast(t(`The journey starts in ${data.start}`, `Perjalanan dimulai pada ${data.start}`))
  }

  // Mouse only: touch scrolls by itself.
  const down = (e: PointerEvent) => {
    drag.current = e.pointerType === 'mouse' && e.button === 0 ? { x: e.clientX, left: scroll.current!.scrollLeft, moved: false } : null
  }
  const move = (e: PointerEvent) => {
    const d = drag.current, sc = scroll.current!
    if (!d) return
    if (!d.moved) {
      if (Math.abs(e.clientX - d.x) < 5) return
      d.moved = true
      sc.setPointerCapture(e.pointerId)
      sc.classList.add('grabbing')
    }
    sc.scrollLeft = d.left - (e.clientX - d.x)
  }
  const up = () => {
    scroll.current!.classList.remove('grabbing')
    // The click that ends a drag comes right after this.
    setTimeout(() => { drag.current = null })
  }
  const swallowDrag = (e: MouseEvent) => { if (drag.current?.moved) e.stopPropagation() }

  const seek = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect(), sc = scroll.current!
    sc.scrollLeft = ((e.clientX - r.left) / r.width) * sc.scrollWidth - sc.clientWidth / 2
  }

  const curve = useMemo(() => loadCurve(data.load), [data])
  const ticks = Array.from({ length: span + 1 }, (_, i) => data.start + i)

  return (
    <div ref={root} style={{ '--span': span } as CSSProperties}>
      {head(
        <div className="tl-bar">
          <div className="tl-ctl">
            <button className="ic" aria-label={t('Zoom out', 'Perkecil')} onClick={() => zoomTo(zoom.current.target * 0.66, { animate: true })}>−</button>
            <button className="ic" aria-label={t('Zoom in', 'Perbesar')} onClick={() => zoomTo(zoom.current.target * 1.5, { animate: true })}>+</button>
            <button className="link" onClick={() => zoomTo(fit(), { animate: true, toStart: true })}>{t('Whole journey', 'Seluruh perjalanan')}</button>
          </div>
          <div className="tl-ctl">
            <span className="cap">{t('Jump to', 'Lompat ke')}</span>
            <button className="link" onClick={() => jump('start')}>{t('Start', 'Awal')}</button>
            <button className="link" onClick={() => jump('now')}>{t('This year', 'Tahun ini')}</button>
            <button className="link" onClick={() => jump('end')}>{t('Heaven', 'Surga')}</button>
          </div>
        </div>,
      )}

      <div className={`tl ${intro ? 'intro' : ''} ${selected !== null ? 'has-sel' : ''}`} style={{ height: captions.height }}>
        <div
          className="tl-scroll" ref={scroll} tabIndex={0} role="group"
          aria-label={t('Family timeline. Drag or scroll sideways to move through the years.', 'Linimasa keluarga. Seret atau gulir ke samping untuk menjelajah tahun.')}
          onScroll={follow} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={swallowDrag}
          onKeyDown={e => {
            if (e.target !== e.currentTarget || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return
            e.preventDefault()
            e.currentTarget.scrollBy({ left: e.key === 'ArrowRight' ? 120 : -120 })
          }}
        >
          <div className={`tl-track ${ppy < 9 ? 'sparse' : ''}`} data-lod={captions.detail}>
            <svg className="tl-curve" viewBox={`0 0 ${span} 40`} height="40" preserveAspectRatio="none" aria-hidden="true">
              <path className="c-fill" d={`${curve}Z`} /><path className="c-line" d={curve} vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="tl-line" />
            {ticks.map(y => (
              <span key={y} className={`tl-tick ${y % 5 ? '' : 't5'} ${y % 10 ? '' : 't10'}`} style={at(y - data.start)}>
                {!data.items[y] && <em>{y}{y === now && ` · ${t('now', 'kini')}`}</em>}
              </span>
            ))}
            {data.years.slice(1).map((y, i) => {
              const before = data.years[i]
              return (y - before) * ppy >= 104 && <span key={y} className="tl-gap" style={at((before + y) / 2 - data.start)}>{durationShort(y - before, t)}</span>
            })}
            {data.years.map((y, i) => {
              const items = data.items[y], first = items[0], state = yearStatus(items)
              const meta = [items.length > 1 && t(`+${items.length - 1} more`, `+${items.length - 1} lagi`), state && statusLabel(state, t)].filter(Boolean).join(' · ')
              return (
                <button
                  key={y} data-year={y} data-row={captions.row[y]} style={at(y - data.start, { '--i': i, '--lw': `${captions.width[y]}px` })}
                  className={`tl-node ${first.type === 'milestone' ? 'minor' : 'major'} ${items.some(it => it.type === 'vision') ? 'gold' : ''} ${state === 'done' ? 'is-done' : ''} ${y === selected ? 'sel' : ''}`}
                  aria-expanded={y === selected} aria-label={`${y}: ${title(first, family, t)}`} onClick={() => choose(y)}
                >
                  <span className="tl-year">{y}{y === now && <em>{t('now', 'kini')}</em>}</span>
                  <span className="tl-drop" /><span className="tl-dot" /><span className="tl-stem" />
                  <span className="tl-label"><b>{title(first, family, t)}</b><span className="tl-desc">{subtitle(first, t)}</span>{meta && <i>{meta}</i>}</span>
                </button>
              )
            })}
            {!family.version && <p className="tl-empty" style={at(1)}>{t('Missions appear here once both partners confirm the roadmap.', 'Misi muncul di sini setelah kedua pasangan menyetujui peta jalan.')}</p>}
          </div>
        </div>
        <div className="tl-end" ref={heaven}>
          <span className="te-line" /><span className="te-inf">∞</span><span className="te-drop" /><span className="te-mark"><i /></span><span className="te-stem" />
          <span className="te-label"><b>{t('Heaven', 'Surga')} <span>/ {t('Beyond', 'Kekal')}</span></b><span>{t('Our eternal destination', 'Tujuan kekal kami')}</span></span>
        </div>
      </div>

      <div
        className="tl-mini" aria-hidden="true"
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); seek(e) }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e) }}
      >
        <i className="mm-line" />
        {data.years.map(y => {
          const items = data.items[y]
          return <i key={y} className={`mm-dot ${items[0].type === 'milestone' ? '' : 'major'} ${items.some(i => i.type === 'vision') ? 'gold' : ''}`} style={at(y - data.start)} />
        })}
        <span className="mm-win" ref={view} /><i className="mm-end" />
      </div>

      <div className={`tl-detail ${selected !== null ? 'open' : ''}`} aria-live="polite">
        <div className="tld-clip">
          {inPanel !== null && (
            <div className="tld-in">
              <i className="tld-caret" ref={caret} />
              <YearPanel family={family} data={data} year={inPanel} onMission={onMission} onClose={close} />
            </div>
          )}
        </div>
      </div>

      <p className="tl-key">
        <span><i className="k-major" />{t('Mission complete', 'Misi tuntas')}</span>
        <span><i className="k-minor" />{t('Step along the way', 'Milestone di perjalanan')}</span>
        <span><i className="k-curve" />{t('How full each year is', 'Seberapa padat tiap tahun')}</span>
        <span><i className="k-gold" />{t('Vision and Heaven', 'Visi dan Surga')}</span>
      </p>
    </div>
  )
}
