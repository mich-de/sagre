import { HashRouter, Routes, Route } from 'react-router-dom'
import { Header } from './components/Header'
import { Home } from './pages/Home'
import { About } from './pages/About'
import { Paesi } from './pages/Paesi'
import { Locandine } from './pages/Locandine'
import { Admin } from './pages/Admin'

function App() {
  return (
    <HashRouter>
      <div className="min-h-screen">
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/paesi" element={<Paesi />} />
          <Route path="/locandine" element={<Locandine />} />
          <Route path="/cosa-e" element={<About />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </div>
    </HashRouter>
  )
}

export default App
