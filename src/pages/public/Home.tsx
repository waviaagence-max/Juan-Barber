import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { ArrowRight, BellRing, CalendarDays, CalendarX2, ChevronRight, Instagram, MapPin, Menu, Phone, Scissors, Star, User, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, usePublicSettings, unwrap } from '../../hooks/useData'
import { InstagramCard, Logo, Seg, Spinner, WhatsAppIcon, igUrl } from '../../components/ui'
import { useSwipe, viewTransition } from '../../lib/gestures'
import { haptic } from '../../lib/haptics'
import Logo3D from '../../components/Logo3D'
import { DEFAULT_TZ, WEEKDAY_NAMES, addDays, euros, fmtTime, hhmm, todayKey, waLink, weekdayOf } from '../../lib/format'
import type { BusinessBreak, BusinessHour, GalleryImage, PublicSettings, Service } from '../../lib/types'

const FAQ: [string, string][] = [["¿Cómo reservo cita en Juan Barber?", "Desde la web: eliges el servicio, el día y la hora, y recibes la confirmación al momento. No hace falta registrarse ni llamar."], ["¿Cuánto cuesta un corte de pelo en Juan Barber?", "El corte de pelo cuesta 15€, el taper 16€, el fade 18€ y el arreglo de barba 10€. Corte + barba son 20€ y el corte de niño 12€."], ["¿Dónde está Juan Barber?", "Juan Barber es un barbero de Arganda del Rey, en la Comunidad de Madrid."], ["¿Puedo cancelar o cambiar mi cita?", "Sí. Con tu cuenta de cliente puedes ver tus citas y cancelarlas hasta 2 horas antes sin llamar."]]
const TITLES: Record<string, string> = {
  '/': 'Juan Barber | Barbero y peluquero de caballeros en Arganda del Rey',
  '/servicios': 'Servicios y precios | Juan Barber, barbero en Arganda del Rey',
  '/galeria': 'Galería de cortes | Juan Barber, barbero en Arganda del Rey',
  '/horarios': 'Horarios | Juan Barber, barbero en Arganda del Rey',
  '/contacto': 'Contacto | Juan Barber, barbero en Arganda del Rey'
}
const CATS = ['Todos', 'Cortes', 'Fade', 'Barba', 'Combos', 'Niños'] as const
type Cat = (typeof CATS)[number]
const catOf = (n: string): Cat => {
  const t = n.toLowerCase()
  if (t.includes('niñ')) return 'Niños'
  if (t.includes('+')) return 'Combos'
  if (t.includes('fade')) return 'Fade'
  if (t.includes('barba')) return 'Barba'
  return 'Cortes'
}
const DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const BASE = import.meta.env.BASE_URL

type Ctx = { s: PublicSettings | null; wa: string | null | undefined; tz: string; today: string }
const useSite = () => useOutletContext<Ctx>()

const loadServices = async () => unwrap(await supabase.from('services').select('*').eq('active', true).order('sort_order')) as Service[]
const loadHours = async () => {
  const [h, b] = await Promise.all([supabase.from('business_hours').select('*').order('weekday'), supabase.from('business_breaks').select('*').order('start_time')])
  return { hours: unwrap(h) as BusinessHour[], breaks: unwrap(b) as BusinessBreak[] }
}
const loadGallery = async () => unwrap(await supabase.from('gallery_images').select('*').order('sort_order').order('created_at', { ascending: false })) as GalleryImage[]

