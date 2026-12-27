/** Allows `max` requests per address in each window. Kept in memory, which is enough for one server. */
export function createLimiter(max: number, windowMs: number): (address: string) => boolean {
  const counts = new Map<string, number>()
  let ends = 0
  return address => {
    if (Date.now() > ends) {
      counts.clear()
      ends = Date.now() + windowMs
    }
    const n = (counts.get(address) ?? 0) + 1
    counts.set(address, n)
    return n <= max
  }
}
