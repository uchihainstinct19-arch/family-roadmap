import { useState } from 'react'

const KEY = 'favorites'
function read(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []
  } catch {
    return []
  }
}

/**
 * Families someone wants to find again, newest first. Only their ids are kept, so a family that hides itself is gone from here too.
 * ponytail: kept in this browser, so visitors need no account. Move it to the server when people want it on all their devices.
 */
export function useFavorites() {
  const [ids, setIds] = useState(read)
  return {
    ids,
    toggle(id: string) {
      // Read again, because another tab may have changed it.
      const now = read(), next = now.includes(id) ? now.filter(x => x !== id) : [id, ...now]
      localStorage.setItem(KEY, JSON.stringify(next))
      setIds(next)
    },
  }
}
