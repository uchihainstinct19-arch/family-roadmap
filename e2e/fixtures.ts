import { spawn } from 'node:child_process'
import { test as base, expect, type Page } from '@playwright/test'
import type pg from 'pg'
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
      },
    })
    let log = ''
    const seen = new Map<string, number>()
    app.stdout.on('data', d => { log += d })
    app.stderr.on('data', d => { log += d; process.stderr.write(d) })
    await expect.poll(async () => (await fetch(`${url}/health`).catch(() => null))?.status, { timeout: 15_000 }).toBe(200)
    const pool = createPool(database)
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
    const empty = () => server.pool.query('truncate "user", family, verification cascade')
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
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

/** Signs the page's browser in as someone the seed created. */
export async function signInAs(page: Page, server: Server, userId: string) {
  const { rows: [{ email }] } = await server.pool.query('select email from "user" where id = $1', [userId])
  const post = (path: string, data: object) => page.request.post(`${server.url}/api/auth${path}`, { data, headers: { origin: server.url } })
  await post('/email-otp/send-verification-otp', { email, type: 'sign-in' })
  expect((await post('/sign-in/email-otp', { email, otp: await server.code(email) })).status()).toBe(200)
}
