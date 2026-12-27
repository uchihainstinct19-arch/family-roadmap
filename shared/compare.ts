import { alignment, type AlignmentFacts } from './alignment.ts'
import { valueName } from './names.ts'
import type { PublicValue, Role, T, WrittenMission } from './types.ts'
import { categoryName, FLAGS } from './vocabulary.ts'
import { endYear } from './years.ts'

export type Dimension = 'alignment' | 'personal' | 'must' | 'want' | 'can' | 'impact'
type Measured = AlignmentFacts & { values: PublicValue[] }

/** Six measures of someone's missions, each the average from 0 to 100. */
export function dimensions(missions: WrittenMission[], facts: Measured): { key: Dimension; value: number }[] {
  const average = (of: (m: WrittenMission) => number) => (missions.length ? Math.round(missions.reduce((s, m) => s + of(m), 0) / missions.length) : 0)
  return [
    { key: 'alignment', value: average(m => alignment(m, facts).total) },
    { key: 'personal', value: average(m => m.importance * 20) },
    ...FLAGS.map(key => ({ key, value: average(m => m[key] * 10) })),
    { key: 'impact', value: average(m => Math.min(10, m.years) * 10) },
  ]
}
export const dimensionInfo = (d: Dimension, t: T) => ({
  alignment: { name: t('Family alignment', 'Keselarasan keluarga'), about: t('How well the missions fit the vision and the values you share.', 'Seberapa cocok misi dengan visi dan nilai bersama.') },
  personal: { name: t('Personal aspirations', 'Cita-cita pribadi'), about: t('How much the missions matter to the one who wrote them.', 'Seberapa berarti misi ini bagi penulisnya.') },
  must: { name: t('MUST priorities', 'Prioritas HARUS'), about: t('How strongly these are things that must happen.', 'Seberapa kuat hal-hal ini harus terjadi.') },
  want: { name: t('WANT priorities', 'Prioritas INGIN'), about: t('How strongly these are hopes and dreams.', 'Seberapa kuat hal-hal ini adalah harapan dan impian.') },
  can: { name: t('CAN feasibility', 'Kelayakan MAMPU'), about: t('How able you feel to do them with what you have today.', 'Seberapa mampu Anda melakukannya dengan keadaan sekarang.') },
  impact: { name: t('Long-term impact', 'Dampak jangka panjang'), about: t('How many years the missions reach. Ten years or more counts in full.', 'Berapa tahun jangkauan misi. Sepuluh tahun atau lebih dihitung penuh.') },
})[d]

export type Pair = { hers: WrittenMission; his: WrittenMission; link: { category: string } | { value: string } }
/** One of hers faces one of his when they share an area or a value. Each faces at most one, the closest first. */
export function pairUp(hers: WrittenMission[], his: WrittenMission[]): { pairs: Pair[]; alone: Record<Role, WrittenMission[]> } {
  const common = (a: WrittenMission, b: WrittenMission) => a.valueIds.filter(v => b.valueIds.includes(v))
  const some = hers.flatMap(a => his.map(b => ({ a, b, score: (a.category === b.category ? 2 : 0) + common(a, b).length }))).filter(p => p.score)
  // Of two equally close, the one with fewer other choices, so that fewer are left alone.
  const choices = (p: typeof some[number]) => some.filter(q => q.a === p.a || q.b === p.b).length
  const all = some.sort((p, q) => q.score - p.score || choices(p) - choices(q))
  const taken = new Set<string>(), pairs: Pair[] = []
  for (const { a, b } of all) {
    if (taken.has(a.id) || taken.has(b.id)) continue
    taken.add(a.id).add(b.id)
    pairs.push({ hers: a, his: b, link: a.category === b.category ? { category: a.category } : { value: common(a, b)[0] } })
  }
  const rest = (missions: WrittenMission[]) => missions.filter(m => !taken.has(m.id))
  return { pairs, alone: { wife: rest(hers), husband: rest(his) } }
}

/** Which values serve the missions of both, of hers only and of his only, by id. */
export function compareValues(hers: WrittenMission[], his: WrittenMission[]) {
  const a = new Set(hers.flatMap(m => m.valueIds)), b = new Set(his.flatMap(m => m.valueIds))
  return { both: [...a].filter(v => b.has(v)), wife: [...a].filter(v => !b.has(v)), husband: [...b].filter(v => !a.has(v)) }
}

