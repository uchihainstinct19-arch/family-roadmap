/** Works out of the box on a computer. Refused on Railway and on any https address. */
export const LOCAL_SECRET = 'local-development-secret-not-for-production'

type Keys = { clientId: string; clientSecret: string }
export type Config = {
  databaseUrl: string
  authSecret: string
  baseUrl: string
  port: number
  google?: Keys
  facebook?: Keys
  resend?: { apiKey: string; from: string }
  mailLogCodes: boolean
  rateLimit: boolean
  showExamples: boolean
  onRailway: boolean
  /** Who may see the insight page. Without it there is none. */
  admin?: { email: string; password: string }
  /** Where browsers get the built files from, when not from this server. */
  cdnUrl?: string
}

const keys = (clientId?: string, clientSecret?: string): Keys | undefined =>
  clientId && clientSecret ? { clientId, clientSecret } : undefined

export function readConfig(env: NodeJS.ProcessEnv): Config {
  const missing = ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL'].filter(k => !env[k])
  if (missing.length) throw new Error(`Set these environment variables: ${missing.join(', ')}`)

  const baseUrl = env.BETTER_AUTH_URL!.replace(/\/+$/, '')
  const mailLogCodes = env.MAIL_LOG_CODES === 'true'
  if (!/^https?:\/\//.test(baseUrl) || !URL.canParse(baseUrl)) throw new Error('BETTER_AUTH_URL must be the full address, starting with https://')
  const onRailway = Boolean(env.RAILWAY_ENVIRONMENT_ID)
  if (onRailway || baseUrl.startsWith('https:')) {
    if (env.BETTER_AUTH_SECRET === LOCAL_SECRET) throw new Error('BETTER_AUTH_SECRET is still the local default. Set your own.')
    if (mailLogCodes) throw new Error('MAIL_LOG_CODES prints login codes to the log. Turn it off on a public address.')
    if (env.RATE_LIMIT === 'false') throw new Error('RATE_LIMIT can be turned off only on a local address.')
  }
  const cdnUrl = env.CDN_URL?.replace(/\/$/, '') || undefined
  if (cdnUrl && (!URL.canParse(cdnUrl) || new URL(cdnUrl).origin !== cdnUrl || !/^(https:|http:\/\/localhost(:|$))/.test(cdnUrl))) throw new Error('CDN_URL must be an https address without a path, like https://cdn.example.com')
  const email = env.ADMIN_EMAIL?.trim().toLowerCase(), password = env.ADMIN_PASSWORD
  if (Boolean(email) !== Boolean(password)) throw new Error('The admin page needs both ADMIN_EMAIL and ADMIN_PASSWORD')
  if (password && password.length < 12) throw new Error('ADMIN_PASSWORD needs at least 12 characters')
  return {
    databaseUrl: env.DATABASE_URL!,
    authSecret: env.BETTER_AUTH_SECRET!,
    baseUrl,
    port: Number(env.PORT) || 3300,
    google: keys(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET),
    facebook: keys(env.FACEBOOK_CLIENT_ID, env.FACEBOOK_CLIENT_SECRET),
    resend: env.RESEND_API_KEY && env.MAIL_FROM ? { apiKey: env.RESEND_API_KEY, from: env.MAIL_FROM } : undefined,
    mailLogCodes,
    rateLimit: env.RATE_LIMIT !== 'false',
    showExamples: env.SHOW_EXAMPLES !== 'false',
    onRailway,
    admin: email && password ? { email, password } : undefined,
    cdnUrl,
  }
}
