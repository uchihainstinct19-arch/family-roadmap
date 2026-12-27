import { activityText } from '../../shared/names.ts'
import type { Activity } from '../../shared/types.ts'
import { useLang } from '../lib/lang.tsx'
import { Avatar } from './Avatar.tsx'

/** What the two of them did with the plan, newest first. */
export function Activities({ activity }: { activity: Activity[] }) {
  const { t, ago } = useLang()
  if (!activity.length) return <p className="quiet">{t('Nothing yet. What you decide together is listed here.', 'Belum ada. Keputusan bersama akan tercatat di sini.')}</p>
  return (
    <ul className="activity">
      {activity.map(a => <li key={a.id}><Avatar role={a.by} label="" /><span><b>{a.name}</b> {activityText(a, t)}</span><time dateTime={a.at}>{ago(a.at)}</time></li>)}
    </ul>
  )
}
