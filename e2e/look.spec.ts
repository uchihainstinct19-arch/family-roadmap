import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import type { Page } from '@playwright/test'
import { seedFamily } from '../server/seed.ts'
import { call, details, expect, openMenu, signInAs, startFamily, test, type Server } from './fixtures.ts'

type Rgb = [number, number, number]
const light = (c: Rgb) => {
  const [r, g, b] = c.map(v => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [light(a), light(b)].sort((p, q) => q - p)
  return (hi + 0.05) / (lo + 0.05)
}
const THEMES = ['light', 'dark'] as const

for (const colorScheme of THEMES) test(`text and lines can be told from what they lie on, ${colorScheme}`, async ({ page }) => {
  await page.emulateMedia({ colorScheme })
  await page.goto('/gallery')
  const color = (name: string) => page.evaluate(n => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.color = `var(--${n})`
    const c = getComputedStyle(probe).color.match(/\d+/g)!.map(Number)
    probe.remove()
    return c as [number, number, number]
  }, name)
  const pairs: [string[], string[], number][] = [
    [['ink', 'ink-2'], ['bg', 'surface', 'card', 'soft'], 4.5],
    [['ink'], ['must-soft', 'want-soft', 'can-soft', 'gold-soft', 'accent-soft', 'label'], 4.5],
    [['on-accent'], ['accent'], 4.5], [['gold-ink'], ['gold-soft', 'bg'], 4.5], [['warn', 'danger', 'ok'], ['surface', 'card'], 4.5],
    [['must', 'want', 'can', 'mark', 'main', 'accent', 'gold'], ['surface', 'card'], 3],
  ]
  for (const [over, under, least] of pairs) for (const o of over) for (const u of under) {
    expect.soft(contrast(await color(o), await color(u)), `${o} on ${u}`).toBeGreaterThanOrEqual(least)
  }
})

/** Every visible text that is too faint for what lies behind it. Behind a gradient, both of its ends count. */
const faint = (page: Page) => page.evaluate(() => {
  const nums = (s: string) => [...s.matchAll(/rgba?\(([^)]+)\)/g)].map(m => m[1].split(/[ ,/]+/).map(Number))
  const lum = (c: number[]) => {
    const [r, g, b] = c.slice(0, 3).map(v => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const behind = (e: Element | null): number[][] => {
    for (; e; e = e.parentElement) {
      const s = getComputedStyle(e)
      const stops = nums(s.backgroundImage.replace(/url\("[^"]*"\)/g, '')).filter(c => (c[3] ?? 1) > 0.9)
      if (stops.length) return stops
      const [c] = nums(s.backgroundColor)
      if (c && (c[3] ?? 1) > 0.9) return [c]
    }
    return [[255, 255, 255]]
  }
  const found: string[] = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const e = walker.currentNode.parentElement!, text = walker.currentNode.textContent!.trim()
    if (!text || e.closest('svg, script, style, :disabled, [aria-hidden=true], .sr, .skip') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const s = getComputedStyle(e), size = parseFloat(s.fontSize)
    const need = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5
    const [c] = nums(s.color)
    for (const b of behind(e)) {
      const [hi, lo] = [lum(c), lum(b)].sort((p, q) => q - p), ratio = (hi + 0.05) / (lo + 0.05)
      if (ratio < need) { found.push(`${ratio.toFixed(2)} ${e.className || e.tagName}: ${text.slice(0, 40)}`); break }
    }
  }
  return [...new Set(found)]
})

/** The pages that open once the review has begun. */
const LATER = ['/ready', '/compare', '/review', '/plan']
const begin = (server: Server) => server.pool.query("update family set review_state = 'finished'; update mission set planned = position % 3 <> 0")

for (const colorScheme of THEMES) test(`no page has a text too faint to read, ${colorScheme}`, async ({ page, server }) => {
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme })
  for (const path of ['/gallery', '/f/example-santoso']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect.soft(await faint(page), path).toEqual([])
  }
  const { userIds } = await seedFamily(server.pool)
  await begin(server)
  await signInAs(page, server, userIds.wife)
  for (const [path, first] of [['/', '.db button'], ['/journey', '.br-hit'], ['/family', ''], ['/values', '.vchip'], ['/vision', '.vb-m'], ['/missions', '.mcard'], ...LATER.map(p => [p, ''])]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    expect.soft(await faint(page), path).toEqual([])
    if (!first) continue
    await page.locator(first).first().click()
    await expect(details(page)).toBeVisible()
    expect.soft(await faint(page), `${path}, something selected`).toEqual([])
  }
})

test('a button answers to the pointer and shows the focus', async ({ page }, { project }) => {
  test.skip(project.name !== 'desktop', 'mouse only')
  await page.goto('/gallery')
  const button = page.getByRole('banner').getByRole('button', { name: /start yours/i }), look = () => button.evaluate(e => getComputedStyle(e).backgroundColor)
  const before = await look()
  await button.hover()
  await expect.poll(look).not.toBe(before)
  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => { const s = getComputedStyle(document.activeElement!); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2 })).toBe(true)
})

