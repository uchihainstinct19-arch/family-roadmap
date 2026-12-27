import type { Browser, Page } from '@playwright/test'
import { seedFamily } from '../server/seed.ts'
import { expect, joinFamily, noSidewaysScroll, otherBrowser, panel, signInAs, startFamily, test, watch, type Server } from './fixtures.ts'

const dialog = (page: Page) => page.getByRole('dialog')
const startButton = (page: Page) => page.getByRole('banner').getByRole('button', { name: /start yours/i })
const reminder = (page: Page) => page.getByRole('region', { name: 'Keep your roadmap' }).first()

async function register(page: Page, name = 'Ana') {
  await page.goto('/gallery')
  await startButton(page).click()
  await dialog(page).getByLabel('Your name').fill(name)
  await dialog(page).getByRole('radio', { name: 'Wife' }).check({ force: true })
  await dialog(page).getByRole('button', { name: 'Create my family' }).click()
  await expect(page).toHaveURL(/\/family$/)
}
async function enterEmail(page: Page, server: Server, email: string, scope = page.locator('#keep')) {
  await scope.getByLabel('Email').fill(email)
  await scope.getByRole('button', { name: 'Send me a code' }).click()
  await scope.getByLabel('Six-digit code').fill(await server.code(email))
  await scope.getByRole('button', { name: 'Continue' }).click()
}
/** Another person's browser. */
async function other(browser: Browser, server: Server) {
  const context = await browser.newContext({ baseURL: server.url, locale: 'en-GB' })
  return { page: await context.newPage(), close: () => context.close() }
}
const families = async (server: Server) => (await server.pool.query('select public_id, listed_in_gallery from family order by created_at')).rows

test('register with a name and a role', async ({ page, browser, server }) => {
  const problems = watch(page, server.url)
  await register(page)
  await expect(page.getByLabel('Family name')).toHaveValue('The Ana Family')
  await expect(page.locator('main').getByLabel('Wife')).toHaveValue('Ana')
  await expect(startButton(page)).toHaveCount(0)
  await expect(page.locator('.start-cta')).toHaveCount(0)
  const menu = page.getByRole('navigation', { name: 'Main' }).filter({ visible: true })
  for (const name of ['Journey', 'Vision', 'Values', 'Family']) await expect(menu.getByRole('link', { name })).toBeVisible()
  await noSidewaysScroll(page)

  const visitor = await other(browser, server)
  await visitor.page.goto('/gallery')
  await expect(visitor.page.locator('.gcard').first()).toContainText('The Ana Family')
  await visitor.close()
  expect(problems).toEqual([])
})

