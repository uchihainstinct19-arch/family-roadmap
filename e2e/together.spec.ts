import type { Page } from '@playwright/test'
import { addMission, call, details, expect, family, joinFamily, noSidewaysScroll, otherBrowser, startFamily, test, watch, type Server } from './fixtures.ts'

const next = (page: Page) => page.getByRole('region', { name: 'Next step' })
const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const card = (page: Page, name: string) => page.locator('main').getByRole('button', { name: new RegExp(`^${name}`) })

/** Ana and Ben, with one submitted mission each. */
async function both(ana: Page, ben: Page, server: Server) {
  await startFamily(ana, server)
  await call(ana, server, 'POST', '/family/values', { name: 'Faith' })
  await joinFamily(ben, ana, server)
  const home = await addMission(ana, server, { title: 'Our own home', flag: 'must', startYear: 2027, years: 4 })
  const sea = await addMission(ben, server, { title: 'See the sea', flag: 'want', startYear: 2028, years: 1 })
  for (const p of [ana, ben]) await call(p, server, 'POST', '/missions/submit')
  return { home, sea }
}

test('from two submitted lists to a published roadmap', async ({ page: ana, browser, server }) => {
  test.setTimeout(60_000)
  const other = await otherBrowser(browser, server), ben = other.page, problems = [watch(ana, server.url), watch(ben, server.url)]
  await both(ana, ben, server)

  // Where one was left without a way on: the page of the missions itself leads further.
  await ana.goto('/missions')
  await ana.locator('main').getByRole('link', { name: 'Start the review' }).click()
  await expect(ana).toHaveURL(/\/ready$/)
  await expect(ana.locator('.ready-side.yes')).toHaveCount(2)
  await ben.goto('/')
  await expect(next(ben)).toContainText('Both of you are ready')
  await ana.getByRole('button', { name: 'Review our missions together' }).click()

  await expect(ana).toHaveURL(/\/compare$/)
  await expect(ana.getByRole('heading', { name: 'Six measures' })).toBeVisible()
  await noSidewaysScroll(ana)
  await expect(next(ben).getByRole('link').first()).toHaveAttribute('href', '/review')

  await ana.goto('/review')
  await expect(column(ana, 'Must have')).toContainText('Our own home')
  await card(ana, 'See the sea').click()
  await details(ana).getByRole('group', { name: 'Priority' }).getByRole('button', { name: 'Must have' }).click()
  await expect(column(ana, 'Must have')).toContainText('See the sea')
  await noSidewaysScroll(ana)
  await ben.goto('/review')
  await expect(column(ben, 'Must have')).toContainText('See the sea')
  await expect(ben.locator('main')).toContainText('Recent activity')
  await ana.keyboard.press('Escape')
  await ana.getByRole('button', { name: 'Continue to planning' }).click()

  await expect(ana).toHaveURL(/\/plan$/)
  await expect(ana.getByRole('checkbox', { name: 'Ana: I confirm this plan' })).toBeDisabled()
  await ana.getByRole('button', { name: 'Place all in their starting year' }).click()
  await expect(ana.locator('.plan-bar')).toHaveCount(2)
  await noSidewaysScroll(ana)
  await ana.getByRole('checkbox', { name: 'Ana: I confirm this plan' }).check()
  await ben.goto('/plan')
  await expect(ben.getByText('Ana confirmed this plan.')).toBeVisible()
  await expect(ben.getByRole('button', { name: 'Publish our roadmap' })).toBeDisabled()
  await ben.getByRole('checkbox', { name: 'Ben: I confirm this plan' }).check()
  await ben.getByRole('button', { name: 'Publish our roadmap' }).click()
  await ben.getByRole('dialog').getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(ben).toHaveURL(/\/journey$/)
  await expect(ben.locator('.br')).toHaveCount(2)
  await expect(ben.getByText('A draft of your journey')).toHaveCount(0)

  await ana.goto('/')
  await expect(next(ana)).toContainText('Your roadmap is published')
  const visitor = await otherBrowser(browser, server)
  await visitor.page.goto(`/f/${(await family(ana, server)).id}`)
  await expect(visitor.page.locator('.br')).toHaveCount(2)
  expect(problems.flat()).toEqual([])
  await Promise.all([other.context.close(), visitor.context.close()])
})

test('a mission is dragged to another column, and onto a year', async ({ page, browser, server }, { project }) => {
  test.skip(project.name !== 'desktop', 'a mouse')
  const ben = await otherBrowser(browser, server), { home } = await both(page, ben.page, server)
  await call(page, server, 'POST', '/family/review/start')
  const drag = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 10 })
    await page.mouse.up()
  }
  const middle = async (what: ReturnType<Page['locator']>) => { const b = (await what.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
  const mine = async () => (await family(page, server)).written.mine.find(m => m.id === home)!
  await page.goto('/review')
  await drag(await middle(card(page, 'Our own home')), await middle(column(page, 'Later')))
  await expect(column(page, 'Later')).toContainText('Our own home')
  await expect.poll(async () => (await mine()).column).toBe('later')
  await expect(details(page)).toHaveCount(0)

  await call(page, server, 'POST', '/family/review/finish', { skipped: false })
  await page.goto('/plan')
  const target = (await page.locator('.plan-years span', { hasText: '2030' }).boundingBox())!, rows = await middle(page.locator('.plan-rows'))
  await drag(await middle(page.locator('.plan-card', { hasText: 'Our own home' })), { x: target.x + target.width / 2, y: rows.y })
  await expect(page.locator('.plan-bar', { hasText: 'Our own home' })).toBeVisible()
  await expect.poll(async () => { const m = await mine(); return [m.planned, m.startYear] }).toEqual([true, 2030])
  await ben.context.close()
})

test('a closed step says what it waits for', async ({ page, server }) => {
  await startFamily(page, server)
  for (const path of ['/compare', '/review', '/plan']) {
    await page.goto(path)
    await expect(page.locator('main')).toContainText('This opens once')
    await noSidewaysScroll(page)
  }
  await page.goto('/ready')
  await expect(page.getByRole('button', { name: 'Review our missions together' })).toBeDisabled()
  await expect(page.locator('main')).toContainText('Submit your own missions first.')
})
