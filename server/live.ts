/**
 * Who has the app open, by family. Tells them that something changed, never what.
 * Kept in memory, so the app runs as one server. With more, the servers would have to tell each other,
 * for example with Postgres LISTEN and NOTIFY inside changed().
 */
export function createHub() {
  type Listener = { userId?: string; send(): void; close(): void }
  const families = new Map<string, Set<Listener>>()
  return {
    /** Gives back a function that stops listening. */
    add(familyId: string, listener: Listener): () => void {
      const here = families.get(familyId) ?? new Set()
      families.set(familyId, here.add(listener))
      return () => {
        here.delete(listener)
        if (!here.size && families.get(familyId) === here) families.delete(familyId)
      }
    },
    /** Tells everyone in the family, except someone who is just leaving it: their page has its own news coming. */
    changed(familyId: string, leaving?: string): void {
      for (const l of families.get(familyId) ?? []) if (!leaving || l.userId !== leaving) l.send()
    },
    /** Ends every connection, so that the server can stop. Browsers connect again by themselves. */
    closeAll(): void {
      for (const here of families.values()) for (const l of here) l.close()
    },
  }
}
export type Hub = ReturnType<typeof createHub>
