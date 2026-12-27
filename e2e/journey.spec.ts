import type { Page } from '@playwright/test'
import { exampleFamilies } from '../shared/examples.ts'
import { endYear } from '../shared/years.ts'
import { seedFamily } from '../server/seed.ts'
import { addMission, call, expect, family, joinFamily, noSidewaysScroll, otherBrowser, panel, startFamily, test, watch, type Server } from './fixtures.ts'

const santoso = exampleFamilies(en => en)[0]
const line = (page: Page) => page.getByRole('group', { name: /^Family timeline/ })
const branch = (page: Page, name: string) => line(page).getByRole('button', { name: new RegExp(`^${name}`) })
const DRAFT = 'A draft of your journey. Nobody outside the family sees this.'

async function open(page: Page, path = '/f/example-santoso') {
  await page.goto(path)
  await expect(page.locator('.tl')).toBeVisible()
  await expect(page.locator('.tl.intro')).toHaveCount(0)
}
const zoom = async (page: Page, name: string, times = 1) => { for (let i = 0; i < times; i++) await page.getByRole('button', { name, exact: true }).click(); await settled(page) }
/** Waits until the zoom has come to rest. */
async function settled(page: Page) {
  let last = ''
  await expect.poll(async () => { const now = await line(page).evaluate(e => getComputedStyle(e).getPropertyValue('--ppy') + e.scrollLeft); const same = now === last; last = now; return same }, { intervals: [80] }).toBe(true)
}

test('missions branch off and return', async ({ page, server }) => {
  const problems = watch(page, server.url)
  await open(page)
  for (const zoomed of [false, true]) {
    if (zoomed) await zoom(page, 'Zoom in')
    const seen = await line(page).evaluate(sc => {
      const ppy = +getComputedStyle(sc).getPropertyValue('--ppy'), left = sc.querySelector('.tl-track')!.getBoundingClientRect().left + 56, main = sc.querySelector('.tl-line')!.getBoundingClientRect()
      return [...sc.querySelectorAll<HTMLElement>('.br')].map(b => {
        const [out, back] = [...b.querySelectorAll('.br-end')].map(e => e.getBoundingClientRect()), bar = b.querySelector('.br-bar')!.getBoundingClientRect()
        const upper = bar.top < main.top
        return {
          name: b.querySelector('button')!.getAttribute('aria-label')!, upper,
          from: (out.left - left) / ppy, to: (back.right - left) / ppy, ppy,
          meets: [out, back].map(e => (upper ? e.bottom : e.top) - (main.top + main.height / 2)), joined: [bar.left - out.right, back.left - bar.right],
        }
      })
    })
    expect(seen).toHaveLength(santoso.missions.length)
    for (const m of santoso.missions) {
      const b = seen.find(s => s.name.startsWith(m.title))!
      expect(Math.abs(b.from - (m.startYear - santoso.startingYear)) * b.ppy, `${m.title} leaves`).toBeLessThan(2)
      expect(Math.abs(b.to - (endYear(m) - santoso.startingYear)) * b.ppy, `${m.title} returns`).toBeLessThan(2)
      for (const off of [...b.meets, ...b.joined]) expect(Math.abs(off), m.title).toBeLessThan(2.5)
      expect(b.upper, m.title).toBe(m.shared || m.by === 'wife')
    }
  }
  await noSidewaysScroll(page)
  expect(problems).toEqual([])
})

test('no branch lies on another, no name under one', async ({ page }) => {
  await open(page)
  const check = async (when: string) => {
    const bad = await line(page).evaluate(sc => {
      const rect = (e: Element) => e.getBoundingClientRect(), bad: string[] = []
      const hit = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5
      const all = [...sc.querySelectorAll('.br')].map(b => ({
        name: b.querySelector('button')!.getAttribute('aria-label')!, bar: rect(b.querySelector('.br-bar')!), ends: [...b.querySelectorAll('.br-end')].map(rect),
        words: [...b.querySelectorAll('.br-name,.bead-name')].filter(e => getComputedStyle(e).visibility !== 'hidden' && rect(e).width).map(rect),
      }))
      for (const a of all) for (const b of all) {
        if (a !== b && hit(a.bar, b.bar)) bad.push(`${a.name} on ${b.name}`)
        for (const [i, w] of a.words.entries()) {
          if (a !== b && [b.bar, ...b.ends].some(e => hit(w, e))) bad.push(`words of ${a.name} under ${b.name}`)
          if (b.words.some((o, k) => (a !== b || i !== k) && hit(w, o))) bad.push(`words of ${a.name} on words of ${b.name}`)
        }
      }
      return bad
    })
    expect(bad, when).toEqual([])
  }
  await check('at first')
  await zoom(page, 'Whole journey')
  await check('all of it')
  await zoom(page, 'Zoom in', 6)
  await check('close up')
})

