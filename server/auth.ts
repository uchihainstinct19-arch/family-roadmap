import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { getMigrations } from 'better-auth/db/migration'
import { anonymous, emailOTP } from 'better-auth/plugins'
import type pg from 'pg'
import type { Config } from './config.ts'
import { linkAccount } from './link-account.ts'
import type { Hub } from './live.ts'
import type { SendCode } from './mail.ts'

const DAY = 86_400

export function createAuth(config: Config, pool: pg.Pool, sendCode: SendCode, hub: Hub) {
  /** Requests whose email was not sent. Better Auth only logs that, and the person would wait for nothing. */
  const unsent = new WeakSet<object>()
  return betterAuth({
    baseURL: config.baseUrl,
    secret: config.authSecret,
    database: pool,
    session: { expiresIn: 365 * DAY, updateAge: DAY },
    user: { additionalFields: { language: { type: 'string', required: false, input: false } } },
    // Deleting only the login would leave a listed family that belongs to nobody.
    disabledPaths: ['/delete-anonymous-user'],
    socialProviders: {
      ...(config.google && { google: config.google }),
      ...(config.facebook && {
        facebook: {
          ...config.facebook,
          // Facebook may send no address at all, for example for accounts made with a phone number.
          mapProfileToUser: p => ({ email: p.email || `facebook-${'id' in p ? p.id : p.sub}@no-email.invalid` }),
        },
      }),
    },
    rateLimit: {
      enabled: config.rateLimit,
      customRules: {
        // Counted per internet address, which a whole church or mobile network can share. Better Auth starts the
        // window again with every request, so each is short.
        '/sign-in/anonymous': { window: 600, max: 60 },
        '/email-otp/send-verification-otp': { window: 600, max: 30 },
        // Each code allows three tries, so more requests do not make guessing easier.
        '/sign-in/email-otp': { window: 60, max: 30 },
      },
    },
    onAPIError: { errorURL: `${config.baseUrl}/gallery?login=failed` },
    hooks: {
      after: createAuthMiddleware(async ctx => {
        if (ctx.headers && unsent.has(ctx.headers)) throw new APIError('BAD_GATEWAY', { code: 'MAIL_FAILED', message: 'The email could not be sent' })
      }),
    },
    advanced: { ipAddress: { ipAddressHeaders: ['x-real-ip'] } },
    plugins: [
      anonymous({
        async onLinkAccount({ anonymousUser, newUser, ctx }) {
          const linked = await linkAccount(pool, anonymousUser.user.id, newUser.user.id)
          if (linked !== 'partners_login') {
            if (linked.left) hub.changed(linked.left, { except: anonymousUser.user.id })
            return
          }
          // The answer already carries a session for the partner's account. It must not reach this browser.
          ;(ctx.context as { responseHeaders?: Headers }).responseHeaders?.delete('set-cookie')
          await ctx.context.internalAdapter.deleteSession(newUser.session.token)
          if (ctx.path?.startsWith('/callback')) throw ctx.redirect(`${config.baseUrl}/gallery?login=failed&error=partners_login`)
          throw new APIError('CONFLICT', { code: 'PARTNERS_LOGIN', message: 'This login belongs to the partner' })
        },
      }),
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 3,
        storeOTP: 'hashed',
        async sendVerificationOTP({ email, otp }, ctx) {
          try {
            await sendCode(email, otp, ctx?.headers?.get('x-lang') === 'id' ? 'id' : 'en')
          } catch (e) {
            if (ctx?.headers) unsent.add(ctx.headers)
            throw e
          }
        },
      }),
    ],
  })
}
export type Auth = ReturnType<typeof createAuth>

/** Creates or updates Better Auth's own tables. */
export async function migrateAuth(auth: Auth): Promise<void> {
  await (await getMigrations(auth.options)).runMigrations()
}
