import type { Page, TestInfo } from '@playwright/test'
import { seedFamily } from '../server/seed.ts'
import { addMission, call, dock, expect, family, goTo, joinFamily, noSidewaysScroll, openMenu, otherBrowser, panel, signInAs, startFamily, test, watch, type Server } from './fixtures.ts'

const size = (info: TestInfo) => info.project.name as 'desktop' | 'tablet' | 'phone'
const box = async (page: Page, what: string) => (await page.locator(what).boundingBox())!
const bell = (page: Page) => page.getByRole('banner').getByRole('button', { name: /^Notifications/ })
async function asMaya(page: Page, server: Server, options: Parameters<typeof seedFamily>[1] = {}) {
  const seeded = await seedFamily(server.pool, options)
  await signInAs(page, server, seeded.userIds.wife)
  await page.goto('/')
  await expect(dock(page)).toBeVisible()
  return seeded
}
const inviteLink = (page: Page, server: Server) => call(page, server, 'POST', '/family/invitation')

test('everything on the desk leads somewhere', async ({ page, server }) => {
  test.slow()
  const problems = watch(page, server.url)
  await asMaya(page, server)
  const count = await dock(page).getByRole('link').count()
  const seen: string[] = []
  for (let i = 0; i < count; i++) {
    const link = dock(page).getByRole('link').nth(i), to = (await link.getAttribute('href'))!
    await link.click()
    await expect(page).toHaveURL(server.url + to)
    await expect(link).toHaveAttribute('aria-current', 'page')
    await expect(dock(page).locator('[aria-current=page]')).toHaveCount(1)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).not.toContainText('nothing here')
    seen.push(to)
  }
  expect(seen).toEqual(count === 5 ? ['/', '/vision', '/values', '/missions', '/family'] : ['/', '/vision', '/values', '/missions?of=wife', '/missions?of=husband', '/family', '/gallery'])
  const links = await (await openMenu(page)).getByRole('link').evaluateAll(all => all.map(a => a.getAttribute('href')!))
  expect(links).toEqual(expect.arrayContaining(['/', '/vision', '/values', '/missions', '/family']))
  if (count === 5) expect(links).toContain('/gallery')
  for (const to of links) {
    await (await openMenu(page)).locator(`a[href="${to}"]`).click()
    await expect(page).toHaveURL(server.url + to)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  }
  expect(problems).toEqual([])
})

test('the frame keeps its shape', async ({ page, server }, info) => {
  if (size(info) === 'desktop') await page.setViewportSize({ width: 1440, height: 900 })
  await asMaya(page, server)
  await noSidewaysScroll(page)
  if (size(info) === 'phone') {
    await expect(dock(page).getByRole('link')).toHaveCount(5)
    await expect(page.locator('[data-rail]')).toBeHidden()
    await expect(panel(page)).toHaveCount(0)
    const d = await box(page, '.dock')
    expect(d.y + d.height).toBeLessThanOrEqual(844)
    return
  }
  const [rail, canvas] = [await box(page, '.rail'), await box(page, '#view')]
  expect(canvas.x).toBeGreaterThanOrEqual(rail.x + rail.width)
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
  if (size(info) === 'tablet') {
    expect(rail.width).toBeLessThan(90)
    await expect(panel(page)).toHaveCount(0)
    await expect(page.locator('.rail').getByRole('link', { name: /^Journey/ })).toBeVisible()
    return
  }
  const right = await box(page, '[data-panel]')
  expect([rail.width, right.width]).toEqual([206, 288])
  expect(right.x).toBeGreaterThanOrEqual(canvas.x + canvas.width)
  await expect(page.locator('.rail')).toContainText('8 values')
  await expect(page.locator('.rail')).toContainText('4 yours · 4 Adi’s')
})

test('one’s own and the partner’s missions are two places', async ({ page, browser, server }, info) => {
  test.skip(size(info) === 'phone', 'one place on a phone')
  await startFamily(page, server)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  await page.goto('/')
  const first = () => page.locator('#view h2').first()
  await dock(page).getByRole('link', { name: 'Missions of Ana' }).click()
  await expect(first()).toHaveText(/^Drafts/)
  const his = dock(page).getByRole('link', { name: 'Missions of Husband' })
  await expect(his).toHaveClass(/pending/)
  await his.click()
  await expect(first()).toHaveText('Missions of Husband')
  await expect(page.getByRole('link', { name: 'Invite your partner' }).first()).toBeVisible()
  await inviteLink(page, server)
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await expect(dock(page).getByRole('link', { name: 'Missions of Ben' })).not.toHaveClass(/pending/)
  await expect(first()).toHaveText('Missions of Ben')
  await ben.context.close()
})

