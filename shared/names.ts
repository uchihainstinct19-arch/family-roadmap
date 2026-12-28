import type { Activity, Column, FamilyName, GalleryCard, Notice, PublicFamily, PublicValue, Role, T } from './types.ts'
import { columnInfo, PRESET_VALUES, QUADRANTS } from './vocabulary.ts'
import { endYear } from './years.ts'

export function familyName(n: FamilyName, t: T): string {
  if (!n.auto) return n.text
  const names = n.names.join(' & ')
  return t(`The ${names} Family`, `Keluarga ${names}`)
}

export function valueName(v: Pick<PublicValue, 'presetKey' | 'name'>, t: T): string {
  const p = PRESET_VALUES.find(x => x.key === v.presetKey)
  return p ? t(p.en, p.id) : v.name
}

/** The suggested value with this name, in either language. */
export const presetNamed = (name: string) =>
  PRESET_VALUES.find(p => [p.en, p.id].some(n => n.toLowerCase() === name.trim().toLowerCase()))

/** Two values with the same key are the same value, whatever language they were written in. */
export const valueKey = (v: Pick<PublicValue, 'presetKey' | 'name'>): string =>
  v.presetKey ?? presetNamed(v.name)?.key ?? `own:${v.name.trim().toLowerCase()}`

export const otherRole = (r: Role): Role => (r === 'wife' ? 'husband' : 'wife')

/** Important and urgent first; values not placed yet last. */
export const orderValues = (values: PublicValue[]) =>
  [...QUADRANTS, null].flatMap(q => values.filter(v => v.quadrant === q))

export const horizonYear = (f: Pick<PublicFamily, 'vision' | 'startingYear'>) => f.vision?.horizonYear ?? f.startingYear + 20

export const toCard = (f: PublicFamily): GalleryCard => ({
  id: f.id, example: f.example, name: f.name, members: f.members, startingYear: f.startingYear,
  horizonYear: horizonYear(f),
  vision: f.vision?.statement ?? '',
  values: orderValues(f.values).slice(0, 3),
  valueCount: f.values.length,
  missionEnds: f.missions.map(endYear),
  published: f.version !== null,
})

/** A notice in the reader's language. */
export function noticeText(n: Pick<Notice, 'type' | 'params'>, t: T): string {
  if (n.type === 'declined') return t('Your invitation was declined. You can share a new link.', 'Undangan Anda ditolak. Anda bisa membagikan tautan baru.')
  if (n.type === 'left') {
    if (!n.params.name) return t('Your partner deleted their data. Your family and your missions are still here. It is hidden from the gallery until you show it again.',
      'Pasangan Anda menghapus datanya. Keluarga dan misi Anda tetap ada. Keluarga ini disembunyikan dari galeri sampai Anda menampilkannya lagi.')
    return t(`${n.params.name} left this family, because their login already had another one. It is hidden from the gallery until you show it again.`,
      `${n.params.name} keluar dari keluarga ini, karena login-nya sudah punya keluarga lain. Keluarga ini disembunyikan dari galeri sampai Anda menampilkannya lagi.`)
  }
  if (n.type === 'moved') {
    return t(`That login already had a family, so you are there now. The new one stays with ${n.params.name}.`,
      `Login itu sudah punya keluarga, jadi Anda sekarang berada di sana. Keluarga yang baru tetap bersama ${n.params.name}.`)
  }
  const { name } = n.params, missions = Number(n.params.missions), values = Number(n.params.values)
  const some = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`
  if (n.type === 'started') return t(`${name} opened the comparison. See your missions side by side.`, `${name} membuka perbandingan. Lihat misi Anda berdampingan.`)
  if (n.type === 'confirmed') return t(`${name} confirmed the roadmap.`, `${name} menyetujui peta jalan.`)
  if (n.type === 'published') return t(`${name} published version ${n.params.number} of your roadmap.`, `${name} menerbitkan versi ${n.params.number} peta jalan Anda.`)
  if (n.type === 'submitted') return t(`${name} submitted ${some(missions, 'mission')}.`, `${name} mengirim ${missions} misi.`)
  if (!missions) return t(`${name} joined the family.`, `${name} bergabung dengan keluarga.`)
  return t(
    `${name} joined with ${some(missions, 'mission')}${values ? ` and ${some(values, 'new value')}` : ''}.`,
    `${name} bergabung membawa ${missions} misi${values ? ` dan ${values} nilai baru` : ''}.`)
}
/** The page a notice is about. */
export const noticeLink = (n: Pick<Notice, 'type' | 'params'>) => ({ started: '/compare', confirmed: '/plan', published: '/journey' } as Partial<Record<Notice['type'], string>>)[n.type] ?? (Number(n.params.missions) ? '/missions' : '/family')

/** What one of them did, after their name. */
export const activityText = ({ type, params: { title, other, column, year, number } }: Pick<Activity, 'type' | 'params'>, t: T): string => ({
  started: t('opened the comparison', 'membuka perbandingan'),
  finished: t('finished the priority review', 'menyelesaikan tinjauan prioritas'),
  skipped: t('skipped the priority review', 'melewati tinjauan prioritas'),
  moved: t(`moved “${title}” to ${column && columnInfo(column as Column, t).title}`, `memindahkan “${title}” ke ${column && columnInfo(column as Column, t).title}`),
  shared: t(`made “${title}” a shared mission`, `menjadikan “${title}” misi bersama`),
  combined: t(`combined “${title}” with “${other}”`, `menggabungkan “${title}” dengan “${other}”`),
  planned: t(`planned “${title}” from ${year}`, `merencanakan “${title}” mulai ${year}`),
  unplanned: t(`took “${title}” off the plan`, `mengeluarkan “${title}” dari rencana`),
  confirmed: t('confirmed the roadmap', 'menyetujui peta jalan'),
  published: t(`published version ${number}`, `menerbitkan versi ${number}`),
})[type]
