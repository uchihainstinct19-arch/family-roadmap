import { betterAuth } from 'better-auth'
import { getMigrations } from 'better-auth/db/migration'
import { anonymous, emailOTP } from 'better-auth/plugins'
import type pg from 'pg'
import type { Config } from './config.ts'
import { linkAccount } from './link-account.ts'
import type { SendCode } from './mail.ts'

const DAY = 86_400

export function createAuth(config: Config, pool: pg.Pool, sendCode: SendCode) {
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
        '/sign-in/anonymous': { window: 3600, max: 20 },
        '/email-otp/send-verification-otp': { window: 600, max: 5 },
      },
    },
    advanced: { ipAddress: { ipAddressHeaders: ['x-real-ip'] } },
    plugins: [
      anonymous({ onLinkAccount: ({ anonymousUser, newUser }) => linkAccount(pool, anonymousUser.user.id, newUser.user.id) }),
      emailOTP({
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 3,
        storeOTP: 'hashed',
        sendVerificationOTP: ({ email, otp }, ctx) => sendCode(email, otp, ctx?.headers?.get('x-lang') === 'id' ? 'id' : 'en'),
      }),
    ],
  })
}
export type Auth = ReturnType<typeof createAuth>

/** Creates or updates Better Auth's own tables. */
export async function migrateAuth(auth: Auth): Promise<void> {
  await (await getMigrations(auth.options)).runMigrations()
}
