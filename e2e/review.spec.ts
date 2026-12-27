import type { Page } from '@playwright/test'
import { addMission, call, details, expect, family, joinFamily, otherBrowser, startFamily, test, type Server } from './fixtures.ts'

const main = (page: Page) => page.locator('main')
const dialog = (page: Page) => page.getByRole('dialog')
const field = (page: Page, name: string) => details(page).getByLabel(name)
const row = (page: Page, name: string) => main(page).getByRole('button', { name: new RegExp(`^${name}`) })
const submit = (page: Page) => main(page).getByRole('button', { name: 'Submit my missions for alignment' })
const mine = async (page: Page, server: Server) => (await family(page, server)).written.mine[0]

async function withMission(page: Page, server: Server) {
  await startFamily(page, server)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  const id = await addMission(page, server, { title: 'Our own home', startYear: 2027 })
  await page.goto('/missions')
  return id
}
/** The colour the screen really shows just inside the message, whatever lies over it. */
async function shownBehind(page: Page) {
  const toast = page.locator('.toast.on')
  await expect(toast).toHaveCSS('opacity', '1')
  const { x, y, height } = (await toast.boundingBox())!
  const png = (await page.screenshot({ clip: { x: Math.round(x) + 5, y: Math.round(y + height / 2), width: 1, height: 1 } })).toString('base64')
  return page.evaluate(async png => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(png), c => c.charCodeAt(0))]))
    const c = new OffscreenCanvas(1, 1).getContext('2d')!
    c.drawImage(bitmap, 0, 0)
    return [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)]
  }, png)
}
const INK = [34, 34, 34]

test('a number that does not fit is not left out of a submission without a word', async ({ page, server }) => {
  await withMission(page, server)
  await row(page, 'Our own home').click()
  await field(page, 'Start year').fill('20227')
  await page.keyboard.press('Escape')
  await submit(page).click()
  await expect(field(page, 'Start year')).toHaveValue('20227')
  await expect(details(page)).toContainText('From 1950 to 2150.')
  await expect(page.locator('.toast')).toHaveText('Something in this mission is not saved. Look for the note next to it, then submit again.')
  expect((await mine(page, server)).submitted).toBe(false)
  await field(page, 'Start year').fill('2028')
  await page.keyboard.press('Escape')
  await submit(page).click()
  await expect.poll(async () => await mine(page, server)).toMatchObject({ startYear: 2028, submitted: true })
})

