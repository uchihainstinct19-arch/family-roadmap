import { seedFamily } from '../server/seed.ts'
import { call, dock, expect, noSidewaysScroll, startFamily, test, watch } from './fixtures.ts'

test('a visitor lands on the gallery', async ({ page, server }) => {
  const problems = watch(page, server.url)
  await page.goto('/')
  await expect(page).toHaveURL(/\/gallery$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Family gallery' })).toBeVisible()
  await expect(page.getByText('Example family', { exact: true })).toHaveCount(6)

  const header = page.getByRole('banner')
  await expect(header.getByRole('button', { name: /start yours/i })).toBeVisible()
  await expect(header.getByRole('button', { name: 'Bahasa Indonesia' })).toBeVisible()
  for (const name of ['Timeline', 'Vision', 'Missions', 'Values', 'Settings']) await expect(page.getByRole('link', { name, exact: true })).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Main, phone' })).toHaveCount(0)
  await noSidewaysScroll(page)
  expect(problems).toEqual([])
})

test('member pages send visitors to the gallery', async ({ page }) => {
  await page.goto('/family')
  await expect(page).toHaveURL(/\/gallery$/)
})

test('the language switch is remembered', async ({ page }) => {
  await page.goto('/gallery')
  await page.getByRole('button', { name: 'Bahasa Indonesia' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Galeri keluarga' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'id')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Galeri keluarga' })).toBeVisible()
  await expect(page.getByText('Keluarga contoh', { exact: true })).toHaveCount(6)
  await noSidewaysScroll(page)
})

test('an Indonesian browser starts in Indonesian', async ({ browser, server }) => {
  const context = await browser.newContext({ locale: 'id-ID', baseURL: server.url })
  const page = await context.newPage()
  await page.goto('/gallery')
  await expect(page.getByRole('heading', { level: 1, name: 'Galeri keluarga' })).toBeVisible()
  await context.close()
})

test('the floating button appears, then settles in the centre without covering a card', async ({ page }) => {
  await page.goto('/gallery')
  await expect(page.getByText('Example family', { exact: true })).toHaveCount(6)
  const button = page.locator('.start-cta')
  await expect(button).toHaveCSS('opacity', '0')
  await page.evaluate(() => scrollTo(0, 200))
  await expect(button).toHaveCSS('opacity', '1')
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await expect(button).toHaveClass(/center/)
  await expect.poll(async () => {
    const [b, cards] = [await button.boundingBox(), await page.locator('.gcard').all()]
    const last = await cards.at(-1)!.boundingBox()
    const middle = b!.x + b!.width / 2
    return Math.abs(middle - page.viewportSize()!.width / 2) < 12 && b!.y >= last!.y + last!.height
  }).toBe(true)
})

test('real families come before the examples', async ({ page, server }) => {
  const { publicId } = await seedFamily(server.pool)
  await page.goto('/gallery')
  const first = page.locator('.gcard').first()
  await expect(first).toHaveAttribute('href', `/f/${publicId}`)
  await expect(first).toContainText('Maya & Adi')
  await expect(first).toContainText('8 missions')
  await expect(first).toContainText('+5')
  await expect(first).not.toContainText('Example family')
})

test('more than one page of families can be opened', async ({ page, server }) => {
  await server.pool.query(`insert into family (public_id, starting_year, name, name_is_auto) select 'f' || lpad(n::text, 9, '0'), 2026, 'Family ' || n, false from generate_series(1, 30) n`)
  await page.goto('/gallery')
  await expect(page.locator('.gcard')).toHaveCount(24)
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(page.locator('.gcard')).toHaveCount(36)
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0)
})

test('a failed load says so and can be tried again', async ({ page }) => {
  await page.route('**/api/gallery*', r => r.abort())
  await page.goto('/gallery')
  await expect(page.getByText('The families could not be loaded.')).toBeVisible()
  await page.unroute('**/api/gallery*')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('.gcard')).toHaveCount(6)
})

test('an unknown address explains itself', async ({ page }) => {
  await page.goto('/nowhere')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('nothing here')
  await expect(page.getByRole('link', { name: 'See the family gallery' })).toBeVisible()
})

test('the gallery on the desk', async ({ page, server }) => {
  const { publicId } = await seedFamily(server.pool)
  await page.goto('/gallery')
  await expect(page.locator('.dock')).toHaveCount(0)
  await expect(page.locator('.gcard')).toHaveCount(7)
  await expect(page.locator('[data-panel], [data-rail]')).toHaveCount(0)

  await call(page, server, 'POST', '/auth/sign-in/anonymous', {})
  await page.reload()
  await expect(dock(page).getByRole('link')).toHaveText(['My missions', 'Gallery', 'Questions'])
  await expect(page.locator('.gcard')).toHaveCount(7)
  await expect(page.locator('.start-cta')).toHaveCount(0)
  await noSidewaysScroll(page)
  await page.context().clearCookies()

  await startFamily(page, server)
  await page.reload()
  await expect(page.locator('.gcard.own')).toBeVisible()
  await noSidewaysScroll(page)
  await page.locator(`.gcard[href="/f/${publicId}"]`).click()
  await expect(page.locator('.visit')).toContainText('You are visiting The Santoso Family')
  await expect(page.locator('.tl')).toBeVisible()
  await expect(dock(page)).toBeVisible()
  await noSidewaysScroll(page)
})
