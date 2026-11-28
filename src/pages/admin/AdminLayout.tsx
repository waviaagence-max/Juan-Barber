import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { CalendarDays, Clock, Home, LogOut, MoreHorizontal, Scissors, Users } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { Logo } from '../../components/ui'

const tabs = [
  { to: '/admin', label: 'Inicio', icon: Home, end: true },
  { to: '/admin/calendario', label: 'Agenda', icon: CalendarDays, end: false },
  { to: '/admin/clientes', label: 'Clientes', icon: Users, end: false },
  { to: '/admin/servicios', label: 'Servicios', icon: Scissors, end: false },
  { to: '/admin/mas', label: 'Más', icon: MoreHorizontal, end: false }
]

const sideExtra = [{ to: '/admin/horarios', label: 'Horarios', icon: Clock, end: false }]

export default function AdminLayout() {
  const { signOut, session } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const email = session?.user.email ?? ''
  const initial = (email[0] ?? 'J').toUpperCase()
  const logout = async () => {
    await signOut()
    navigate('/admin/login', { replace: true })
  }
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${isActive ? 'bg-gold text-ink shadow-gold' : 'text-zinc-400 hover:bg-ink-700 hover:text-bone'}`

  return (
    <div className="min-h-screen bg-ink md:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/5 bg-ink-800 p-5 md:flex">
        <div className="mb-2 px-2">
          <Logo size="sm" />
        </div>
        <p className="mb-8 px-2 text-xs uppercase tracking-[0.25em] text-zinc-500">Panel de gestión</p>
        <nav className="flex flex-1 flex-col gap-1">
          {[...tabs.slice(0, 4), ...sideExtra, tabs[4]].map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={linkCls}>
              <t.icon className="h-5 w-5" /> {t.label === 'Más' ? 'Ajustes' : t.label}
            </NavLink>
          ))}
        </nav>
        <div className="mb-3 flex items-center gap-3 rounded-xl bg-ink-700/60 p-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gold font-bold text-ink">{initial}</span>
          <span className="min-w-0 truncate text-xs text-zinc-400">{email}</span>
        </div>
        <button onClick={logout} className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-zinc-400 hover:bg-ink-700">
          <LogOut className="h-5 w-5" /> Cerrar sesión
        </button>
      </aside>

      <div className="min-w-0 flex-1 pb-28 md:pb-10">
        <div className="pt-safe sticky top-0 z-30 border-b border-white/5 bg-ink/85 backdrop-blur-xl md:hidden">
          <div className="flex items-center justify-between px-4 py-2.5">
            <Logo size="sm" />
            <NavLink to="/admin/mas" className="flex h-9 w-9 items-center justify-center rounded-full bg-gold font-bold text-ink" aria-label="Ajustes">
              {initial}
            </NavLink>
          </div>
        </div>
        <div key={location.pathname} className="mx-auto max-w-4xl px-4 py-5 md:px-8 md:py-8">
          <Outlet />
        </div>
      </div>

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink-800/95 backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `flex flex-col items-center gap-0.5 pb-1.5 text-[11px] font-semibold ${isActive ? 'text-gold' : 'text-zinc-500'}`}>
              {({ isActive }) => (
                <>
                  <span className={`flex h-8 w-14 items-center justify-center rounded-full transition ${isActive ? 'bg-gold/15' : ''}`}>
                    <t.icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.4 : 2} />
                  </span>
                  {t.label}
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
    <div className="mb-6 flex items-end justify-between gap-3">
      <div className="flex items-center gap-2">
        {back && (
          <button onClick={() => navigate(-1)} className="-ml-2 rounded-full p-2 hover:bg-ink-700" aria-label="Volver">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
        )}
        <div>
          {subtitle && <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{subtitle}</p>}
          <h1 className="font-display text-4xl leading-none tracking-wide sm:text-5xl">{title}</h1>
        </div>
      </div>
      {action}
    </div>
  )
}