test('a refused number in a milestone that is gone does not stop a submission', async ({ page, server }) => {
  const id = await withMission(page, server)
  await call(page, server, 'POST', `/missions/${id}/milestones`)
  await row(page, 'Our own home').click()
  await field(page, 'Years after the start').fill('500')
  await field(page, 'Years after the start').blur()
  await expect(details(page)).toContainText('From 0 to 80 years.')
  await details(page).getByRole('button', { name: 'Remove milestone' }).click()
  await expect(field(page, 'Years after the start')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await submit(page).click()
  await expect.poll(async () => (await mine(page, server)).submitted).toBe(true)
})

test('text refused in one tab never replaces newer text from another', async ({ page, server }) => {
  const id = await withMission(page, server)
  await row(page, 'Our own home').click()
  await field(page, 'Mission title').fill('An old idea')
  await call(page, server, 'POST', '/missions/submit')
  await expect(details(page)).toContainText('These missions are submitted. Reopen them to change this.')
  await expect(field(page, 'Mission title')).toHaveValue('An old idea')
  // Elsewhere they are reopened and written further.
  await call(page, server, 'POST', '/missions/reopen')
  await call(page, server, 'PATCH', `/missions/${id}`, { title: 'The newer title' })
  await expect(field(page, 'Mission title')).toBeEnabled()
  await page.evaluate(() => { dispatchEvent(new Event('online')); dispatchEvent(new Event('pagehide')) })
  await page.waitForTimeout(500)
  expect((await mine(page, server)).title).toBe('The newer title')
  // Nor is it submitted over: it is shown, to decide about.
  await page.keyboard.press('Escape')
  await submit(page).click()
  await expect(field(page, 'Mission title')).toHaveValue('An old idea')
  expect(await mine(page, server)).toMatchObject({ title: 'The newer title', submitted: false })
})

test('a family is not started without a number that does not fit', async ({ page, server }) => {
  await call(page, server, 'POST', '/auth/sign-in/anonymous', {})
  await addMission(page, server, { title: 'See the sea' })
  await page.goto('/')
  await row(page, 'See the sea').click()
  await field(page, 'Start year').fill('20227')
  await page.keyboard.press('Escape')
  await main(page).getByRole('button', { name: 'Start our family' }).click()
  await dialog(page).getByLabel('Your name').fill('Ana')
  await dialog(page).getByRole('button', { name: 'Create my family' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('Something in your mission “See the sea” is not saved.')
  expect(await family(page, server)).toBeNull()
})

test('signing in from the start dialog says where the missions went', async ({ page, server }) => {
  const signIn = async (inside: ReturnType<Page['locator']>) => {
    await inside.getByLabel('Email').fill('ana.dialog@example.com')
    await inside.getByRole('button', { name: 'Send me a code' }).click()
    await inside.getByLabel('Six-digit code').fill(await server.code('ana.dialog@example.com'))
    await inside.getByRole('button', { name: 'Continue' }).click()
  }
  await startFamily(page, server)
  await page.goto('/family')
  await signIn(page.locator('#keep'))
  await expect(page.getByText('You are signed in as')).toBeVisible()
  await page.context().clearCookies()
  await call(page, server, 'POST', '/auth/sign-in/anonymous', {})
  await addMission(page, server, { title: 'See the sea' })
  await page.goto('/')
  await main(page).getByRole('button', { name: 'Start our family' }).click()
  await dialog(page).getByRole('button', { name: 'I already have one' }).click()
  await signIn(dialog(page))
  await expect(page).toHaveURL(/\/missions$/)
  await expect(page.locator('.toast')).toContainText('Your missions are set aside there')
  await expect(main(page).getByRole('region', { name: 'From your other start' })).toContainText('See the sea')
})

test('a message is in front of an open mission', async ({ page, server }) => {
  await withMission(page, server)
  await call(page, server, 'POST', '/missions')
  await expect(row(page, 'Untitled mission')).toBeVisible()
  await submit(page).click()
  await expect(page.locator('.toast')).toHaveText('Give every mission a title before you submit')
  expect(await shownBehind(page)).toEqual(INK)
  await page.route('**/milestones', r => r.abort())
  await details(page).getByRole('button', { name: 'Add a milestone' }).click()
  await expect(page.locator('.toast')).toHaveText('That did not work. Try again.')
  expect(await shownBehind(page)).toEqual(INK)
})

test('a slider says when it is not saved', async ({ page, server }) => {
  await withMission(page, server)
  await row(page, 'Our own home').click()
  await page.route('**/api/missions/*', r => (r.request().method() === 'PATCH' ? r.abort() : r.continue()))
  await details(page).getByRole('slider').first().press('ArrowRight')
  await expect(details(page)).toContainText('Not saved yet. Trying again.')
})

test('the whole description of a submitted mission can be read', async ({ page, browser, server }) => {
  const id = await withMission(page, server)
  await call(page, server, 'PATCH', `/missions/${id}`, { description: 'By the sea, with room for everyone. '.repeat(13).trim() })
  await call(page, server, 'POST', '/missions/submit')
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await ben.page.goto('/missions')
  await row(ben.page, 'Our own home').click()
  const text = details(ben.page).getByText('By the sea, with room for everyone.')
  await expect(text).toBeVisible()
  expect(await text.evaluate(e => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1)
  await ben.context.close()
})
