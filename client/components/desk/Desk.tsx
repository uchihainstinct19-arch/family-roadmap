import { useEffect, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useDesk } from '../../lib/desk.tsx'
import { sidebar, view } from '../../lib/kept.ts'
import { useLang } from '../../lib/lang.tsx'
import { useMe } from '../../lib/me.tsx'
import { useScreen } from '../../lib/screen.ts'
import { OwnDetails, useOwnSelected } from '../Details.tsx'
import { Header } from '../Header.tsx'
import { KeepBanner } from '../KeepBanner.tsx'
import { News } from './News.tsx'
import { Panel } from './Panel.tsx'
import { Sidebar, TabBar } from './Sidebar.tsx'
import { TopBar } from './TopBar.tsx'

/**
 * Everything around the page. For whoever is signed in: all pages on the left, a bar above, details on the right.
 * A visitor has only a bar above it. The page keeps its place in both, so signing in does not start it again.
 */
export function Desk({ children }: { children: ReactNode }) {
  const { t } = useLang()
  const { me, loading } = useMe(), family = me?.family ?? null
  const { selection, clear, setSlot, setDetail } = useDesk()
  const screen = useScreen(), slim = sidebar.use() === 'slim' || screen === 'tablet', seen = view.use()
  const visiting = useLocation().pathname.startsWith('/f/'), own = useOwnSelected()
  const open = selection !== null, news = selection?.kind === 'news'
  /** What lies under the panel cannot be reached while the panel is over it. */
  const under = open && screen !== 'desktop'

  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open], .menu:popover-open') && !document.body.classList.contains('is-dragging')) clear()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [open, clear])

  return (
    <div className={me ? `desk ${slim ? 'slim' : ''}` : 'open-desk'} data-view={me && !visiting ? seen : undefined}>
      <div className="desk-rail" inert={under}>{!me ? !loading && <Header /> : screen !== 'phone' && <Sidebar />}</div>
      <div className="desk-mid" inert={under}>{me && <TopBar />}<KeepBanner />{children}</div>
      {(me || open) && (
        <Panel label={t('Details', 'Rincian')} open={open} wide={Boolean(own)}>
          <div className="slot" ref={setSlot} hidden={open} />
          <div ref={setDetail} hidden={!open || news} />
          {me && open && !news && !visiting && <OwnDetails />}
          {family && news && <News family={family} />}
        </Panel>
      )}
      {me && screen === 'phone' && <div className="desk-dock" inert={under}><TabBar /></div>}
    </div>
  )
}
