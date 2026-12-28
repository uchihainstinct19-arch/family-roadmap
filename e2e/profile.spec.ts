import type { Locator, Page } from '@playwright/test'
import { addMission, call, details, expect, family, noSidewaysScroll, openMenu, otherBrowser, startFamily, test, watch, type Server } from './fixtures.ts'

const main = (page: Page) => page.locator('main')
const drawer = (page: Page) => page.getByRole('dialog')
const row = (page: Page, name: string) => main(page).getByRole('button', { name: new RegExp(`^${name}`) })
const startButton = (page: Page) => page.getByRole('banner').getByRole('button', { name: /start yours/i })
const menu = (page: Page) => page.getByRole('navigation', { name: /^Main/ }).filter({ visible: true }).first()
const me = (page: Page, server: Server) => call(page, server, 'GET', '/me')
const aside = (page: Page) => main(page).getByRole('region', { name: 'From your other start' })

/** Someone who writes missions without a family, on their page. */
async function alone(page: Page, server: Server, titles: string[] = [], values: string[] = []) {
  await call(page, server, 'POST', '/auth/sign-in/anonymous', {})
  const ids: string[] = []
  for (const name of values) ids.push((await call(page, server, 'POST', '/own/values', { name })).id)
  for (const title of titles) await addMission(page, server, { title, valueIds: ids })
  await page.goto('/')
}
async function signIn(page: Page, server: Server, email: string, inside: Page | Locator = page.locator('#keep')) {
  await inside.getByLabel('Email').fill(email)
  await inside.getByRole('button', { name: 'Send me a code' }).click()
  await inside.getByLabel('Six-digit code').fill(await server.code(email))
  await inside.getByRole('button', { name: 'Continue' }).click()
}
/** Ana has a family with Faith behind her login. Then she writes two missions elsewhere and signs in there. */
async function setAside(page: Page, server: Server) {
  await startFamily(page, server)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  await page.goto('/family')
  await signIn(page, server, 'ana.aside@example.com')
  await expect(page.getByText('You are signed in as')).toBeVisible()
  await page.context().clearCookies()
  await alone(page, server, ['See the sea', 'Learn to sail'], ['Faith', 'Music'])
  await signIn(page, server, 'ana.aside@example.com')
  await expect(aside(page)).toBeVisible()
}

