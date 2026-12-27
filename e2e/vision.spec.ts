import type { Page } from '@playwright/test'
import { seedFamily } from '../server/seed.ts'
import { addMission, call, details, expect, family, joinFamily, noSidewaysScroll, otherBrowser, signInAs, startFamily, test, watch, type Server } from './fixtures.ts'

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

const board = (page: Page) => page.locator('.vb')
const group = (page: Page, name: string) => board(page).getByRole('region', { name: new RegExp(`^${name}`) })
const value = (page: Page, name: string) => board(page).getByRole('group', { name: 'Family values' }).getByRole('button', { name, exact: true })

test('missions lie around the vision in groups', async ({ page, server }) => {
  await open(page, server)
  for (const [title, flag] of [['Our own home', 'must'], ['See the sea', 'want'], ['Learn to sail', 'want'], ['', 'can']]) await addMission(page, server, { flag, ...(title && { title }) })
  await expect(board(page).getByRole('region')).toHaveCount(3)
  await expect(group(page, 'MUST')).toContainText('Our own home')
  await expect(group(page, 'WANT').getByRole('listitem')).toHaveCount(2)
  await expect(group(page, 'WANT').getByRole('heading')).toContainText('2')
  await expect(group(page, 'CAN')).toContainText('Untitled mission')
  await expect(board(page)).toContainText('“Does this mission connect to our vision?”')
  await group(page, 'MUST').getByRole('button', { name: /^Our own home/ }).click()
  await expect(details(page).getByRole('textbox', { name: 'Mission title' })).toHaveValue('Our own home')
  await expect(page).toHaveURL(/\/vision$/)
})

test('after publishing the groups are the priorities agreed on', async ({ page, server }) => {
  const { userIds } = await seedFamily(server.pool)
  await signInAs(page, server, userIds.wife)
  await page.goto('/vision')
  await expect(board(page).getByRole('region')).toHaveCount(4)
  const f = await family(page, server)
  for (const [name, column] of [['Must have', 'must'], ['Want to have', 'want'], ['Could have', 'could'], ['Later', 'later']]) {
    const here = f.missions.filter(m => m.column === column)
    await expect(group(page, name).getByRole('heading')).toContainText(String(here.length))
    for (const m of here) await expect(group(page, name)).toContainText(m.title)
  }
  await noSidewaysScroll(page)
})

test('tapping a value ties one’s own draft to it', async ({ page, browser, server }, { project }) => {
  test.skip(project.name !== 'desktop', 'elsewhere the panel lies over the board')
  await open(page, server)
  const id = await addMission(page, server, { title: 'Our own home' })
  const ties = async () => { const f = await family(page, server); return f.written.mine[0].valueIds.map(v => f.values.find(x => x.id === v)!.name) }
  await board(page).getByRole('button', { name: /^Our own home/ }).click()
  await expect(value(page, 'Love')).toHaveAttribute('aria-pressed', 'false')
  await value(page, 'Love').click()
  await expect(value(page, 'Love')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(ties).toEqual(['Love'])
  await expect(details(page).getByRole('button', { name: 'Love', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const curve = board(page).locator('.ties path[data-to]')
  await expect(curve).toHaveCount(1)
  expect(await curve.getAttribute('d')).toMatch(/^M[\d. ]+C/)
  await value(page, 'Love').click()
  await expect.poll(ties).toEqual([])
  await expect(curve).toHaveCount(0)
  expect((await family(page, server)).visionDraft.valueIds).toEqual([])

  // Submitted ones, and the partner's, only show their ties.
  await call(page, server, 'PATCH', `/missions/${id}`, { valueIds: (await family(page, server)).values.map(v => v.id) })
  await call(page, server, 'POST', '/missions/submit')
  const ben = await otherBrowser(browser, server)
  await joinFamily(ben.page, page, server)
  await ben.page.goto('/vision')
  await board(ben.page).getByRole('button', { name: /^Our own home/ }).click()
  for (const p of [page, ben.page]) {
    await expect(value(p, 'Love')).toBeDisabled()
    await expect(value(p, 'Love')).toHaveAttribute('aria-pressed', 'true')
  }
  await ben.context.close()
})

test('the board reads from top to bottom on a phone', async ({ page, server }, { project }) => {
  test.skip(project.name !== 'phone', 'phone only')
  await open(page, server)
  await addMission(page, server, { title: 'x'.repeat(80), flag: 'want' })
  await call(page, server, 'POST', '/family/values', { name: 'y'.repeat(40) })
  await expect(board(page)).toContainText('xxx')
  const top = async (what: string) => (await board(page).locator(what).first().boundingBox())!.y
  const [note, values, groups] = [await top('.vb-note'), await top('.vb-values .tag'), await top('.vb-group')]
  expect(note).toBeLessThan(values)
  expect(values).toBeLessThan(groups)
  await noSidewaysScroll(page)
})

test('a note half written survives turning the tablet', async ({ page, server }, { project }) => {
  test.skip(project.name !== 'tablet', 'tablet only')
  await open(page, server)
  const note = page.getByRole('textbox', { name: 'Add a note' })
  await note.fill('Shall we say')
  await page.setViewportSize({ width: 1366, height: 1024 })
  await expect(page.getByRole('complementary', { name: 'Details' })).toContainText('Discussion')
  await expect(note).toHaveValue('Shall we say')
  await expect(note).toBeFocused()
  await page.keyboard.type(' more')
  await page.setViewportSize({ width: 1024, height: 1366 })
  await expect(page.locator('main')).toContainText('Discussion')
  await expect(note).toBeFocused()
  await page.keyboard.type(' or less')
  await expect(note).toHaveValue('Shall we say more or less')
})
