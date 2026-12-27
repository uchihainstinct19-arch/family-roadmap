import type { PublicFamily } from '../../shared/types.ts'
import { useLang } from '../lib/lang.tsx'

/** Which version this is, or what it still waits for. */
export function RoadmapState({ family }: { family: PublicFamily }) {
  const { t, date } = useLang()
  const { wife, husband } = family.members
  return <span className="cap">{family.version ? `${t('Version', 'Versi')} ${family.version.number} · ${date(family.version.publishedAt)}` : wife && husband ? t('Roadmap in progress', 'Peta jalan sedang disusun') : t('Waiting for the partner to join', 'Menunggu pasangan bergabung')}</span>
}
