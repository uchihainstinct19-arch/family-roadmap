import type { Page, TestInfo } from '@playwright/test'
import { seedFamily } from '../server/seed.ts'
import { addMission, call, details, dock, expect, family, goTo, joinFamily, noSidewaysScroll, openMenu, otherBrowser, panel, signInAs, startFamily, test, watch, type Server } from './fixtures.ts'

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

const branch = (page: Page) => page.locator('.br')
async function newMission(page: Page) {
  await expect(dock(page)).toBeVisible()
  return (await openMenu(page)).getByRole('button', { name: /New mission/ })
}
/** Ana's family with one value and these missions. Gives their ids. */
async function asAna(page: Page, server: Server, ...missions: object[]) {
  await startFamily(page, server)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  const ids: string[] = []
  for (const m of missions) ids.push(await addMission(page, server, m))
  return ids
}

test('a mission is edited beside the journey', async ({ page, server }, info) => {
  await asAna(page, server, { title: 'Our own home', startYear: 2027, years: 4 })
  await page.goto('/')
  await branch(page).locator('.br-hit').click()
  const title = details(page).getByRole('textbox', { name: 'Mission title' })
  await expect(title).toHaveValue('Our own home')
  if (size(info) === 'desktop') expect((await box(page, '[data-panel]')).width).toBe(400)
  const from = () => branch(page).evaluate(e => (e as HTMLElement).style.getPropertyValue('--d'))
  const before = Number(await from())
  await details(page).getByRole('spinbutton', { name: 'Start year' }).fill('2030')
  await expect.poll(async () => Number(await from())).toBe(before + 3)
  await expect(title).toHaveValue('Our own home')
  await noSidewaysScroll(page)
})

test('a new mission from any page', async ({ page, server }, info) => {
  await asAna(page, server)
  let count = 0
  for (const path of ['/', '/vision', '/values', '/family']) {
    await page.goto(path)
    const button = await newMission(page)
    await (size(info) === 'phone' ? button.click() : button.dblclick())
    await expect(details(page).getByRole('textbox', { name: 'Mission title' })).toBeFocused()
    await expect(page).toHaveURL(server.url + path)
    expect((await family(page, server)).written.mine).toHaveLength(++count)
  }
})

test('why no mission can be written now', async ({ page, server }) => {
  await startFamily(page, server)
  await page.goto('/')
  await (await newMission(page)).click()
  await expect(details(page)).toContainText('Choose at least one value first.')
  await details(page).getByRole('link', { name: 'Choose your values' }).click()
  await expect(page).toHaveURL(/\/values$/)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  await addMission(page, server, { title: 'Our own home' })
  await call(page, server, 'POST', '/missions/submit')
  await page.goto('/')
  await (await newMission(page)).click()
  await expect(details(page)).toContainText('Your missions are submitted')
  await details(page).getByRole('button', { name: 'Reopen my missions' }).click()
  await details(page).getByRole('button', { name: 'Write a mission' }).click()
  await expect(details(page).getByRole('textbox', { name: 'Mission title' })).toBeFocused()
  expect((await family(page, server)).written.mine.map(m => m.submitted)).toEqual([false, false])
})

test('the partner reopens while their mission is open', async ({ page, browser, server }) => {
  await asAna(page, server, { title: 'Our own home', years: 4 })
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await call(page, server, 'POST', '/missions/submit')
  await ben.page.goto('/')
  await branch(ben.page).locator('.br-hit').click()
  await expect(details(ben.page).getByRole('heading', { name: 'Our own home' })).toBeVisible()
  await call(page, server, 'POST', '/missions/reopen')
  await expect(ben.page.locator('.toast')).toHaveText('Ana is revising these missions')
  await expect(details(ben.page)).toHaveCount(0)
  await expect(branch(ben.page)).toHaveCount(0)
  await expect(ben.page.locator('body')).not.toContainText('Our own home')
  await ben.context.close()
})

test('turning the tablet keeps text and selection', async ({ page, server }, info) => {
  test.skip(size(info) !== 'tablet', 'tablet only')
  await asAna(page, server, { title: 'Our own home', years: 4 })
  await page.goto('/')
  await branch(page).locator('.br-hit').click()
  await page.route('**/api/missions/*', r => r.abort())
  const title = details(page).getByRole('textbox', { name: 'Mission title' })
  await title.fill('Our own home by the sea')
  await title.evaluate((e: HTMLInputElement) => e.setSelectionRange(4, 7))
  for (const width of [1366, 1024]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(details(page)).toHaveAttribute('role', width === 1366 ? 'complementary' : 'dialog')
    await expect(title).toBeFocused()
    await expect(title).toHaveValue('Our own home by the sea')
    expect(await title.evaluate((e: HTMLInputElement) => [e.selectionStart, e.selectionEnd])).toEqual([4, 7])
  }
})

test('“+ Milestone” only for one’s own draft', async ({ page, server }, info) => {
  test.skip(size(info) !== 'desktop', 'beside the canvas only on a wide screen')
  await asAna(page, server, { title: 'Our own home', years: 4 })
  await page.goto('/')
  const key = page.locator('#view').getByRole('button', { name: '+ Milestone' })
  await expect(key).toHaveCount(0)
  await branch(page).locator('.br-hit').click()
  await key.click()
  await expect(details(page).getByRole('textbox', { name: 'Milestone', exact: true })).toBeFocused()
  await expect(branch(page).locator('.bead')).toHaveCount(1)
  await call(page, server, 'POST', '/missions/submit')
  await expect(key).toHaveCount(0)
})

test('a login half done survives turning the tablet', async ({ page, server }, info) => {
  test.skip(size(info) !== 'tablet', 'tablet only')
  await call(page, server, 'POST', '/auth/sign-in/anonymous', {})
  await page.goto('/')
  const email = page.getByLabel('Email')
  await email.fill('ana@example.com')
  for (const width of [1366, 1024]) {
    await page.setViewportSize({ width, height: 1024 })
    await expect(panel(page)).toHaveCount(width === 1366 ? 1 : 0)
    await expect(email).toHaveValue('ana@example.com')
    await expect(email).toBeFocused()
  }
})

test('the desk carries both names, or the short family name', async ({ page, browser, server }, info) => {
  await startFamily(page, server)
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await page.goto('/')
  const head = size(info) === 'phone' ? page.locator('.fam-open b') : page.locator('.fam-name b')
  await expect(head).toHaveText('Ana & Ben')
  await call(page, server, 'PATCH', '/family', { name: 'The Santoso Family' })
  await expect(head).toHaveText('Santoso')
  await ben.context.close()
})