export type InsightKind = 'strong' | 'ambition' | 'different' | 'conflict' | 'opportunity'
export type Insight = { kind: InsightKind; title: string; text: string }
export const insightLabel = (k: InsightKind, t: T) => ({
  strong: t('Strong alignment', 'Sangat selaras'), ambition: t('Shared ambition', 'Cita-cita bersama'), different: t('Different perspectives', 'Sudut pandang berbeda'),
  conflict: t('Potential conflict', 'Perlu dibicarakan'), opportunity: t('Opportunity', 'Peluang'),
})[k]

/** What stands out when both are side by side: at most one of each kind. A difference is something to talk about, never a fault. */
export function insights({ hers, his, values, names }: { hers: WrittenMission[]; his: WrittenMission[]; values: PublicValue[]; names: Record<Role, string> }, t: T): Insight[] {
  const found: Insight[] = [], add = (kind: InsightKind, title: string, text: string) => found.push({ kind, title, text })
  const { pairs, alone } = pairUp(hers, his), both = compareValues(hers, his).both, all = [...hers, ...his]
  const uses = (id: string) => all.filter(m => m.valueIds.includes(id)).length
  const top = values.filter(v => both.includes(v.id)).sort((a, b) => uses(b.id) - uses(a.id))[0]
  if (top) add('strong', t(`You both build on ${valueName(top, t)}.`, `Anda berdua bertumpu pada ${valueName(top, t)}.`), t(`${uses(top.id)} missions serve this value, from both sides.`, `${uses(top.id)} misi mendukung nilai ini, dari kedua pihak.`))

  const area = pairs.find(p => 'category' in p.link)
  if (area) add('ambition', t(`“${area.hers.title}” and “${area.his.title}” point the same way.`, `“${area.hers.title}” dan “${area.his.title}” searah.`), t(`Both are about ${categoryName(area.hers.category, t).toLowerCase()}. They may become one shared mission.`, `Keduanya tentang ${categoryName(area.hers.category, t).toLowerCase()}. Keduanya bisa menjadi satu misi bersama.`))

  const apart = pairs.find(p => p.hers.flag !== p.his.flag)
  if (apart) add('different', t(`You see “${apart.hers.title}” and “${apart.his.title}” with different eyes.`, `Anda melihat “${apart.hers.title}” dan “${apart.his.title}” dari sisi berbeda.`), t('One of you calls it more pressing than the other. Ask what lies behind that.', 'Salah satu menganggapnya lebih mendesak. Tanyakan apa alasannya.'))

  const [a, b] = hers.filter(m => m.flag === 'must').flatMap(a => his.filter(b => b.flag === 'must' && a.category !== b.category && a.startYear <= endYear(b) && b.startYear <= endYear(a)).map(b => [a, b]))[0] ?? []
  if (a) add('conflict', t(`“${a.title}” and “${b.title}” ask for the same years.`, `“${a.title}” dan “${b.title}” meminta tahun yang sama.`), t('Both must happen, and both take time and money. Decide together which one leads.', 'Keduanya harus terjadi, dan keduanya butuh waktu serta biaya. Putuskan bersama mana yang didahulukan.'))

  const unserved = values.find(v => (v.quadrant === 'do' || v.quadrant === 'plan') && !uses(v.id)), single = [...alone.wife, ...alone.husband][0]
  if (all.length && single) add('opportunity', t(`“${single.title}” stands on its own.`, `“${single.title}” berdiri sendiri.`), t(`Ask ${alone.wife.includes(single) ? names.wife : names.husband} how the other can be part of it.`, `Tanyakan kepada ${alone.wife.includes(single) ? names.wife : names.husband} bagaimana yang lain bisa ikut serta.`))
  else if (all.length && unserved) add('opportunity', t(`No mission serves ${valueName(unserved, t)} yet.`, `Belum ada misi yang mendukung ${valueName(unserved, t)}.`), t('It matters to you. Is something missing?', 'Nilai ini penting bagi Anda. Adakah yang terlewat?'))
  return found
}
