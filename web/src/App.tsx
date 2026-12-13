import { Suspense, lazy, useEffect } from 'react'
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Header } from './components/Header'
import { Home } from './pages/Home'
const About = lazy(() => import('./pages/About').then(m => ({ default: m.About })))
const Paesi = lazy(() => import('./pages/Paesi').then(m => ({ default: m.Paesi })))
const Locandine = lazy(() => import('./pages/Locandine').then(m => ({ default: m.Locandine })))
const Meteo = lazy(() => import('./pages/Meteo').then(m => ({ default: m.Meteo })))
const Admin = lazy(() => import('./pages/Admin').then(m => ({ default: m.Admin })))
import { InstallApp } from './components/InstallApp'

function App() {
  return (
    <HashRouter>
      <div className="min-h-screen">
        <ScrollToTop />
        <TrackViews />
        <Header />
        <Suspense fallback={<p className="px-4 py-16 text-center font-display text-xl font-bold">Un attimo…</p>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/paesi" element={<Paesi />} />
          <Route path="/locandine" element={<Locandine />} />
          <Route path="/meteo" element={<Meteo />} />
          <Route path="/cosa-e" element={<About />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
        </Suspense>
        <InstallApp />
      </div>
    </HashRouter>
  )
}

export default App

/** Cambiando tab si riparte dalla cima, come sfogliando un giornale:
 *  solo al cambio di pagina, non ai parametri (scheda aperta, filtri). */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function TrackViews() {
  const { pathname } = useLocation()
  useEffect(() => { const t = setTimeout(() => { void import('./lib/analytics').then((m) => m.trackPageView(pathname)) }, 1500); return () => clearTimeout(t) }, [pathname])
  return null
}
