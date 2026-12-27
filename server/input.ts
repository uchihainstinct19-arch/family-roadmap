export const readBody = async (req: { json(): Promise<unknown> }): Promise<Record<string, unknown>> => {
  const body = await req.json().catch(() => null)
  return body && typeof body === 'object' ? body as Record<string, unknown> : {}
}

// Control characters except line breaks and tabs, and the ones that turn the direction of the text around them.
const HARMFUL = /[^\P{Cc}\n\r\t]|[\u202A-\u202E\u2066-\u2069]/gu

/** Text without outer spaces and without characters nobody can see, which come along when pasting. Null when it is too long. */
export function readText(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  // Word processors write a line break inside a paragraph as \v.
  const text = v.replace(/[\v\f]/g, '\n').replace(HARMFUL, '').trim()
  return [...text].length <= max ? text : null
}

/** One line that people can see, or null. */
export function readName(v: unknown, max = 30): string | null {
  const name = readText(v, max)
  return name && name === (v as string).trim() && !/\p{Cc}/u.test(name) && name.replace(/[\p{Default_Ignorable_Code_Point}\s]/gu, '') ? name : null
}

export const readYear = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null

/** An id of ours. Anything else would make the database raise an error. */
export const isId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v)

export const invalid = (field: string) => ({ error: 'invalid', field })

/** Ids of ours, each once. */
export const readIds = (v: unknown): string[] | undefined => (Array.isArray(v) && v.length <= 100 && v.every(isId) ? [...new Set(v)] : undefined)

/** Each field of a patch, with how it is read. Undefined means it cannot be used. */
export type Readers<P> = { [K in keyof P]-?: (v: unknown) => P[K] | undefined }

/** The patch in this body, or the name of the first field that cannot be used. */
export function readPatch<P extends object>(readers: Readers<P>, body: Record<string, unknown>): P | string {
  const patch: Record<string, unknown> = {}
  for (const [field, read] of Object.entries(readers) as [string, (v: unknown) => unknown][]) {
    if (!(field in body)) continue
    patch[field] = read(body[field])
    if (patch[field] === undefined) return field
  }
  return Object.keys(patch).length ? patch as P : 'body'
}