test('milestone names go before mission names', async ({ page }) => {
  await open(page)
  const visible = (what: string) => page.locator(`.tl ${what}`).evaluateAll(all => all.filter(e => getComputedStyle(e).display !== 'none').length)
  await zoom(page, 'Zoom in', 5)
  const close = [await visible('.br-name'), await visible('.bead-name')]
  expect(close[0]).toBe(santoso.missions.length)
  expect(close[1]).toBeGreaterThan(10)
  await zoom(page, 'Whole journey')
  const far = [await visible('.br-name'), await visible('.bead-name')]
  expect(far[1]).toBeLessThan(close[1] / 2)
  expect(far[0]).toBeGreaterThanOrEqual(1)
  expect(far[0]).toBeLessThanOrEqual(close[0])
  for (const m of santoso.missions) {
    await expect(branch(page, m.title)).toHaveCount(1)
    for (const s of m.milestones) expect(await line(page).getByRole('button', { name: s.title }).count(), s.title).toBeGreaterThan(0)
  }
})

test('a member sees their drafts before publishing', async ({ page, browser, server }) => {
  await startFamily(page, server)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await addMission(page, server, { title: 'Our own home', years: 5 })
  await Promise.all([open(page, '/journey'), open(ben.page, '/journey')])
  await expect(page.getByText(DRAFT)).toBeVisible()
  await expect(branch(page, 'Our own home')).toHaveAccessibleName(/only you can see this/)
  await expect(page.locator('.br.draft.locked')).toHaveCount(1)
  await expect(ben.page.locator('.br')).toHaveCount(0)
  expect(await ben.page.content()).not.toContain('Our own home')
  expect(await ben.page.locator('main').innerText()).not.toMatch(/\b1 mission/)

  await call(page, server, 'POST', '/missions/submit')
  await expect(branch(ben.page, 'Our own home')).toBeVisible()
  await expect(ben.page.locator('.br.draft.locked')).toHaveCount(0)
  await expect(ben.page.locator('.br.draft')).toHaveCount(1)
  await expect(page.locator('.br.draft.locked')).toHaveCount(0)
  await ben.context.close()
})

test('nobody else sees a draft', async ({ page, browser, server }) => {
  await startFamily(page, server)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  await addMission(page, server, { title: 'Our own home' })
  await call(page, server, 'POST', '/missions/submit')
  const { id } = await family(page, server), visitor = await otherBrowser(browser, server)
  for (const p of [page, visitor.page]) {
    await open(p, `/f/${id}`)
    await expect(p.getByText('Missions appear here once both partners confirm the roadmap.')).toBeVisible()
    await expect(p.locator('.br')).toHaveCount(0)
    await expect(p.getByText(DRAFT)).toHaveCount(0)
    expect(await p.locator('main').innerText()).not.toContain('Our own home')
  }
  expect(await (await visitor.page.request.get(`${server.url}/api/families/${id}`)).text()).not.toContain('Our own home')
  await visitor.context.close()
})

