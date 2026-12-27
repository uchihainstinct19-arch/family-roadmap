import type { Page } from '@playwright/test'
import { expect, family, joinFamily, otherBrowser, startFamily, test } from './fixtures.ts'

const description = (page: Page) => page.getByLabel('Description')

test('what one partner types appears for the other', async ({ page, browser, server }) => {
  await startFamily(page, server)
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await Promise.all([page.goto('/family'), ben.page.goto('/family')])
  await description(page).fill('Two dogs and a garden')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(description(ben.page)).toHaveValue('Two dogs and a garden')
  await ben.context.close()
})

test('a change from the partner does not disturb what I am typing', async ({ page, browser, server }) => {
  await startFamily(page, server)
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await Promise.all([page.goto('/family'), ben.page.goto('/family')])
  await description(page).pressSequentially('We are')
  await expect(description(ben.page)).toHaveValue('We are')
  await description(ben.page).fill('Ben wrote this')
  await expect.poll(async () => (await family(page, server)).description).toBe('Ben wrote this')
  await page.waitForTimeout(300)
  await expect(description(page)).toHaveValue('We are')
  await description(page).pressSequentially(' two')
  await expect(description(ben.page)).toHaveValue('Ben wrote this')
  await description(page).blur()
  await expect.poll(async () => (await family(page, server)).description).toBe('We are two')
  await description(ben.page).blur()
  await expect(description(ben.page)).toHaveValue('We are two')
  await ben.context.close()
})

test('leaving the field without a change takes the partner’s text', async ({ page, browser, server }) => {
  await startFamily(page, server)
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await Promise.all([page.goto('/family'), ben.page.goto('/family')])
  await description(page).focus()
  await description(ben.page).fill('From Ben')
  await expect.poll(async () => (await family(page, server)).description).toBe('From Ben')
  await page.waitForTimeout(300)
  await expect(description(page)).toHaveValue('')
  await description(page).blur()
  await expect(description(page)).toHaveValue('From Ben')
  await ben.context.close()
})

test('typing survives a lost connection', async ({ page, context, server }) => {
  await startFamily(page, server)
  await page.goto('/family')
  await expect(description(page)).toBeVisible()
  await context.setOffline(true)
  await description(page).fill('Written on the train')
  await expect(page.getByText('Not saved yet. Trying again.')).toBeVisible()
  await description(page).blur()
  await expect(description(page)).toHaveValue('Written on the train')
  await context.setOffline(false)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible({ timeout: 8_000 })
  expect((await family(page, server)).description).toBe('Written on the train')
})

test('text typed just before leaving the page is kept', async ({ page, server }) => {
  await startFamily(page, server)
  await page.goto('/family')
  await description(page).fill('At the last moment')
  await page.goto('/gallery')
  await expect.poll(async () => (await family(page, server)).description).toBe('At the last moment')
  await page.goto('/family')
  await description(page).fill('And once more')
  await page.getByRole('navigation').filter({ visible: true }).getByRole('link', { name: 'Gallery' }).first().click()
  await expect.poll(async () => (await family(page, server)).description).toBe('And once more')
})

test('a hidden page lets go of its connection and catches up when shown', async ({ page, browser, server }) => {
  await startFamily(page, server)
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await page.addInitScript(() => {
    const Real = window.EventSource
    Object.assign(window, { open_: 0 })
    window.EventSource = class extends Real {
      constructor(url: string | URL) { super(url); (window as any).open_++ }
      close() { if (this.readyState !== 2) (window as any).open_--; super.close() }
    }
  })
  await page.goto('/family')
  const connections = () => page.evaluate(() => (window as any).open_)
  const hide = (hidden: boolean) => page.evaluate(h => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
  await expect.poll(connections).toBe(1)
  await hide(true)
  await expect.poll(connections).toBe(0)
  await ben.page.goto('/family')
  await description(ben.page).fill('While you slept')
  await expect.poll(async () => (await family(page, server)).description).toBe('While you slept')
  await expect(description(page)).toHaveValue('')
  await hide(false)
  await expect(description(page)).toHaveValue('While you slept')
  expect(await connections()).toBe(1)
  await ben.context.close()
})
