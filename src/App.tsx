import ErrorBoundary from './components/ErrorBoundary'
import { Snow } from './components/Xmas'
import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { isConfigured } from './lib/supabase'
import { isStandalone, refreshSubscription } from './lib/push'
import { useAuth } from './hooks/useAuth'
import Home, { ContactPage, GalleryPage, HoursPage, PublicLayout, RafflePage, ServicesPage } from './pages/public/Home'
import Booking from './pages/public/Booking'
import BookingSuccess from './pages/public/BookingSuccess'
import InstallGuide from './pages/public/InstallGuide'
import Login from './pages/admin/Login'
import AdminLayout from './pages/admin/AdminLayout'
import Dashboard from './pages/admin/Dashboard'
import CalendarPage from './pages/admin/CalendarPage'
import BookingDetail from './pages/admin/BookingDetail'
import Customers from './pages/admin/Customers'
import CustomerDetail from './pages/admin/CustomerDetail'
import Services from './pages/admin/Services'
import Schedule from './pages/admin/Schedule'
import More from './pages/admin/More'
import Reviews from './pages/admin/Reviews'
import Payments from './pages/admin/Payments'
import { Spinner } from './components/ui'
import { ClientAccount, ClientAuth, ClientBookings, ClientHome, ClientLayout, ClientMore, NewPassword } from './pages/client/Client'

function RequireStaff({ children }: { children: JSX.Element }) {
  const { session, isStaff, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner full />
  if (!session || !isStaff) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  return children
}

function NotConfigured() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6 text-center">
      <div className="card max-w-md p-6">
        <h1 className="font-display text-3xl text-accent">Falta configuración</h1>
        <p className="mt-3 text-zinc-300">
          Define <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> en <code>.env</code> (local) o en las
          variables del repositorio (GitHub Actions). Consulta el README.
        </p>
      </div>
    </div>
  )
}

export default function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session, isStaff } = useAuth()

  useEffect(() => {
    if (isStandalone() && location.pathname === '/') {
      navigate('/admin', { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === 'navigate' && typeof e.data.path === 'string') {
        navigate(e.data.path.replace(/^#/, ''))
      }
      if (e.data?.type === 'resubscribe') refreshSubscription().catch(() => {})
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [navigate])

  useEffect(() => {
    if (session && isStaff) refreshSubscription().catch(() => {})
  }, [session, isStaff])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  if (!isConfigured) return <NotConfigured />

  return (
    <>
    <Snow />
    <ErrorBoundary key={location.pathname}>
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/servicios" element={<ServicesPage />} />
        <Route path="/rifa" element={<RafflePage />} />
        <Route path="/galeria" element={<GalleryPage />} />
        <Route path="/horarios" element={<HoursPage />} />
        <Route path="/contacto" element={<ContactPage />} />
      </Route>
      <Route path="/reservar" element={<Booking />} />
      <Route path="/reserva-confirmada" element={<BookingSuccess />} />
      <Route path="/instalar" element={<InstallGuide />} />
      <Route path="/cuenta/entrar" element={<ClientAuth />} />
      <Route path="/cuenta/nueva-clave" element={<NewPassword />} />
      <Route path="/cuenta" element={<ClientLayout />}>
        <Route index element={<ClientHome />} />
        <Route path="reservas" element={<ClientBookings />} />
        <Route path="perfil" element={<ClientAccount />} />
        <Route path="mas" element={<ClientMore />} />
      </Route>
      <Route path="/admin/login" element={<Login />} />
      <Route
        path="/admin"
        element={
          <RequireStaff>
            <AdminLayout />
          </RequireStaff>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="calendario" element={<CalendarPage />} />
        <Route path="citas/:id" element={<BookingDetail />} />
        <Route path="clientes" element={<Customers />} />
        <Route path="clientes/:id" element={<CustomerDetail />} />
        <Route path="servicios" element={<Services />} />
        <Route path="horarios" element={<Schedule />} />
        <Route path="mas" element={<More />} />
        <Route path="opiniones" element={<Reviews />} />
        <Route path="cobros" element={<Payments />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </ErrorBoundary>
    </>
  )
}
