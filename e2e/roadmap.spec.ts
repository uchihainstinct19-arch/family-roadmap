import type { Page } from '@playwright/test'
import { seedFamily } from '../server/seed.ts'
import { expect, noSidewaysScroll, signInAs, test, watch } from './fixtures.ts'

const SANTOSO = '/f/example-santoso'
const line = (page: Page) => page.getByRole('group', { name: /^Family timeline/ })
const year = (page: Page, y: number) => page.getByRole('button', { name: new RegExp(`^${y}:`) })
/** A year is chosen by its dot; the button around it has no width of its own. */
const choose = (page: Page, y: number) => year(page, y).locator('.tl-dot').click()
const panel = (page: Page) => page.locator('.tl-detail')
const trackWidth = (page: Page) => page.locator('.tl-track').evaluate(e => e.clientWidth)
async function open(page: Page, path = SANTOSO) {
  await page.goto(path)
  await expect(page.locator('.tl')).toBeVisible()
}

test('Heaven is always there', async ({ page, server }) => {
  const problems = watch(page, server.url)
  await open(page)
  const heaven = page.locator('.tl-end')
  const check = async () => {
    await expect(heaven).toBeInViewport({ ratio: 0.9 })
    await expect(heaven).toContainText('∞')
    await expect(heaven).toContainText('Heaven')
    expect(await heaven.innerText()).not.toMatch(/\d/)
  }
  await heaven.scrollIntoViewIfNeeded()
  await check()
  await line(page).evaluate(e => { e.scrollLeft = e.scrollWidth })
  await check()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await check()
  expect(await heaven.evaluate(e => e.tagName)).toBe('DIV')
  await expect(heaven.getByRole('link')).toHaveCount(0)
  await noSidewaysScroll(page)
  expect(problems).toEqual([])
})

test('a year opens in place', async ({ page }) => {
  await open(page)
  await expect(panel(page).getByRole('heading')).toHaveCount(0)
  await choose(page, 2028)
  await expect(page).toHaveURL(new RegExp(`${SANTOSO}$`))
  await expect(year(page, 2028)).toHaveAttribute('aria-expanded', 'true')
  await expect(panel(page).getByRole('heading', { name: 'Be debt-free and secure' })).toBeVisible()
  await expect(panel(page).getByText('≈ 3 years').first()).toBeVisible()
  const boxes = panel(page).getByRole('checkbox')
  expect(await boxes.count()).toBeGreaterThan(0)
  for (const box of await boxes.all()) await expect(box).toBeDisabled()
  await noSidewaysScroll(page)
  await page.keyboard.press('Escape')
  await expect(panel(page).getByRole('heading')).toHaveCount(0)
  await expect(year(page, 2028)).toBeFocused()
  await expect(year(page, 2028)).toHaveAttribute('aria-expanded', 'false')
})

test('zoom and jump', async ({ page }) => {
  await page.clock.setFixedTime('2026-06-15')
  await open(page)
  const before = await trackWidth(page)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect.poll(() => trackWidth(page)).toBeGreaterThan(before * 1.3)
  await line(page).evaluate(e => { e.scrollLeft = e.scrollWidth })
  await page.getByRole('button', { name: 'This year' }).click()
  await line(page).scrollIntoViewIfNeeded()
  await expect(line(page).locator('em', { hasText: 'now' })).toBeInViewport()
  await page.getByRole('button', { name: 'Whole journey' }).click()
  await expect.poll(() => line(page).evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1)
  await line(page).scrollIntoViewIfNeeded()
  await expect(year(page, 2045).locator('.tl-dot')).toBeInViewport()
})

test('ctrl and wheel zoom around the pointer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no wheel')
  await open(page)
  await year(page, 2028).scrollIntoViewIfNeeded()
  const dot = year(page, 2028).locator('.tl-dot')
  await line(page).evaluate(e => { e.scrollLeft = 60 })
  const box = (await dot.boundingBox())!
  const before = await trackWidth(page)
  await page.mouse.move(box.x + 7, box.y + 7)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -300)
  await page.keyboard.up('Control')
  await expect.poll(() => trackWidth(page)).toBeGreaterThan(before)
  expect(Math.abs((await dot.boundingBox())!.x - box.x)).toBeLessThan(4)
})

