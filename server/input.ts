export const readBody = async (req: { json(): Promise<unknown> }): Promise<Record<string, unknown>> => {
  const body = await req.json().catch(() => null)
  return body && typeof body === 'object' ? body as Record<string, unknown> : {}
}

/** Text without outer spaces, or null when it is too long or holds characters that cannot be shown. */
export function readText(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const text = v.trim()
  // Control characters except line breaks and tabs, and the ones that turn the direction of the text around them.
  const harmful = /[^\P{Cc}\n\r\t]|[\u202A-\u202E\u2066-\u2069]/u.test(text)
  return !harmful && [...text].length <= max ? text : null
}

/** One line that people can see, or null. */
export function readName(v: unknown, max = 30): string | null {
  const name = readText(v, max)
  return name && !/\p{Cc}/u.test(name) && name.replace(/[\p{Default_Ignorable_Code_Point}\s]/gu, '') ? name : null
}

export const readYear = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null

/** An id of ours. Anything else would make the database raise an error. */
export const isId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v)

export const invalid = (field: string) => ({ error: 'invalid', field })
