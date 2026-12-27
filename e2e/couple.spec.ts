import type { Page } from '@playwright/test'
import { details, dock, expect, family, noSidewaysScroll, otherBrowser, panel, test, watch } from './fixtures.ts'

const words = {
  en: {
    start: /start yours/i, name: 'Your name', wife: 'Wife', husband: 'Husband', create: 'Create my family', values: 'Choose your values', arrange: 'Arrange your values', continue: 'Continue', why: 'Why this matters to us', square: 'Live it now', join: 'Join the family',
    familyName: 'The Ana & Ben Family', statement: 'Vision statement', agree: 'Ana: I agree with this wording', saw: 'Ben has not agreed to this wording yet.', missions: 'Continue to your missions',
    listed: 'Show our roadmap in the family gallery', faith: 'Faith', love: 'Love', health: 'Health', gone: 'There is nothing here',
    first: 'Write your first mission', title: 'Mission title', done: 'Done', submit: 'Submit my missions for alignment', reopen: 'Reopen and revise my missions',
    writing: 'is writing privately', bell: /^Notifications/, told: /Ana submitted 1 mission\./, see3d: 'View in 3D', layers: 'Mission in three layers',
  },
  id: {
    start: /^(Ayo mulai milik Anda|Mulai)$/i, name: 'Nama Anda', wife: 'Istri', husband: 'Suami', create: 'Buat keluarga saya', values: 'Pilih nilai Anda', arrange: 'Atur nilai Anda', continue: 'Lanjut', why: 'Mengapa ini penting bagi kami', square: 'Jalani sekarang', join: 'Bergabung dengan keluarga',
    familyName: 'Keluarga Ana & Ben', statement: 'Pernyataan visi', agree: 'Ana: saya setuju dengan rumusan ini', saw: 'Ben belum menyetujui rumusan ini.', missions: 'Lanjut ke misi Anda',
    listed: 'Tampilkan peta jalan kami di galeri keluarga', faith: 'Iman', love: 'Kasih', health: 'Kesehatan', gone: 'Tidak ada apa-apa di sini',
    first: 'Tulis misi pertama Anda', title: 'Judul misi', done: 'Selesai', submit: 'Kirim misi saya untuk diselaraskan', reopen: 'Buka kembali dan perbaiki misi saya',
    writing: 'sedang menulis secara pribadi', bell: /^Notifikasi/, told: /Ana mengirim 1 misi\./, see3d: 'Lihat 3D', layers: 'Misi dalam tiga lapisan',
  },
}
const chip = (page: Page, name: string) => page.locator('button.vchip').filter({ hasText: new RegExp(`^${name}$`) })