/** Writes down everything the page's scripts set in motion. */
const record = (page: Page) => page.addInitScript(() => {
  const seen: { what: string; ms: number }[] = (window as any).moved = []
  const animate = Element.prototype.animate
  Element.prototype.animate = function (frames, options) {
    seen.push({ what: this.matches('[data-panel]') ? 'panel' : this.className, ms: typeof options === 'number' ? options : Number(options?.duration) + (options?.delay ?? 0) })
    return animate.call(this, frames, options)
  }
})
const moved = (page: Page) => page.evaluate(() => (window as any).moved as { what: string; ms: number }[])

test('the panel slides in, and a card that changes place settles there', async ({ page, server }) => {
  await record(page)
  await startFamily(page, server)
  for (const name of ['Faith', 'Love']) await call(page, server, 'POST', '/family/values', { name })
  await page.goto('/values')
  await page.locator('button.vchip').filter({ hasText: 'Faith' }).click()
  await expect.poll(async () => (await moved(page)).filter(m => m.what === 'panel').length).toBeGreaterThan(0)
  expect((await moved(page)).filter(m => m.what.startsWith('vchip'))).toEqual([])
  await details(page).getByRole('button', { name: 'Live it now' }).click()
  await expect(page.getByRole('region', { name: /^Live it now/ })).toContainText('Faith')
  await expect.poll(async () => (await moved(page)).filter(m => m.what.startsWith('vchip')).length).toBeGreaterThan(0)
  for (const m of await moved(page)) expect(m.ms, m.what).toBeLessThanOrEqual(350)
  // It comes to rest where the page puts it.
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[data-panel], .vchip')].map(e => getComputedStyle(e).transform + getComputedStyle(e).opacity))).toEqual(['none1', 'none1', 'none1'])
})

test('with reduced motion nothing moves on any page', async ({ page, server }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await record(page)
  const { publicId, userIds } = await seedFamily(server.pool, { published: false })
  await begin(server)
  const still = async (where: string) => {
    expect(await page.evaluate(() => document.getAnimations().map(a => (a as CSSAnimation).animationName ?? 'transition')), where).toEqual([])
    expect(await moved(page), where).toEqual([])
  }
  const visit = async (path: string) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await still(path)
  }
  for (const path of ['/gallery', `/f/${publicId}`, `/f/${publicId}?view=vision`, `/f/${publicId}?view=values`, '/faq', '/nowhere']) await visit(path)
  await signInAs(page, server, userIds.wife)
  for (const [path, first] of [['/', '.db button'], ['/journey', '.br-hit'], ...LATER.map(p => [p, '']), ['/family', ''], ['/vision', '.vb-m'], ['/values', '.vchip'], ['/missions', '.mcard']]) {
    await visit(path)
    if (!first) continue
    await page.locator(first).first().click()
    await expect(details(page)).toBeVisible()
    await still(`${path}, something selected`)
  }
})

test('the first script stays small', () => {
  const dir = new URL('../client/dist/assets/', import.meta.url), file = readdirSync(dir).find(f => /^index-.*\.js$/.test(f))!
  expect(gzipSync(readFileSync(new URL(file, dir))).length).toBeLessThanOrEqual(139_272 + 40_960)
})

