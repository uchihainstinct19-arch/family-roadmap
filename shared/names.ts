import type { FamilyName, GalleryCard, PublicFamily, PublicValue, T } from './types.ts'
import { PRESET_VALUES, QUADRANTS } from './vocabulary.ts'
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
