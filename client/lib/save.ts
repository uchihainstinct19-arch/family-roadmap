import { useEffect, useState } from 'react'
import { ApiError } from './api.ts'
import type { WrittenMission } from '../../shared/types.ts'
import { useMe } from './me.tsx'

export type SaveState = 'idle' | 'saving' | 'saved' | 'failed' | 'refused'
const PAUSE = 600, RETRY = 5_000

type Field = {
  key: string; name: string; text: string; state: SaveState; timer: number; run: Promise<void>
  dirty: boolean; busy: boolean; focused: boolean; mounted: boolean
  /** Whether the newest value could be read back. */
  fresh: boolean
  /** Whether the last try failed, so that closing the page would lose the text. */
  stuck: boolean
  /** Whether the text was refused as it is, or because the missions are submitted. It stays, and goes again only when someone acts on it. */
  held: boolean; seen: boolean
  /** The shared value now, and when this text was begun. */
  value: string; base: string
  save(text: string): Promise<boolean>
  setDraft(text: string | null): void; setState(state: SaveState): void
}
/** Every field on the page, and those that left it with text that is not saved yet. They keep trying, and show it again when they return. */
const fields = new Map<string, Field>()

const tell = (f: Field, state: SaveState) => { f.state = state; f.setState(state) }
/** Shows the shared value again, unless there is a reason to keep the draft. */
const follow = (f: Field) => { if (!f.focused && !f.dirty && !f.busy && !f.held && f.fresh) f.setDraft(null) }
const forgetIfDone = (f: Field) => { if (!f.mounted && !f.dirty && !f.busy && !f.held && fields.get(f.key) === f) fields.delete(f.key) }

async function send(f: Field): Promise<void> {
  f.dirty = f.held = false
  f.busy = true
  // A field that could not be saved keeps saying so while it tries again: a note that comes and goes moves what is being pressed.
  if (f.state !== 'failed') tell(f, 'saving')
  try {
    f.fresh = await f.save(f.text)
    f.busy = f.stuck = false
    if (f.dirty) return send(f)
    tell(f, 'saved')
    follow(f)
  } catch (e) {
    f.busy = false
    if (f.dirty) return send(f)
    f.stuck = !(e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429)
    tell(f, f.stuck ? 'failed' : 'refused')
    f.held = e instanceof ApiError && (e.status === 400 || e.code === 'submitted')
    if (f.stuck && fields.get(f.key) === f) {
      f.dirty = true
      f.timer = window.setTimeout(flush, RETRY, f)
    }
  }
  forgetIfDone(f)
}
/** Sends what is waiting, and is done when nothing is on its way any more. */
function flush(f: Field): Promise<void> {
  clearTimeout(f.timer)
  if (f.dirty && !f.busy) f.run = send(f)
  return f.run
}
/** Sends all that is waiting. Gives what is still not saved, and whether that is because it was refused. */
export async function flushAll(): Promise<{ name: string; held: boolean }[]> {
  const all = [...fields.values()]
  await Promise.all(all.map(flush))
  return all.filter(f => f.dirty || f.busy || f.held)
}
/** After reopening the missions: sends what is on the screen and was refused, unless something newer was saved meanwhile. */
export function sendHeld() {
  for (const f of fields.values()) if (f.held && f.mounted && f.value === f.base) f.run = send(f)
}
/** The first of these missions that holds something refused. What belonged to a deleted mission or milestone does not count. */
export const missionHolding = (missions: WrittenMission[], unsaved: { name: string; held: boolean }[]) =>
  missions.find(m => unsaved.some(f => {
    const [kind, id, part, step] = f.name.split(' ')
    return f.held && kind === 'mission' && id === m.id && (!step || m.milestones.some(s => s.id === part))
  }))

/** Text for one family never ends up in another one that this browser opens later. */
export function forgetOthers(space: string) {
  for (const [key, f] of fields) {
    if (key.startsWith(`${space}:`)) continue
    clearTimeout(f.timer)
    f.dirty = f.held = false
    fields.delete(key)
  }
}

document.addEventListener('visibilitychange', () => { if (document.hidden) flushAll() })
addEventListener('pagehide', flushAll)
addEventListener('online', flushAll)
addEventListener('beforeunload', e => {
  // Otherwise the last change is still sent while the page closes.
  if ([...fields.values()].some(f => (f.dirty || f.busy) && (f.stuck || !navigator.onLine))) e.preventDefault()
})

/**
 * A text that saves itself shortly after typing stops, on leaving the field and on leaving the page.
 * What someone is typing is never replaced: a value from elsewhere waits until they have left the field and it is saved.
 * `name` tells the fields of a family, or of someone without one, apart. `save` gives false when it worked but the newest value could not be read back.
 */
export function useSaved(name: string, value: string, save: (text: string) => Promise<boolean>) {
  const key = `${useMe().me?.family?.id ?? 'own'}:${name}`
  const [f] = useState<Field>(() => fields.get(key) ?? {
    key, name, text: '', value, base: value, held: false, seen: false, state: 'idle', timer: 0, run: Promise.resolve(), dirty: false, busy: false, focused: false, mounted: false, fresh: true, stuck: false,
    save, setDraft() {}, setState() {},
  })
  /** What the field shows instead of `value`, or null to follow it. */
  const [draft, setDraft] = useState(() => (f.dirty || f.busy || f.held ? f.text : null))
  const [state, setState] = useState(f.state)

  useEffect(() => { f.save = save })
  useEffect(() => {
    fields.set(key, Object.assign(f, { mounted: true, setDraft, setState }))
    return () => {
      f.mounted = f.focused = false
      flush(f)
      forgetIfDone(f)
    }
  }, [f, key])
  useEffect(() => { f.value = value; f.fresh = true; follow(f) }, [f, value])

  return {
    text: draft ?? value, state, flush: () => flush(f),
    onChange(text: string) {
      if (!f.dirty && !f.busy && !f.held) f.base = value
      f.text = text
      f.dirty = true
      setDraft(text)
      tell(f, 'idle')
      clearTimeout(f.timer)
      f.timer = window.setTimeout(flush, PAUSE, f)
    },
    onFocus() {
      f.focused = true
      f.seen = f.held
      setDraft(d => d ?? value)
    },
    onBlur() {
      f.focused = false
      // Someone looked at what was refused, and leaves it like that.
      if (f.held && f.seen) f.dirty = true
      if (f.dirty) flush(f)
      else follow(f)
    },
  }
}

/** A choice that shows at once and is saved like a text: one after the other, and tried again when the connection was lost. */
export function useChoice<V extends string | number>(name: string, value: V, save: (value: V) => Promise<boolean>) {
  const read = (text: string) => (typeof value === 'number' ? Number(text) : text) as V
  const f = useSaved(name, String(value), text => save(read(text)))
  return { value: read(f.text), state: f.state, choose(v: V) { f.onChange(String(v)); f.flush() } }
}
