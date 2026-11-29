import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Bell,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  HelpCircle,
  Home,
  Loader2,
  LogOut,
  Mail,
  MoreHorizontal,
  Phone,
  Scissors,
  Settings,
  Star,
  User,
  X
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth'
import { usePublicSettings } from '../../hooks/useData'
import { CountUp, ErrorBox, Logo, Sheet, Spinner, SuccessBox, Toggle, WhatsAppIcon } from '../../components/ui'
import { DEFAULT_TZ, euros, fmtLongDate, fmtTime, waLink } from '../../lib/format'
import { cancelMyBooking, getMyBookings, getMyProfile, icsFor, rateBooking, saveMyProfile, type ClientProfile, type MyBooking } from '../../lib/client'
import type { BookingStatus } from '../../lib/types'

const base = import.meta.env.BASE_URL
const HERO = `${base}images/corte-diseno.jpg`

const PILL: Record<BookingStatus, [string, string]> = {
  pending: ['Pendiente', 'bg-sky-100 text-sky-700'],
  confirmed: ['Confirmada', 'bg-emerald-100 text-emerald-700'],
  completed: ['Completada', 'bg-zinc-200 text-zinc-700'],
  cancelled: ['Cancelada', 'bg-red-100 text-red-600'],
  no_show: ['No asistida', 'bg-zinc-200 text-zinc-500']
}

const DAY = ['Dom.', 'Lun.', 'Mar.', 'Mié.', 'Jue.', 'Vie.', 'Sáb.']
const MON = ['Ene.', 'Feb.', 'Mar.', 'Abr.', 'May.', 'Jun.', 'Jul.', 'Ago.', 'Sep.', 'Oct.', 'Nov.', 'Dic.']

function parts(iso: string, tz: string) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short' }).formatToParts(new Date(iso))
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? ''
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday'))
  return { day: Number(g('day')), month: Number(g('month')) - 1, wd }
}

const isUpcoming = (b: MyBooking) => (b.status === 'pending' || b.status === 'confirmed') && new Date(b.ends_at) > new Date()

interface Ctx {
  profile: ClientProfile | null
  bookings: MyBooking[]
  loading: boolean
  reload: () => Promise<void>
  tz: string
  whatsapp: string | null
  email: string
}

export function useClient() {
  return useOutletContext<Ctx>()
}

const lightCard = 'reveal rounded-2xl bg-[#F4F3F0] text-ink shadow-[0_8px_24px_-12px_rgba(0,0,0,.6)] transition-shadow hover:shadow-[0_14px_30px_-12px_rgba(227,176,69,.45)]'