export function PublicLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menu, setMenu] = useState(false)
  const settings = usePublicSettings()
  const gallery = useAsync(loadGallery, [])
  const s = settings.data
  const tz = s?.timezone ?? DEFAULT_TZ
  const wa = s?.whatsapp || s?.phone
  const nav: [string, string][] = [['Inicio', '/'], ['Servicios', '/servicios'], ['Reservar', '/reservar'], ...(gallery.data?.length ? ([['Galería', '/galeria']] as [string, string][]) : []), ['Horarios', '/horarios'], ['Contacto', '/contacto']]

  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const on = () => {
      const y = window.scrollY
      if (Math.abs(y - last) < 8) return
      setHidden(y > last && y > 90)
      last = y
    }
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = TITLES[pathname] ?? TITLES['/']
    setMenu(false)
  }, [pathname])

  return (
    <div className="min-h-screen bg-ink text-bone">
      <header style={{ transform: hidden ? 'translateY(-100%)' : undefined }} className="pt-safe sticky top-0 z-40 transition-transform duration-300 border-b border-white/[0.06] bg-black/60 backdrop-blur-2xl backdrop-saturate-150">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <Link to="/" aria-label="Juan Barber">
            <Logo size="sm" />
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            {nav.map(([l, h]) => (
              <NavLink key={h} to={h} end className={({ isActive }) => `text-sm font-medium transition hover:text-white ${isActive ? 'text-accent' : 'text-zinc-400'}`}>
                {l}
              </NavLink>
            ))}
            <Link to="/cuenta" className="flex items-center gap-1.5 text-sm font-medium text-zinc-300 hover:text-white">
              <User className="h-4 w-4" /> Mi cuenta
            </Link>
            <Link to="/reservar" className="btn-primary py-2.5 text-sm">
              <CalendarDays className="h-4 w-4" /> Reservar cita
            </Link>
          </nav>
          <div className="flex items-center gap-1 md:hidden">
            <a href={igUrl(s?.instagram)} target="_blank" rel="noreferrer" className="p-2" aria-label="Instagram de Juan Barber">
              <Instagram className="h-6 w-6" strokeWidth={1.8} />
            </a>
            <Link to="/cuenta" className="p-2" aria-label="Mi cuenta">
              <User className="h-6 w-6" strokeWidth={1.8} />
            </Link>
            <button className="glass pressable ml-1 flex h-11 w-11 items-center justify-center rounded-full" onClick={() => setMenu(true)} aria-label="Abrir menú">
              <Menu className="h-5 w-5" strokeWidth={2} />
            </button>
          </div>
        </div>
      </header>

      {menu && (
        <div className="pt-safe fade-in fixed inset-0 z-50 flex flex-col bg-ink md:hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
            <Logo size="sm" />
            <button onClick={() => setMenu(false)} className="p-2" aria-label="Cerrar menú">
              <X className="h-7 w-7" strokeWidth={1.8} />
            </button>
          </div>
          <div className="flex flex-col px-5 pt-4">
            {nav.map(([l, h]) => (
              <NavLink key={h} to={h} end onClick={() => setMenu(false)} className={({ isActive }) => `font-poster flex items-center justify-between border-b border-white/[0.06] py-3.5 text-left text-[34px] leading-none ${isActive ? 'text-accent' : ''}`}>
                {l} <ChevronRight className="h-5 w-5 text-zinc-500" />
              </NavLink>
            ))}
            <Link to="/cuenta" className="flex items-center justify-between border-b border-white/[0.06] py-4 text-left text-lg font-semibold" onClick={() => setMenu(false)}>
              Mi cuenta <ChevronRight className="h-5 w-5 text-zinc-500" />
            </Link>
            <Link to="/reservar" className="btn-primary mt-6 py-3.5" onClick={() => setMenu(false)}>
              <CalendarDays className="h-5 w-5" /> Reservar cita
            </Link>
          </div>
        </div>
      )}

      <button onClick={() => navigate('/reservar')} className="ticker block w-full py-2 text-left" aria-label="Reservar cita">
        <span className="ticker-track font-poster text-[19px] leading-none">
          {[0, 1].map((k) => (
            <span key={k} aria-hidden={k === 1}>
              {['Reserva online en 30 segundos', 'Sin llamadas, sin colas', 'Taper, fade, barba y cejas', 'Barbero en Arganda del Rey', 'Tu barbero de confianza'].map((t) => (
                <span key={t} className="flex items-center gap-[18px]">
                  {t} <Scissors className="h-4 w-4" />
                </span>
              ))}
            </span>
          ))}
        </span>
      </button>


      <div key={pathname} className="page-in">
        <Outlet context={{ s, wa, tz, today: todayKey(tz) } satisfies Ctx} />
      </div>

      <footer className="border-t border-white/[0.06] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-5 text-center md:flex-row md:justify-between">
          <Logo size="sm" />
          <p className="text-sm text-zinc-500">© {new Date().getFullYear()} Juan Barber · Barbero y peluquero de caballeros en Arganda del Rey (Madrid)</p>
          <a href={igUrl(s?.instagram)} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-sm font-semibold text-zinc-300">
            <Instagram className="h-4 w-4" /> Sígueme en Instagram
          </a>
          <Link to="/admin" className="text-xs text-zinc-600 hover:text-zinc-400">
            Acceso propietario
          </Link>
        </div>
      </footer>
    </div>
  )
}

function PageTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="pt-8">
      <div className="gold-rule" />
      <h1 className="font-poster mt-4 text-[clamp(56px,16vw,110px)] leading-[0.86]">{children}</h1>
      {sub && <p className="mt-3 max-w-md text-[17px] text-zinc-400">{sub}</p>}
    </div>
  )
}

function BookCta({ className = '' }: { className?: string }) {
  return (
    <Link to="/reservar" className={`btn-primary w-full py-4 text-[17px] ${className}`}>
      <CalendarDays className="h-5 w-5" /> Reservar cita
    </Link>
  )
}

function ServiceRow({ sv, first }: { sv: Service; first: boolean }) {
  const navigate = useNavigate()
  return (
    <a
      href={`#/reservar?servicio=${sv.id}`}
      onClick={(e) => {
        e.preventDefault()
        haptic()
        viewTransition(() => navigate(`/reservar?servicio=${sv.id}`))
      }}
      className={`pressable flex items-center gap-3.5 px-4 py-3 active:bg-white/5 ${first ? '' : 'border-t border-white/[0.07]'}`}
    >
      <span className="h-[52px] w-[52px] shrink-0 overflow-hidden rounded-[14px] bg-ink-700" style={{ viewTransitionName: `svc-${sv.id}` }}>
        {sv.image_url ? <img src={sv.image_url} alt={`${sv.name} en Juan Barber, Arganda del Rey`} loading="lazy" className="h-full w-full object-cover" /> : <Scissors className="m-3.5 h-6 w-6 text-zinc-500" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold text-white">{sv.name}</span>
        <span className="block text-[13px] text-zinc-500">{sv.duration_minutes} min</span>
      </span>
      <span className="text-[19px] font-bold tabular-nums text-gold-300">{euros(sv.price_cents)}</span>
      <ChevronRight className="h-5 w-5 text-zinc-600" />
    </a>
  )
}

function ServiceCard({ sv }: { sv: Service }) {
  const navigate = useNavigate()
  return (
    <a
      href={`#/reservar?servicio=${sv.id}`}
      onClick={(e) => {
        e.preventDefault()
        viewTransition(() => navigate(`/reservar?servicio=${sv.id}`))
      }}
      className="svc-card group block overflow-hidden rounded-[20px] bg-ink-800"
    >
      <span className="block aspect-[4/5] overflow-hidden bg-ink-700" style={{ viewTransitionName: `svc-${sv.id}` }}>
        {sv.image_url ? (
          <img src={sv.image_url} alt={`${sv.name} en Juan Barber, Arganda del Rey`} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <Scissors className="m-auto mt-[40%] h-10 w-10 text-zinc-600" />
        )}
      </span>
      <span className="flex items-end justify-between gap-3 p-4">
        <span className="min-w-0">
          <span className="block truncate text-[17px] font-semibold text-white">{sv.name}</span>
          <span className="block text-[13px] text-zinc-500">{sv.duration_minutes} min</span>
        </span>
        <span className="text-[22px] font-bold tabular-nums text-gold-300">{euros(sv.price_cents)}</span>
      </span>
      <span className="flex items-center justify-between border-t border-white/[0.07] px-4 py-3 text-[15px] font-semibold text-zinc-300 transition-colors group-hover:bg-accent group-hover:text-white">
        Reservar <ArrowRight className="h-4 w-4" />
      </span>
    </a>
  )
}

function nowHM(tz: string) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date())
}

