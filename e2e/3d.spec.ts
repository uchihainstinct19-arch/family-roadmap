import type { Page } from '@playwright/test'
import { exampleFamilies } from '../shared/examples.ts'
import { addMission, call, details, expect, family, noSidewaysScroll, startFamily, test, watch, type Server } from './fixtures.ts'

const view = (page: Page) => page.getByRole('dialog', { name: 'Mission in three layers' })
const point = (page: Page, name: string) => view(page).getByRole('button', { name, exact: true })
const place = (page: Page, name: string) => point(page, name).evaluate(e => { const { x, y } = new DOMMatrix(getComputedStyle(e).transform).transformPoint(new DOMPoint(0, 0)); return [Math.round(x), Math.round(y)] })
const drawn = (page: Page) => expect(view(page).locator('canvas')).toBeVisible()

/** A mission with a bit of everything, open in the panel. */
async function open(page: Page, server: Server) {
  await startFamily(page, server)
  for (const name of ['Faith', 'Love']) await call(page, server, 'POST', '/family/values', { name })
  const id = await addMission(page, server, {
    title: 'Our own home', description: 'By the sea', flag: 'must', must: 8, outcome: 'We hold the keys', valueIds: (await family(page, server)).values.map(v => v.id),
  })
  const { id: step } = await call(page, server, 'POST', `/missions/${id}/milestones`)
  await call(page, server, 'PATCH', `/missions/${id}/milestones/${step}`, { title: 'Save the deposit', after: 2 })
  await page.goto('/missions')
  await page.locator('main').getByRole('button', { name: /^Our own home/ }).click()
}
const show = (page: Page) => details(page).getByRole('button', { name: 'View in 3D' }).click()

test('three is loaded only when the view opens', async ({ page, server }) => {
  const problems = watch(page, server.url), scripts: string[] = []
  page.on('request', r => { if (r.resourceType() === 'script') scripts.push(r.url()) })
  await open(page, server)
  const before = scripts.length
  expect(scripts.join()).not.toContain('Scene3D')
  await show(page)
  await drawn(page)
  expect(scripts.slice(before).join()).toContain('Scene3D')
  expect(problems).toEqual([])
})

test('a mission in three layers', async ({ page, server }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, server)
  await show(page)
  await drawn(page)
  await expect(view(page).locator('.m3d-labels button')).toHaveText(['Our own home', 'MUST · 8/10', 'WANT · 7/10', 'CAN · 5/10', 'Faith', 'Love', 'Outcome', 'Save the deposit'])
  const info = view(page).getByRole('status')
  for (const [name, text] of [['Our own home', 'By the sea'], ['MUST · 8/10', 'What must happen?'], ['Love', 'Family value'], ['Outcome', 'We hold the keys'], ['Save the deposit', 'after 2 yrs']]) {
    await point(page, name).focus()
    await page.keyboard.press('Enter')
    await expect(info).toContainText(text)
    await expect(point(page, name)).toHaveAttribute('aria-pressed', 'true')
  }
  await noSidewaysScroll(page)
  await page.keyboard.press('Escape')
  await expect(view(page)).toHaveCount(0)
  await expect(details(page).getByRole('textbox', { name: 'Mission title' })).toBeVisible()
})

test('the rings have the colors of their flags', async ({ page, server }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, server)
  await show(page)
  await drawn(page)
  await expect(point(page, 'MUST · 8/10')).toBeVisible()
  // Each flag's name hangs from a ball on its ring, and the picture is taken without the names. Another ring may pass in front, so a small spot is searched.
  const places = await Promise.all(['MUST · 8/10', 'WANT · 7/10', 'CAN · 5/10'].map(n => place(page, n)))
  await view(page).locator('.m3d-labels').evaluate(e => { e.style.opacity = '0' })
  const picture = (await view(page).locator('.m3d-stage').screenshot({ scale: 'css' })).toString('base64')
  const apart = await page.evaluate(async ([picture, places]) => {
    const bytes = Uint8Array.from(atob(picture), c => c.charCodeAt(0)), image = await createImageBitmap(new Blob([bytes]))
    const c = new OffscreenCanvas(image.width, image.height).getContext('2d')!
    c.drawImage(image, 0, 0)
    const style = getComputedStyle(document.documentElement)
    return ['--terracotta', '--lavender', '--sage'].map((name, i) => {
      const hex = style.getPropertyValue(name).trim(), want = [1, 3, 5].map(n => parseInt(hex.slice(n, n + 2), 16)), spot = c.getImageData(places[i][0] - 10, places[i][1] - 10, 20, 20).data
      return Math.min(...Array.from({ length: spot.length / 4 }, (_, p) => Math.max(...want.map((v, n) => Math.abs(v - spot[p * 4 + n])))))
    })
  }, [picture, places] as const)
  for (const d of apart) expect(d).toBeLessThan(30)
})

