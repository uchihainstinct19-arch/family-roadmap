import { useEffect, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useDesk } from '../../lib/desk.tsx'
import { useLang } from '../../lib/lang.tsx'
import { useMe } from '../../lib/me.tsx'
import { useScreen } from '../../lib/screen.ts'
import { OwnDetails, useOwnSelected } from '../Details.tsx'
import { Header } from '../Header.tsx'
import { LangSwitch } from '../LangSwitch.tsx'
import { KeepBanner } from '../KeepBanner.tsx'
import { FlagTable } from '../MissionList.tsx'
import { Dock } from './Dock.tsx'
import { IdlePanel } from './IdlePanel.tsx'
import { Panel } from './Panel.tsx'
import { PhoneBar, RailContents } from './Rail.tsx'

/**
 * Everything around the canvas. For whoever is signed in: the family on the left, details on the right, the dock below.
 * A visitor has a bar above it. The page keeps its place in both, so signing in does not start it again.
 */
export function Desk({ children }: { children: ReactNode }) {
  const { t } = useLang()
  const { me, loading } = useMe(), family = me?.family ?? null
  const { selection, clear, setSlot, setDetail, setRail, filled } = useDesk()
  const screen = useScreen()
  const visiting = useLocation().pathname.startsWith('/f/'), own = useOwnSelected()
  const open = selection !== null, news = selection?.kind === 'news'
  /** What lies under the panel cannot be reached while the panel is over it. */
  const under = open && screen !== 'desktop'

  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]') && !document.body.classList.contains('is-dragging')) clear()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [open, clear])

  return (
    <div className={me ? `desk ${visiting ? 'away' : ''}` : 'open-desk'}>
      <div className="desk-rail" inert={under}>
        {!me ? !loading && <Header />
          : visiting ? screen === 'desktop' && <header className="rail slab"><div ref={setRail} /><LangSwitch /></header>
            : screen === 'phone' ? <PhoneBar /> : <header className="rail slab"><RailContents /></header>}
      </div>
      <div className="desk-mid" inert={under}><KeepBanner />{children}</div>
      {(me || open) && (
        <Panel label={t('Details', 'Rincian')} open={open} wide={Boolean(own)}>
          <div className="slot" ref={setSlot} hidden={open} />
          <div ref={setDetail} hidden={!open || news} />
          {me && open && !news && !visiting && <OwnDetails />}
          {me && (open ? news : !filled) && (visiting ? <p className="quiet">{t('Select a mission or a year to read about it here.', 'Pilih misi atau tahun untuk membacanya di sini.')}</p>
            : family ? <IdlePanel family={family} asked={news} /> : <div className="slot"><FlagTable /></div>)}
        </Panel>
      )}
      {me && <div className="desk-dock" inert={under}><Dock family={family} /></div>}
    </div>
  )
}