test('news is read when it is looked at', async ({ page, browser, server }, info) => {
  await startFamily(page, server)
  await inviteLink(page, server)
  await page.goto('/')
  await expect(bell(page)).toHaveAccessibleName('Notifications')
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await expect(bell(page)).toHaveAccessibleName('Notifications, 1')
  if (size(info) === 'desktop') await expect(panel(page)).toContainText('Ben joined the family.')
  await page.reload()
  await expect(bell(page)).toHaveAccessibleName('Notifications, 1')
  await bell(page).click()
  await expect(panel(page)).toContainText('Ben joined the family.')
  await expect(panel(page)).toContainText('Waiting for you')
  await expect.poll(async () => (await call(page, server, 'GET', '/me')).notices.filter((n: { read: boolean }) => !n.read).length).toBe(0)
  await page.keyboard.press('Escape')
  if (size(info) !== 'desktop') await expect(panel(page)).toHaveCount(0)
  await expect(bell(page)).toBeFocused()
  await expect(bell(page)).toHaveAccessibleName('Notifications')
  await ben.context.close()
})

test('what is waiting and what comes next', async ({ page, server }) => {
  await page.clock.setFixedTime('2026-06-15')
  await startFamily(page, server)
  await call(page, server, 'DELETE', '/family/invitation')
  await page.goto('/gallery')
  await bell(page).click()
  await expect(panel(page).getByRole('link', { name: 'Invite your partner' })).toHaveAttribute('href', '/family')
  await expect(panel(page).getByRole('link', { name: 'Choose what your family values' })).toHaveAttribute('href', '/values')
  await expect(panel(page)).not.toContainText('Coming up')
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  await inviteLink(page, server)
  const id = await addMission(page, server, { title: 'Our own home', startYear: 2026, years: 5 })
  const step = await call(page, server, 'POST', `/missions/${id}/milestones`)
  await call(page, server, 'PATCH', `/missions/${id}/milestones/${step.id}`, { title: 'Buy the land', after: 2 })
  await expect(panel(page)).toContainText('Buy the land')
  await expect(panel(page)).toContainText('2028')
  await expect(panel(page).getByRole('link', { name: 'Invite your partner' })).toHaveCount(0)
  await panel(page).getByRole('link', { name: /Write your vision/ }).click()
  await expect(page).toHaveURL(/\/vision$/)
})

test('the family sheet on a phone', async ({ page, server }, info) => {
  test.skip(size(info) !== 'phone', 'phone only')
  await startFamily(page, server)
  await page.goto('/')
  await expect(page.getByText('Only this browser can open your family.')).toBeVisible()
  const opener = page.getByRole('button', { name: 'Menu of The Ana Family' })
  const menu = await openMenu(page)
  await expect(menu).toContainText('0 values')
  await expect(menu).toContainText('Not written yet')
  await expect(menu.getByRole('link', { name: 'Gallery' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(opener).toBeFocused()
  await openMenu(page)
  await menu.getByRole('button', { name: 'Bahasa Indonesia' }).click()
  await expect(menu).toContainText('Belum ditulis')
  await menu.getByRole('link', { name: 'Galeri' }).click()
  await expect(page).toHaveURL(/\/gallery$/)
  await expect(menu).toBeHidden()
})

test('a low window can still reach everything', async ({ page, server }, info) => {
  test.skip(size(info) !== 'desktop', 'desktop only')
  await page.setViewportSize({ width: 1280, height: 560 })
  await asMaya(page, server)
  await dock(page).getByRole('link', { name: 'Gallery' }).scrollIntoViewIfNeeded()
  await expect(dock(page).getByRole('link', { name: 'Gallery' })).toBeInViewport({ ratio: 1 })
  await goTo(page, 'Family')
  await page.getByRole('link', { name: 'Continue', exact: true }).scrollIntoViewIfNeeded()
  await expect(page.getByRole('link', { name: 'Continue', exact: true })).toBeInViewport({ ratio: 1 })
})

test('people without a family have a desk of their own', async ({ page, server }) => {
  await call(page, server, 'POST', '/auth/sign-in/anonymous', {})
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'My missions' })).toBeVisible()
  await expect(dock(page).getByRole('link')).toHaveText(['My missions', 'Gallery'])
  await expect(page.getByRole('button', { name: 'Start our family' })).toBeVisible()
  await expect(page.getByText('Three ways to flag a mission')).toBeVisible()
  await expect(page.locator('.rail').getByRole('link', { name: /Vision|Values/ })).toHaveCount(0)
  await goTo(page, 'Gallery')
  await expect(page).toHaveURL(/\/gallery$/)
  await noSidewaysScroll(page)
  expect(await family(page, server)).toBeFalsy()
})
