import type { Page } from '@playwright/test'
import { expect, family, noSidewaysScroll, otherBrowser, test, watch } from './fixtures.ts'

const words = {
  en: {
    start: /start yours/i, name: 'Your name', wife: 'Wife', husband: 'Husband', create: 'Create my family', continue: 'Continue', why: 'Why this matters to us', square: 'Live it now', join: 'Join the family',
    familyName: 'The Ana & Ben Family', statement: 'Vision statement', agree: 'Ana: I agree with this wording', saw: 'Ben has not agreed to this wording yet.', missions: 'Continue to your missions',
    listed: 'Show our roadmap in the family gallery', faith: 'Faith', love: 'Love', health: 'Health', gone: 'There is nothing here',
  },
  id: {
    start: /^(Ayo mulai milik Anda|Mulai)$/i, name: 'Nama Anda', wife: 'Istri', husband: 'Suami', create: 'Buat keluarga saya', continue: 'Lanjut', why: 'Mengapa ini penting bagi kami', square: 'Jalani sekarang', join: 'Bergabung dengan keluarga',
    familyName: 'Keluarga Ana & Ben', statement: 'Pernyataan visi', agree: 'Ana: saya setuju dengan rumusan ini', saw: 'Ben belum menyetujui rumusan ini.', missions: 'Lanjut ke misi Anda',
    listed: 'Tampilkan peta jalan kami di galeri keluarga', faith: 'Iman', love: 'Kasih', health: 'Kesehatan', gone: 'Tidak ada apa-apa di sini',
  },
}
const chip = (page: Page, name: string) => page.locator('button.vchip').filter({ hasText: new RegExp(`^${name}$`) })

for (const lang of ['en', 'id'] as const) {
  test(`two partners, from registration to a shared vision, in ${lang}`, async ({ page: ana, browser, server }) => {
    test.setTimeout(40_000)
    const w = words[lang]
    const ben = await otherBrowser(browser, server)
    const problems = [watch(ana, server.url), watch(ben.page, server.url)]
    for (const p of [ana, ben.page]) await p.addInitScript(l => { localStorage.getItem('lang') ?? localStorage.setItem('lang', l) }, lang)

    await ana.goto('/')
    await ana.getByRole('banner').getByRole('button', { name: w.start }).click()
    await ana.getByRole('dialog').getByLabel(w.name).fill('Ana')
    await ana.getByRole('dialog').getByRole('button', { name: w.create }).click()
    await ana.getByRole('textbox', { name: w.husband }).fill('Ben')
    for (const v of [w.faith, w.love, w.health]) {
      await ana.getByRole('button', { name: `+ ${v}` }).click()
      await expect(chip(ana, v)).toHaveClass(/sel/)
      await ana.getByRole('group', { name: v }).getByRole('button', { name: w.square }).click()
      await expect(ana.getByRole('region', { name: new RegExp(`^${w.square}`) }).getByRole('button', { name: v })).toBeVisible()
    }
    await noSidewaysScroll(ana)
    const url = (await family(ana, server)).invitation!.url!

    await ben.page.goto(url)
    await expect(ben.page.locator('main')).toContainText(w.familyName)
    await expect(ben.page.getByRole('textbox', { name: w.name })).toHaveValue('Ben')
    await ben.page.getByRole('button', { name: w.join }).click()
    await expect(ben.page).toHaveURL(/\/family$/)
    await expect(ana.locator('.member').filter({ hasText: w.husband })).toContainText('Ben')

    await chip(ben.page, w.health).click()
    await ben.page.getByRole('textbox', { name: w.why }).fill('We want to dance at eighty')
    await expect.poll(async () => Object.values((await family(ana, server)).notes)).toEqual(['We want to dance at eighty'])
    // Ana still has it selected, from adding it.
    await expect(ana.getByRole('textbox', { name: w.why })).toHaveValue('We want to dance at eighty')

    await Promise.all([ana, ben.page].map(p => p.getByRole('link', { name: w.continue, exact: true }).click()))
    await ben.page.getByRole('textbox', { name: w.statement }).fill('A home with an open door')
    await expect(ana.getByRole('textbox', { name: w.statement })).toHaveValue('A home with an open door')
    await expect(ana.getByText(w.saw)).toBeVisible()
    await ana.getByRole('checkbox', { name: w.agree }).check()
    await expect(ben.page.locator('.ok-line')).toContainText('Ana')
    await noSidewaysScroll(ben.page)
    await ben.page.getByRole('link', { name: w.missions }).click()
    await expect(ben.page.locator('.vision-quote')).toContainText('A home with an open door')
    await ben.page.goto('/')
    await expect(ben.page.locator('main')).toContainText('A home with an open door')
    await noSidewaysScroll(ben.page)

    const { id } = await family(ana, server)
    const visitor = await otherBrowser(browser, server)
    await visitor.page.addInitScript(l => localStorage.setItem('lang', l), lang)
    await visitor.page.goto(`/f/${id}`)
    await expect(visitor.page.locator('main')).toContainText('A home with an open door')
    await expect(visitor.page.locator('main')).not.toContainText('We want to dance at eighty')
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
