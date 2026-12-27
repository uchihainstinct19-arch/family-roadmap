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
  const file = body instanceof Blob
  const r = await fetch(`/api${path}`, {
    method,
    headers: body === undefined || file ? undefined : { 'content-type': 'application/json' },
    body: body === undefined || file ? body : JSON.stringify(body),
    // A change sent while the page closes still arrives. Browsers allow that only for small ones.
    keepalive: method !== 'GET' && !file,
  }).catch(() => { throw new ApiError(0, 'offline') })
  const data = r.status === 204 ? undefined : await r.json().catch(() => null)
  if (!r.ok) throw new ApiError(r.status, data?.error ?? 'unknown', data?.field)
  return data as R
}
