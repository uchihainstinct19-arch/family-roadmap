import { useEffect, useState } from 'react'
import { ApiError } from './api.ts'
import { useMe } from './me.tsx'

export type SaveState = 'idle' | 'saving' | 'saved' | 'failed' | 'refused'
const PAUSE = 600, RETRY = 5_000

type Field = {
  key: string; text: string; state: SaveState; timer: number; run: Promise<void>
  dirty: boolean; busy: boolean; focused: boolean; mounted: boolean
  /** Whether the newest value could be read back. */
  fresh: boolean
  /** Whether the last try failed, so that closing the page would lose the text. */
  stuck: boolean
  save(text: string): Promise<boolean>
  setDraft(text: string | null): void; setState(state: SaveState): void
}
/** Every field on the page, and those that left it with text that is not saved yet. They keep trying, and show it again when they return. */
const fields = new Map<string, Field>()

const tell = (f: Field, state: SaveState) => { f.state = state; f.setState(state) }
/** Shows the shared value again, unless there is a reason to keep the draft. */
const follow = (f: Field) => { if (!f.focused && !f.dirty && !f.busy && f.fresh) f.setDraft(null) }
const forgetIfDone = (f: Field) => { if (!f.mounted && !f.dirty && !f.busy && fields.get(f.key) === f) fields.delete(f.key) }

async function send(f: Field): Promise<void> {
  f.dirty = false
  f.busy = true
  tell(f, 'saving')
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
    // Missions that are submitted can be reopened. The words wait for that, and go with whatever is sent next.
    if (e instanceof ApiError && e.code === 'submitted') f.dirty = true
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
export async function flushAll(): Promise<boolean> {
  const all = [...fields.values()]
  await Promise.all(all.map(flush))
  return all.every(f => !f.dirty && !f.busy)
}

/** Text for one family never ends up in another one that this browser opens later. */
export function forgetOthers(familyId: string) {
  for (const [key, f] of fields) {
    if (key.startsWith(`${familyId}:`)) continue
    clearTimeout(f.timer)
    f.dirty = false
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
    key, text: '', state: 'idle', timer: 0, run: Promise.resolve(), dirty: false, busy: false, focused: false, mounted: false, fresh: true, stuck: false,
    save, setDraft() {}, setState() {},
  })
  /** What the field shows instead of `value`, or null to follow it. */
  const [draft, setDraft] = useState(() => (f.dirty || f.busy ? f.text : null))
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
  useEffect(() => { f.fresh = true; follow(f) }, [f, value])

  return {
    text: draft ?? value, state, flush: () => flush(f),
    onChange(text: string) {
      f.text = text
      f.dirty = true
      setDraft(text)
      tell(f, 'idle')
      clearTimeout(f.timer)
      f.timer = window.setTimeout(flush, PAUSE, f)
    },
    onFocus() {
      f.focused = true
      setDraft(d => d ?? value)
    },
    onBlur() {
      f.focused = false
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