/** Every text that is cut off, or sticks out of the panel it belongs to. The journey, the yearly plan and the row of steps scroll sideways, so they may. */
const cut = (page: Page) => page.evaluate(() => {
  const found: string[] = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const e = walker.currentNode.parentElement!, text = walker.currentNode.textContent!.trim()
    if (!text || e.closest('svg, script, style, option, .sr, .skip, .tl, .plan, .steps, .toast') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const range = document.createRange()
    range.selectNodeContents(walker.currentNode)
    const r = range.getBoundingClientRect()
    if (r.width <= 1) continue
    for (let box: Element | null = e; box; box = box.parentElement) {
      const s = getComputedStyle(box)
      if (s.clipPath !== 'none') break
      const clips = s.overflowX !== 'visible'
      // Shortened on purpose, with an ellipsis.
      if (clips && (s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none')) break
      const b = box.getBoundingClientRect(), keeps = clips || box.matches('button, .btn, .key, .tag, .tile, .panel, .note-paper, .clay, section, body')
      if (keeps && (r.left < b.left - 1 || r.right > b.right + 1)) { found.push(`${text.slice(0, 30)} in ${box.className || box.tagName}`); break }
    }
  }
  return [...new Set(found)]
})

for (const lang of ['en', 'id'] as const) {
  test(`nothing scrolls sideways or is cut off with the longest names, in ${lang}`, async ({ page, server }) => {
    test.setTimeout(60_000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(l => localStorage.setItem('lang', l), lang)
    const { publicId, userIds } = await seedFamily(server.pool)
    await begin(server)
    const word = (n: number) => 'Kebersamaanselamanyadalamkasihsayang'.repeat(4).slice(0, n)
    await server.pool.query('update family set name = $1', [word(60)])
    await server.pool.query('update family_member set name = role::text || $1', [word(22)])
    await server.pool.query('update family_value set preset_key = null, name = left(id::text, 4) || $1 where position = 0', [word(36)])
    await server.pool.query('update mission set title = $1', [word(80)])
    await server.pool.query('update mission_milestone set title = $1', [word(80)])
    await server.pool.query('update family_vision set title = $1, statement = $2', [word(80), word(140)])
    const look = async (where: string) => {
      // One after the other, so that one run names everything there is to repair.
      const view = await page.evaluate(() => { const v = document.getElementById('view')!; return Math.max(document.documentElement.scrollWidth - innerWidth, v.scrollWidth - v.clientWidth) })
      expect.soft(view, `${where} scrolls sideways`).toBeLessThanOrEqual(0)
      expect.soft(await cut(page), where).toEqual([])
    }
    const visit = async (path: string) => {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
      await page.waitForLoadState('networkidle')
      await look(path)
    }
    for (const path of ['/gallery', `/f/${publicId}`, `/f/${publicId}?view=vision`, `/f/${publicId}?view=values`, '/faq', '/nowhere', '/join/nothing']) await visit(path)
    await signInAs(page, server, userIds.wife)
    for (const [path, first] of [['/', '.db button'], ['/journey', '.br-hit'], ...LATER.map(p => [p, '']), ['/family', ''], ['/vision', '.vb-m'], ['/values', '.vchip'], ['/missions', '.mcard'], ['/gallery', '']]) {
      await visit(path)
      if (!first) continue
      await page.locator(first).first().click()
      await expect(details(page)).toBeVisible()
      await look(`${path}, something selected`)
    }
  })
}

/** Everything to press that is smaller than a finger needs. Words inside a sentence may be, and so may the names in the 3D picture, which lie close together. */
const small = (page: Page) => page.evaluate(() => {
  const found: string[] = []
  for (const e of document.querySelectorAll<HTMLElement>('a, button, select, label.check, input:not([type=checkbox], [type=file])')) {
    if (e.matches(':disabled, .skip, p a, p button, .m3d-labels *') || e.closest('[inert], [aria-hidden=true]') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const r = e.getBoundingClientRect(), more = getComputedStyle(e, '::before'), out = more.content !== 'none' && more.position === 'absolute'
    const grow = (a: string, b: string) => (out ? Math.max(0, -parseFloat(a)) + Math.max(0, -parseFloat(b)) : 0)
    const [w, h] = [r.width + grow(more.left, more.right), r.height + grow(more.top, more.bottom)]
    if (w < 39.5 || h < 39.5) found.push(`${Math.round(w)}x${Math.round(h)} ${e.className || e.tagName}: ${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 20)}`)
  }
  return [...new Set(found)]
})

test('everything to press is big enough for a finger', async ({ page, server }, { project }) => {
  test.skip(project.name === 'desktop', 'touch only')
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const { publicId, userIds } = await seedFamily(server.pool, { published: false })
  await server.pool.query('update mission set submitted_at = null')
  const visit = async (path: string) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect.soft(await small(page), path).toEqual([])
  }
  for (const path of ['/gallery', '/f/example-santoso', `/f/${publicId}?view=vision`, '/faq', '/nowhere']) await visit(path)
  await signInAs(page, server, userIds.wife)
  for (const [path, first] of [['/', '.db button'], ['/journey', '.br-hit'], ...LATER.map(p => [p, '']), ['/family', ''], ['/vision', '.vb-m'], ['/values', '.vchip'], ['/missions', '.mcard']]) {
    await visit(path)
    if (!first) continue
    await page.locator(first).first().click()
    await expect(details(page)).toBeVisible()
    expect.soft(await small(page), `${path}, something selected`).toEqual([])
  }
  if (project.name === 'phone') {
    await page.goto('/')
    await expect(page.locator('.desk-dock')).toBeVisible()
    await openMenu(page)
    expect.soft(await small(page), 'menu').toEqual([])
  }
})