test('it turns by itself until it is touched', async ({ page, server }) => {
  await open(page, server)
  await show(page)
  await drawn(page)
  const first = await place(page, 'Love')
  await expect.poll(() => place(page, 'Love')).not.toEqual(first)
  const box = (await view(page).locator('canvas').boundingBox())!
  await page.mouse.move(box.x + 12, box.y + 40)
  await page.mouse.down()
  await page.mouse.move(box.x + 112, box.y + 60, { steps: 4 })
  await page.mouse.up()
  await page.waitForTimeout(700)
  const still = await place(page, 'Love')
  await page.waitForTimeout(300)
  expect(await place(page, 'Love')).toEqual(still)
})

test('buttons turn and zoom, and reduced motion keeps it still', async ({ page, server }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, server)
  await show(page)
  await drawn(page)
  let last = await place(page, 'Love')
  await page.waitForTimeout(300)
  expect(await place(page, 'Love')).toEqual(last)
  for (const name of ['Turn left', 'Turn right', 'Turn right', 'Zoom in', 'Zoom out', 'Zoom out']) {
    await view(page).getByRole('button', { name }).click()
    await expect.poll(() => place(page, 'Love'), name).not.toEqual(last)
    last = await place(page, 'Love')
  }
})

test('names stay inside the picture', async ({ page, server }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, server)
  await show(page)
  await drawn(page)
  for (let i = 0; i < 8; i++) {
    await view(page).getByRole('button', { name: 'Turn right' }).click()
    await page.waitForTimeout(50)
    const outside = await view(page).locator('.m3d-stage').evaluate(stage => {
      const s = stage.getBoundingClientRect()
      return [...stage.querySelectorAll('.m3d-labels button')].filter(b => { const r = b.getBoundingClientRect(); return r.left < s.left || r.right > s.right || r.top < s.top || r.bottom > s.bottom }).map(b => b.textContent)
    })
    expect(outside).toEqual([])
  }
})

test('opened twenty times, it still draws', async ({ page, server }) => {
  const warnings: string[] = []
  page.on('console', m => { if (/WebGL/i.test(m.text()) && /too many|lost|error/i.test(m.text())) warnings.push(m.text()) })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, server)
  for (let i = 0; i < 20; i++) {
    await show(page)
    await drawn(page)
    await page.keyboard.press('Escape')
    await expect(view(page)).toHaveCount(0)
  }
  expect(warnings.filter(w => /too many/i.test(w))).toEqual([])
})

test('without WebGL it says so', async ({ page, server }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
  await open(page, server)
  await show(page)
  await expect(view(page)).toContainText('This browser cannot draw the 3D view.')
  await expect(view(page).getByRole('listitem').first()).toContainText('MUST')
  await view(page).getByRole('button', { name: 'Close' }).click()
  await expect(view(page)).toHaveCount(0)
})

test('when it cannot be loaded, it can be tried again', async ({ page, server }) => {
  await open(page, server)
  await page.route('**/assets/Scene3D*', r => r.abort())
  await show(page)
  await expect(view(page).getByRole('alert')).toContainText('The 3D view could not load.')
  await page.unroute('**/assets/Scene3D*')
  await view(page).getByRole('button', { name: 'Try again' }).click()
  await drawn(page)
})

test('visitors can open it on a listed family', async ({ page, server }) => {
  const problems = watch(page, server.url)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const f = exampleFamilies(en => en).find(f => f.missions.length)!
  await page.goto(`/f/${f.id}?view=vision`)
  await page.locator('.vb-m').first().click()
  await show(page)
  await drawn(page)
  await expect(view(page).locator('.m3d-labels button').nth(1)).toHaveText(/^MUST · \d+\/10$/)
  expect(problems).toEqual([])
})
