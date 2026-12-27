import type { Page } from '@playwright/test'
import { call, expect, family, joinFamily, noSidewaysScroll, otherBrowser, startFamily, test, watch, type Server } from './fixtures.ts'

const statement = (page: Page) => page.getByRole('textbox', { name: 'Vision statement' })
const saved = (page: Page, server: Server) => expect.poll(async () => (await family(page, server)).visionDraft.statement)

async function open(page: Page, server: Server) {
  await startFamily(page, server)
  await call(page, server, 'POST', '/family/values', { name: 'Faith' })
  await call(page, server, 'POST', '/family/values', { name: 'Love' })
  await page.goto('/vision')
}
/** A noisy picture, so that it does not shrink to nothing. */
async function picture(page: Page, width: number, height: number, type = 'image/png') {
  const data = await page.evaluate(([w, h, type]) => {
    const c = document.createElement('canvas')
    c.width = w as number
    c.height = h as number
    const g = c.getContext('2d')!
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = `hsl(${i * 47 % 360} 70% ${30 + i % 50}%)`
      g.fillRect((i * 137) % (w as number), (i * 91) % (h as number), 120, 90)
    }
    return c.toDataURL(type as string).split(',')[1]
  }, [width, height, type])
  return Buffer.from(data, 'base64')
}

test('the vision is written, saved and seen on the timeline', async ({ page, server }) => {
  const problems = watch(page, server.url)
  await open(page, server)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Family vision')
  await page.getByRole('textbox', { name: 'Vision title' }).fill('Rooted and open')
  await statement(page).fill('We grow together')
  await page.getByRole('spinbutton', { name: 'Horizon year' }).fill('2060')
  await page.getByRole('button', { name: 'Love' }).click()
  await expect(page.getByRole('button', { name: 'Love' })).toHaveAttribute('aria-pressed', 'true')
  await saved(page, server).toBe('We grow together')
  await expect.poll(async () => (await family(page, server)).vision).toMatchObject({ title: 'Rooted and open', horizonYear: 2060, valueIds: [expect.any(String)] })
  await noSidewaysScroll(page)
  await page.getByRole('link', { name: 'Continue to your missions' }).click()
  await expect(page.locator('.vision-quote')).toContainText('We grow together')
  await page.goto('/')
  await expect(page.locator('main')).toContainText('We grow together')
  expect(problems).toEqual([])
})

test('both partners agree, and an edit clears the other’s mark', async ({ page, browser, server }) => {
  await open(page, server)
  await expect(page.getByText('Your partner can agree once they have joined.')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /I agree with this wording/ })).toBeDisabled()
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await ben.page.goto('/vision')
  await statement(page).fill('One')
  await expect(statement(ben.page)).toHaveValue('One')
  await ben.page.getByRole('checkbox', { name: 'Ben: I agree with this wording' }).check()
  await expect(page.getByText('Ben agrees with this wording.')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Ana: I agree with this wording' }).check()
  await expect(ben.page.getByText('Ana agrees with this wording.')).toBeVisible()
  await statement(page).fill('Two')
  await expect(page.getByText('Ben has not agreed to this wording yet.')).toBeVisible()
  await expect(ben.page.getByRole('checkbox', { name: 'Ben: I agree with this wording' })).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Ana: I agree with this wording' })).toBeChecked()
  await ben.context.close()
})

test('agreeing to wording that just changed asks to read it again', async ({ page, browser, server }) => {
  await open(page, server)
  await statement(page).fill('Old words')
  await saved(page, server).toBe('Old words')
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await page.reload()
  await expect(statement(page)).toHaveValue('Old words')
  // The news about Ben's edit has not arrived when Ana agrees.
  await page.route('**/api/me', r => r.abort())
  await call(ben.page, server, 'PATCH', '/family/vision', { statement: 'New words' })
  await page.getByRole('checkbox', { name: 'Ana: I agree with this wording' }).click()
  await expect(page.locator('.toast')).toHaveText('The wording has just changed. Read it again, then agree.')
  await page.unroute('**/api/me')
  expect((await family(page, server)).visionDraft.agreed.wife).toBe(false)
  await ben.context.close()
})

test('agreeing right after typing means the words on the screen', async ({ page, server }) => {
  await open(page, server)
  await statement(page).fill('Fresh words')
  await page.getByRole('checkbox', { name: 'Ana: I agree with this wording' }).check()
  await expect.poll(async () => (await family(page, server)).visionDraft).toMatchObject({ statement: 'Fresh words', agreed: { wife: true } })
})

