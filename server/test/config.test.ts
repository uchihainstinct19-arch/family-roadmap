import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LOCAL_SECRET, readConfig } from '../config.ts'

const ok = { DATABASE_URL: 'postgres://x', BETTER_AUTH_SECRET: 's'.repeat(32), BETTER_AUTH_URL: 'https://a.example' }

test('names every missing required variable', () => {
  assert.throws(() => readConfig({}), /DATABASE_URL.*BETTER_AUTH_SECRET.*BETTER_AUTH_URL/s)
})

test('refuses the local secret and logged codes on an https address', () => {
  assert.throws(() => readConfig({ ...ok, BETTER_AUTH_SECRET: LOCAL_SECRET }), /BETTER_AUTH_SECRET/)
  assert.throws(() => readConfig({ ...ok, MAIL_LOG_CODES: 'true' }), /MAIL_LOG_CODES/)
  assert.throws(() => readConfig({ ...ok, RATE_LIMIT: 'false' }), /RATE_LIMIT/)
})

test('allows both on a local address', () => {
  const c = readConfig({ ...ok, BETTER_AUTH_URL: 'http://localhost:3300', BETTER_AUTH_SECRET: LOCAL_SECRET, MAIL_LOG_CODES: 'true' })
  assert.equal(c.mailLogCodes, true)
})

test('a provider needs both of its keys', () => {
  assert.equal(readConfig({ ...ok, GOOGLE_CLIENT_ID: 'a' }).google, undefined)
  assert.deepEqual(readConfig({ ...ok, GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b' }).google, { clientId: 'a', clientSecret: 'b' })
})

test('examples show unless turned off', () => {
  assert.equal(readConfig(ok).showExamples, true)
  assert.equal(readConfig({ ...ok, SHOW_EXAMPLES: 'false' }).showExamples, false)
})

test('Railway is a public address even when it is written as http', () => {
  const railway = { ...ok, BETTER_AUTH_URL: 'http://a.example', RAILWAY_ENVIRONMENT_ID: 'x' }
  assert.throws(() => readConfig({ ...railway, BETTER_AUTH_SECRET: LOCAL_SECRET }), /BETTER_AUTH_SECRET/)
  assert.throws(() => readConfig({ ...railway, MAIL_LOG_CODES: 'true' }), /MAIL_LOG_CODES/)
})

test('an address without https:// is explained', () => {
  for (const url of ['a.example', 'ftp://a.example']) assert.throws(() => readConfig({ ...ok, BETTER_AUTH_URL: url }), /BETTER_AUTH_URL/)
})

test('a CDN is an address of its own, without a path', () => {
  assert.equal(readConfig(ok).cdnUrl, undefined)
  assert.equal(readConfig({ ...ok, CDN_URL: '' }).cdnUrl, undefined)
  assert.equal(readConfig({ ...ok, CDN_URL: 'https://cdn.example/' }).cdnUrl, 'https://cdn.example')
  assert.equal(readConfig({ ...ok, CDN_URL: 'http://localhost:3399' }).cdnUrl, 'http://localhost:3399')
  for (const url of ['cdn.example', 'http://cdn.example', 'https://cdn.example/files', "https://cdn.example; script-src *"]) assert.throws(() => readConfig({ ...ok, CDN_URL: url }), /CDN_URL/, url)
})

test('the admin page needs both variables and a password that is hard to guess', () => {
  assert.equal(readConfig({ ...ok, ADMIN_EMAIL: '', ADMIN_PASSWORD: '' }).admin, undefined)
  assert.deepEqual(readConfig({ ...ok, ADMIN_EMAIL: ' Me@Example.com ', ADMIN_PASSWORD: 'twelve-chars' }).admin, { email: 'me@example.com', password: 'twelve-chars' })
  assert.throws(() => readConfig({ ...ok, ADMIN_EMAIL: 'me@example.com' }), /ADMIN_PASSWORD/)
  assert.throws(() => readConfig({ ...ok, ADMIN_PASSWORD: 'twelve-chars' }), /ADMIN_EMAIL/)
  assert.throws(() => readConfig({ ...ok, ADMIN_EMAIL: 'me@example.com', ADMIN_PASSWORD: 'eleven-char' }), /12/)
})
