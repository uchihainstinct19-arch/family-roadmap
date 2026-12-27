import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { BEND, laneGap, layoutLanes, placeNames, placeSteps, stretches } from '../../shared/lanes.ts'
import { familyName, orderValues, valueName } from '../../shared/names.ts'
import { axisYears, buildTimeline, fitZoom, MAX_PX_PER_YEAR, PAD, type TimelineItem } from '../../shared/timeline.ts'
import type { PublicFamily, PublicMission, T } from '../../shared/types.ts'
import { FLAGS, roleLabel } from '../../shared/vocabulary.ts'
import { endYear, progress } from '../../shared/years.ts'
import { missionOf, useDesk, type Selection } from '../lib/desk.tsx'
import { useLang } from '../lib/lang.tsx'
import { useScreen } from '../lib/screen.ts'
import { Branch, type Placed } from './Branch.tsx'
import { Details } from './Details.tsx'
import { FlagMark } from './marks.tsx'
import { useToast } from './Toast.tsx'

const ZOOM_MS = 340
/** Where it opens: close enough to read the names of missions of two years. */
const FIRST_ZOOM = 72
const INTRO_MS = 2600
/** Above the lanes, for the years. */
const AXIS = 46
/** Beyond the last lane, for the names on it. */
const RIM = 34
const NOBODY: Set<string> = new Set()
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const glide = (): ScrollBehavior => (reduced() ? 'auto' : 'smooth')
/** Places something d years after the start; --ppy, pixels per year, comes from the journey. */
const at = (d: number, more?: Record<string, string | number>) => ({ '--d': d, ...more }) as CSSProperties
const pen = document.createElement('canvas').getContext('2d')!
const textWidth = (text: string, font: string) => { pen.font = `${font} 'Plus Jakarta Sans Variable'`; return pen.measureText(text).width }