export function ClientLayout() {
  const location = useLocation()
  const { session, loading: authLoading } = useAuth()
  const settings = usePublicSettings()
  const [profile, setProfile] = useState<ClientProfile | null>(null)
  const [bookings, setBookings] = useState<MyBooking[]>([])
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    if (!session) return
    const [p, b] = await Promise.all([getMyProfile(), getMyBookings().catch(() => [])])
    setProfile(p)
    setBookings(b)
    setLoading(false)
  }, [session])

  useEffect(() => {
    reload()
  }, [reload])

  if (authLoading) return <Spinner full />
  if (!session) return <Navigate to="/cuenta/entrar" replace />

  const ctx: Ctx = {
    profile,
    bookings,
    loading,
    reload,
    tz: settings.data?.timezone ?? DEFAULT_TZ,
    whatsapp: settings.data?.whatsapp || settings.data?.phone || null,
    email: session.user.email ?? ''
  }

  const tabs = [
    { to: '/cuenta', label: 'Inicio', icon: Home, end: true },
    { to: '/cuenta/reservas', label: 'Reservas', icon: CalendarDays, end: false },
    { to: '/cuenta/perfil', label: 'Mi Cuenta', icon: User, end: false },
    { to: '/cuenta/mas', label: 'Más', icon: MoreHorizontal, end: false }
  ]

  return (
    <div className="min-h-screen bg-[#0E0E10] text-bone">
      <div className="mx-auto min-h-screen max-w-lg pb-28">
        {loading ? <Spinner full /> : !profile ? <CompleteProfile onDone={reload} email={ctx.email} /> : <div key={location.pathname} className="page-in"><Outlet context={ctx} /></div>}
      </div>
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-[#141416]/95 backdrop-blur-xl">
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `relative flex flex-col items-center gap-1 pb-2 pt-2.5 text-[11px] font-medium ${isActive ? 'text-accent' : 'text-zinc-400'}`}>
              {({ isActive }) => (
                <>
                  <t.icon className="h-6 w-6" strokeWidth={isActive ? 2.2 : 1.7} fill={isActive && t.icon === Home ? 'currentColor' : 'none'} />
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

function CompleteProfile({ onDone, email }: { onDone: () => void; email: string }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const save = async () => {
    if (name.trim().length < 2) return setErr('Escribe tu nombre')
    if (phone.replace(/[^0-9]/g, '').length < 6) return setErr('Escribe un teléfono válido')
    try {
      await saveMyProfile({ full_name: name.trim(), phone: phone.trim() })
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error')
    }
  }
  return (
    <div className="px-6 pt-16">
      <div className="flex justify-center">
        <Logo size="lg" />
      </div>
      <h1 className="mt-8 text-2xl font-bold">Completa tu perfil</h1>
      <p className="mt-1 text-zinc-400">{email}</p>
      <div className="mt-6 space-y-3">
        <input className="input" placeholder="Nombre y apellidos" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" type="tel" placeholder="Teléfono" value={phone} onChange={(e) => setPhone(e.target.value)} />
        {err && <ErrorBox>{err}</ErrorBox>}
        <button className="btn-primary w-full" onClick={save}>
          Guardar y continuar
        </button>
      </div>
    </div>
  )
}

function DateBlock({ iso, tz, dark }: { iso: string; tz: string; dark?: boolean }) {
  const p = parts(iso, tz)
  return (
    <div className={`flex w-[68px] shrink-0 flex-col items-center justify-center rounded-xl py-2 ${dark ? '' : 'bg-[#E7E5E0]'}`}>
      <span className={`text-[13px] ${dark ? 'text-zinc-300' : 'text-zinc-600'}`}>{DAY[p.wd]}</span>
      <span className="text-[28px] font-bold leading-none">{p.day}</span>
      <span className={`text-[13px] ${dark ? 'text-zinc-300' : 'text-zinc-600'}`}>{MON[p.month]}</span>
    </div>
  )
}

function Pill({ s }: { s: BookingStatus }) {
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${PILL[s][1]}`}>{PILL[s][0]}</span>
}

function TopBar({ title, right }: { title: string; right?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <header className="pt-safe sticky top-0 z-30 bg-[#0E0E10]/90 backdrop-blur-xl">
      <div className="grid grid-cols-[44px_1fr_44px] items-center px-3 py-3">
        <button onClick={() => navigate(-1)} className="p-2" aria-label="Volver">
          <ChevronLeft className="h-6 w-6" />
        </button>
        <h1 className="text-center text-lg font-semibold">{title}</h1>
        <div className="flex justify-end">{right}</div>
      </div>
    </header>
  )
}

export function ClientHome() {
  const { profile, bookings, tz, email } = useClient()
  const navigate = useNavigate()
  const first = profile!.full_name.split(' ')[0]
  const upcoming = bookings.filter(isUpcoming).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const next = upcoming[0]
  const completed = bookings.filter((b) => b.status === 'completed').length
  const pending = upcoming.length
  const rated = bookings.filter((b) => b.rating)
  const myRating = rated.length ? (rated.reduce((s, b) => s + (b.rating ?? 0), 0) / rated.length).toFixed(1) : '—'
  const total = bookings.filter((b) => b.status !== 'cancelled').length

  const stats = [
    { icon: CalendarDays, value: total, label: 'Tus citas', to: '/cuenta/reservas' },
    { icon: CheckCircle2, value: completed, label: 'Completadas', to: '/cuenta/reservas?tab=pasadas' },
    { icon: Clock, value: pending, label: 'Pendientes', to: '/cuenta/reservas?tab=proximas' },
    { icon: Star, value: myRating, label: 'Tu valoración', to: '/cuenta/perfil?valorar=1' }
  ]

  return (
    <div>
      <section className="relative h-[360px] overflow-hidden">
        <img src={HERO} alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_30%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E0E10] via-[#0E0E10]/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0E0E10] via-transparent to-black/30" />
        <div className="pt-safe relative flex h-full flex-col justify-between px-5 pb-6">
          <div className="flex items-start justify-between pt-3">
            <Logo size="lg" />
            <button onClick={() => navigate('/cuenta/mas')} className="mt-1 flex h-11 w-11 items-center justify-center rounded-full bg-black/50 backdrop-blur" aria-label="Menú">
              <MoreHorizontal className="h-6 w-6" />
            </button>
          </div>
          <div>
            <h1 className="text-[34px] font-bold leading-tight tracking-tight">Hola, {first}</h1>
            <p className="text-lg text-zinc-300">Tu espacio personal</p>
            <span className="mt-3 block h-[3px] w-20 rounded-full bg-accent" />
          </div>
        </div>
      </section>

      <div className="space-y-4 px-4">
        <div className="grid grid-cols-2 gap-3">
          {stats.map((s) => (
            <Link key={s.label} to={s.to} className={`${lightCard} relative flex items-center gap-3 py-4 pl-3.5 pr-6`}>
              <s.icon className="h-8 w-8 shrink-0 text-accent-600" strokeWidth={1.8} />
              <span className="min-w-0 flex-1">
                <span className="block text-[26px] font-bold leading-none"><CountUp text={String(s.value)} /></span>
                <span className="mt-1 block whitespace-nowrap text-[12.5px] text-zinc-600">{s.label}</span>
              </span>
              <ChevronRight className="absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            </Link>
          ))}
        </div>

        <section className="reveal rounded-2xl border border-white/[0.06] bg-[#1A1A1D] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[17px] font-semibold">
              <CalendarDays className="h-5 w-5 text-accent" /> Tu próxima cita
            </h2>
            <Link to="/cuenta/reservas" className="flex items-center text-sm text-zinc-300">
              Ver todas <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          {next ? (
            <div className="flex items-center gap-4">
              <DateBlock iso={next.starts_at} tz={tz} dark />
              <span className="h-14 w-px bg-white/10" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-lg font-semibold">
                  <Clock className="h-4 w-4 text-accent" /> {fmtTime(next.starts_at, tz)}
                </p>
                <p className="truncate text-zinc-300">{next.service_name}</p>
              </div>
              <button onClick={() => navigate(`/cuenta/reservas?cita=${next.id}`)} className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-ink">
                Gestionar
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-zinc-400">No tienes citas próximas.</p>
              <Link to="/reservar" className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-ink">
                Reservar
              </Link>
            </div>
          )}
        </section>

        <Link to="/reservar" className="flex items-center gap-4 rounded-2xl border border-white/[0.06] bg-[#1A1A1D] p-4">
          <img src={`${base}images/barber-silueta.png`} alt="" className="h-14 w-auto shrink-0 object-contain invert" />
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-semibold">Reserva otra cita</span>
            <span className="block text-sm text-zinc-400">Elige servicio, día y hora</span>
          </span>
          <ChevronRight className="h-5 w-5 text-zinc-500" />
        </Link>

        <section className="reveal rounded-2xl border border-white/[0.06] bg-[#1A1A1D] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[17px] font-semibold">
              <Mail className="h-5 w-5 text-accent" /> Tus datos
            </h2>
            <Link to="/cuenta/perfil?editar=1" className="flex items-center text-sm text-zinc-300">
              Ver y editar <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <p className="flex items-center gap-3 py-1 text-zinc-200">
            <Mail className="h-4 w-4 text-zinc-400" /> {email}
          </p>
          <p className="flex items-center gap-3 py-1 text-zinc-200">
            <Phone className="h-4 w-4 text-zinc-400" /> {profile!.phone}
          </p>
        </section>
      </div>
    </div>
  )
}

type Tab = 'todas' | 'proximas' | 'pasadas' | 'canceladas'

export function ClientBookings() {
  const { bookings, tz, reload, whatsapp } = useClient()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'todas'
  const openId = params.get('cita')
  const navigate = useNavigate()

  const upcoming = useMemo(() => bookings.filter(isUpcoming).sort((a, b) => a.starts_at.localeCompare(b.starts_at)), [bookings])
  const next = upcoming[0]
  const list = useMemo(() => {
    if (tab === 'proximas') return upcoming
    if (tab === 'pasadas') return bookings.filter((b) => !isUpcoming(b) && b.status !== 'cancelled')
    if (tab === 'canceladas') return bookings.filter((b) => b.status === 'cancelled')
    return [...upcoming, ...bookings.filter((b) => !isUpcoming(b))]
  }, [tab, bookings, upcoming])

  const set = (k: string, v: string | null) => {
    const n = new URLSearchParams(params)
    if (v) n.set(k, v)
    else n.delete(k)
    setParams(n, { replace: true })
  }
  const open = bookings.find((b) => b.id === openId) ?? null

  return (
    <div>
      <TopBar
        title="Mis Reservas"
        right={
          <button onClick={() => navigate('/reservar')} className="p-2" aria-label="Nueva reserva">
            <CalendarPlus className="h-6 w-6" />
          </button>
        }
      />
      <div className="space-y-4 px-4">
        {next && (
          <section className="reveal rounded-2xl border border-white/[0.06] bg-[#1A1A1D] p-4">
            <div className="flex items-center gap-3">
              <CalendarDays className="h-9 w-9 text-accent" strokeWidth={1.7} />
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-semibold">Próxima cita</p>
                <p className="text-sm text-zinc-300">
                  {fmtLongDate(next.starts_at, tz).split(' de 20')[0]} · {fmtTime(next.starts_at, tz)}
                </p>
                <p className="truncate text-sm text-zinc-400">{next.service_name}</p>
              </div>
              <button onClick={() => set('cita', next.id)} className="flex items-center gap-1 rounded-full bg-accent px-3 py-2 text-xs font-semibold text-ink">
                Ver detalles <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        )}

        <div className="flex rounded-full bg-[#1A1A1D] p-1">
          {(
            [
              ['todas', 'Todas'],
              ['proximas', 'Próximas'],
              ['pasadas', 'Pasadas'],
              ['canceladas', 'Canceladas']
            ] as [Tab, string][]
          ).map(([k, l]) => (
            <button key={k} onClick={() => set('tab', k)} className={`flex-1 rounded-full py-2 text-[13px] font-semibold transition ${tab === k ? 'bg-accent text-ink' : 'text-zinc-300'}`}>
              {l}
            </button>
          ))}
        </div>

        {list.length === 0 && <p className="rounded-2xl bg-[#1A1A1D] p-6 text-center text-zinc-400">No hay reservas aquí.</p>}
        <div key={tab} className="page-in space-y-3">
          {list.map((b) => (
            <button key={b.id} onClick={() => set('cita', b.id)} className={`${lightCard} flex w-full items-center gap-4 p-3 text-left`}>
              <DateBlock iso={b.starts_at} tz={tz} />
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold">{fmtTime(b.starts_at, tz)}</p>
                <p className="truncate text-sm text-zinc-600">{b.service_name}</p>
                {b.rating && (
                  <p className="mt-0.5 flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className={`h-3.5 w-3.5 ${i <= (b.rating ?? 0) ? 'fill-accent-600 text-accent-600' : 'text-zinc-400'}`} />
                    ))}
                  </p>
                )}
              </div>
              <Pill s={b.status} />
              <ChevronRight className="h-5 w-5 text-zinc-500" />
            </button>
          ))}
        </div>

        <Link to="/reservar" className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-accent bg-black/40 py-3.5 font-semibold text-accent">
          <CalendarPlus className="h-5 w-5" /> Reservar nueva cita <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <Sheet open={!!open} onClose={() => set('cita', null)} title="Detalle de la cita">
        {open && <BookingSheet b={open} tz={tz} whatsapp={whatsapp} onChanged={reload} onClose={() => set('cita', null)} />}
      </Sheet>
    </div>
  )
}

function Stars({ value, onChange, size = 'h-9 w-9' }: { value: number; onChange?: (v: number) => void; size?: string }) {
  return (
    <div className="flex gap-1.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" disabled={!onChange} onClick={() => onChange?.(i)} aria-label={`${i} estrellas`}>
          <Star className={`${size} ${i <= value ? 'fill-accent text-accent' : 'text-zinc-600'}`} strokeWidth={1.5} />
        </button>
      ))}
    </div>
  )
}

function BookingSheet({ b, tz, whatsapp, onChanged, onClose }: { b: MyBooking; tz: string; whatsapp: string | null; onChanged: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [rating, setRating] = useState(b.rating ?? 0)
  const [comment, setComment] = useState(b.review_comment ?? '')
  const upcoming = isUpcoming(b)
  const canRate = !upcoming && b.status !== 'cancelled' && b.status !== 'no_show' && new Date(b.starts_at) < new Date()

  const cancel = async () => {
    setBusy(true)
    setErr(null)
    try {
      await cancelMyBooking(b.id)
      await onChanged()
      onClose()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy(false)
    }
  }
  const rate = async () => {
    if (!rating) return setErr('Elige de 1 a 5 estrellas')
    setBusy(true)
    setErr(null)
    try {
      await rateBooking(b.id, rating, comment)
      await onChanged()
      setOk('¡Gracias por tu valoración!')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="rounded-xl bg-[#F4F3F0] text-ink">
          <DateBlock iso={b.starts_at} tz={tz} />
        </div>
        <div className="flex-1">
          <p className="text-xl font-bold">{fmtTime(b.starts_at, tz)}</p>
          <p className="text-zinc-300">{b.service_name}</p>
          <p className="text-sm text-zinc-500">
            {b.duration_minutes} min · {euros(b.price_cents)}
          </p>
        </div>
        <Pill s={b.status} />
      </div>
      <p className="text-sm text-zinc-400">{fmtLongDate(b.starts_at, tz)}</p>

      {upcoming && (
        <div className="grid grid-cols-2 gap-2">
          <a href={icsFor(b)} download="cita-juan-barber.ics" className="btn-ghost py-3 text-sm">
            <CalendarPlus className="h-4 w-4" /> Al calendario
          </a>
          {whatsapp && (
            <a href={waLink(whatsapp, `Hola Juan, sobre mi cita del ${fmtLongDate(b.starts_at, tz)} a las ${fmtTime(b.starts_at, tz)}...`)} target="_blank" rel="noreferrer" className="btn bg-emerald-600 py-3 text-sm text-white">
              <WhatsAppIcon className="h-4 w-4" /> WhatsApp
            </a>
          )}
        </div>
      )}
      {upcoming &&
        (confirmCancel ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3">
            <p className="text-sm text-red-200">¿Seguro que quieres cancelar esta cita? La hora quedará libre para otra persona.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn-ghost py-2.5 text-sm" onClick={() => setConfirmCancel(false)}>
                No
              </button>
              <button className="btn-danger py-2.5 text-sm" disabled={busy} onClick={cancel}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Sí, cancelar
              </button>
            </div>
          </div>
        ) : (
          <button className="btn w-full border border-red-500/40 py-3 text-sm text-red-300" onClick={() => setConfirmCancel(true)}>
            <X className="h-4 w-4" /> Cancelar cita
          </button>
        ))}

      {canRate && (
        <div className="rounded-xl bg-white/[0.04] p-4">
          <p className="font-semibold">{b.rating ? 'Tu valoración' : '¿Qué tal tu corte?'}</p>
          <div className="mt-2">
            <Stars value={rating} onChange={setRating} />
          </div>
          <textarea className="input mt-3 min-h-[80px]" placeholder="Cuéntanos tu experiencia (opcional)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />
          <button className="btn-primary mt-3 w-full" disabled={busy} onClick={rate}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {b.rating ? 'Actualizar valoración' : 'Enviar valoración'}
          </button>
        </div>
      )}
      {err && <ErrorBox>{err}</ErrorBox>}
      {ok && <SuccessBox>{ok}</SuccessBox>}
    </div>
  )
}

export function ClientAccount() {
  const { profile, email, reload, bookings, tz, whatsapp } = useClient()
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [panel, setPanel] = useState<null | 'edit' | 'rate' | 'help'>(params.get('editar') ? 'edit' : params.get('valorar') ? 'rate' : null)
  const [optIn, setOptIn] = useState(profile!.reminders_opt_in)
  const close = () => {
    setPanel(null)
    setParams({}, { replace: true })
  }
  const toggle = async (v: boolean) => {
    setOptIn(v)
    await saveMyProfile({ full_name: profile!.full_name, phone: profile!.phone, reminders_opt_in: v })
    reload()
  }
  const logout = async () => {
    await signOut()
    navigate('/', { replace: true })
  }
  const initials = profile!.full_name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  const toRate = bookings.filter((b) => !isUpcoming(b) && b.status !== 'cancelled' && b.status !== 'no_show' && new Date(b.starts_at) < new Date())

  const Item = ({ icon: Icon, title, sub, onClick, right }: { icon: typeof Star; title: string; sub: string; onClick?: () => void; right?: ReactNode }) => (
    <button onClick={onClick} className={`${lightCard} flex w-full items-center gap-4 px-4 py-3.5 text-left`}>
      <Icon className="h-8 w-8 shrink-0 text-accent-600" strokeWidth={1.7} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block truncate text-sm text-zinc-600">{sub}</span>
      </span>
      {right ?? <ChevronRight className="h-5 w-5 text-zinc-500" />}
    </button>
  )

  return (
    <div>
      <TopBar
        title="Mi Cuenta"
        right={
          <button onClick={() => setPanel('edit')} className="p-2" aria-label="Ajustes">
            <Settings className="h-6 w-6" />
          </button>
        }
      />
      <div className="space-y-3 px-4">
        <div className="flex justify-center rounded-2xl bg-gradient-to-b from-[#F1F0ED] to-[#D9D7D2] px-6 py-6">
          <img src={`${base}images/barber-silueta.png`} alt="Barber" className="h-32 w-auto object-contain" />
        </div>
        <button onClick={() => setPanel('edit')} className={`${lightCard} flex w-full items-center gap-4 p-4 text-left`}>
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-ink text-xl font-bold text-accent">{initials}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xl font-bold">{profile!.full_name}</span>
            <span className="block truncate text-zinc-600">{email}</span>
          </span>
          <ChevronRight className="h-5 w-5 text-zinc-500" />
        </button>
        <Item icon={CalendarDays} title="Mis datos" sub="Nombre, email y teléfono" onClick={() => setPanel('edit')} />
        <Item icon={Clock} title="Historial de citas" sub="Todas tus reservas" onClick={() => navigate('/cuenta/reservas?tab=pasadas')} />
        <Item icon={Star} title="Valoración" sub="Tu opinión nos ayuda" onClick={() => setPanel('rate')} />
        <Item icon={Bell} title="Recordatorios" sub="Aviso por WhatsApp antes de tu cita" right={<Toggle checked={optIn} onChange={toggle} />} />
        <Item icon={HelpCircle} title="Ayuda y Soporte" sub="¿Necesitas ayuda?" onClick={() => setPanel('help')} />
        <button onClick={logout} className={`${lightCard} flex w-full items-center gap-4 px-4 py-3.5 text-left`}>
          <LogOut className="h-7 w-7 text-red-500" strokeWidth={1.8} />
          <span className="font-semibold text-red-500">Cerrar sesión</span>
        </button>
      </div>

      <Sheet open={panel === 'edit'} onClose={close} title="Mis datos">
        <EditProfile profile={profile!} email={email} onSaved={() => { reload(); close() }} />
      </Sheet>
      <Sheet open={panel === 'rate'} onClose={close} title="Valora tus citas">
        {toRate.length === 0 ? (
          <p className="text-zinc-400">Cuando hayas venido a tu cita podrás valorarla aquí.</p>
        ) : (
          <div className="space-y-2">
            {toRate.map((b) => (
              <button key={b.id} onClick={() => navigate(`/cuenta/reservas?tab=pasadas&cita=${b.id}`)} className="flex w-full items-center gap-3 rounded-xl bg-white/[0.04] p-3 text-left">
                <span className="flex-1">
                  <span className="block font-semibold">{b.service_name}</span>
                  <span className="block text-sm text-zinc-400">{fmtLongDate(b.starts_at, tz)}</span>
                </span>
                {b.rating ? <Stars value={b.rating} size="h-4 w-4" /> : <span className="text-sm font-semibold text-accent">Valorar</span>}
              </button>
            ))}
          </div>
        )}
      </Sheet>
      <Sheet open={panel === 'help'} onClose={close} title="Ayuda y soporte">
        <div className="space-y-3 text-sm">
          {[
            ['¿Cómo cancelo una cita?', 'En Reservas, abre la cita y pulsa «Cancelar cita». Se puede hasta 2 horas antes.'],
            ['¿Puedo cambiar la hora?', 'Cancela la cita y reserva otra hora, o escríbenos por WhatsApp y te la cambiamos.'],
            ['¿Cómo pago?', 'Se paga en la barbería al terminar el servicio.'],
            ['¿Llego tarde?', 'Avísanos por WhatsApp. Si pasan más de 10 minutos puede que tengamos que reorganizar la cita.']
          ].map(([q, a]) => (
            <div key={q} className="rounded-xl bg-white/[0.04] p-3">
              <p className="font-semibold">{q}</p>
              <p className="mt-1 text-zinc-400">{a}</p>
            </div>
          ))}
          {whatsapp && (
            <a href={waLink(whatsapp, 'Hola Juan, necesito ayuda con mi cita.')} target="_blank" rel="noreferrer" className="btn w-full bg-emerald-600 text-white">
              <WhatsAppIcon className="h-5 w-5" /> Escribir por WhatsApp
            </a>
          )}
        </div>
      </Sheet>
    </div>
  )
}

function EditProfile({ profile, email, onSaved }: { profile: ClientProfile; email: string; onSaved: () => void }) {
  const [name, setName] = useState(profile.full_name)
  const [phone, setPhone] = useState(profile.phone)
  const [pass, setPass] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const save = async () => {
    if (name.trim().length < 2) return setErr('Escribe tu nombre')
    if (phone.replace(/[^0-9]/g, '').length < 6) return setErr('Teléfono no válido')
    if (pass && pass.length < 8) return setErr('La contraseña debe tener al menos 8 caracteres')
    setBusy(true)
    setErr(null)
    try {
      await saveMyProfile({ full_name: name.trim(), phone: phone.trim(), reminders_opt_in: profile.reminders_opt_in })
      if (pass) {
        const { error } = await supabase.auth.updateUser({ password: pass })
        if (error) throw error
      }
      onSaved()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-4">
      <div>
        <label className="label">Nombre y apellidos</label>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
      </div>
      <div>
        <label className="label">Teléfono</label>
        <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} />
      </div>
      <div>
        <label className="label">Email</label>
        <input className="input opacity-60" value={email} disabled />
      </div>
      <div>
        <label className="label">Nueva contraseña (opcional)</label>
        <input className="input" type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
      </div>
      {err && <ErrorBox>{err}</ErrorBox>}
      <button className="btn-primary w-full" disabled={busy} onClick={save}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Guardar
      </button>
    </div>
  )
}

export function ClientMore() {
  const { whatsapp } = useClient()
  const items = [
    { icon: CalendarPlus, title: 'Reservar cita', to: '/reservar' },
    { icon: Scissors, title: 'Servicios y precios', to: '/#servicios' },
    { icon: Clock, title: 'Horarios y contacto', to: '/#horarios' },
    { icon: Globe, title: 'Web de Juan Barber', to: '/' }
  ]
  return (
    <div>
      <TopBar title="Más" />
      <div className="space-y-3 px-4">
        {items.map((i) => (
          <Link key={i.title} to={i.to} className={`${lightCard} flex items-center gap-4 px-4 py-4`}>
            <i.icon className="h-7 w-7 text-accent-600" strokeWidth={1.7} />
            <span className="flex-1 font-semibold">{i.title}</span>
            <ChevronRight className="h-5 w-5 text-zinc-500" />
          </Link>
        ))}
        {whatsapp && (
          <a href={waLink(whatsapp, 'Hola Juan')} target="_blank" rel="noreferrer" className={`${lightCard} flex items-center gap-4 px-4 py-4`}>
            <WhatsAppIcon className="h-7 w-7 text-emerald-600" />
            <span className="flex-1 font-semibold">WhatsApp</span>
            <ChevronRight className="h-5 w-5 text-zinc-500" />
          </a>
        )}
      </div>
    </div>
  )
}

export function ClientAuth() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  if (loading) return <Spinner full />
  if (session) return <Navigate to="/cuenta" replace />

  const translate = (m: string) =>
    m.includes('Invalid login')
      ? 'Email o contraseña incorrectos'
      : m.includes('Email not confirmed')
        ? 'Confirma tu email antes de entrar (revisa tu bandeja de entrada).'
        : m.includes('already registered')
          ? 'Ya existe una cuenta con este email. Inicia sesión.'
          : m.toLowerCase().includes('signups not allowed')
            ? 'El registro de clientes no está activado todavía.'
            : m

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    setInfo(null)
    setBusy(true)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pass })
        if (error) throw error
        navigate('/cuenta', { replace: true })
      } else if (mode === 'signup') {
        if (name.trim().length < 2) throw new Error('Escribe tu nombre')
        if (phone.replace(/[^0-9]/g, '').length < 6) throw new Error('Escribe un teléfono válido')
        if (pass.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres')
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password: pass,
          options: { data: { full_name: name.trim(), phone: phone.trim() }, emailRedirectTo: `${window.location.origin}${window.location.pathname}` }
        })
        if (error) throw error
        if (data.session) {
          await saveMyProfile({ full_name: name.trim(), phone: phone.trim() })
          navigate('/cuenta', { replace: true })
        } else {
          setInfo('Te hemos enviado un email para confirmar tu cuenta. Ábrelo y después inicia sesión.')
          setMode('login')
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}${window.location.pathname}` })
        if (error) throw error
        setInfo('Si el email existe, te llegará un enlace para crear una contraseña nueva.')
      }
    } catch (e) {
      setErr(translate(e instanceof Error ? e.message : 'Error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pt-safe pb-safe relative min-h-screen overflow-hidden bg-[#0E0E10]">
      <img src={HERO} alt="" className="absolute inset-x-0 top-0 h-[420px] w-full object-cover object-[50%_30%] opacity-50" />
      <div className="absolute inset-x-0 top-0 h-[420px] bg-gradient-to-b from-black/40 via-[#0E0E10]/70 to-[#0E0E10]" />
      <div className="relative mx-auto max-w-sm px-6 pt-8">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-zinc-300">
          <ChevronLeft className="h-4 w-4" /> Volver a la web
        </Link>
        <div className="mt-6 flex justify-center">
          <Logo size="xl" />
        </div>
        <h1 className="mt-6 text-center text-2xl font-bold">{mode === 'signup' ? 'Crea tu cuenta' : mode === 'reset' ? 'Recuperar contraseña' : 'Tu espacio personal'}</h1>
        <p className="mt-1 text-center text-zinc-400">{mode === 'signup' ? 'Gestiona tus citas, valora y recibe recordatorios' : mode === 'reset' ? 'Te enviaremos un enlace por email' : 'Entra para ver y gestionar tus citas'}</p>

        {mode !== 'reset' && (
          <div className="mt-6 flex rounded-full bg-[#1A1A1D] p-1">
            {(
              [
                ['login', 'Entrar'],
                ['signup', 'Crear cuenta']
              ] as const
            ).map(([k, l]) => (
              <button key={k} onClick={() => setMode(k)} className={`flex-1 rounded-full py-2.5 text-sm font-semibold ${mode === k ? 'bg-accent text-ink' : 'text-zinc-300'}`}>
                {l}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={submit} className="mt-5 space-y-3">
          {mode === 'signup' && (
            <>
              <input className="input" placeholder="Nombre y apellidos" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
              <input className="input" type="tel" placeholder="Teléfono" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </>
          )}
          <input className="input" type="email" placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          {mode !== 'reset' && (
            <input className="input" type="password" placeholder="Contraseña" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={pass} onChange={(e) => setPass(e.target.value)} required />
          )}
          {err && <ErrorBox>{err}</ErrorBox>}
          {info && <SuccessBox>{info}</SuccessBox>}
          <button className="btn-primary w-full py-3.5" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'signup' ? 'Crear cuenta' : mode === 'reset' ? 'Enviar enlace' : 'Entrar'}
          </button>
        </form>
        <button onClick={() => setMode(mode === 'reset' ? 'login' : 'reset')} className="mt-4 w-full text-center text-sm text-zinc-400">
          {mode === 'reset' ? 'Volver a iniciar sesión' : '¿Has olvidado tu contraseña?'}
        </button>
      </div>
    </div>
  )
}

export function NewPassword() {
  const navigate = useNavigate()
  const [pass, setPass] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const save = async () => {
    if (pass.length < 8) return setErr('Mínimo 8 caracteres')
    const { error } = await supabase.auth.updateUser({ password: pass })
    if (error) return setErr(error.message)
    navigate('/cuenta', { replace: true })
  }
  return (
    <div className="pt-safe mx-auto max-w-sm px-6 pt-16">
      <div className="flex justify-center">
        <Logo size="lg" />
      </div>
      <h1 className="mt-8 text-2xl font-bold">Nueva contraseña</h1>
      <input className="input mt-4" type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Nueva contraseña" />
      {err && (
        <div className="mt-3">
          <ErrorBox>{err}</ErrorBox>
        </div>
      )}
      <button className="btn-primary mt-4 w-full" onClick={save}>
        Guardar
      </button>
    </div>
  )
}
