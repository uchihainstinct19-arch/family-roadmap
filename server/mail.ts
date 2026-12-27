import type { Config } from './config.ts'

export type SendCode = (to: string, code: string, language: 'en' | 'id') => Promise<void>

const TEXT = {
  en: (code: string) => ({ subject: `${code} is your Family Roadmap code`, text: `Your code is ${code}\n\nType it in the browser where you asked for it. It works for 10 minutes.\n\nIf you did not ask for this, you can ignore it.` }),
  id: (code: string) => ({ subject: `${code} adalah kode Family Roadmap Anda`, text: `Kode Anda ${code}\n\nKetik di peramban tempat Anda memintanya. Kode berlaku 10 menit.\n\nJika Anda tidak memintanya, abaikan saja email ini.` }),
}

export function createSender(config: Config): SendCode {
  return async (to, code, language) => {
    if (config.mailLogCodes) return console.log(`login code for ${to}: ${code}`)
    if (!config.resend) throw new Error('Emailed codes need RESEND_API_KEY and MAIL_FROM')
    // Railway blocks SMTP below its Pro plan, so mail goes over HTTPS.
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${config.resend.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: config.resend.from, to, ...TEXT[language](code) }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!r.ok) throw new Error(`Resend answered ${r.status}`)
  }
}