export default function Home() {
  const { s, wa, tz, today } = useSite()
  const services = useAsync(loadServices, [])
  const hours = useAsync(loadHours, [])
  const reviews = useAsync(async () => {
    const { data, error } = await supabase.rpc('get_public_reviews')
    if (error) throw error
    return (data as { avg_rating: number | null; total: number; recent: { name: string; rating: number; comment: string; created_at: string }[] }[])[0]
  }, [])
  const heroRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = heroRef.current
    if (!el) return
    const on = () => el.style.setProperty('--hp', String(Math.min(1, window.scrollY / (el.offsetHeight * 0.6))))
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const first = services.data?.[0]
  const next = useAsync(async () => {
    if (!first) return null
    const od = await supabase.rpc('get_open_days', { p_from: today, p_to: addDays(today, 14) })
    if (od.error) throw od.error
    for (const d of (od.data as { day: string; is_open: boolean }[]).filter((x) => x.is_open).slice(0, 4)) {
      const { data, error } = await supabase.rpc('get_available_slots', { p_service_id: first.id, p_date: d.day })
      if (error) throw error
      if ((data as string[]).length) return { day: d.day, slots: (data as string[]).slice(0, 8) }
    }
    return null
  }, [first?.id, today])

  const heroLines = (s?.tagline || 'Tu barbero de confianza').split(/(?<=[.!?])\s+|\n/).filter(Boolean)
  const th = hours.data?.hours.find((h) => h.weekday === weekdayOf(today))
  const now = nowHM(tz)
  const inBreak = hours.data?.breaks.some((b) => b.weekday === weekdayOf(today) && now >= hhmm(b.start_time) && now < hhmm(b.end_time))
  const openNow = !!th?.is_open && now >= hhmm(th.open_time) && now < hhmm(th.close_time) && !inBreak
  const dayLabel = (d: string) => (d === today ? 'Hoy' : d === addDays(today, 1) ? 'Mañana' : `${DAY_SHORT[weekdayOf(d)]} ${+d.slice(8)}`)

  return (
    <>
      <section ref={heroRef} className="relative flex flex-col items-center overflow-hidden px-5 pb-10 pt-8 text-center">
        <img src={`${BASE}images/corte-diseno.jpg`} alt="Corte con diseño hecho en Juan Barber, barbero de Arganda del Rey" className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[50%_35%]" style={{ opacity: 'calc(0.55 + var(--hp, 0) * 0.45)', transform: 'scale(calc(1.08 - var(--hp, 0) * 0.08))' }} />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/70 via-black/55 to-black" style={{ opacity: 'calc(1 - var(--hp, 0) * 0.75)' }} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black to-transparent" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(227,176,69,0.38),transparent_60%)] mix-blend-screen" />
        <Logo3D className="relative w-[min(78vw,380px)] lg:w-[460px]" />
        <div className="gold-rule relative mt-7" />
        <h1 className="font-poster relative mt-4 text-[clamp(64px,19vw,150px)] leading-[0.86]">
          {heroLines.map((l, i) => (
            <span key={i} className={`hero-line ${i === heroLines.length - 1 ? 'text-accent' : i % 2 ? 'text-zinc-500' : 'text-white'}`} style={{ animationDelay: `${i * 110}ms` }}>
              {l}
            </span>
          ))}
        </h1>
        <p className="relative mt-4 flex items-center gap-1.5 text-sm font-semibold text-gold-300">
          <MapPin className="h-4 w-4" /> Barbero en Arganda del Rey
        </p>
        <p className="relative mt-2 max-w-sm text-[17px] text-zinc-400 lg:max-w-xl lg:text-[19px]">{s?.subtitle || 'Reserva en 30 segundos. Sin llamadas, sin colas.'}</p>
        <div className="relative mt-7 flex w-full flex-col items-center gap-4 lg:w-auto lg:flex-row">
        <Link to="/reservar" className="btn-primary w-full py-4 text-[17px] sm:w-auto sm:px-10">
          <CalendarDays className="h-5 w-5" /> Reservar cita
        </Link>
        <div className="flex w-full gap-4 sm:w-[24rem] lg:w-auto">
          {wa && (
            <a href={waLink(wa, 'Hola Juan, quería información para una cita.')} target="_blank" rel="noreferrer" className="btn-outline flex-1">
              <WhatsAppIcon className="h-5 w-5 text-emerald-400" /> WhatsApp
            </a>
          )}
          <Link to="/cuenta" className="btn-outline flex-1">
            <User className="h-5 w-5" /> Mi cuenta
          </Link>
        </div>
        </div>
        <a href={igUrl(s?.instagram)} target="_blank" rel="noreferrer" className="relative mt-5 flex items-center gap-2 text-[15px] font-semibold text-white">
          <span className="ig-grad flex h-8 w-8 items-center justify-center rounded-[10px]">
            <Instagram className="h-[18px] w-[18px]" />
          </span>
          Sígueme en Instagram
        </a>
      </section>


      <main className="mx-auto max-w-6xl px-5 pb-16">
        <section className="grid gap-4 pt-6 sm:grid-cols-2">
          <Link to="/horarios" className="card pressable flex items-center gap-4 p-4">
            <span className={`relative flex h-3 w-3 shrink-0 rounded-full ${openNow ? 'bg-emerald-400' : 'bg-zinc-600'}`}>{openNow && <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400" />}</span>
            <span className="flex-1">
              <span className="block text-[17px] font-semibold">{hours.loading ? 'Consultando horario' : openNow ? 'Abierto ahora' : 'Cerrado ahora'}</span>
              <span className="block text-sm text-zinc-400">{th?.is_open ? `Hoy de ${hhmm(th.open_time)} a ${hhmm(th.close_time)}` : hours.loading ? ' ' : 'Hoy cerrado'}</span>
            </span>
            <ChevronRight className="h-5 w-5 text-zinc-600" />
          </Link>
          {reviews.data && reviews.data.total > 0 && (
            <div className="card flex items-center gap-4 p-4">
              <Star className="h-7 w-7 fill-gold text-gold" />
              <span className="flex-1">
                <span className="block text-[17px] font-semibold">{Number(reviews.data.avg_rating).toFixed(1)} de 5</span>
                <span className="block text-sm text-zinc-400">{reviews.data.total} opiniones de clientes</span>
              </span>
            </div>
          )}
        </section>

        <div className="lg:grid lg:grid-cols-2 lg:gap-10">
        <section className="pt-14">
          <h2 className="section-title">Próximas horas libres</h2>
          {next.loading || services.loading ? (
            <div className="skeleton mt-5 h-[120px] rounded-[20px]" />
          ) : next.data && first ? (
            <div className="card mt-5 p-4">
              <p className="text-zinc-400">
                <span className="font-semibold text-white">{dayLabel(next.data.day)}</span> para {first.name.toLowerCase()}
              </p>
              <div className="mt-3 grid grid-cols-4 gap-2.5">
                {next.data.slots.map((t) => (
                  <Link key={t} to={`/reservar?servicio=${first.id}&fecha=${next.data!.day}&hora=${encodeURIComponent(t)}`} className="chip">
                    {fmtTime(t, tz)}
                  </Link>
                ))}
              </div>
              <Link to="/reservar" className="mt-4 inline-flex items-center gap-1 text-[15px] font-semibold text-accent">
                Otro servicio u otro día <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <p className="card mt-5 p-4 text-zinc-400">No quedan horas libres estos días. Mira más fechas en Reservar.</p>
          )}
        </section>

        <section className="pt-14">
          <h2 className="section-title">Así de fácil</h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            {[
              ['Elige tu corte', 'Taper, fade, barba o un combo.'],
              ['Elige tu hora', 'Ves las horas libres al momento.'],
              ['Ven a tu cita', 'Recibes la confirmación al instante.']
            ].map(([t, d], i) => (
              <li key={t} className="card flex items-center gap-4 p-4">
                <span className="font-poster text-[56px] leading-none text-accent">{i + 1}</span>
                <span>
                  <span className="block text-[17px] font-semibold">{t}</span>
                  <span className="block text-sm text-zinc-400">{d}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
        </div>

        <div className="lg:grid lg:grid-cols-5 lg:gap-10">
        <section className={`pt-14 ${reviews.data && reviews.data.total > 0 ? 'lg:col-span-3' : 'lg:col-span-5'}`}>
          <div className="flex items-end justify-between">
            <h2 className="section-title">
              Los más <span className="text-gold-grad">pedidos</span>
            </h2>
            <Link to="/servicios" className="mb-1 flex shrink-0 items-center whitespace-nowrap text-[15px] font-semibold text-accent">
              Ver todo <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          {services.loading ? <Spinner /> : <div className="mt-5 overflow-hidden rounded-[20px] bg-ink-800">{services.data?.slice(0, 3).map((sv, i) => <ServiceRow key={sv.id} sv={sv} first={!i} />)}</div>}
        </section>

        {reviews.data && reviews.data.total > 0 && (
          <section id="opiniones" className="scroll-mt-20 pt-14 lg:col-span-2">
            <div className="flex items-end justify-between">
              <h2 className="section-title">Opiniones</h2>
              <p className="flex items-center gap-1.5 text-lg font-semibold">
                <Star className="h-5 w-5 fill-gold text-gold" /> {Number(reviews.data.avg_rating).toFixed(1)}
                <span className="text-sm font-normal text-zinc-500">({reviews.data.total})</span>
              </p>
            </div>
            <div className="no-scrollbar -mx-5 mt-5 flex gap-3 overflow-x-auto px-5 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
              {reviews.data.recent.map((r, i) => (
                <figure key={i} className="card w-72 shrink-0 p-4 lg:w-auto">
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((k) => (
                      <Star key={k} className={`h-4 w-4 ${k <= r.rating ? 'fill-gold text-gold' : 'text-zinc-600'}`} />
                    ))}
                  </div>
                  <blockquote className="mt-2 line-clamp-4 text-sm text-zinc-300">“{r.comment}”</blockquote>
                  <figcaption className="mt-3 text-sm font-semibold">{r.name}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}
        </div>

        <div className="lg:grid lg:grid-cols-2 lg:gap-10">
        <section className="pt-14">
          <h2 className="section-title">Mira mis cortes</h2>
          <p className="mt-2 text-zinc-400">Subo los últimos cortes a Instagram.</p>
          <InstagramCard handle={s?.instagram} className="mt-5" />
        </section>

        <section className="pt-14">
          <h2 className="section-title">Tu cuenta</h2>
          <p className="mt-2 text-zinc-400">No hace falta para reservar, pero con ella lo tienes todo más a mano.</p>
          <div className="mt-5 overflow-hidden rounded-[20px] bg-ink-800">
            {(
              [
                [CalendarDays, 'Todas tus citas en un sitio'],
                [CalendarX2, 'Cancela tu cita sin tener que llamar'],
                [BellRing, 'Recordatorio por WhatsApp el día antes'],
                [Star, 'Valora tu corte después de la cita']
              ] as [typeof Star, string][]
            ).map(([Icon, t], i) => (
              <div key={t} className={`flex items-center gap-3.5 px-4 py-3.5 ${i ? 'border-t border-white/[0.07]' : ''}`}>
                <Icon className="h-5 w-5 text-accent" /> <span className="text-[16px]">{t}</span>
              </div>
            ))}
          </div>
          <Link to="/cuenta" className="btn-outline mt-4 w-full">
            <User className="h-5 w-5" /> Entrar o crear cuenta
          </Link>
        </section>
        </div>

        <section className="pt-14">
          <div className="flex flex-col items-center gap-6 rounded-[28px] border border-white/[0.06] bg-ink-800 px-6 py-10 text-center lg:flex-row lg:justify-between lg:gap-10 lg:px-14 lg:py-12 lg:text-left">
            <img src={`${BASE}images/barber-silueta.png`} alt="Barber" className="h-28 w-auto object-contain invert sm:h-36 lg:h-44" />
            <p className="font-poster text-[34px] leading-[0.95] lg:flex-1 lg:text-[56px]">
              Tú siéntate.
              <span className="block text-gold-grad">Del resto me encargo yo.</span>
            </p>
            <BookCta className="sm:w-auto sm:px-10" />
          </div>
        </section>

        <section className="pt-14 lg:grid lg:grid-cols-2 lg:gap-10">
          <div>
          <h2 className="section-title">Tu barbero en Arganda del Rey</h2>
          <p className="mt-3 max-w-2xl text-zinc-400">
            Juan Barber es barbero y peluquero de caballeros en Arganda del Rey (Madrid). Corte de pelo clásico, taper, fade y degradados, arreglo de barba, cejas y corte de niño, con cita online para que no esperes.
          </p>
          </div>
          <div className="mt-5 self-start overflow-hidden rounded-[20px] bg-ink-800 lg:mt-0">
            {FAQ.map(([q, a], i) => (
              <details key={q} className={`group px-4 ${i ? 'border-t border-white/[0.07]' : ''}`}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3.5 text-[16px] font-semibold">
                  {q} <ChevronRight className="h-5 w-5 shrink-0 text-zinc-500 transition-transform group-open:rotate-90" />
                </summary>
                <p className="pb-4 text-zinc-400">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-4 pt-6">
          <Link to="/horarios" className="card pressable p-4">
            <CalendarDays className="h-6 w-6 text-accent" />
            <span className="mt-3 block text-[17px] font-semibold">Horarios</span>
            <span className="block text-sm text-zinc-400">Días y horas de apertura</span>
          </Link>
          <Link to="/contacto" className="card pressable p-4">
            <MapPin className="h-6 w-6 text-accent" />
            <span className="mt-3 block text-[17px] font-semibold">Contacto</span>
            <span className="block text-sm text-zinc-400">Teléfono, WhatsApp y dirección</span>
          </Link>
        </section>
      </main>
    </>
  )
}

export function ServicesPage() {
  const [cat, setCat] = useState<Cat>('Todos')
  const services = useAsync(loadServices, [])
  const shown = (services.data ?? []).filter((sv) => cat === 'Todos' || catOf(sv.name) === cat)
  const catSwipe = useSwipe(
    () => setCat(CATS[Math.min(CATS.length - 1, CATS.indexOf(cat) + 1)]),
    () => setCat(CATS[Math.max(0, CATS.indexOf(cat) - 1)])
  )
  return (
    <main className="mx-auto min-h-[70vh] max-w-6xl px-5 pb-16" {...catSwipe}>
      <PageTitle sub="Toca un servicio para reservarlo.">
        Elige tu <span className="text-gold-grad">corte</span>
      </PageTitle>
      <div className="no-scrollbar -mx-5 mt-6 overflow-x-auto px-5">
        <Seg<Cat> className="min-w-[440px] md:max-w-xl" options={CATS.map((c) => [c, c] as [Cat, string])} value={cat} onChange={setCat} />
      </div>
      {services.loading ? (
        <Spinner />
      ) : (
        <>
        <div key={`g-${cat}`} className="page-in mt-6 hidden gap-5 md:grid md:grid-cols-3 lg:grid-cols-4">
          {shown.map((sv) => (
            <ServiceCard key={sv.id} sv={sv} />
          ))}
        </div>
        <div key={cat} className="page-in mt-4 overflow-hidden rounded-[20px] bg-ink-800 md:hidden">
          {shown.length === 0 && <p className="p-5 text-zinc-400">No hay servicios en esta categoría.</p>}
          {shown.map((sv, i) => (
            <ServiceRow key={sv.id} sv={sv} first={!i} />
          ))}
        </div>
        {shown.length === 0 && <p className="card mt-6 hidden p-5 text-zinc-400 md:block">No hay servicios en esta categoría.</p>}
        </>
      )}
      <BookCta className="mt-6 md:w-auto md:px-10" />
    </main>
  )
}

export function GalleryPage() {
  const gallery = useAsync(loadGallery, [])
  const galleryImgs = gallery.data ?? []
  return (
    <main className="mx-auto min-h-[70vh] max-w-6xl px-5 pb-16">
      <PageTitle>Últimos cortes</PageTitle>
      {gallery.loading && <Spinner />}
      {!gallery.loading && galleryImgs.length === 0 && <p className="card mt-6 p-5 text-zinc-400">Pronto subiré fotos de los últimos cortes.</p>}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {galleryImgs.map((g) => (
          <figure key={g.id} className="img-zoom aspect-square overflow-hidden rounded-2xl bg-ink-800">
            <img src={g.image_url} alt={g.caption || 'Trabajo de Juan Barber'} loading="lazy" className="h-full w-full object-cover" />
          </figure>
        ))}
      </div>
      <InstagramCard className="mt-6" />
      <BookCta className="mt-6" />
    </main>
  )
}

export function HoursPage() {
  const { today } = useSite()
  const hours = useAsync(loadHours, [])
  const orderedHours = hours.data ? ([1, 2, 3, 4, 5, 6, 0].map((d) => hours.data!.hours.find((h) => h.weekday === d)).filter(Boolean) as BusinessHour[]) : []
  return (
    <main className="mx-auto min-h-[70vh] max-w-2xl px-5 pb-16">
      <PageTitle sub="Si necesitas otra hora, escríbeme por WhatsApp.">Horario</PageTitle>
          <div className="pt-8">
                        <div className="card mt-5 divide-y divide-white/[0.06]">
              {hours.loading && <Spinner />}
              {orderedHours.map((h) => {
                const br = hours.data!.breaks.filter((b) => b.weekday === h.weekday)
                const isToday = weekdayOf(today) === h.weekday
                return (
                  <div key={h.weekday} className="flex items-center justify-between px-4 py-3.5">
                    <span className={`font-medium ${isToday ? 'text-accent' : ''}`}>
                      {WEEKDAY_NAMES[h.weekday]}
                      {isToday && <span className="ml-2 text-xs text-accent">Hoy</span>}
                    </span>
                    {h.is_open ? (
                      <span className="text-right tabular-nums text-zinc-300">
                        {hhmm(h.open_time)} – {hhmm(h.close_time)}
                        {br.map((b) => (
                          <span key={b.id} className="block text-xs text-zinc-500">
                            Cerrado {hhmm(b.start_time)}–{hhmm(b.end_time)}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="text-zinc-500">Cerrado</span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

      <BookCta className="mt-6" />
    </main>
  )
}

export function ContactPage() {
  const { s, wa } = useSite()
  return (
    <main className="mx-auto min-h-[70vh] max-w-2xl px-5 pb-16">
      <PageTitle sub="Escríbeme por WhatsApp y te respondo lo antes posible.">Contacto</PageTitle>
          <div className="pt-8">
                        <div className="card mt-5 divide-y divide-white/[0.06]">
              {s?.address && (
                <a href={s.maps_url || `https://maps.google.com/?q=${encodeURIComponent(s.address)}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-3.5">
                  <MapPin className="h-5 w-5 text-zinc-400" strokeWidth={1.8} /> <span className="flex-1">{s.address}</span> <ChevronRight className="h-4 w-4 text-zinc-600" />
                </a>
              )}
              {s?.phone && (
                <a href={`tel:${s.phone}`} className="flex items-center gap-3 px-4 py-3.5">
                  <Phone className="h-5 w-5 text-zinc-400" strokeWidth={1.8} /> <span className="flex-1">{s.phone}</span> <ChevronRight className="h-4 w-4 text-zinc-600" />
                </a>
              )}
              {wa && (
                <a href={waLink(wa)} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-3.5">
                  <WhatsAppIcon className="h-5 w-5 text-emerald-400" /> <span className="flex-1">WhatsApp</span> <ChevronRight className="h-4 w-4 text-zinc-600" />
                </a>
              )}
              {!s?.address && !s?.phone && !wa && <p className="px-4 py-3.5 text-sm text-zinc-500">De momento, escríbeme por Instagram.</p>}
            </div>
          </div>
      <InstagramCard handle={s?.instagram} className="mt-4" />
      <BookCta className="mt-6" />
    </main>
  )
}