for (const lang of ['en', 'id'] as const) {
  test(`two partners, from registration to submitted missions, in ${lang}`, async ({ page: ana, browser, server }, { project }) => {
    test.setTimeout(60_000)
    const w = words[lang]
    const ben = await otherBrowser(browser, server)
    const problems = [watch(ana, server.url), watch(ben.page, server.url)]
    for (const p of [ana, ben.page]) await p.addInitScript(l => { localStorage.getItem('lang') ?? localStorage.setItem('lang', l) }, lang)

    await ana.goto('/')
    await ana.getByRole('banner').getByRole('button', { name: w.start }).click()
    await ana.getByRole('dialog').getByLabel(w.name).fill('Ana')
    await ana.getByRole('dialog').getByRole('button', { name: w.create }).click()
    await ana.getByRole('textbox', { name: w.husband }).fill('Ben')
    await ana.getByRole('link', { name: w.values }).click()
    for (const v of [w.faith, w.love, w.health]) {
      await ana.getByRole('button', { name: `+ ${v}` }).click()
      // On a wide screen a new value is selected at once; elsewhere the panel would lie over the next one.
      if (project.name !== 'desktop') await chip(ana, v).click()
      await expect(chip(ana, v)).toHaveClass(/sel/)
      await ana.getByRole('group', { name: v }).getByRole('button', { name: w.square }).click()
      await ana.keyboard.press('Escape')
      await expect(ana.getByRole('region', { name: new RegExp(`^${w.square}`) }).getByRole('button', { name: v })).toBeVisible()
    }
    await noSidewaysScroll(ana)
    const url = (await family(ana, server)).invitation!.url!

    await ben.page.goto(url)
    await expect(ben.page.locator('main')).toContainText(w.familyName)
    await expect(ben.page.getByRole('textbox', { name: w.name })).toHaveValue('Ben')
    await ben.page.getByRole('button', { name: w.join }).click()
    await expect(ben.page).toHaveURL(/\/family$/)
    await expect.poll(async () => (await family(ana, server)).members.husband?.name).toBe('Ben')

    await ben.page.getByRole('link', { name: w.arrange }).click()
    await chip(ben.page, w.health).click()
    await ben.page.getByRole('textbox', { name: w.why }).fill('We want to dance at eighty')
    await expect.poll(async () => Object.values((await family(ana, server)).notes)).toEqual(['We want to dance at eighty'])
    await chip(ana, w.health).click()
    await expect(ana.getByRole('textbox', { name: w.why })).toHaveValue('We want to dance at eighty')
    await Promise.all([ana, ben.page].map(p => p.keyboard.press('Escape')))

    await Promise.all([ana, ben.page].map(p => p.getByRole('link', { name: w.continue, exact: true }).click()))
    await ben.page.getByRole('textbox', { name: w.statement }).fill('A home with an open door')
    await expect(ana.getByRole('textbox', { name: w.statement })).toHaveValue('A home with an open door')
    await expect(ana.getByText(w.saw)).toBeVisible()
    await ana.getByRole('checkbox', { name: w.agree }).check()
    await expect(ben.page.locator('.ok-line')).toContainText('Ana')
    await noSidewaysScroll(ben.page)
    await ben.page.getByRole('link', { name: w.missions }).click()
    await expect(ben.page.locator('.vision-quote')).toContainText('A home with an open door')

    await ana.getByRole('link', { name: w.missions }).click()
    for (const [page, title] of [[ana, 'Our own home'], [ben.page, 'See the sea']] as const) {
      await page.locator('main').getByRole('button', { name: w.first }).click()
      await details(page).getByRole('textbox', { name: w.title }).fill(title)
      await details(page).getByRole('button', { name: w.done }).click()
      await expect(page.locator('main').getByRole('button', { name: new RegExp(`^${title}`) })).toBeVisible()
      await noSidewaysScroll(page)
    }
    await expect(ben.page.locator('main')).toContainText(`Ana ${w.writing}`)
    for (const [page, title] of [[ana, 'See the sea'], [ben.page, 'Our own home']] as const) {
      await page.reload()
      await expect(page.locator('main')).toContainText(w.writing)
      expect(await page.content()).not.toContain(title)
      expect(JSON.stringify(await family(page, server))).not.toContain(title)
    }
    await ana.getByRole('button', { name: w.submit }).click()
    await expect(ana.getByRole('button', { name: w.reopen })).toBeVisible()
    await expect(ben.page.locator('main').getByRole('button', { name: /^Our own home/ })).toBeVisible()
    await ben.page.getByRole('banner').getByRole('button', { name: w.bell }).click()
    await expect(panel(ben.page).getByRole('button', { name: w.told })).toBeVisible()
    await ben.page.keyboard.press('Escape')
    expect(await ana.content()).not.toContain('See the sea')
    await ben.page.getByRole('button', { name: w.submit }).click()
    await ana.locator('main').getByRole('button', { name: /^See the sea/ }).click()
    await details(ana).getByRole('button', { name: w.see3d }).click()
    await expect(ana.getByRole('dialog', { name: w.layers }).locator('canvas')).toBeVisible()
    await noSidewaysScroll(ana)
    await ben.page.goto('/')
    await expect(ben.page.locator('main')).toContainText('A home with an open door')
    await noSidewaysScroll(ben.page)

    const { id } = await family(ana, server)
    const visitor = await otherBrowser(browser, server)
    await visitor.page.addInitScript(l => localStorage.setItem('lang', l), lang)
    await visitor.page.goto(`/f/${id}`)
    await expect(visitor.page.locator('main')).toContainText('A home with an open door')
    await expect(visitor.page.locator('main')).not.toContainText('We want to dance at eighty')
    expect(JSON.stringify(await visitor.page.evaluate(id => fetch(`/api/families/${id}`).then(r => r.json()), id))).not.toMatch(/See the sea|Our own home/)
    // Through the dock and the canvas.
    for (let i = 0; i < 2; i++) await ana.keyboard.press('Escape')
    const places = await dock(ana).getByRole('link').count()
    for (let i = 0; i < places; i++) {
      const link = dock(ana).getByRole('link').nth(i)
      await link.click()
      await expect(link).toHaveAttribute('aria-current', 'page')
      await expect(ana.getByRole('heading', { level: 1 }).first()).toBeVisible()
      await noSidewaysScroll(ana)
    }
    await dock(ana).getByRole('link').first().click()
    await ana.locator('.br-hit').filter({ hasText: 'See the sea' }).click()
    await expect(details(ana).getByRole('heading', { name: 'See the sea' })).toBeVisible()
    await ana.keyboard.press('Escape')
    await expect(details(ana)).toHaveCount(0)

    await ana.goto('/family')
    await ana.getByRole('checkbox', { name: w.listed }).uncheck()
    await expect.poll(async () => (await family(ana, server)).listed).toBe(false)
    await visitor.page.reload()
    await expect(visitor.page.locator('main')).not.toContainText('A home with an open door')
    await expect(visitor.page.getByRole('heading', { level: 1 })).toHaveText(w.gone)

    expect(problems.flat()).toEqual([])
    await Promise.all([ben.context.close(), visitor.context.close()])
  })
}
