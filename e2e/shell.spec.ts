import type { Page } from '@playwright/test'
import { seedFamily } from '../server/seed.ts'
import { expect, openMenu, otherBrowser, signInAs, startFamily, test, type Server } from './fixtures.ts'

const paper = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
const LIGHT = 'rgb(247, 247, 245)', DARK = 'rgb(17, 18, 20)'
async function asMaya(page: Page, server: Server, path = '/') {
  const seeded = await seedFamily(server.pool)
  await signInAs(page, server, seeded.userIds.wife)
  await page.goto(path)
}

test('light, dark, or as the system has it', async ({ page, browser, server }, { project }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await startFamily(page, server)
  await page.goto('/')
  await expect.poll(() => paper(page)).toBe(DARK)
  const pick = async (name: string) => {
    await expect(page.getByRole('banner')).toBeVisible()
    if (project.name === 'phone') return (await openMenu(page)).getByRole('group', { name: 'Theme' }).getByRole('button', { name }).click()
    await page.getByRole('banner').getByRole('button', { name: /^Theme/ }).click()
    await page.getByRole('group', { name: /^Theme/ }).getByRole('button', { name }).click()
  }
  await pick('Light')
  await expect.poll(() => paper(page)).toBe(LIGHT)
  // It is there before anything is drawn.
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { (window as any).first = document.documentElement.dataset.theme }))
  await page.reload()
  expect(await page.evaluate(() => (window as any).first)).toBe('light')
  expect(await paper(page)).toBe(LIGHT)
  await pick('System')
  await expect.poll(() => paper(page)).toBe(DARK)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect.poll(() => paper(page)).toBe(LIGHT)
  const visitor = await otherBrowser(browser, server, { colorScheme: 'dark' })
  await visitor.page.goto('/')
  await expect(visitor.page.getByRole('button', { name: /^Theme/ })).toBeVisible()
  expect(await paper(visitor.page)).toBe(DARK)
  await visitor.context.close()
})

test('one button chooses whose missions stand out', async ({ page, server }) => {
  await asMaya(page, server, '/journey')
  const button = page.getByRole('banner').getByRole('button', { name: /^View as/ })
  await expect(button).toHaveAccessibleName('View as: Both')
  const seen = (by: string) => page.locator(`.br[data-by=${by}]`).first().evaluate(e => +getComputedStyle(e).opacity)
  await button.click()
  const menu = page.getByRole('group', { name: /^View as/ })
  await expect(menu.getByRole('button')).toHaveText(['Wife', 'Husband', 'Both'])
  await menu.getByRole('button', { name: 'Husband' }).click()
  await expect(menu).toBeHidden()
  await expect(button).toHaveAccessibleName('View as: Husband')
  await expect.poll(() => seen('wife')).toBeLessThan(0.6)
  await expect.poll(() => seen('husband')).toBe(1)
  await page.goto('/')
  await expect(button).toHaveAccessibleName('View as: Husband')
  await expect(page.locator('.db tbody tr').first()).toHaveAttribute('data-by', 'husband')
  await button.click()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(button).toBeFocused()
})

test('this year shows every month', async ({ page, server }) => {
  await page.clock.setFixedTime('2026-06-15')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await asMaya(page, server, '/journey')
  await expect(page.locator('.tl-axis b')).toHaveCount(0)
  await page.getByRole('button', { name: 'This year' }).click()
  const scroll = page.locator('.tl-scroll')
  await expect.poll(() => scroll.evaluate(sc => {
    const s = sc.getBoundingClientRect()
    return [...sc.querySelectorAll('.tl-axis b')].filter(b => { const r = b.getBoundingClientRect(); return r.left >= s.left && r.right <= s.right }).map(b => b.textContent)
  })).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])
  await expect(page.locator('.tl-axis b.now').first()).toHaveText('Jun')
  await expect(page.getByRole('button', { name: /^Heaven/ })).toHaveCount(0)
})

test('the sidebar folds, and stays folded', async ({ page, server }, { project }) => {
  test.skip(project.name !== 'desktop', 'only where there is room')
  await startFamily(page, server)
  await page.goto('/')
  const width = () => page.locator('.desk-rail').evaluate(e => e.clientWidth)
  expect(await width()).toBeGreaterThan(200)
  await page.getByRole('button', { name: 'Sidebar' }).click()
  await expect.poll(width).toBeLessThan(80)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sidebar' })).toHaveAttribute('aria-expanded', 'false')
  expect(await width()).toBeLessThan(80)
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^Journey/ })).toBeVisible()
})