test('a blank name is explained', async ({ page }) => {
  await page.goto('/gallery')
  await startButton(page).click()
  await dialog(page).getByLabel('Your name').fill('   ')
  await dialog(page).getByRole('button', { name: 'Create my family' }).click()
  await expect(dialog(page).getByText('Type your name to begin.')).toBeVisible()
  await expect(dialog(page).getByLabel('Your name')).toBeFocused()
  await expect(dialog(page).getByText('Your family appears in the gallery. You can hide it at any time.')).toBeVisible()
  await noSidewaysScroll(page)
  await dialog(page).getByRole('button', { name: 'Keep looking around' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(startButton(page)).toBeFocused()
})

test('double-clicking creates one family', async ({ page, server }) => {
  await page.goto('/gallery')
  await startButton(page).click()
  await dialog(page).getByLabel('Your name').fill('Ana')
  await dialog(page).getByRole('button', { name: 'Create my family' }).dblclick()
  await expect(page).toHaveURL(/\/family$/)
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(await families(server)).toHaveLength(1)
})

test('a failed start can be tried again', async ({ page, server }) => {
  await page.goto('/gallery')
  await startButton(page).click()
  await dialog(page).getByLabel('Your name').fill('Ana')
  await page.route('**/api/families', r => r.abort())
  await dialog(page).getByRole('button', { name: 'Create my family' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('could not be created')
  await page.unroute('**/api/families')
  await dialog(page).getByRole('button', { name: 'Create my family' }).click()
  await expect(page).toHaveURL(/\/family$/)
  expect(await families(server)).toHaveLength(1)
})

test('keep your roadmap, then come back in a new browser', async ({ page, browser, server }) => {
  await register(page)
  const [before] = await families(server)
  for (const path of ['/', '/gallery', '/family']) {
    await page.goto(path)
    await expect(reminder(page)).toContainText('Only this browser can open your family')
  }
  await reminder(page).getByRole('link').click()
  await enterEmail(page, server, 'ana.keeps@example.com')
  await expect(page.getByText('Only this browser can open your family')).toHaveCount(0)
  await expect(page.locator('main').getByText('You are signed in as ana.keeps@example.com')).toBeVisible()
  expect(await families(server)).toEqual([before])

  const again = await other(browser, server)
  await again.page.goto('/gallery')
  await startButton(again.page).click()
  await dialog(again.page).getByRole('button', { name: 'I already have one' }).click()
  await enterEmail(again.page, server, 'ana.keeps@example.com', dialog(again.page))
  await expect(again.page).toHaveURL(`${server.url}/`)
  await expect(again.page.getByRole('heading', { level: 1, name: 'The Ana Family' })).toBeVisible()
  await again.close()
})

test('a wrong code can be tried again', async ({ page, server }) => {
  await register(page)
  const main = page.locator('#keep')
  await main.getByLabel('Email').fill('ana.wrong@example.com')
  await main.getByRole('button', { name: 'Send me a code' }).click()
  const code = await server.code('ana.wrong@example.com')
  await main.getByLabel('Six-digit code').fill(code === '000000' ? '111111' : '000000')
  await main.getByRole('button', { name: 'Continue' }).click()
  await expect(main.getByText('That code is not right. Check it, or send a new one.')).toBeVisible()
  await main.getByLabel('Six-digit code').fill(code)
  await main.getByRole('button', { name: 'Continue' }).click()
  await expect(main.getByText('You are signed in as ana.wrong@example.com')).toBeVisible()
})

test('a login without a family can start one', async ({ page, server }) => {
  await page.goto('/gallery')
  await startButton(page).click()
  await dialog(page).getByRole('button', { name: 'I already have one' }).click()
  await enterEmail(page, server, 'nobody.yet@example.com', dialog(page))
  await expect(dialog(page).getByText('There is no family on this login yet.', { exact: false })).toBeVisible()
  await dialog(page).getByLabel('Your name').fill('Ana')
  await dialog(page).getByRole('button', { name: 'Create my family' }).click()
  await expect(page).toHaveURL(/\/family$/)
  await expect(page.getByText('Only this browser can open your family')).toHaveCount(0)
})

test('signing in to a login that already has a family', async ({ page, server }) => {
  const { userIds } = await seedFamily(server.pool)
  await server.pool.query('update "user" set email = $2 where id = $1', [userIds.wife, 'maya.settled@example.com'])
  await register(page)
  await enterEmail(page, server, 'maya.settled@example.com')
  await expect(page).toHaveURL(/\/other-start$/)
  await expect(page.locator('main')).toContainText('The Ana Family')
  await page.getByRole('button', { name: 'Keep it for now' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'The Santoso Family' })).toBeVisible()
  await page.goto('/family')
  await page.locator('main').getByRole('link', { name: 'The Ana Family' }).click()
  await page.getByRole('button', { name: 'Remove it' }).click()
  await expect(page).toHaveURL(`${server.url}/`)
  expect(await families(server)).toHaveLength(1)
})

test('hide from the gallery', async ({ page, browser, server }) => {
  await register(page)
  const [{ public_id: id }] = await families(server)
  const visitor = await other(browser, server)
  await visitor.page.goto(`/f/${id}`)
  await expect(visitor.page.getByRole('heading', { level: 1, name: 'The Ana Family' })).toBeVisible()

  await page.getByRole('checkbox', { name: 'Show our roadmap in the family gallery' }).uncheck()
  await expect.poll(async () => (await families(server))[0].listed_in_gallery).toBe(false)
  await visitor.page.reload()
  await expect(visitor.page.getByRole('heading', { level: 1 })).toContainText('nothing here')
  await visitor.page.goto('/gallery')
  await expect(visitor.page.locator('.gcard')).toHaveCount(6)
  await visitor.close()

  await page.goto('/gallery')
  await page.getByRole('button', { name: 'Show it' }).click()
  await expect(page.getByText('Your family is shown in the gallery.')).toBeVisible()
  await expect.poll(async () => (await families(server))[0].listed_in_gallery).toBe(true)
})

test('names are text', async ({ page }) => {
  await register(page, '<b>Ana</b>')
  await expect(page.getByLabel('Family name')).toHaveValue('The <b>Ana</b> Family')
})

test('only configured logins show', async ({ page }) => {
  await register(page)
  await expect(page.locator('main').getByLabel('Email')).toBeVisible()
  await expect(page.getByRole('button', { name: /Google|Facebook/ })).toHaveCount(0)
})

test('signing out, only with a login to come back with', async ({ page, server }) => {
  await register(page)
  await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0)
  const { userIds } = await seedFamily(server.pool)
  await signInAs(page, server, userIds.husband)
  await page.goto('/family')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/gallery$/)
  await expect(startButton(page)).toBeVisible()
})

test('the whole flow in Indonesian', async ({ page }) => {
  await page.goto('/gallery')
  await page.getByRole('button', { name: 'Bahasa Indonesia' }).click()
  await page.getByRole('banner').getByRole('button', { name: /mulai/i }).click()
  await dialog(page).getByLabel('Nama Anda').fill('Ana')
  await expect(dialog(page).getByText('Keluarga Anda tampil di galeri. Anda bisa menyembunyikannya kapan saja.')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Buat keluarga saya' }).click()
  await expect(page.getByLabel('Nama keluarga')).toHaveValue('Keluarga Ana')
  await noSidewaysScroll(page)
})

test('a server that cannot be reached does not look like a lost family', async ({ page }) => {
  await register(page)
  await page.route('**/api/me', r => r.abort())
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('could not be loaded')
  await expect(page.getByRole('button', { name: /start yours/i })).toHaveCount(0)
  await page.unroute('**/api/me')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'The Ana Family' })).toBeVisible()
})