test('two fingers zoom', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only')
  await open(page)
  await line(page).scrollIntoViewIfNeeded()
  const box = (await line(page).boundingBox())!, y = box.y + 60
  const before = await trackWidth(page)
  const cdp = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', spread?: number) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: spread === undefined ? [] : [{ x: box.x + 120 - spread, y, id: 1 }, { x: box.x + 120 + spread, y, id: 2 }],
  })
  await touch('touchStart', 20)
  for (const spread of [30, 45, 60]) await touch('touchMove', spread)
  await touch('touchEnd')
  await expect.poll(() => trackWidth(page)).toBeGreaterThan(before * 1.8)
  expect(await page.evaluate(() => visualViewport!.scale)).toBeCloseTo(1, 1)
})

test('reading by keyboard', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await line(page).focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => line(page).evaluate(e => e.scrollLeft)).toBeGreaterThan(80)
  await page.keyboard.press('Tab')
  await expect(line(page).getByRole('button').first()).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(panel(page).getByRole('heading', { name: 'Foundation' })).toBeVisible()
})

test('dragging does not open a year', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse only')
  await open(page)
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect.poll(() => line(page).evaluate(e => e.scrollWidth - e.clientWidth)).toBeGreaterThan(200)
  await line(page).evaluate(e => { e.scrollLeft = 0 })
  await line(page).scrollIntoViewIfNeeded()
  const box = (await year(page, 2028).locator('.tl-dot').boundingBox())!
  await page.mouse.move(box.x + 7, box.y + 7)
  await page.mouse.down()
  await page.mouse.move(box.x - 193, box.y + 7, { steps: 8 })
  await page.mouse.up()
  expect(await line(page).evaluate(e => e.scrollLeft)).toBeGreaterThan(150)
  await expect(panel(page).getByRole('heading')).toHaveCount(0)
  await choose(page, 2028)
  await expect(panel(page).getByRole('heading').first()).toBeVisible()
})

test('a journey that starts in the future', async ({ page }) => {
  await page.clock.setFixedTime('2026-06-15')
  await open(page, '/f/example-tan')
  await expect(line(page).locator('em', { hasText: 'now' })).toHaveCount(0)
  await line(page).evaluate(e => { e.scrollLeft = e.scrollWidth })
  await page.getByRole('button', { name: 'This year' }).click()
  await expect(page.getByRole('status')).toHaveText('The journey starts in 2027')
  await expect.poll(() => line(page).evaluate(e => e.scrollLeft)).toBe(0)
})

test('reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(SANTOSO)
  await choose(page, 2028)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBe(0)
})

test('opening a family by its address', async ({ page }) => {
  await open(page)
  await expect(page.locator('.sample-bar')).toContainText('The Santoso Family · example family, shown read-only')
  await page.getByRole('link', { name: 'Back to the gallery' }).click()
  await expect(page).toHaveURL(/\/gallery$/)
  await page.goto('/f/example-nobody')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('nothing here')
  await page.goto('/f/abcdefghjk')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('nothing here')
})

const drawer = (page: Page) => page.getByRole('dialog')
const branch = (page: Page, name: string) => page.getByRole('region', { name: new RegExp(`^${name}`) })

test('the whole map is there', async ({ page, server }) => {
  const problems = watch(page, server.url)
  const { publicId } = await seedFamily(server.pool)
  await open(page, `/f/${publicId}`)
  await expect(page.locator('.sample-bar')).toHaveText(/The Santoso Family · shown read-only/)
  await expect(page.getByRole('heading', { level: 1, name: 'The Santoso Family' })).toBeVisible()
  await expect(page.getByText('Build a loving family that grows together').first()).toBeVisible()
  await expect(page.getByText(/^Version 1 · /)).toBeVisible()
  await expect(page.locator('.tile')).toHaveCount(4)
  for (const name of ['01—Journey', '02—Connect', '03—Values']) await expect(page.getByRole('heading', { level: 2, name })).toBeVisible()
  await expect(page.getByText('A plan tells you what to do.')).toBeVisible()
  await expect(page.getByText('A family map tells you why.')).toBeVisible()
  expect(await page.content()).not.toContain('PRIVATE-')
  await noSidewaysScroll(page)
  expect(problems).toEqual([])
})

