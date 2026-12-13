import { useEffect } from 'react'
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Header } from './components/Header'
import { Home } from './pages/Home'
import { About } from './pages/About'
import { Paesi } from './pages/Paesi'
import { Locandine } from './pages/Locandine'
import { Meteo } from './pages/Meteo'
import { Admin } from './pages/Admin'
import { trackPageView } from './lib/analytics'
import { InstallApp } from './components/InstallApp'

function App() {
  return (
    <HashRouter>
      <div className="min-h-screen">
        <ScrollToTop />
        <TrackViews />
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/paesi" element={<Paesi />} />
          <Route path="/locandine" element={<Locandine />} />
          <Route path="/meteo" element={<Meteo />} />
          <Route path="/cosa-e" element={<About />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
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
  useEffect(() => { trackPageView(pathname) }, [pathname])
  return null
}