test('a family created just before the connection dropped is found again', async ({ page, server }) => {
  await page.goto('/gallery')
  await startButton(page).click()
  await dialog(page).getByLabel('Your name').fill('Ana')
  // The server does the work, but its answer never arrives.
  await page.route('**/api/families', async r => { await r.fetch(); await r.abort() })
  await dialog(page).getByRole('button', { name: 'Create my family' }).click()
  await expect(dialog(page).getByRole('alert')).toBeVisible()
  await page.unroute('**/api/families')
  await dialog(page).getByRole('button', { name: 'Create my family' }).click()
  await expect(page.getByLabel('Family name')).toHaveValue('The Ana Family')
  expect(await families(server)).toHaveLength(1)
})

test('signing in when the next answer is lost', async ({ page, server }) => {
  const { userIds } = await seedFamily(server.pool)
  await server.pool.query('update "user" set email = $2 where id = $1', [userIds.wife, 'maya.offline@example.com'])
  await page.goto('/gallery')
  await startButton(page).click()
  await dialog(page).getByRole('button', { name: 'I already have one' }).click()
  await dialog(page).getByLabel('Email').fill('maya.offline@example.com')
  await dialog(page).getByRole('button', { name: 'Send me a code' }).click()
  await dialog(page).getByLabel('Six-digit code').fill(await server.code('maya.offline@example.com'))
  await page.route('**/api/me', r => r.abort())
  await dialog(page).getByRole('button', { name: 'Continue' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByRole('alert')).toContainText('could not be loaded')
  await page.unroute('**/api/me')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'The Santoso Family' })).toBeVisible()
})