test('keep only my own missions, without a family', async ({ page, server }) => {
  const problems = watch(page, server.url)
  await page.goto('/gallery')
  await startButton(page).click()
  await drawer(page).getByRole('button', { name: 'Only my own missions for now' }).click()
  await expect(page).toHaveURL(`${server.url}/`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My missions')
  await expect(menu(page).getByRole('link')).toHaveText(['My missions', 'Gallery', 'Questions'])
  await expect(page.locator('.start-cta')).toHaveCount(0)
  await main(page).getByRole('button', { name: '+ Faith' }).click()
  await main(page).getByRole('textbox', { name: 'Add your own value' }).fill('Music')
  await main(page).getByRole('button', { name: 'Add value' }).click()
  await expect(main(page).getByRole('button', { name: 'Remove Music' })).toBeVisible()
  await main(page).getByRole('button', { name: 'Write your first mission' }).click()
  await details(page).getByRole('textbox', { name: 'Mission title' }).fill('See the sea')
  await details(page).getByRole('button', { name: 'Music', exact: true }).click()
  await expect.poll(async () => (await me(page, server)).own.missions[0]).toMatchObject({ title: 'See the sea', valueIds: [expect.any(String)] })
  await page.reload()
  await expect(row(page, 'See the sea')).toBeVisible()
  await main(page).getByRole('button', { name: 'Remove Music' }).click()
  await expect(main(page).getByRole('button', { name: 'Remove Music' })).toHaveCount(0)
  await noSidewaysScroll(page)
  expect((await call(page, server, 'GET', '/gallery')).cards).toEqual([])
  expect(problems).toEqual([])
})

test('start a family later and the missions come along', async ({ page, server }) => {
  await alone(page, server, ['See the'], ['Faith'])
  await row(page, 'See the').click()
  await details(page).getByRole('textbox', { name: 'Mission title' }).fill('See the sea at sunrise')
  await page.keyboard.press('Escape')
  await main(page).getByRole('button', { name: 'Start our family' }).click()
  await expect(drawer(page)).toContainText('Your missions and values come along. The missions stay private until you submit them.')
  await expect(drawer(page).getByRole('button', { name: 'Only my own missions for now' })).toHaveCount(0)
  await drawer(page).getByLabel('Your name').fill('Ana')
  await drawer(page).getByRole('button', { name: 'Create my family' }).click()
  await expect(page).toHaveURL(/\/family$/)
  const f = await family(page, server)
  expect(f.written.mine.map(m => [m.title, m.submitted, m.valueIds.length])).toEqual([['See the sea at sunrise', false, 1]])
  expect(f.values.map(v => v.name)).toEqual(['Faith'])
})

test('join a partner with my own missions', async ({ page, browser, server }) => {
  await startFamily(page, server)
  await page.goto('/missions')
  const ben = await otherBrowser(browser, server)
  await alone(ben.page, server, ['See the sea'], ['Music'])
  await expect(main(ben.page)).toContainText('Ask them for their share link.')
  await ben.page.goto((await family(page, server)).invitation!.url!)
  await expect(main(ben.page)).toContainText('See the sea')
  await ben.page.getByRole('textbox', { name: 'Your name' }).fill('Ben')
  await ben.page.getByRole('button', { name: 'Join the family' }).click()
  await expect(ben.page).toHaveURL(/\/family$/)
  await expect(row(page, 'See the sea')).toBeVisible()
  await ben.context.close()
})

test('attach a login and open the missions in another browser', async ({ page, browser, server }) => {
  await alone(page, server, ['See the sea'])
  await page.getByRole('region', { name: 'Keep your missions' }).getByRole('link').click()
  await signIn(page, server, 'ana.alone@example.com')
  await expect(page.getByText('You are signed in as ana.alone@example.com')).toBeVisible()
  await expect(page.getByText('Only this browser can open your missions.', { exact: false })).toHaveCount(0)
  const again = await otherBrowser(browser, server)
  await again.page.goto('/gallery')
  await startButton(again.page).click()
  await drawer(again.page).getByRole('button', { name: 'I already have one' }).click()
  await signIn(again.page, server, 'ana.alone@example.com', drawer(again.page))
  await expect(drawer(again.page)).toHaveCount(0)
  await expect(row(again.page, 'See the sea')).toBeVisible()
  await again.page.getByRole('button', { name: 'Sign out' }).click()
  await expect(again.page).toHaveURL(/\/gallery$/)
  await again.context.close()
})

test('a login that has a family sets the missions aside, to add or delete', async ({ page, server }) => {
  await setAside(page, server)
  await expect(page).toHaveURL(/\/missions$/)
  await expect(aside(page).getByRole('listitem')).toHaveCount(2)
  await aside(page).getByRole('listitem').filter({ hasText: 'See the sea' }).getByRole('button', { name: 'Add' }).click()
  await expect(page.locator('.toast')).toContainText('Your family does not have the value Music, so it was left off.')
  await expect(row(page, 'See the sea')).toBeVisible()
  const sail = aside(page).getByRole('listitem').filter({ hasText: 'Learn to sail' })
  await sail.getByRole('button', { name: 'Delete' }).click()
  await sail.getByRole('button', { name: 'Delete for good?' }).click()
  await expect(aside(page)).toHaveCount(0)
  const { own, family: f } = await me(page, server)
  expect(own.missions).toEqual([])
  expect(f.written.mine.map((m: any) => [m.title, m.submitted])).toEqual([['See the sea', false]])
})

test('nothing can be added to submitted missions', async ({ page, server }) => {
  await setAside(page, server)
  await addMission(page, server, { title: 'Our own home' })
  await call(page, server, 'POST', '/missions/submit')
  await expect(aside(page)).toContainText('Reopen your missions to add one of these.')
  await expect(aside(page).getByRole('button', { name: 'Add' }).first()).toBeDisabled()
})

test('the warning about this browser appears with the first mission', async ({ page, server }) => {
  await alone(page, server)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My missions')
  await expect(page.getByText('Only this browser can open your missions.', { exact: false })).toHaveCount(0)
  await addMission(page, server, { title: 'See the sea' })
  await expect(page.getByText('Only this browser can open your missions.', { exact: false })).toBeVisible()
})

test('without a family other member pages lead to the missions', async ({ page, browser, server }) => {
  await alone(page, server, ['See the sea'])
  for (const path of ['/family', '/vision', '/other-start']) {
    await page.goto(path)
    await expect(page).toHaveURL(`${server.url}/`)
  }
  const visitor = await otherBrowser(browser, server)
  for (const path of ['/', '/missions', '/family']) {
    await visitor.page.goto(path)
    await expect(visitor.page).toHaveURL(/\/gallery$/)
  }
  await visitor.context.close()
})

test('my missions fit in Indonesian', async ({ page, server }) => {
  await page.addInitScript(() => localStorage.setItem('lang', 'id'))
  await alone(page, server, ['x'.repeat(80)], ['y'.repeat(40)])
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Misi saya')
  await noSidewaysScroll(page)
  await (await openMenu(page)).getByRole('button', { name: /mulai/i }).click()
  await expect(drawer(page)).toContainText('Misi dan nilai Anda ikut serta.')
  await noSidewaysScroll(page)
})
