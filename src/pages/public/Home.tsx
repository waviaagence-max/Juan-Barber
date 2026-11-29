import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Clock, Gem, Instagram, MapPin, Menu, Phone, Scissors, Star, User, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, usePublicSettings, unwrap } from '../../hooks/useData'
import { Logo, Spinner, WhatsAppIcon } from '../../components/ui'
import Logo3D from '../../components/Logo3D'
import { DEFAULT_TZ, WEEKDAY_NAMES, addDays, euros, fmtTime, hhmm, todayKey, waLink, weekdayOf } from '../../lib/format'
import type { BusinessBreak, BusinessHour, GalleryImage, Service } from '../../lib/types'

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

function BeardIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 9.5V8a6 6 0 0 1 12 0v1.5" />
      <path d="M6 9.5c0 1 .2 2 .6 3M18 9.5c0 1-.2 2-.6 3" />
      <path d="M6.6 12.5C7 17 9.5 21 12 21s5-4 5.4-8.5" />
      <path d="M9 14.5c1-.7 2-.9 3-.3 1-.6 2-.4 3 .3" />
      <path d="M10.5 17.5h3" />
    </svg>
  )
}

export default function Home() {
  const navigate = useNavigate()
  const [menu, setMenu] = useState(false)
  const [cat, setCat] = useState<Cat>('Todos')
  const settings = usePublicSettings()
  const tz = settings.data?.timezone ?? DEFAULT_TZ
  const today = todayKey(tz)

  const services = useAsync(async () => unwrap(await supabase.from('services').select('*').eq('active', true).order('sort_order')) as Service[], [])
  const hours = useAsync(async () => {
    const [h, b] = await Promise.all([
      supabase.from('business_hours').select('*').order('weekday'),
      supabase.from('business_breaks').select('*').order('start_time')
    ])
    return { hours: unwrap(h) as BusinessHour[], breaks: unwrap(b) as BusinessBreak[] }
  }, [])
  const reviews = useAsync(async () => {
    const { data, error } = await supabase.rpc('get_public_reviews')
    if (error) throw error
    return (data as { avg_rating: number | null; total: number; recent: { name: string; rating: number; comment: string; created_at: string }[] }[])[0]
  }, [])
  const gallery = useAsync(async () => unwrap(await supabase.from('gallery_images').select('*').order('sort_order').order('created_at', { ascending: false })) as GalleryImage[], [])
  const openDays = useAsync(async () => {
    const { data, error } = await supabase.rpc('get_open_days', { p_from: today, p_to: addDays(today, 30) })
    if (error) throw error
    return (data as { day: string; is_open: boolean }[]).filter((d) => d.is_open).map((d) => d.day)
  }, [today])

  const [serviceId, setServiceId] = useState<string | null>(null)
  const [dayIdx, setDayIdx] = useState(0)
  const [day, setDay] = useState<string | null>(null)
  const [slot, setSlot] = useState<string | null>(null)

  useEffect(() => {
    if (!serviceId && services.data?.length) setServiceId(services.data[0].id)
  }, [services.data, serviceId])
  useEffect(() => {
    if (!day && openDays.data?.length) setDay(openDays.data[0])
  }, [openDays.data, day])

  const slots = useAsync(async () => {
    if (!serviceId || !day) return [] as string[]
    const { data, error } = await supabase.rpc('get_available_slots', { p_service_id: serviceId, p_date: day })
    if (error) throw error
    return data as string[]
  }, [serviceId, day])

  const visibleDays = useMemo(() => (openDays.data ?? []).slice(dayIdx, dayIdx + 5), [openDays.data, dayIdx])

  const s = settings.data
  const wa = s?.whatsapp || s?.phone
  const orderedHours = hours.data ? ([1, 2, 3, 4, 5, 6, 0].map((d) => hours.data!.hours.find((h) => h.weekday === d)).filter(Boolean) as BusinessHour[]) : []
  const galleryImgs = gallery.data ?? []

  const nav: [string, string][] = [['Servicios', '#servicios'], ['Reservar', '#reservar'], ...(galleryImgs.length ? ([['Galería', '#galeria']] as [string, string][]) : []), ['Horarios', '#horarios'], ['Contacto', '#contacto']]
  const scrollTo = (id: string) => {
    setMenu(false)
    document.querySelector(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  const confirm = () => {
    if (!serviceId || !day || !slot) return
    navigate(`/reservar?servicio=${serviceId}&fecha=${day}&hora=${encodeURIComponent(slot)}`)
  }

  return (
    <div className="min-h-screen bg-ink text-bone">
      <header className="pt-safe sticky top-0 z-40 border-b border-white/[0.06] bg-ink/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <Link to="/" aria-label="Juan Barber">
            <Logo size="sm" />
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            {nav.map(([l, h]) => (
              <button key={h} onClick={() => scrollTo(h)} className="text-sm font-medium text-zinc-400 transition hover:text-white">
                {l}
              </button>
            ))}
            <Link to="/cuenta" className="flex items-center gap-1.5 text-sm font-medium text-zinc-300 hover:text-white">
              <User className="h-4 w-4" /> Mi cuenta
            </Link>
            <Link to="/reservar" className="btn-primary py-2.5 text-sm">
              Reservar cita
            </Link>
          </nav>
          <div className="flex items-center gap-1 md:hidden">
            <Link to="/cuenta" className="p-2" aria-label="Mi cuenta">
              <User className="h-6 w-6" strokeWidth={1.8} />
            </Link>
            <button className="p-2" onClick={() => setMenu(true)} aria-label="Abrir menú">
              <Menu className="h-7 w-7" strokeWidth={1.8} />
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
              <button key={h} onClick={() => scrollTo(h)} className="flex items-center justify-between border-b border-white/[0.06] py-4 text-left text-lg font-semibold">
                {l} <ChevronRight className="h-5 w-5 text-zinc-500" />
              </button>
            ))}
            <Link to="/cuenta" className="flex items-center justify-between border-b border-white/[0.06] py-4 text-left text-lg font-semibold" onClick={() => setMenu(false)}>
              Mi cuenta <ChevronRight className="h-5 w-5 text-zinc-500" />
            </Link>
            <Link to="/reservar" className="btn-primary mt-6 py-3.5" onClick={() => setMenu(false)}>
              Reservar cita <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>
      )}

      <section className="relative overflow-hidden">
        <img src={`${import.meta.env.BASE_URL}images/corte-diseno.jpg`} alt="" className="absolute inset-0 h-full w-full scale-105 object-cover object-[55%_30%] opacity-45 blur-[2px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/70 via-ink/80 to-ink" />
        <div className="pointer-events-none absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 rounded-full bg-accent/20 blur-[90px]" />
        <div className="relative mx-auto flex min-h-[calc(100svh-64px)] max-w-5xl flex-col items-center justify-center px-5 pb-14 pt-8 text-center">
          <Logo3D className="w-[min(86vw,460px)]" />
          <h1 className="page-in mt-8 max-w-2xl text-[2.3rem] font-extrabold uppercase leading-[1.05] tracking-tight text-white sm:text-6xl">
            {s?.tagline || 'Tu barbería de confianza'}
          </h1>
          <p className="page-in mt-3 max-w-md text-lg text-zinc-300">{s?.subtitle || 'Cortes modernos, con el mejor acabado.'}</p>
          <div className="page-in mt-7 flex flex-wrap justify-center gap-3">
            <button onClick={() => scrollTo('#reservar')} className="btn-primary px-7 py-3.5 text-base">
              Reservar cita <ArrowRight className="h-5 w-5" />
            </button>
            {wa && (
              <a href={waLink(wa, 'Hola Juan, quería información para una cita.')} target="_blank" rel="noreferrer" className="btn-outline px-6 py-3.5 text-base">
                <WhatsAppIcon className="h-5 w-5 text-emerald-400" /> WhatsApp
              </a>
            )}
          </div>
          <button onClick={() => scrollTo('#reservar')} className="mt-10 flex flex-col items-center gap-1 text-xs uppercase tracking-[0.2em] text-zinc-400" aria-label="Bajar">
            Desliza
            <ChevronDown className="h-5 w-5 animate-bounce text-accent" />
          </button>
        </div>
      </section>

      <main className="mx-auto max-w-5xl px-5">
        <section className="card grid grid-cols-4 gap-1 px-2 py-5">
          {[
            { icon: <Scissors className="h-7 w-7" strokeWidth={1.6} />, t: 'Cortes clásicos y modernos' },
            { icon: <BeardIcon />, t: 'Arreglo de barba' },
            { icon: <Gem className="h-7 w-7" strokeWidth={1.6} />, t: 'Calidad garantizada' },
            { icon: <Clock className="h-7 w-7" strokeWidth={1.6} />, t: 'Atención personalizada' }
          ].map((f) => (
            <div key={f.t} className="flex flex-col items-center gap-2 text-center">
              <span className="text-bone">{f.icon}</span>
              <span className="text-[12px] leading-tight text-zinc-300 sm:text-sm">{f.t}</span>
            </div>
          ))}
        </section>

        <section id="reservar" className="scroll-mt-20 pt-12">
          <h2 className="section-title">Reserva tu cita</h2>
          <p className="mt-1 text-zinc-400">Elige el servicio, el día y la hora que mejor se adapte a ti.</p>

          <div className="no-scrollbar -mx-5 mt-5 flex gap-2 overflow-x-auto px-5">
            {services.data?.map((sv) => (
              <button
                key={sv.id}
                onClick={() => {
                  setServiceId(sv.id)
                  setSlot(null)
                }}
                className={`shrink-0 rounded-xl border px-4 py-2.5 text-left transition ${sv.id === serviceId ? 'border-accent bg-accent/10' : 'border-white/[0.06] bg-ink-800'}`}
              >
                <span className="block text-sm font-semibold">{sv.name}</span>
                <span className="block text-xs text-zinc-400">
                  {euros(sv.price_cents)} · {sv.duration_minutes} min
                </span>
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-stretch gap-2">
            {dayIdx > 0 && (
              <button onClick={() => setDayIdx(Math.max(0, dayIdx - 5))} className="chip flex items-center px-2" aria-label="Días anteriores">
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            <div className="grid flex-1 grid-cols-5 gap-2">
              {visibleDays.map((d) => (
                <button
                  key={d}
                  onClick={() => {
                    setDay(d)
                    setSlot(null)
                  }}
                  className={`chip py-2 ${d === day ? 'chip-active' : ''}`}
                >
                  <span className="block text-xs opacity-80">{DAY_SHORT[weekdayOf(d)]}</span>
                  <span className="block text-xl font-bold">{Number(d.slice(8))}</span>
                </button>
              ))}
            </div>
            {(openDays.data?.length ?? 0) > dayIdx + 5 && (
              <button onClick={() => setDayIdx(dayIdx + 5)} className="chip flex items-center px-2" aria-label="Más días">
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          <div className="mt-3 min-h-[52px]">
            {slots.loading ? (
              <Spinner />
            ) : slots.data && slots.data.length > 0 ? (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {slots.data.slice(0, 12).map((t) => (
                  <button key={t} onClick={() => setSlot(t)} className={`chip ${slot === t ? 'chip-active' : ''}`}>
                    {fmtTime(t, tz)}
                  </button>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-ink-800 px-4 py-3 text-sm text-zinc-400">No quedan horas libres este día.</p>
            )}
            {slots.data && slots.data.length > 12 && (
              <Link to={`/reservar?servicio=${serviceId}&fecha=${day}`} className="mt-2 inline-block text-sm font-medium text-accent">
                Ver todas las horas →
              </Link>
            )}
          </div>

          <button onClick={confirm} disabled={!slot} className="btn-primary mt-4 w-full py-3.5 text-base">
            Confirmar reserva <ArrowRight className="h-5 w-5" />
          </button>
        </section>

        <section id="servicios" className="scroll-mt-20 pt-16">
          <h2 className="section-title">Servicios y precios</h2>
          <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5">
            {CATS.map((c) => (
              <button key={c} onClick={() => setCat(c)} className={`chip shrink-0 px-4 py-2 text-sm ${cat === c ? 'chip-active' : ''}`}>
                {c}
              </button>
            ))}
          </div>
          {services.loading ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-[104px] rounded-2xl" />
              ))}
            </div>
          ) : (
            <div key={cat} className="mt-4 grid gap-3 sm:grid-cols-2">
              {services.data?.filter((sv) => cat === 'Todos' || catOf(sv.name) === cat).map((sv) => (
                <Link key={sv.id} to={`/reservar?servicio=${sv.id}`} className="card img-zoom flex items-center gap-4 p-3">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-ink-700">
                    {sv.image_url ? <img src={sv.image_url} alt={sv.name} loading="lazy" className="h-full w-full object-cover" /> : <Scissors className="m-6 h-8 w-8 text-zinc-500" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-white">{sv.name}</h3>
                      <span className="shrink-0 font-semibold text-white">{euros(sv.price_cents)}</span>
                    </div>
                    {sv.description && <p className="mt-0.5 line-clamp-2 text-sm text-zinc-400">{sv.description}</p>}
                    <p className="mt-1.5 flex items-center gap-1 text-xs text-zinc-500">
                      <Clock className="h-3.5 w-3.5" /> {sv.duration_minutes} min
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {reviews.data && reviews.data.total > 0 && (
          <section id="opiniones" className="scroll-mt-20 pt-16">
            <div className="flex items-end justify-between">
              <h2 className="section-title">Opiniones</h2>
              <p className="flex items-center gap-1.5 text-lg font-semibold">
                <Star className="h-5 w-5 fill-accent text-accent" /> {Number(reviews.data.avg_rating).toFixed(1)}
                <span className="text-sm font-normal text-zinc-500">({reviews.data.total})</span>
              </p>
            </div>
            <div className="no-scrollbar -mx-5 mt-5 flex gap-3 overflow-x-auto px-5">
              {reviews.data.recent.map((r, i) => (
                <figure key={i} className="card w-72 shrink-0 p-4">
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((k) => (
                      <Star key={k} className={`h-4 w-4 ${k <= r.rating ? 'fill-accent text-accent' : 'text-zinc-600'}`} />
                    ))}
                  </div>
                  <blockquote className="mt-2 line-clamp-4 text-sm text-zinc-300">“{r.comment}”</blockquote>
                  <figcaption className="mt-3 text-sm font-semibold">{r.name}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {galleryImgs.length > 0 && (
          <section id="galeria" className="scroll-mt-20 pt-16">
            <h2 className="section-title">Galería</h2>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {galleryImgs.slice(0, 9).map((g) => (
                <figure key={g.id} className="aspect-square overflow-hidden rounded-xl bg-ink-800">
                  <img src={g.image_url} alt={g.caption || 'Trabajo de Juan Barber'} loading="lazy" className="h-full w-full object-cover" />
                </figure>
              ))}
            </div>
          </section>
        )}

        <section className="pt-16">
          <div className="flex flex-col items-center gap-5 rounded-3xl border border-white/[0.06] bg-ink-800 px-6 py-10 text-center">
            <img src={`${import.meta.env.BASE_URL}images/barber-silueta.png`} alt="Barber" loading="lazy" className="h-28 w-auto object-contain invert sm:h-36" />
            <p className="max-w-sm text-zinc-300">Cada corte, con calma y al detalle. Reserva tu hora y olvídate de esperar.</p>
            <button onClick={() => scrollTo('#reservar')} className="btn-primary px-6 py-3">
              Reservar cita <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </section>

        <section className="grid gap-8 pb-16 pt-16 md:grid-cols-2">
          <div id="horarios" className="scroll-mt-20">
            <h2 className="section-title">Horarios</h2>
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

          <div id="contacto" className="scroll-mt-20">
            <h2 className="section-title">Contacto</h2>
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
              {s?.instagram && (
                <a href={`https://instagram.com/${s.instagram.replace(/^@/, '')}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-3.5">
                  <Instagram className="h-5 w-5 text-zinc-400" strokeWidth={1.8} /> <span className="flex-1">@{s.instagram.replace(/^@/, '')}</span> <ChevronRight className="h-4 w-4 text-zinc-600" />
                </a>
              )}
              {!s?.address && !s?.phone && !wa && !s?.instagram && <p className="px-4 py-3.5 text-sm text-zinc-500">Pronto publicaremos nuestros datos de contacto.</p>}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.06] py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-5 text-center md:flex-row md:justify-between">
          <Logo size="sm" />
          <p className="text-sm text-zinc-500">© {new Date().getFullYear()} Juan Barber</p>
          <Link to="/admin" className="text-xs text-zinc-600 hover:text-zinc-400">
            Acceso propietario
          </Link>
        </div>
      </footer>

    </div>
  )
}
