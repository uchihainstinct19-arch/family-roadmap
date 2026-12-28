import { stepStates } from '../../shared/steps.ts'
import type { MemberFamily, T } from '../../shared/types.ts'
import type { IconName } from '../components/Icon.tsx'

export type Place = { to: string; icon: IconName; name: string; locked?: boolean }

/** Every page of a member, in groups. A locked one can be opened, and says there what it waits for. */
export function places(family: MemberFamily | null, t: T): { name: string; items: Place[] }[] {
  const gallery: Place = { to: '/gallery', icon: 'album', name: t('Gallery', 'Galeri') }, faq: Place = { to: '/faq', icon: 'ask', name: t('Questions', 'Tanya jawab') }
  if (!family) return [{ name: t('Overview', 'Ikhtisar'), items: [{ to: '/', icon: 'flag', name: t('My missions', 'Misi saya') }, gallery, faq] }]
  const locked = new Set(stepStates(family).filter(s => s.state === 'locked').map(s => `/${s.id}`))
  const groups: { name: string; items: Place[] }[] = [
    { name: t('Overview', 'Ikhtisar'), items: [
      { to: '/', icon: 'home', name: t('Dashboard', 'Dasbor') }, { to: '/journey', icon: 'route', name: t('Journey', 'Perjalanan') },
    ] },
    { name: t('Foundation', 'Fondasi'), items: [
      { to: '/family', icon: 'users', name: t('Family', 'Keluarga') }, { to: '/values', icon: 'grid', name: t('Values', 'Nilai') }, { to: '/vision', icon: 'eye', name: t('Vision', 'Visi') },
    ] },
    { name: t('Plan together', 'Rencana bersama'), items: [
      { to: '/missions', icon: 'flag', name: t('Missions', 'Misi') }, { to: '/ready', icon: 'check', name: t('Readiness', 'Kesiapan') },
      { to: '/compare', icon: 'compare', name: t('Comparison', 'Perbandingan') }, { to: '/review', icon: 'board', name: t('Priorities', 'Prioritas') },
      { to: '/plan', icon: 'calendar', name: t('Yearly plan', 'Rencana tahunan') },
    ] },
    { name: t('Explore', 'Jelajah'), items: [gallery, faq] },
  ]
  return groups.map(g => ({ ...g, items: g.items.map(p => ({ ...p, locked: locked.has(p.to) })) }))
}