test('connect groups missions by priority', async ({ page }) => {
  await open(page)
  for (const [name, count] of [['Must have', 3], ['Could have', 2], ['Want to have', 3], ['Later', 0]] as const) {
    await expect(branch(page, name).locator('.node em')).toHaveText(String(count))
    await expect(branch(page, name).getByRole('button')).toHaveCount(count)
  }
  await expect(page.getByText('“Does this mission connect to our vision?”')).toBeVisible()
  // Around the vision on a wide screen; two tiles a row on a tablet; one under the other on a phone.
  const width = page.viewportSize()!.width
  await expect.poll(async () => {
    const [must, could, want] = await Promise.all(['Must have', 'Could have', 'Want to have'].map(async n => (await branch(page, n).boundingBox())!))
    return [Math.sign(Math.round(could.x - must.x)), Math.sign(Math.round(want.x - must.x))]
  }).toEqual(width > 940 ? [0, 1] : width > 520 ? [1, 0] : [0, 0])
})

test('a mission opens read-only', async ({ page }) => {
  await open(page)
  const opener = branch(page, 'Must have').getByRole('button', { name: /Be debt-free and secure/ })
  await opener.click()
  await expect(drawer(page).getByRole('heading', { name: 'Be debt-free and secure' })).toBeVisible()
  await expect(drawer(page).locator('.card-meta')).toContainText('MUST')
  for (const text of ['≈ 3 years', 'Financial Responsibility', 'Emergency fund complete', 'No consumer debt and six months of living costs set aside.']) {
    await expect(drawer(page).getByText(text, { exact: true })).toBeVisible()
  }
  for (const field of await drawer(page).locator('input, textarea, select').all()) await expect(field).toBeDisabled()
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement!.closest('dialog')))).toBe(true)
  }
  await noSidewaysScroll(page)
  await page.keyboard.press('Escape')
  await expect(drawer(page)).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('Escape closes the mission first, then the year', async ({ page }) => {
  await open(page)
  await choose(page, 2028)
  await panel(page).getByRole('button', { name: 'Raise children who love learning' }).click()
  await expect(drawer(page).getByRole('heading', { name: 'Raise children who love learning' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(drawer(page)).toHaveCount(0)
  await expect(panel(page).getByRole('heading', { name: 'Be debt-free and secure' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel(page).getByRole('heading')).toHaveCount(0)
})

test('nothing leads into editing', async ({ page, server }) => {
  const { publicId } = await seedFamily(server.pool)
  await open(page, `/f/${publicId}`)
  await choose(page, 2028)
  const links = await page.locator('main a').evaluateAll(all => all.map(a => a.getAttribute('href')))
  expect(links).toEqual(['/gallery'])
})

test('a family with nothing published', async ({ page, server }) => {
  const problems = watch(page, server.url)
  const { publicId } = await seedFamily(server.pool, { published: false, partner: false })
  await open(page, `/f/${publicId}`)
  await expect(page.getByText('Waiting for the partner to join')).toBeVisible()
  await expect(page.getByText('Missions appear here once both partners confirm the roadmap.')).toBeVisible()
  for (const name of ['Must have', 'Want to have', 'Could have', 'Later']) await expect(branch(page, name)).toContainText('Nothing here yet')
  await expect(page.locator('.duo b')).toHaveText('Maya')
  expect(problems).toEqual([])
})

test('the matrix keeps two columns', async ({ page }) => {
  await open(page)
  const box = async (name: string) => (await page.getByRole('region', { name: new RegExp(name) }).boundingBox())!
  await expect.poll(async () => {
    const [now, over, share] = await Promise.all([box('Live it now'), box('Build over time'), box('Share the load')])
    return Math.abs(now.y - over.y) < 1 && over.x > now.x + now.width && Math.abs(share.x - now.x) < 1 && share.y > now.y + now.height
  }).toBe(true)
  await expect(page.getByRole('region', { name: /Live it now/ })).toContainText('Togetherness')
})

test('a member at home', async ({ page, server }) => {
  const { publicId, userIds } = await seedFamily(server.pool, { listed: false })
  await signInAs(page, server, userIds.wife)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'The Santoso Family' })).toBeVisible()
  await expect(page).toHaveURL(`${server.url}/`)
  await expect(page.locator('.sample-bar')).toHaveCount(0)
  await expect(page.locator('.start-cta')).toHaveCount(0)
  await choose(page, 2028)
  await expect(panel(page).getByRole('heading', { name: 'Be debt-free and secure' })).toBeVisible()
  await page.goto(`/f/${publicId}`)
  await expect(page.locator('.sample-bar')).toBeVisible()
})
