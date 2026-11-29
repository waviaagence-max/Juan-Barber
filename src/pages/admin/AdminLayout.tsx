import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { CalendarDays, Clock, Euro, Globe, Home, LogOut, Menu, Scissors, Settings, Smartphone, Star, Users, X } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { Logo } from '../../components/ui'

const tabs = [
  { to: '/admin', label: 'Inicio', icon: Home, end: true },
  { to: '/admin/calendario', label: 'Reservas', icon: CalendarDays, end: false },
  { to: '/admin/cobros', label: 'Cobros', icon: Euro, end: false },
  { to: '/admin/clientes', label: 'Clientes', icon: Users, end: false },
  { to: '/admin/mas', label: 'Ajustes', icon: Settings, end: false }
]

const drawerLinks = [
  ...tabs.slice(0, 4),
  { to: '/admin/servicios', label: 'Servicios', icon: Scissors, end: false },
  { to: '/admin/horarios', label: 'Horarios y disponibilidad', icon: Clock, end: false },
  { to: '/admin/opiniones', label: 'Opiniones', icon: Star, end: false },
  { to: '/admin/mas', label: 'Ajustes', icon: Settings, end: false },
  { to: '/instalar', label: 'Instalar en iPhone', icon: Smartphone, end: false }
]

export default function AdminLayout() {
  const { signOut, session } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [drawer, setDrawer] = useState(false)
  const email = session?.user.email ?? ''
  const initial = (email[0] ?? 'J').toUpperCase()

  useEffect(() => setDrawer(false), [location.pathname])

  const logout = async () => {
    await signOut()
    navigate('/admin/login', { replace: true })
  }

  const sideCls = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition ${isActive ? 'bg-accent/15 text-accent' : 'text-zinc-400 hover:bg-white/5 hover:text-bone'}`

  const Sidebar = (
    <>
      <nav className="flex flex-1 flex-col gap-1">
        {drawerLinks.map((t) => (
          <NavLink key={t.to + t.label} to={t.to} end={t.end} className={sideCls}>
            <t.icon className="h-5 w-5" strokeWidth={1.8} /> {t.label}
          </NavLink>
        ))}
        <a href={`${window.location.pathname}#/`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium text-zinc-400 hover:bg-white/5 hover:text-bone">
          <Globe className="h-5 w-5" strokeWidth={1.8} /> Ver web pública
        </a>
      </nav>
      <div className="mt-4 flex items-center gap-3 border-t border-white/[0.06] pt-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-600 text-sm font-semibold">{initial}</span>
        <span className="min-w-0 flex-1 truncate text-sm text-zinc-400">{email}</span>
        <button onClick={logout} className="rounded-lg p-2 text-zinc-400 hover:bg-white/5" aria-label="Cerrar sesión">
          <LogOut className="h-5 w-5" strokeWidth={1.8} />
        </button>
      </div>
    </>
  )

  return (
    <div className="min-h-screen bg-ink md:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/[0.06] bg-ink-800 p-4 md:flex">
        <div className="mb-6 px-2 pt-2">
          <Logo size="sm" />
        </div>
        {Sidebar}
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-50 md:hidden" onClick={() => setDrawer(false)}>
          <div className="absolute inset-0 bg-black/60" />
          <div className="pt-safe pb-safe absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-ink-800 p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-6 flex items-center justify-between px-1">
              <Logo size="sm" />
              <button onClick={() => setDrawer(false)} className="p-2" aria-label="Cerrar menú">
                <X className="h-6 w-6" />
              </button>
            </div>
            {Sidebar}
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1 pb-28 md:pb-10">
        <header className="pt-safe sticky top-0 z-30 border-b border-white/[0.06] bg-ink/90 backdrop-blur-xl md:hidden">
          <div className="grid grid-cols-[44px_1fr_44px] items-center px-3 py-2">
            <button onClick={() => setDrawer(true)} className="p-2" aria-label="Menú">
              <Menu className="h-6 w-6" strokeWidth={1.8} />
            </button>
            <div className="flex justify-center">
              <Logo size="sm" />
            </div>
            <NavLink to="/admin/mas" className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-600 text-sm font-semibold" aria-label="Ajustes">
              {initial}
            </NavLink>
          </div>
        </header>
        <div key={location.pathname} className="page-in mx-auto max-w-4xl px-4 py-5 md:px-8 md:py-8">
          <Outlet />
        </div>
      </div>

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-ink-800/95 backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-5">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `relative flex flex-col items-center gap-1 pb-2 pt-2.5 text-[11px] font-medium ${isActive ? 'text-accent' : 'text-zinc-500'}`}>
              {({ isActive }) => (
                <>
                  <t.icon className="h-6 w-6" strokeWidth={isActive ? 2.2 : 1.7} />
                  {t.label}
                  {isActive && <span className="absolute bottom-0 h-[3px] w-10 rounded-full bg-accent" />}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

export function PageHeader({ title, action, back, subtitle }: { title: string; action?: React.ReactNode; back?: boolean; subtitle?: string }) {
  const navigate = useNavigate()
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="flex items-center gap-1">
        {back && (
          <button onClick={() => navigate(-1)} className="-ml-2 rounded-full p-2 hover:bg-ink-700" aria-label="Volver">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
        )}
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
          {subtitle && <p className="mt-0.5 text-[15px] text-zinc-400">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}
