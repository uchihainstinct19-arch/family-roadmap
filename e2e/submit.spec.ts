import type { Browser, Page } from '@playwright/test'
import { addMission, call, details, expect, family, goTo, joinFamily, otherBrowser, startFamily, test, watch, type Server } from './fixtures.ts'

const main = (page: Page) => page.locator('main')
const title = (page: Page) => details(page).getByRole('textbox', { name: 'Mission title' })
const row = (page: Page, name: string) => main(page).getByRole('button', { name: new RegExp(`^${name}`) })
const theirs = (page: Page) => main(page).getByRole('region', { name: /^Missions of/ })
const submit = (page: Page) => main(page).getByRole('button', { name: 'Submit my missions for alignment' })
const reopen = (page: Page) => main(page).getByRole('button', { name: 'Reopen and revise my missions' })
const mine = async (page: Page, server: Server) => (await family(page, server)).written.mine

/** Ana and Ben, both on the missions page. */
async function couple(ana: Page, browser: Browser, server: Server) {
  await startFamily(ana, server)
  await call(ana, server, 'POST', '/family/values', { name: 'Faith' })
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, ana, server)
  return ben
}

test('the partner sees missions only once they are submitted', async ({ page, browser, server }) => {
  const ben = await couple(page, browser, server)
  const problems = [watch(page, server.url), watch(ben.page, server.url)]
  await addMission(page, server, { title: 'Our own home' })
  await addMission(page, server, { title: 'See the sea' })
  await Promise.all([page.goto('/missions'), ben.page.goto('/missions')])
  await expect(theirs(ben.page)).toContainText('Ana is writing privately.')
  expect(await theirs(ben.page).innerText()).not.toMatch(/\d/)
  await expect(submit(ben.page)).toBeDisabled()
  await expect(main(page)).toContainText('2 missions · only you can see them until you submit.')

  await submit(page).click()
  await expect(main(page)).toContainText('Submitted · 2')
  await expect(main(page).getByRole('button', { name: /New mission/ })).toHaveCount(0)
  await expect(theirs(ben.page).getByRole('listitem')).toHaveCount(2)
  await expect(theirs(ben.page)).toContainText('Our own home')
  await goTo(ben.page, 'Vision')
  await ben.page.getByRole('banner').getByRole('button', { name: /^Notifications/ }).click()
  await ben.page.getByRole('button', { name: /Ana submitted 2 missions\./ }).click()
  await expect(ben.page).toHaveURL(/\/missions$/)
  expect(problems.flat()).toEqual([])
  await ben.context.close()
})

test('submitting right after typing sends the last words', async ({ page, browser, server }) => {
  const ben = await couple(page, browser, server)
  await addMission(page, server, { title: 'Our own' })
  await page.goto('/missions')
  await row(page, 'Our own').click()
  await title(page).fill('Our own home by the sea')
  await page.keyboard.press('Escape')
  await submit(page).click()
  await expect(reopen(page)).toBeVisible()
  expect((await family(ben.page, server)).written.partner!.map(m => m.title)).toEqual(['Our own home by the sea'])
  await ben.context.close()
})

test('nothing is submitted while the last words are not saved', async ({ page, server }) => {
  await startFamily(page, server)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  await addMission(page, server, { title: 'Our own' })
  await page.goto('/missions')
  await row(page, 'Our own').click()
  await page.route('**/api/missions/*', r => (r.request().method() === 'PATCH' ? r.abort() : r.continue()))
  await title(page).fill('Our own home')
  await page.keyboard.press('Escape')
  await submit(page).click()
  await expect(page.locator('.toast')).toHaveText('Your last words are not saved yet. Try again in a moment.')
  expect((await mine(page, server))[0].submitted).toBe(false)
  await page.unroute('**/api/missions/*')
  await submit(page).click()
  await expect(reopen(page)).toBeVisible()
  expect((await mine(page, server)).map(m => [m.title, m.submitted])).toEqual([['Our own home', true]])
})

test('a mission without a title is opened to be named', async ({ page, server }) => {
  await startFamily(page, server)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  await addMission(page, server, { title: 'Our own home' })
  await call(page, server, 'POST', '/missions')
  await page.goto('/missions')
  await expect(row(page, 'Untitled mission')).toBeVisible()
  await submit(page).click()
  await expect(title(page)).toBeFocused()
  await expect(title(page)).toHaveValue('')
  await expect(page.locator('.toast')).toHaveText('Give every mission a title before you submit')
})

test('reopening takes them back from the partner', async ({ page, browser, server }) => {
  const ben = await couple(page, browser, server)
  await addMission(page, server, { title: 'Our own home', description: 'By the sea' })
  await call(page, server, 'POST', '/missions/submit')
  await Promise.all([page.goto('/missions'), ben.page.goto('/missions')])
  await row(ben.page, 'Our own home').click()
  await expect(details(ben.page)).toContainText('By the sea')
  await reopen(page).click()
  await expect(submit(page)).toBeEnabled()
  await expect(details(ben.page)).toHaveCount(0)
  await expect(main(ben.page)).not.toContainText('Our own home')
  await expect(ben.page.locator('.toast')).toHaveText('Ana is revising these missions')
  await expect(theirs(ben.page)).toContainText('Ana is writing privately.')
  await row(page, 'Our own home').click()
  await expect(title(page)).toBeEnabled()
  await ben.context.close()
})

test('submitted in one tab while typing in the other', async ({ page, server }) => {
  await startFamily(page, server)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  await addMission(page, server, { title: 'Our own home' })
  await page.goto('/missions')
  await row(page, 'Our own home').click()
  await title(page).fill('Our own home by the sea')
  await call(page, server, 'POST', '/missions/submit')
  await expect(details(page)).toContainText('These missions are submitted. Reopen them to change this.')
  await expect(title(page)).toHaveValue('Our own home by the sea')
  expect((await mine(page, server))[0].title).toBe('Our own home')
  // What was typed is not lost: it is saved as soon as that is possible again.
  await details(page).getByRole('button', { name: 'Reopen your submission' }).click()
  await expect.poll(async () => (await mine(page, server))[0]).toMatchObject({ title: 'Our own home by the sea', submitted: false })
})

test('a partner’s mission can be read and not changed', async ({ page, browser, server }) => {
  const ben = await couple(page, browser, server)
  const id = await addMission(page, server, { title: 'Our own home', valueIds: (await family(page, server)).values.map(v => v.id) })
  await call(page, server, 'POST', `/missions/${id}/milestones`)
  await call(page, server, 'POST', '/missions/submit')
  await ben.page.goto('/missions')
  await row(ben.page, 'Our own home').click()
  await expect(details(ben.page)).toContainText('This mission belongs to Ana.')
  await expect(details(ben.page).locator('input:enabled, textarea, select')).toHaveCount(0)
  await expect(details(ben.page).getByRole('button', { name: /Delete|Add a milestone|Reopen/ })).toHaveCount(0)
  await ben.context.close()
})
