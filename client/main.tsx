import '@fontsource-variable/plus-jakarta-sans'
import './styles/tokens.css'
import './styles/desk.css'
import './styles/journey.css'
import './styles/pages.css'
import { Fragment, lazy, StrictMode, Suspense, useEffect, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { Desk } from './components/desk/Desk.tsx'
import { LoadState } from './components/LoadState.tsx'
import { StartCta } from './components/StartCta.tsx'
import { StartDialogProvider } from './components/StartDialog.tsx'
import { ToastProvider } from './components/Toast.tsx'
import { api } from './lib/api.ts'
import { DeskProvider } from './lib/desk.tsx'
import { LangProvider, useLang } from './lib/lang.tsx'
import { MeProvider, useMe } from './lib/me.tsx'
import { Faq } from './pages/Faq.tsx'
import { FamilyPage } from './pages/FamilyPage.tsx'
import { Gallery } from './pages/Gallery.tsx'
import { Compare } from './pages/Compare.tsx'
import { Home } from './pages/Home.tsx'
import { JourneyPage } from './pages/JourneyPage.tsx'
import { Join } from './pages/Join.tsx'
import { Missions } from './pages/Missions.tsx'
import { MyMissions } from './pages/MyMissions.tsx'
import { NotFound } from './pages/NotFound.tsx'
import { OtherStart } from './pages/OtherStart.tsx'
import { Plan } from './pages/Plan.tsx'
import { Ready } from './pages/Ready.tsx'
import { Review } from './pages/Review.tsx'
import { Step01 } from './pages/Step01.tsx'
import { Values } from './pages/Values.tsx'
import { Vision } from './pages/Vision.tsx'

const Admin = lazy(() => import('./pages/Admin.tsx'))

/** Pages of one's own family. Someone without one has their own missions instead, and a visitor goes to the gallery. */
function Member({ children, alone = <Navigate to="/" replace /> }: { children: ReactNode; alone?: ReactNode }) {
  const { me } = useMe()
  if (!me) return <Navigate to="/gallery" replace />
  // Another family starts every page again, so nothing typed for the one before stays in a field.
  return me.family ? <Fragment key={me.family.id}>{children}</Fragment> : alone
}

function App() {
  const { t } = useLang()
  const { me, loading, failed, refresh } = useMe()
  const { pathname } = useLocation()
  const visitor = !me
  useEffect(() => { scrollTo(0, 0) }, [pathname])
  useEffect(() => { document.body.classList.toggle('visitor', visitor) }, [visitor])

  if (pathname === '/admin') return <Suspense><Admin /></Suspense>
  const page = (
    <main id="view" className="view enter canvas" tabIndex={-1} key={pathname}>
      {loading && <LoadState state="loading" />}
      {failed && <LoadState state="failed" retry={() => { refresh().catch(() => {}) }} />}
      {!loading && !failed && (
        <Routes>
          <Route path="/" element={<Member alone={<MyMissions />}><Home /></Member>} />
          <Route path="/journey" element={<Member><JourneyPage /></Member>} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/f/:id" element={<FamilyPage />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/join/:token" element={<Join />} />
          <Route path="/family" element={<Member><Step01 /></Member>} />
          <Route path="/vision" element={<Member><Vision /></Member>} />
          <Route path="/values" element={<Member><Values /></Member>} />
          <Route path="/missions" element={<Member><Missions /></Member>} />
          <Route path="/ready" element={<Member><Ready /></Member>} />
          <Route path="/compare" element={<Member><Compare /></Member>} />
          <Route path="/review" element={<Member><Review /></Member>} />
          <Route path="/plan" element={<Member><Plan /></Member>} />
          <Route path="/other-start" element={<Member><OtherStart /></Member>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      )}
    </main>
  )
  return (
    <StartDialogProvider>
      <DeskProvider>
        <a className="skip" href="#view">{t('Skip to content', 'Langsung ke isi')}</a>
        <Desk>{page}</Desk>
        {!loading && !failed && visitor && !pathname.startsWith('/join/') && <StartCta />}
      </DeskProvider>
    </StartDialogProvider>
  )
}

/** Counts this visit. Only the host someone came from leaves the browser, never the whole link. */
if (location.pathname !== '/admin') {
  const from = URL.canParse(document.referrer) ? new URL(document.referrer).hostname : ''
  api('/visit', 'POST', { from }).catch(() => {})
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LangProvider>
      <MeProvider>
        <ToastProvider>
          <BrowserRouter><App /></BrowserRouter>
        </ToastProvider>
      </MeProvider>
    </LangProvider>
  </StrictMode>,
)
