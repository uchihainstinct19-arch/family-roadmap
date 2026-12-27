import type { Column, Flag, Quadrant, Role, Status, T } from './types.ts'

export const CATEGORIES = [
  { key: 'faith', en: 'Faith', id: 'Iman', personal: false },
  { key: 'family', en: 'Family & relationships', id: 'Keluarga & hubungan', personal: false },
  { key: 'home', en: 'Home', id: 'Rumah', personal: false },
  { key: 'finance', en: 'Financial', id: 'Keuangan', personal: false },
  { key: 'education', en: 'Education', id: 'Pendidikan', personal: false },
  { key: 'health', en: 'Health & wellness', id: 'Kesehatan', personal: true },
  { key: 'travel', en: 'Travel & adventure', id: 'Perjalanan & petualangan', personal: true },
  { key: 'career', en: 'Career & business', id: 'Karier & usaha', personal: true },
  { key: 'service', en: 'Service & giving', id: 'Pelayanan & berbagi', personal: false },
  { key: 'growth', en: 'Personal growth', id: 'Pengembangan diri', personal: true },
]
export const PRESET_VALUES = [
  { key: 'faith', en: 'Faith', id: 'Iman' },
  { key: 'love', en: 'Love', id: 'Kasih' },
  { key: 'togetherness', en: 'Togetherness', id: 'Kebersamaan' },
  { key: 'education', en: 'Education', id: 'Pendidikan' },
  { key: 'financialResponsibility', en: 'Financial Responsibility', id: 'Tanggung Jawab Keuangan' },
  { key: 'health', en: 'Health', id: 'Kesehatan' },
  { key: 'adventure', en: 'Adventure', id: 'Petualangan' },
  { key: 'generosity', en: 'Generosity', id: 'Kemurahan Hati' },
  { key: 'personalGrowth', en: 'Personal Growth', id: 'Pengembangan Diri' },
  { key: 'integrity', en: 'Integrity', id: 'Integritas' },
]
export const FLAGS: Flag[] = ['must', 'want', 'can']
export const COLUMNS: Column[] = ['must', 'want', 'could', 'later']
export const QUADRANTS: Quadrant[] = ['do', 'plan', 'share', 'later']

export const roleLabel = (r: Role | 'both', t: T) =>
  r === 'wife' ? t('Wife', 'Istri') : r === 'husband' ? t('Husband', 'Suami') : t('Both', 'Berdua')

export const flagInfo = (f: Flag, t: T) => ({
  must: { label: t('MUST', 'HARUS'), question: t('What must happen?', 'Apa yang harus terjadi?') },
  want: { label: t('WANT', 'INGIN'), question: t('What do we want?', 'Apa yang kita inginkan?') },
  can: { label: t('CAN', 'MAMPU'), question: t('What are we able to do?', 'Apa yang kita mampu lakukan?') },
})[f]

export const columnInfo = (c: Column, t: T) => ({
  must: { title: t('Must have', 'Harus ada'), icon: 'target' },
  want: { title: t('Want to have', 'Ingin ada'), icon: 'heart' },
  could: { title: t('Could have', 'Bisa ada'), icon: 'sprout' },
  later: { title: t('Later', 'Nanti'), icon: 'clock' },
} as const)[c]

/** The Eisenhower matrix for family values: importance by urgency. */
export const quadrantInfo = (q: Quadrant, t: T) => ({
  do: { title: t('Live it now', 'Jalani sekarang'), position: t('Important · Urgent', 'Penting · Mendesak'), note: t('Guides every decision today.', 'Menuntun setiap keputusan hari ini.'), icon: 'target' },
  plan: { title: t('Build over time', 'Bangun bertahap'), position: t('Important · Not urgent', 'Penting · Tidak mendesak'), note: t('Protect time for it, or it never happens.', 'Sediakan waktunya, kalau tidak takkan terjadi.'), icon: 'sprout' },
  share: { title: t('Share the load', 'Bagi peran'), position: t('Less important · Urgent', 'Kurang penting · Mendesak'), note: t('Ask for help. Do not let it crowd out the rest.', 'Minta bantuan. Jangan sampai menggeser yang lain.'), icon: 'users' },
  later: { title: t('Let it wait', 'Biarkan menunggu'), position: t('Less important · Not urgent', 'Kurang penting · Tidak mendesak'), note: t('Good, but not for this season.', 'Baik, tetapi bukan untuk musim ini.'), icon: 'clock' },
} as const)[q]

export const statusLabel = (s: Status, t: T) => ({
  planned: t('Planned', 'Direncanakan'), active: t('Under way', 'Berjalan'), done: t('Done', 'Selesai'), paused: t('Paused', 'Ditunda'),
})[s]

export function categoryName(key: string, t: T): string {
  const c = CATEGORIES.find(x => x.key === key)
  return c ? t(c.en, c.id) : t('Uncategorised', 'Tanpa kategori')
}