test('a large photo is shrunk and shown to both', async ({ page, browser, server }) => {
  await open(page, server)
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await ben.page.goto('/vision')
  const photo = await picture(page, 3000, 2000)
  expect(photo.length).toBeGreaterThan(100_000)
  await page.locator('input[type=file]').setInputFiles({ name: 'us.png', mimeType: 'image/png', buffer: photo })
  for (const p of [page, ben.page]) {
    const img = p.getByRole('img', { name: 'Visual inspiration for the family vision' })
    await expect(img).toBeVisible()
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([900, 600])
  }
  const { rows: [v] } = await server.pool.query('select image_type, length(image) as size from family_vision')
  expect(v.image_type).toBe('image/jpeg')
  expect(v.size).toBeLessThan(500 * 1024)
  await page.getByRole('button', { name: 'Remove image' }).click()
  await expect(ben.page.getByRole('img', { name: 'Visual inspiration for the family vision' })).toHaveCount(0)
  await ben.context.close()
})

test('a file that is not a picture is explained', async ({ page, server }) => {
  await open(page, server)
  await page.locator('input[type=file]').setInputFiles({ name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') })
  await expect(page.locator('.toast')).toHaveText('That file could not be read as an image')
})

test('the vision can be skipped and written later', async ({ page, server }) => {
  await open(page, server)
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await expect(page).toHaveURL(/\/missions$/)
  expect((await family(page, server)).visionDraft.skipped).toBe(true)
  await page.goto('/vision')
  await statement(page).fill('Now we know')
  await saved(page, server).toBe('Now we know')
  expect((await family(page, server)).visionDraft.skipped).toBe(false)
})

test('without a value the page points back to Step 01', async ({ page, server }) => {
  await startFamily(page, server)
  await page.goto('/vision')
  await expect(page.getByText('Add your first family value, and this step opens.')).toBeVisible()
  await expect(statement(page)).toHaveCount(0)
  await page.locator('main').getByRole('link', { name: 'Back to family setup' }).click()
  await expect(page).toHaveURL(/\/family$/)
})

test('the discussion shows both partners’ notes as typed', async ({ page, browser, server }) => {
  await open(page, server)
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await ben.page.goto('/vision')
  await expect(page.getByText('No notes yet.')).toBeVisible()
  const write = async (p: Page, text: string) => {
    await p.getByRole('textbox', { name: 'Add a note' }).fill(text)
    await p.getByRole('button', { name: 'Add note' }).click()
    await expect(p.getByRole('textbox', { name: 'Add a note' })).toHaveValue('')
  }
  await write(page, 'Is <b>this</b> us?')
  await expect(ben.page.locator('.note')).toContainText(['Is <b>this</b> us?'])
  await write(ben.page, 'Yes')
  await expect(page.locator('.note')).toHaveCount(2)
  await expect(page.locator('.note').last()).toContainText('Ben')
  await ben.context.close()
})

test('the vision fits in Indonesian', async ({ page, server }) => {
  await open(page, server)
  // The page saves its first language by itself, which must not come after this.
  await expect.poll(async () => (await call(page, server, 'GET', '/me')).language).toBe('en')
  await call(page, server, 'PATCH', '/me', { language: 'id' })
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Pernyataan visi' })).toBeVisible()
  await noSidewaysScroll(page)
})

test('agreeing with the cursor still in the text never means words that were not on the screen', async ({ page, browser, server }) => {
  await open(page, server)
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await page.reload()
  await statement(page).click()
  await statement(page).pressSequentially('We have two children')
  await saved(page, server).toBe('We have two children')
  await call(ben.page, server, 'PATCH', '/family/vision', { statement: 'We have no children' })
  await page.waitForTimeout(400)
  await expect(statement(page)).toHaveValue('We have two children')
  const agree = page.getByRole('checkbox', { name: 'Ana: I agree with this wording' })
  await agree.click()
  await expect(page.locator('.toast')).toHaveText('The wording has just changed. Read it again, then agree.')
  await expect(statement(page)).toHaveValue('We have no children')
  expect((await family(page, server)).visionDraft.agreed.wife).toBe(false)
  await agree.click()
  await expect.poll(async () => (await family(page, server)).visionDraft.agreed.wife).toBe(true)
  await ben.context.close()
})
