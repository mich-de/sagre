import { Component, Suspense, lazy, useEffect, type ReactNode } from 'react'
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Header } from './components/Header'
import { SiteFooter } from './components/SiteFooter'
import { BottomNav } from './components/BottomNav'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
const About = lazy(() => import('./pages/About').then(m => ({ default: m.About })))
const Paesi = lazy(() => import('./pages/Paesi').then(m => ({ default: m.Paesi })))
const Locandine = lazy(() => import('./pages/Locandine').then(m => ({ default: m.Locandine })))
const Meteo = lazy(() => import('./pages/Meteo').then(m => ({ default: m.Meteo })))
const Fonti = lazy(() => import('./pages/Fonti').then(m => ({ default: m.Fonti })))
const Statistiche = lazy(() => import('./pages/Statistiche').then(m => ({ default: m.Statistiche })))
const Aggiornamenti = lazy(() => import('./pages/Aggiornamenti').then(m => ({ default: m.Aggiornamenti })))
const AndroidApp = lazy(() => import('./pages/AndroidApp').then(m => ({ default: m.AndroidApp })))
const Privacy = lazy(() => import('./pages/Privacy').then(m => ({ default: m.Privacy })))
const AdminCsv = lazy(() => import('./pages/AdminCsv').then(m => ({ default: m.AdminCsv })))
import { InstallApp } from './components/InstallApp'
import { WhatsAppPopup } from './components/WhatsAppPopup'
import { OggiBot } from './components/OggiBot'
import { statsApiUrl } from './lib/statsApi'
import { LanguageProvider } from './components/LanguageProvider'

function App() {
  return (
    <HashRouter><LanguageProvider><ErrorBoundary>
      <div className="flex min-h-screen flex-col">
        <ScrollToTop />
        <VisitCounter />
        <Header />
        <div className="flex-1">
          <Suspense fallback={<p className="px-4 py-16 text-center font-display text-xl font-bold">Un attimo…</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/evento/:slug" element={<Home />} />
            <Route path="/paesi" element={<Paesi />} />
            <Route path="/locandine" element={<Locandine />} />
            <Route path="/meteo" element={<Meteo />} />
            <Route path="/fonti" element={<Fonti />} />
            <Route path="/statistiche" element={<Statistiche />} />
            <Route path="/app" element={<AndroidApp />} />
            <Route path="/cosa-e" element={<About />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/aggiornamenti" element={<Aggiornamenti />} />
            <Route path="/admin/csv" element={<AdminCsv />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </div>
        <SiteFooter />
        <InstallApp />
        <WhatsAppPopup />
        <OggiBot />
        <BottomNav />
      </div>
    </ErrorBoundary></LanguageProvider></HashRouter>
  )
}

export default App

/** Cambiando tab si riparte dalla cima, come sfogliando un giornale:
 *  solo al cambio di pagina, non ai parametri (scheda aperta, filtri). */
/** Una sola apertura per sessione: il server conserva soltanto giorno +
 *  Paese + desktop/mobile/bot + fonte classificata (Google, Instagram,
 *  WhatsApp, diretto...). Il referrer grezzo non viene salvato; le etichette
 *  utm_source/ref sul link servono a distinguere le app (WhatsApp/Instagram)
 *  che non passano il referrer. */
function VisitCounter() {
  const { pathname } = useLocation()
  useEffect(() => {
    if (pathname.startsWith('/admin')) return
    try {
      if (sessionStorage.getItem('sagre-stats-session')) return
      sessionStorage.setItem('sagre-stats-session', '1')
    } catch {
      return
    }
    const params = new URLSearchParams(window.location.search)
    const hashParams = new URLSearchParams(window.location.hash.split('?')[1] || '')
    const label = (name: string) => params.get(name) || hashParams.get(name) || ''
    fetch(statsApiUrl(), {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        referrer: document.referrer || '',
        utmSource: label('utm_source'),
        utmMedium: label('utm_medium'),
        utmTerm: label('utm_term'),
        ref: label('ref') || label('src'),
        landing: pathname,
      }),
    }).catch(() => {})
  }, [pathname])
  return null
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

class ErrorBoundary extends Component<{children: ReactNode},{failed:boolean}> {
  state={failed:false}
  static getDerivedStateFromError(){return{failed:true}}
  render(){ if(!this.state.failed) return this.props.children
    return <main className="mx-auto max-w-xl px-4 py-16 text-center"><h1 className="font-display text-3xl font-black">Il cartellone si è inceppato</h1><p className="mt-3">Ricarica, oppure apri la lista eventi.</p><p className="mt-6 flex justify-center gap-3"><button className="stamp-btn bg-paper-hi px-4 py-2 font-bold" onClick={()=>location.reload()}>Ricarica</button><a className="stamp-btn bg-senape px-4 py-2 font-bold" href="#/?vista=list">Lista eventi</a></p></main> }
}
