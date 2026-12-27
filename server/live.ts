/**
 * Who has the app open, by space: a family's id, or a person's own when they have no family. Tells them that something changed, never what.
 * Kept in memory, so the app runs as one server. With more, the servers would have to tell each other,
 * for example with Postgres LISTEN and NOTIFY inside changed().
 */
export function createHub() {
  type Listener = { userId?: string; send(): void; close(): void }
  const spaces = new Map<string, Set<Listener>>()
  return {
    /** Gives back a function that stops listening. */
    add(space: string, listener: Listener): () => void {
      const here = spaces.get(space) ?? new Set()
      spaces.set(space, here.add(listener))
      return () => {
        here.delete(listener)
        if (!here.size && spaces.get(space) === here) spaces.delete(space)
      }
    },
    /** Tells everyone there. Or all except someone who is just leaving, whose page has its own news coming. Or only one person, about something private. */
    changed(space: string, { except, only }: { except?: string; only?: string } = {}): void {
      for (const l of spaces.get(space) ?? []) if ((!except || l.userId !== except) && (!only || l.userId === only)) l.send()
    },
    /** Ends every connection, so that the server can stop. Browsers connect again by themselves. */
    closeAll(): void {
      for (const here of spaces.values()) for (const l of here) l.close()
    },
  }
}
export type Hub = ReturnType<typeof createHub>
