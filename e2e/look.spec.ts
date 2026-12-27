import type { Page } from '@playwright/test'
import { seedFamily } from '../server/seed.ts'
import { expect, signInAs, test } from './fixtures.ts'

type Rgb = [number, number, number]
const light = (c: Rgb) => {
  const [r, g, b] = c.map(v => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [light(a), light(b)].sort((p, q) => q - p)
  return (hi + 0.05) / (lo + 0.05)
}
const hex = (h: string): Rgb => {
  expect(h, 'a color as six digits').toMatch(/^#[0-9a-f]{6}$/i)
  return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as Rgb
}

test('text and lines can be told from what they lie on', async ({ page }) => {
  await page.goto('/gallery')
  const color = async (name: string) => hex(await page.evaluate(n => getComputedStyle(document.documentElement).getPropertyValue(`--${n}`).trim(), name))
  for (const under of ['ivory', 'beige', 'cream']) for (const text of ['ink', 'ink-2']) {
    expect(contrast(await color(text), await color(under)), `${text} on ${under}`).toBeGreaterThanOrEqual(4.5)
  }
  for (const under of ['terracotta', 'lavender', 'sage', 'peach', 'mustard', 'sand']) {
    expect(contrast(await color('ink'), await color(under)), `ink on ${under}`).toBeGreaterThanOrEqual(4.5)
  }
  for (const line of ['edge-must', 'edge-want', 'edge-can', 'edge-line']) {
    expect(contrast(await color(line), await color('cream')), `${line} on cream`).toBeGreaterThanOrEqual(3)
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

test('no page has a text too faint to read', async ({ page, server }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const path of ['/gallery', '/f/example-santoso']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(await faint(page), path).toEqual([])
  }
  const { userIds } = await seedFamily(server.pool)
  await signInAs(page, server, userIds.wife)
  for (const path of ['/', '/family', '/vision', '/missions']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    expect(await faint(page), path).toEqual([])
  }
})

test('a key goes down when it is pressed', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse only')
  await page.goto('/gallery')
  const key = page.getByRole('banner').getByRole('button', { name: /start yours/i })
  const look = () => key.evaluate(e => { const s = getComputedStyle(e); return { shadow: s.boxShadow, move: s.transform } })
  const press = async () => {
    await key.hover()
    await page.mouse.down()
    await page.waitForTimeout(250)
    const pressed = await look()
    await page.mouse.move(5, 5)
    await page.mouse.up()
    return pressed
  }
  const up = await look()
  expect(up.shadow).toContain('inset')
  const down = await press()
  expect(down.shadow).not.toBe(up.shadow)
  expect(down.move).not.toBe('none')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect((await press()).move).toBe('none')
})
