import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { Backdrop, Footer, Nav } from './components/Chrome'
import Home from './pages/Home'
import Officer from './pages/Officer'
import Report from './pages/Report'

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => { if (pathname === '/') window.scrollTo(0, 0) }, [pathname])
  return (
    <>
      <Backdrop />
      <Nav />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/report" element={<Report />} />
          <Route path="/officer" element={<Officer />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </>
  )
}