function title(i: TimelineItem, f: PublicFamily, t: T): string {
  if (i.type === 'mission') return i.mission.title || t('Untitled mission', 'Misi tanpa judul')
  if (i.type === 'vision') return f.vision?.title || t('Our family vision', 'Visi keluarga kami')
  return t('Foundation', 'Fondasi')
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

/** Where everything on a branch lies at this zoom. */
function place(family: PublicFamily, start: number, ppy: number, own: Set<string>): Record<string, Placed> {
  const lanes = layoutLanes(family.missions, start), names = placeNames(lanes, start, ppy)
  return Object.fromEntries(family.missions.map(m => {
    const lane = lanes[m.id], left = (lane.from - start) * ppy, length = (lane.to - lane.from) * ppy, bend = Math.min(BEND, length / 2)
    const name = names[m.id]
    const taken = name && Math.min(name.width, textWidth(m.title, '700 12px') + 48 + (m.shared ? 12 : 0) + (own.has(m.id) ? 16 : 0))
    const free = stretches(lanes, m.id, start, ppy).map(([a, b]): [number, number] => (name && a === name.x ? [a + taken!, b] : [a, b]))
    const steps = m.milestones.toSorted((a, b) => a.after - b.after)
    const nth = steps.map((s, i) => i - steps.findIndex(o => o.after === s.after))
    const fits = placeSteps(free, steps.map((s, i) => ({
      x: left + Math.min(length - bend, Math.max(bend, (m.startYear + s.after - lane.from) * ppy + nth[i] * 16)), width: textWidth(s.title || 'Milestone', '600 11px') + 10,
    })))
    return [m.id, { lane, name: name && { x: name.x - left + 3, width: name.width - 6 }, steps: steps.map((s, i) => ({ id: s.id, nth: nth[i], named: fits[i] })) }]
  }))
}

/**
 * The family's way through the years: one line to Heaven, and every mission a branch of it.
 * `draft` when nothing is published yet and it draws what this member can read; `own` are those only they can see.
 */
export function Journey({ family, draft = false, own = NOBODY, home = false, children }: {
  family: PublicFamily; draft?: boolean; own?: Set<string>
  /** On the family's own desk, where the vision and the missions can be opened. */
  home?: boolean
  /** Under the family's name. */
  children?: ReactNode
}) {
  const { t } = useLang()
  const toast = useToast()
  const { selection, select, clear, detail, write, addStep, busy } = useDesk()
  const wide = useScreen() === 'desktop'
  const data = useMemo(() => buildTimeline(family), [family])
  const span = data.end - data.start
  const now = new Date().getFullYear()

  const root = useRef<HTMLDivElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLSpanElement>(null)
  const heaven = useRef<HTMLDivElement>(null)
  const ties = useRef<SVGSVGElement>(null)
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null)
  /** What is on screen right now, and where the zoom is heading. Zooming moves CSS, not React. */
  const zoom = useRef({ now: FIRST_ZOOM, target: FIRST_ZOOM, frame: 0 })

  /** The zoom the names are laid out for. */
  const [ppy, setPpy] = useState(FIRST_ZOOM)
  const [height, setHeight] = useState(400)
  const [intro, setIntro] = useState(true)
  const [fonts, setFonts] = useState(false)
  useEffect(() => { document.fonts.ready.then(() => setFonts(true)) }, [])
  const placed = useMemo(() => place(family, data.start, ppy, own), [family, data, ppy, own, fonts])
  const lanes = Object.values(placed).map(p => p.lane.lane), up = Math.max(0, ...lanes), low = Math.max(0, ...lanes.map(l => -l))
  const gap = laneGap((up + low) / 2, height - AXIS - RIM - 6)
  const above = AXIS + up * gap + RIM, below = low * gap + RIM
  const tall = Math.max(height, above + below), lineY = Math.max(above, Math.min(tall - below, AXIS + (tall - AXIS) / 2))

  const chosen = family.missions.find(m => m.id === missionOf(selection))
  const year = selection?.kind === 'year' ? selection.year : null
  const something = chosen !== undefined || year !== null

  const x = (year: number, px = zoom.current.now) => PAD + (year - data.start) * px
  const fit = () => fitZoom(data, scroll.current!.clientWidth)

  /** Keeps the overview, Heaven and the ties in step with the scroll position. */
  function follow() {
    const sc = scroll.current
    if (!sc || !view.current) return
    view.current.style.left = `${(sc.scrollLeft / sc.scrollWidth) * 100}%`
    view.current.style.width = `${Math.min(100, (sc.clientWidth / sc.scrollWidth) * 100)}%`
    // Heaven is always in sight, however far up or down one looks.
    heaven.current!.style.setProperty('--y', `${Math.max(64, Math.min(sc.clientHeight - 78, lineY - sc.scrollTop))}px`)
    if (!chosen) return
    const o = root.current!.getBoundingClientRect(), s = sc.getBoundingClientRect()
    const fx = Math.max(0, Math.min(s.width, x(Math.max(data.start, endYear(chosen))) - sc.scrollLeft)) + s.left - o.left
    const fy = Math.max(0, Math.min(s.height, lineY - sc.scrollTop)) + s.top - o.top
    for (const path of ties.current!.children) {
      const to = root.current!.querySelector(`[data-tie="${path.getAttribute('data-to')}"]`)?.getBoundingClientRect()
      if (!to) continue
      const tx = to.left + to.width / 2 - o.left, ty = (to.top > s.top ? to.top : to.bottom) - o.top, mid = (fy + ty) / 2
      path.setAttribute('d', `M${fx} ${fy}C${fx} ${mid} ${tx} ${mid} ${tx} ${ty}`)
    }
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
    // Names are laid out for the tighter of the two zooms while it moves, so they never collide.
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
    const first = Math.max(FIRST_ZOOM, fit())
    zoom.current = { now: first, target: first, frame: 0 }
    root.current!.style.setProperty('--ppy', String(first))
    setPpy(first)
    setHeight(scroll.current!.clientHeight)
    const timer = setTimeout(() => setIntro(false), INTRO_MS)
    return () => { clearTimeout(timer); cancelAnimationFrame(zoom.current.frame) }
  }, [])
  // When there are more lanes than fit, it opens on the line.
  useLayoutEffect(() => { scroll.current!.scrollTop = lineY - scroll.current!.clientHeight / 2 }, [lineY])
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
      // It fires once more when the page has just been left.
      if (!scroll.current) return
      setHeight(sc.clientHeight)
      // Only for another width, or it would stop a jump under way.
      if (sc.clientWidth === width) { follow(); return }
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

  /** Brings what is selected to where neither the panel nor the edge covers it. */
  useEffect(() => {
    if (!something) return
    const frame = requestAnimationFrame(() => {
      const sc = scroll.current, e = sc?.querySelector('.bead[aria-pressed=true], .br.sel .br-bar, .pearl[aria-pressed=true]')
      if (!sc || !e) return
      const over = document.querySelector('[data-panel][aria-modal]')?.getBoundingClientRect()
      const r = e.getBoundingClientRect(), s = sc.getBoundingClientRect(), beside = over && over.left > s.left + 40
      const right = beside ? Math.min(s.right, over.left) : s.right, width = right - s.left
      const left = r.left >= s.left + 20 && r.right <= right - 20 ? 0 : r.width < width - 40 ? (r.left + r.right) / 2 - (s.left + right) / 2 : r.left - s.left - 40
      const top = r.top < s.top + AXIS || r.bottom > s.bottom - RIM ? r.top - s.top - s.height / 2 : 0
      if (left || top) sc.scrollBy({ left, top, behavior: glide() })
      // On a phone the panel comes from below.
      if (over && !beside) scrollBy({ top: r.top - top - over.top / 2, behavior: glide() })
    })
    return () => cancelAnimationFrame(frame)
  }, [selection])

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
    const sc = scroll.current!
    drag.current = e.pointerType === 'mouse' && e.button === 0 ? { x: e.clientX, y: e.clientY, left: sc.scrollLeft, top: sc.scrollTop, moved: false } : null
  }
  const move = (e: PointerEvent) => {
    const d = drag.current, sc = scroll.current!
    if (!d) return
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return
      d.moved = true
      sc.setPointerCapture(e.pointerId)
      sc.classList.add('grabbing')
    }
    sc.scrollTo(d.left - (e.clientX - d.x), d.top - (e.clientY - d.y))
  }
  const release = () => {
    scroll.current!.classList.remove('grabbing')
    // The click that ends a drag comes right after this.
    setTimeout(() => { drag.current = null })
  }
  const swallowDrag = (e: MouseEvent) => { if (drag.current?.moved) e.stopPropagation() }
  const seek = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect(), sc = scroll.current!
    sc.scrollLeft = ((e.clientX - r.left) / r.width) * sc.scrollWidth - sc.clientWidth / 2
  }

  const same = (s: Selection) => JSON.stringify(s) === JSON.stringify(selection)
  const toggle = (s: Selection) => (same(s) ? clear(true) : select(s))
  const curve = useMemo(() => loadCurve(data.load), [data])
  const pearls = data.years.filter(y => data.items[y][0].type !== 'milestone')
  const done = (y: number) => { const ms = data.items[y].flatMap(i => (i.type === 'mission' ? [i.mission] : [])); return ms.length > 0 && ms.every(m => m.status === 'done' || progress(m) === 1) }
  const note = family.vision?.statement && <><b>{t('Our vision', 'Visi kami')} · {family.vision.horizonYear}</b><span>{family.vision.statement}</span></>
  const noted = { className: `jr-note note-paper ${chosen ? 'serves' : ''}`, 'data-tie': 'vision' }

  return (
    <div ref={root} className={`journey ${something ? 'has-sel' : ''}`} style={{ '--span': span } as CSSProperties}>
      <div className="jr-bar">
        {home && (
          <div className="jr-keys">
            <button className="key sm" disabled={busy} onClick={write}>+ {t('Mission', 'Misi')}</button>
            {wide && chosen && own.has(chosen.id) && <button className="key sm" disabled={busy} onClick={() => addStep(chosen.id)}>+ {t('Milestone', 'Milestone')}</button>}
          </div>
        )}
        <div className="jr-keys" role="group" aria-label={t('Jump to', 'Lompat ke')}>
          <button className="key sm" onClick={() => jump('start')}>{t('Start', 'Awal')}</button>
          <button className="key sm" onClick={() => jump('now')}>{t('This year', 'Tahun ini')}</button>
          <button className="key sm" onClick={() => jump('end')}>{t('Heaven', 'Surga')}</button>
        </div>
        <div className="jr-keys">
          <button className="key sm sq" aria-label={t('Zoom out', 'Perkecil')} onClick={() => zoomTo(zoom.current.target * 0.66, { animate: true })}>−</button>
          <button className="key sm" onClick={() => zoomTo(fit(), { animate: true, toStart: true })}>{t('Whole journey', 'Seluruh perjalanan')}</button>
          <button className="key sm sq" aria-label={t('Zoom in', 'Perbesar')} onClick={() => zoomTo(zoom.current.target * 1.5, { animate: true })}>+</button>
        </div>
      </div>

      <header className="jr-head">
        <div>
          <h1>{familyName(family.name, t)}</h1>
          {children}
          {draft && family.missions.length > 0 && <p className="jr-draft">{t('A draft of your journey. Nobody outside the family sees this.', 'Rancangan perjalanan Anda. Tidak ada orang di luar keluarga yang melihatnya.')}</p>}
        </div>
        {note && (home ? <Link to="/vision" {...noted}>{note}</Link> : <div {...noted}>{note}</div>)}
      </header>

      <div className={`tl ${intro ? 'intro' : ''}`}>
        <div
          className="tl-scroll" ref={scroll} tabIndex={0} role="group"
          aria-label={t('Family timeline. Drag or scroll sideways to move through the years.', 'Linimasa keluarga. Seret atau gulir ke samping untuk menjelajah tahun.')}
          onScroll={follow} onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onClickCapture={swallowDrag}
          onClick={e => { if (something && !(e.target as Element).closest('button, path')) clear(true) }}
          onKeyDown={e => {
            const by = ({ ArrowRight: [120, 0], ArrowLeft: [-120, 0], ArrowDown: [0, 60], ArrowUp: [0, -60] } as Record<string, [number, number]>)[e.key]
            if (e.target !== e.currentTarget || !by || (by[1] && tall <= height)) return
            e.preventDefault()
            e.currentTarget.scrollBy(...by)
          }}
        >
          <div className="tl-track" style={{ height: tall, '--ly': `${lineY}px`, '--gap': `${gap}px` } as CSSProperties}>
            <div className="tl-axis" aria-hidden="true">
              {axisYears(data, ppy).map(y => <span key={y} style={at(y - data.start)}>{y}</span>)}
              {now >= data.start && now <= data.end && <em style={at(now - data.start)}>{t('now', 'kini')}</em>}
            </div>
            {axisYears(data, ppy).map(y => <i key={y} className="tl-guide" style={at(y - data.start)} />)}
            <svg className="tl-curve" viewBox={`0 0 ${span} 40`} height="40" preserveAspectRatio="none" aria-hidden="true">
              <path className="c-fill" d={`${curve}Z`} /><path className="c-line" d={curve} vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="tl-line" />
            {pearls.map((y, i) => (
              <button
                key={y} data-year={y} style={at(y - data.start, { '--i': i })} onClick={() => toggle({ kind: 'year', year: y })}
                className={`pearl ${data.items[y].some(it => it.type === 'vision') ? 'gold' : ''} ${done(y) ? 'done' : ''} ${chosen && Math.max(data.start, endYear(chosen)) === y ? `end ${chosen.flag}` : ''}`}
                aria-pressed={y === year} aria-label={`${y}: ${data.items[y].filter(it => it.type !== 'milestone').map(it => title(it, family, t)).join(', ')}`}
              />
            ))}
            {family.missions.toSorted((a, b) => a.startYear - b.startYear).map((m: PublicMission) => (
              <Branch
                key={m.id} family={family} mission={m} at={placed[m.id]} start={data.start} look={draft ? 'draft' : ''} locked={own.has(m.id)}
                selected={m === chosen} step={selection?.kind === 'milestone' && m === chosen ? selection.id : null}
                onMission={() => toggle({ kind: 'mission', id: m.id })} onStep={id => toggle({ kind: 'milestone', mission: m.id, id })}
              />
            ))}
            {!family.missions.length && (
              <p className="tl-empty">{home
                ? t('Your missions will branch off this line. Write the first one with “+ Mission”.', 'Misi Anda akan bercabang dari garis ini. Tulis yang pertama dengan “+ Misi”.')
                : t('Missions appear here once both partners confirm the roadmap.', 'Misi muncul di sini setelah kedua pasangan menyetujui peta jalan.')}</p>
            )}
          </div>
        </div>
        {up > 0 && <span className="tl-side" aria-hidden="true">{family.members.wife?.name ?? roleLabel('wife', t)}</span>}
        {low > 0 && <span className="tl-side low" aria-hidden="true">{family.members.husband?.name ?? roleLabel('husband', t)}</span>}
        <div className="tl-end" ref={heaven}>
          <span className="te-line" /><span className="te-mark">∞</span>
          <span className="te-label"><b>{t('Heaven', 'Surga')}</b><span>{t('our eternal home', 'rumah kekal kami')}</span></span>
        </div>
      </div>

      <div
        className="tl-mini" aria-hidden="true"
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); seek(e) }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e) }}
      >
        <i className="mm-line" />
        {data.years.map(y => <i key={y} className={`mm-dot ${pearls.includes(y) ? 'major' : ''} ${data.items[y].some(i => i.type === 'vision') ? 'gold' : ''}`} style={at(y - data.start)} />)}
        <span className="mm-win" ref={view} /><i className="mm-end" />
      </div>
      <p className="tl-key">{FLAGS.map(f => <FlagMark key={f} flag={f} />)}<span><i className="k-curve" />{t('How full each year is', 'Seberapa padat tiap tahun')}</span></p>

      {family.values.length > 0 && (
        <ul className="jr-values" aria-label={t('Family values', 'Nilai keluarga')}>
          {orderValues(family.values).map(v => <li key={v.id} data-tie={v.id} className={`tag ${chosen?.valueIds.includes(v.id) ? 'serves' : ''}`}>{valueName(v, t)}</li>)}
        </ul>
      )}
      <svg className="ties" ref={ties} aria-hidden="true">
        {chosen && ['vision', ...chosen.valueIds].filter(id => id !== 'vision' || family.vision?.statement).map(id => <path key={id} data-to={id} />)}
      </svg>
      {!home && selection && detail && createPortal(<Details family={family} />, detail)}
    </div>
  )
}
