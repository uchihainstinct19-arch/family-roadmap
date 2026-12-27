import { useEffect, useMemo, useRef } from 'react'
import { useLocation } from 'react-router'
import { alignment } from '../../shared/alignment.ts'
import { asPublic, deskFamily } from '../../shared/desk.ts'
import { otherRole } from '../../shared/names.ts'
import { buildTimeline } from '../../shared/timeline.ts'
import type { PublicFamily } from '../../shared/types.ts'
import { roleLabel } from '../../shared/vocabulary.ts'
import { missionOf, useDesk } from '../lib/desk.tsx'
import { useFacts } from '../lib/facts.ts'
import { useLang } from '../lib/lang.tsx'
import { useFamily, useMe } from '../lib/me.tsx'
import { MissionDetails } from './MissionDetails.tsx'
import { MissionEditor } from './MissionEditor.tsx'
import { useToast } from './Toast.tsx'
import { Unwritable } from './Unwritable.tsx'
import { YearDetails } from './YearDetails.tsx'

/** What is selected of a roadmap: a year, a mission or one of its milestones, to read. */
export function Details({ family }: { family: PublicFamily }) {
  const { selection: s, select, clear } = useDesk()
  const data = useMemo(() => buildTimeline(family), [family])
  const mission = family.missions.find(m => m.id === missionOf(s))
  const gone = s?.kind === 'year' ? !data.items[s.year] : !mission
  useEffect(() => { if (gone) clear() }, [gone])
  if (s?.kind === 'year') return data.items[s.year] && <YearDetails family={family} data={data} year={s.year} onMission={m => select({ kind: 'mission', id: m.id }, { within: true })} />
  return mission && <MissionDetails key={mission.id} family={family} mission={mission} step={s?.kind === 'milestone' ? s.id : undefined} />
}

/** Whether what is selected is one of this member's own missions as they write it, and not as it was published. */
export function useOwnSelected() {
  const { me } = useMe(), { selection } = useDesk(), { pathname } = useLocation()
  const id = missionOf(selection), family = me?.family
  if (pathname !== '/missions' && family?.missions.some(m => m.id === id)) return undefined
  return (family ? family.written.mine : me?.own.missions)?.find(m => m.id === id)
}

/** What a member has selected on their own desk. Their own missions can be edited here. */
export function OwnDetails() {
  const { t } = useLang()
  const { me } = useMe()
  const { selection: s, clear } = useDesk()
  const toast = useToast()
  const own = useOwnSelected(), family = me!.family, id = missionOf(s)
  const known = !id || own || (family && (family.written.partner ?? []).some(m => m.id === id)) || family?.missions.some(m => m.id === id)
  /** Whose the selected mission was, to say why it is gone. */
  const was = useRef<'mine' | 'theirs'>('mine')
  useEffect(() => { if (known) was.current = own ? 'mine' : 'theirs' }, [known, own])
  useEffect(() => {
    if (known) return
    clear(true)
    const partner = family?.members[otherRole(family.role)]?.name
    toast(was.current === 'theirs' && partner ? t(`${partner} is revising these missions`, `${partner} sedang memperbaiki misinya`) : t('That mission is no longer here', 'Misi itu sudah tidak ada'))
  }, [known])

  if (s?.kind === 'unwritable') return <Unwritable />
  // The values page fills the panel by itself.
  if (s?.kind === 'value') return null
  if (own) return <MissionEditor key={own.id} mission={own} step={s?.kind === 'milestone' ? s.id : undefined} />
  if (!family || !known) return null
  return <FamilyDetails />
}

function FamilyDetails() {
  const { t } = useLang(), facts = useFacts()
  const family = useFamily(), { selection } = useDesk(), { pathname } = useLocation()
  const { family: drawn } = useMemo(() => deskFamily(family), [family])
  const by = otherRole(family.role), partner = family.members[by]?.name ?? roleLabel(by, t)
  // The missions page shows what was written, the others what was published.
  const theirs = pathname === '/missions' || !family.version ? family.written.partner?.find(m => m.id === missionOf(selection)) : undefined
  if (!theirs) return <Details family={drawn} />
  return (
    <MissionDetails
      key={theirs.id} family={family} mission={asPublic(by)(theirs)} step={selection?.kind === 'milestone' ? selection.id : undefined}
      written={{ importance: theirs.importance, alignment: alignment(theirs, facts) }}
      note={t(`This mission belongs to ${partner}. You can edit it together once the review begins.`, `Misi ini milik ${partner}. Bisa diubah bersama setelah tinjauan dimulai.`)}
    />
  )
}
