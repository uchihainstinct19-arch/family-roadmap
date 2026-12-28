import { spawn } from 'node:child_process'
import { test as base, expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import type pg from 'pg'
import type { MemberFamily, Role } from '../shared/types.ts'
import { createPool } from '../server/db.ts'
import { emptyDatabase } from '../server/test/helpers.ts'

export type Server = { url: string; pool: pg.Pool; code(email: string): Promise<string> }

export const test = base.extend<{ fresh: void }, { server: Server }>({
  server: [async ({}, use, info) => {
    const port = 3310 + info.parallelIndex
    const url = `http://localhost:${port}`
    const database = await emptyDatabase(`postgres://roadmap:roadmap@127.0.0.1:5435/roadmap_e2e${info.parallelIndex}_test`)
    const app = spawn('node', ['server/index.ts'], {
      env: {
        PATH: process.env.PATH, PORT: String(port), DATABASE_URL: database, BETTER_AUTH_URL: url,
        BETTER_AUTH_SECRET: 'browser-test-secret-'.repeat(2), MAIL_LOG_CODES: 'true', RATE_LIMIT: 'false',
        ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'browser-test-password',
      },
    })
    let log = ''
    const seen = new Map<string, number>()
    app.stdout.on('data', d => { log += d })
    app.stderr.on('data', d => { log += d; process.stderr.write(d) })
    await expect.poll(async () => (await fetch(`${url}/health`).catch(() => null))?.status, { timeout: 15_000 }).toBe(200)
    const pool = createPool(database)
    // Every worker has two pools on one local database, which allows 100 connections in all.
    pool.options.max = 2
    await use({
      url, pool,
      /** The next code for this address that no test has read yet. */
      async code(email) {
        const read = seen.get(email) ?? 0
        const find = () => [...log.matchAll(/login code for (\S+): (\d{6})/g)].filter(m => m[1] === email)[read]?.[2]
        await expect.poll(find).toBeTruthy()
        seen.set(email, read + 1)
        return find()!
      },
    })
    await pool.end()
    app.kill()
  }, { scope: 'worker' }],
  baseURL: async ({ server }, use) => use(server.url),
  fresh: [async ({ server }, use) => {
    // The page of the test before may still have a request open, which can deadlock with this.
    const empty = () => server.pool.query('delete from family; delete from "user"; delete from verification; delete from insight')
    await empty().catch(empty)
    await use()
  }, { auto: true }],
})
export { expect }

/** Fails the test on console errors and on any request to another site. */
export function watch(page: Page, url: string) {
  const problems: string[] = []
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()) })
  page.on('pageerror', e => problems.push(String(e)))
  page.on('request', r => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) problems.push(`request to ${r.url()}`) })
  return problems
}

export const noSidewaysScroll = (page: Page) =>
  expect.poll(() => page.evaluate(() => {
    const view = document.getElementById('view')
    return Math.max(document.documentElement.scrollWidth - innerWidth, view ? view.scrollWidth - view.clientWidth : 0)
  })).toBeLessThanOrEqual(0)

/** What is selected, or on a wide screen what lies there when nothing is. */
export const panel = (page: Page) => page.locator('[data-panel]')
/** The right panel, only while something is selected. */
export const details = (page: Page) => page.locator('[data-panel][data-open]')
export const dock = (page: Page) => page.getByRole('navigation', { name: /^(Main|Utama)$/ })
export const goTo = (page: Page, name: string) => dock(page).getByRole('link', { name: new RegExp(`^${name}( locked)?$`) }).click()
/** The sidebar. A phone keeps it behind a button. */
export async function openMenu(page: Page) {
  const button = page.getByRole('button', { name: /^(Menu of|Menu) / }), rail = page.locator('[data-rail]')
  if (await button.isVisible() && !await rail.isVisible()) await button.click()
  return rail
}

/** Signs the page's browser in as someone the seed created. */
export async function signInAs(page: Page, server: Server, userId: string) {
  const { rows: [{ email }] } = await server.pool.query('select email from "user" where id = $1', [userId])
  const post = (path: string, data: object) => page.request.post(`${server.url}/api/auth${path}`, { data, headers: { origin: server.url } })
  await post('/email-otp/send-verification-otp', { email, type: 'sign-in' })
  expect((await post('/sign-in/email-otp', { email, otp: await server.code(email) })).status()).toBe(200)
}

/** Another person's browser, with the same kind of screen. */
export async function otherBrowser(browser: Browser, server: Server, options: BrowserContextOptions = {}) {
  const context = await browser.newContext({ baseURL: server.url, ...options })
  return { page: await context.newPage(), context }
}

/** Calls the app's API as whoever the page's browser is signed in as. */
export async function call(page: Page, server: Server, method: string, path: string, data?: unknown) {
  const r = await page.request.fetch(`${server.url}/api${path}`, { method, headers: { origin: server.url }, data: data as object })
  expect(r.ok(), `${method} ${path}: ${r.status()} ${await r.text()}`).toBe(true)
  const text = await r.text()
  return text ? JSON.parse(text) : null
}
export const family = async (page: Page, server: Server): Promise<MemberFamily> => (await call(page, server, 'GET', '/me')).family

/** Starts a family without going through the pages. */
export async function startFamily(page: Page, server: Server, name = 'Ana', role: Role = 'wife') {
  await call(page, server, 'POST', '/auth/sign-in/anonymous', {})
  await call(page, server, 'POST', '/families', { name, role })
}
/** Joins the family that the inviting page's browser belongs to. */
export async function joinFamily(page: Page, inviter: Page, server: Server, name = 'Ben') {
  const f = await family(inviter, server)
  await call(page, server, 'POST', '/auth/sign-in/anonymous', {})
  await call(page, server, 'POST', `/invitations/${f.invitation!.url!.split('/join/')[1]}/accept`, { name, role: f.role === 'wife' ? 'husband' : 'wife' })
}
/** Writes a mission without going through the page. Gives its id. */
export async function addMission(page: Page, server: Server, fields: object): Promise<string> {
  const { id } = await call(page, server, 'POST', '/missions')
  await call(page, server, 'PATCH', `/missions/${id}`, fields)
  return id
}
