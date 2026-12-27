export class ApiError extends Error {
  status: number
  code: string
  field?: string
  constructor(status: number, code: string, field?: string) {
    super(`${status} ${code}`)
    this.status = status
    this.code = code
    this.field = field
  }
}

/** Calls the app's own API. Anything but success is an ApiError; status 0 means the server was not reached. */
export async function api<R = void>(path: string, method = 'GET', body?: unknown): Promise<R> {
  const r = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    // A change sent while the page closes still arrives.
    keepalive: method !== 'GET',
  }).catch(() => { throw new ApiError(0, 'offline') })
  const data = r.status === 204 ? undefined : await r.json().catch(() => null)
  if (!r.ok) throw new ApiError(r.status, data?.error ?? 'unknown', data?.field)
  return data as R
}