test('selecting raises one and dims the rest', async ({ page }) => {
  await open(page)
  const m = santoso.missions.find(m => m.years > 10)!, one = branch(page, m.title)
  const pick = () => page.locator('.br-name', { hasText: m.title }).click()
  await pick()
  await expect(one).toHaveAttribute('aria-pressed', 'true')
  await expect(panel(page).getByRole('heading', { name: m.title })).toBeVisible()
  await expect.poll(() => page.locator('.br:not(.sel)').first().evaluate(e => +getComputedStyle(e).opacity)).toBeLessThan(0.6)
  await expect.poll(() => page.locator('.br.sel').evaluate(e => +getComputedStyle(e).opacity)).toBe(1)
  await expect(page.locator('.jr-values .serves')).toHaveCount(m.valueIds.length)
  expect(await page.locator('.ties path').evaluateAll(all => all.every(p => /^M[\d.]+ [\d.]+ ?C/.test(p.getAttribute('d') ?? '')))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(one).toHaveAttribute('aria-pressed', 'false')
  await expect(one).toBeFocused()
  await expect(page.locator('.jr-values .serves')).toHaveCount(0)

  // Empty canvas, where there is no panel over it.
  if (page.viewportSize()!.width < 1200) return
  await pick()
  const box = (await line(page).boundingBox())!
  await page.mouse.click(box.x + 8, box.y + box.height - 8)
  await expect(one).toHaveAttribute('aria-pressed', 'false')
})

test('a year and a milestone open in the panel', async ({ page }) => {
  await open(page)
  const m = santoso.missions[0], s = m.milestones[0]
  await page.getByRole('button', { name: new RegExp(`^${endYear(m)}:`) }).click()
  await expect(panel(page).getByRole('heading', { name: m.title })).toBeVisible()
  await panel(page).getByRole('button', { name: 'Open mission' }).first().click()
  await expect(panel(page).getByRole('heading', { level: 2, name: m.title })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel(page).getByRole('heading', { level: 2, name: String(endYear(m)) })).toBeVisible()
  await expect(panel(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await line(page).getByRole('button', { name: `${s.title}, ${m.title}` }).press('Enter')
  await expect(panel(page).locator('.acts .this')).toContainText(s.title)
})

/** Twenty missions that all overlap, on one side. */
async function twenty(page: Page, server: Server) {
  await startFamily(page, server)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  for (let i = 0; i < 20; i++) await addMission(page, server, { title: `Mission number ${i + 1}`, startYear: new Date().getFullYear(), years: 3 + (i % 9) })
}
test('twenty missions can all be reached', async ({ page, server, isMobile }) => {
  test.setTimeout(45_000)
  await twenty(page, server)
  await open(page, '/journey')
  await expect(page.locator('.br')).toHaveCount(20)
  const tall = await line(page).evaluate(e => e.scrollHeight - e.clientHeight)
  expect(tall).toBeGreaterThan(40)
  if (!isMobile) {
    await line(page).evaluate(e => { e.scrollTop = 0 })
    const box = (await line(page).boundingBox())!
    await page.mouse.move(box.x + 20, box.y + box.height - 20)
    await page.mouse.down()
    await page.mouse.move(box.x + 20, box.y + box.height - 170, { steps: 6 })
    await page.mouse.up()
    expect(await line(page).evaluate(e => e.scrollTop)).toBeGreaterThan(Math.min(90, tall - 5))
  }
  for (let i = 1; i <= 20; i++) {
    const one = page.locator('.br-hit').nth(i - 1)
    await one.focus()
    const inside = () => one.evaluate(e => { const r = e.getBoundingClientRect(), s = e.closest('.tl-scroll')!.getBoundingClientRect(); return r.top >= s.top - 1 && r.bottom <= s.bottom + 1 && r.right > s.left && r.left < s.right })
    await expect.poll(inside, { message: `mission ${i}` }).toBe(true)
  }
  await noSidewaysScroll(page)
})

test('a very long name and a mission of no length', async ({ page, server }) => {
  await startFamily(page, server)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  const long = 'A mission with a very long name that goes on until it cannot fit on any branch'
  await addMission(page, server, { title: long, years: 4 })
  await addMission(page, server, { title: 'Soon', years: 0 })
  await call(page, server, 'POST', '/missions')
  await open(page, '/journey')
  await expect(branch(page, 'Untitled mission')).toHaveCount(1)
  const name = (await page.locator('.br-name', { hasText: 'very long name' }).boundingBox())!, bar = (await page.locator('.br', { hasText: 'very long name' }).boundingBox())!
  expect(name.x).toBeGreaterThanOrEqual(bar.x)
  expect(name.x + name.width).toBeLessThanOrEqual(bar.x + bar.width)
  await branch(page, 'Soon').click()
  await expect(panel(page)).toContainText('under a year')
  await noSidewaysScroll(page)
})

test('the journey on a phone', async ({ page, isMobile, server }) => {
  test.skip(!isMobile || page.viewportSize()!.width > 600, 'phone only')
  await seedFamily(server.pool)
  await open(page)
  const bead = page.locator('.bead').first()
  await bead.scrollIntoViewIfNeeded()
  const size = await bead.evaluate(e => { const s = getComputedStyle(e, '::before'); return [e.clientWidth - 2 * parseFloat(s.left), e.clientHeight - 2 * parseFloat(s.top)] })
  for (const side of size) expect(side).toBeGreaterThanOrEqual(40)
  const m = santoso.missions[2]
  await branch(page, m.title).press('Enter')
  await expect(panel(page).getByRole('heading', { name: m.title })).toBeVisible()
  await expect.poll(async () => {
    const bar = (await page.locator('.br.sel .br-bar').boundingBox())!, sheet = (await panel(page).boundingBox())!
    return bar.y > 60 && bar.y < sheet.y
  }).toBe(true)
  await noSidewaysScroll(page)
})