test('failed mail and too many tries say what happened', async ({ page }) => {
  await register(page)
  const main = page.locator('main')
  await page.route('**/send-verification-otp', r => r.fulfill({ status: 502, json: { code: 'MAIL_FAILED', message: 'x' } }))
  await main.getByLabel('Email').fill('ana@example.com')
  await main.getByRole('button', { name: 'Send me a code' }).click()
  await expect(main.getByRole('alert')).toContainText('The email could not be sent')
  await expect(main.getByLabel('Six-digit code')).toHaveCount(0)

  await page.context().clearCookies()
  await page.goto('/gallery')
  await page.route('**/sign-in/anonymous', r => r.fulfill({ status: 429, json: { message: 'Too many requests.' } }))
  await startButton(page).click()
  await dialog(page).getByLabel('Your name').fill('Ana')
  await dialog(page).getByRole('button', { name: 'Create my family' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('Too many families were started')
})

test('coming back from Google or Facebook', async ({ page, server }) => {
  await page.goto('/gallery?login=done')
  await expect(dialog(page)).toBeVisible()
  await expect(page).toHaveURL(/\/gallery$/)
  await page.goto('/gallery?login=failed&error=access_denied')
  await expect(page.locator('.toast')).toHaveText('That login did not work. Try again.')
  await page.goto('/gallery?login=failed&error=account_not_linked')
  await expect(page.locator('.toast')).toContainText('This email already has a login here')
  const { userIds } = await seedFamily(server.pool)
  await signInAs(page, server, userIds.husband)
  await page.goto('/gallery?login=done')
  await expect(page.getByRole('heading', { level: 1, name: 'The Santoso Family' })).toBeVisible()
})

test('the warning stays when there is no login to attach', async ({ page }) => {
  await page.route('**/api/config', r => r.fulfill({ json: { showExamples: true, google: false, facebook: false, email: false } }))
  await register(page)
  await expect(reminder(page)).toContainText('Only this browser can open your family')
  await expect(reminder(page).getByRole('link')).toHaveCount(0)
})

test('keeping the roadmap with a login that has an older family says what happened to both', async ({ page, browser, server }) => {
  const old = await otherBrowser(browser, server), ben = await otherBrowser(browser, server)
  await startFamily(old.page, server, 'Benny', 'husband')
  await old.page.goto('/family')
  await enterEmail(old.page, server, 'ben@example.com')
  await expect(old.page.getByText('You are signed in as')).toBeVisible()
  await startFamily(page, server)
  await joinFamily(ben.page, page, server)
  await Promise.all([page.goto('/family'), ben.page.goto('/family')])
  await expect(page.getByText('Both partners are in the family workspace.')).toBeVisible()

  await enterEmail(ben.page, server, 'ben@example.com')
  await expect(ben.page.locator('.toast')).toHaveText('That login already had a family, so you are there now. The new one stays with Ana.')
  await expect(ben.page.getByRole('textbox', { name: 'Husband' })).toHaveValue('Benny')
  await expect(page.getByRole('button', { name: 'Create a share link' })).toBeVisible()
  await page.getByRole('banner').getByRole('button', { name: /^Notifications/ }).click()
  await expect(panel(page)).toContainText('Ben left this family, because their login already had another one. It is hidden from the gallery until you show it again.')
  await Promise.all([old.context.close(), ben.context.close()])
})

test('a partner’s login is refused with a reason', async ({ page, browser, server }) => {
  const ben = await otherBrowser(browser, server)
  await startFamily(page, server)
  await joinFamily(ben.page, page, server)
  await page.goto('/family')
  await enterEmail(page, server, 'us@example.com')
  await expect(page.getByText('You are signed in as')).toBeVisible()
  await ben.page.goto('/family')
  await enterEmail(ben.page, server, 'us@example.com')
  await expect(ben.page.locator('#keep').getByRole('alert')).toHaveText('That login belongs to your partner. Use one of your own.')
  await expect(ben.page.getByRole('textbox', { name: 'Husband' })).toHaveValue('Ben')
  await ben.context.close()
})
