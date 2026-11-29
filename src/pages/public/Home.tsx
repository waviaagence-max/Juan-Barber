import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Crown, Hash, Radio, Ticket, ChevronLeft, ChevronRight, Instagram, MapPin, Menu, Phone, Scissors, Star, User, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, usePublicSettings, unwrap } from '../../hooks/useData'
import { Logo, Seg, Spinner, WhatsAppIcon } from '../../components/ui'
import { useSwipe, viewTransition } from '../../lib/gestures'
import { haptic } from '../../lib/haptics'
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

const PRIZES = ['Teñido completo platinado + corte', 'Mechas platinadas con corte', 'Tratamiento facial deluxe', '4 cortes gratis en enero', '2 cortes gratis en enero', '1 corte gratis en enero']

const DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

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
  const heroLines = (s?.tagline || 'Entras normal. Sales de cine.').split(/(?<=[.!?])\s+|\n/).filter(Boolean)
  const shown = (services.data ?? []).filter((sv) => cat === 'Todos' || catOf(sv.name) === cat)
  const catSwipe = useSwipe(
    () => setCat(CATS[Math.min(CATS.length - 1, CATS.indexOf(cat) + 1)]),
    () => setCat(CATS[Math.max(0, CATS.indexOf(cat) - 1)])
  )

  const nav: [string, string][] = [['Servicios', '#servicios'], ['Reservar', '#reservar'], ['Rifa', '#rifa'], ...(galleryImgs.length ? ([['Galería', '#galeria']] as [string, string][]) : []), ['Horarios', '#horarios'], ['Contacto', '#contacto']]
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
      <header className="pt-safe sticky top-0 z-40 border-b border-white/[0.06] bg-black/60 backdrop-blur-2xl backdrop-saturate-150">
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
              Coger mi hora
            </Link>
          </nav>
          <div className="flex items-center gap-1 md:hidden">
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

      <button onClick={() => scrollTo('#rifa')} className="ticker block w-full py-2 text-left" aria-label="Ver la rifa de Juan Barber">
        <span className="ticker-track font-poster text-[19px] leading-none">
          {[0, 1].map((k) => (
            <span key={k} aria-hidden={k === 1}>
              {['Rifa Juan Barber', '1 boleto 10€', 'Solo 100 boletos, del 00 al 99', '6 premios', 'Sorteo en directo por TikTok', 'Cuida tu estilo, juega y gana'].map((t) => (
                <span key={t} className="flex items-center gap-[18px]">
                  {t} <Crown className="h-4 w-4" />
                </span>
              ))}
            </span>
          ))}
        </span>
      </button>

      <section className="relative mx-auto flex max-w-5xl flex-col items-center overflow-hidden px-5 pb-6 pt-8 text-center">
        <div className="pointer-events-none absolute left-1/2 top-4 h-80 w-80 -translate-x-1/2 rounded-full bg-accent/20 blur-[110px]" />
        <Logo3D className="relative w-[min(78vw,380px)]" />
        <div className="gold-rule relative mt-7" />
        <h1 className="font-poster relative mt-4 text-[clamp(64px,19vw,150px)] leading-[0.86]">
          {heroLines.map((l, i) => (
            <span key={i} className={`hero-line ${i === heroLines.length - 1 ? 'text-accent' : i % 2 ? 'text-zinc-500' : 'text-white'}`} style={{ animationDelay: `${i * 110}ms` }}>
              {l}
            </span>
          ))}
        </h1>
        <p className="relative mt-4 max-w-sm text-[17px] text-zinc-400">{s?.subtitle || 'Reserva en 30 segundos. Sin llamadas, sin colas.'}</p>
        <button onClick={() => scrollTo('#reservar')} className="btn-primary relative mt-6 w-full py-4 text-[17px] sm:w-auto sm:px-10">
          Coger mi hora
        </button>
        <div className="relative mt-2.5 flex w-full gap-2.5 sm:max-w-sm">
          {wa && (
            <a href={waLink(wa, 'Hola Juan, quería información para una cita.')} target="_blank" rel="noreferrer" className="btn-outline flex-1">
              <WhatsAppIcon className="h-5 w-5 text-emerald-400" /> WhatsApp
            </a>
          )}
          <Link to="/cuenta" className="btn-outline flex-1">
            <User className="h-5 w-5" /> Mi cuenta
          </Link>
        </div>
      </section>

      <main className="mx-auto max-w-5xl px-5">

        <section id="servicios" className="scroll-mt-20 pt-16" {...catSwipe}>
          <h2 className="section-title">
            Elige tu <span className="text-gold-grad">corte</span>
          </h2>
          <p className="mt-2 text-zinc-400">Toca uno y te llevo directo a reservarlo.</p>
          <div className="no-scrollbar -mx-5 mt-5 overflow-x-auto px-5">
            <Seg<Cat> className="min-w-[440px]" options={CATS.map((c) => [c, c] as [Cat, string])} value={cat} onChange={setCat} />
          </div>
          {services.loading ? (
            <div className="mt-4 space-y-px overflow-hidden rounded-[20px]">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-[76px]" />
              ))}
            </div>
          ) : (
            <div key={cat} className="page-in mt-4 overflow-hidden rounded-[20px] bg-ink-800 sm:columns-1">
              {shown.length === 0 && <p className="p-5 text-zinc-400">Aquí todavía no hay nada.</p>}
              {shown.map((sv, i) => (
                <a
                  key={sv.id}
                  href={`#/reservar?servicio=${sv.id}`}
                  onClick={(e) => {
                    e.preventDefault()
                    haptic()
                    viewTransition(() => navigate(`/reservar?servicio=${sv.id}`))
                  }}
                  className={`pressable flex items-center gap-3.5 px-4 py-3 active:bg-white/5 ${i ? 'border-t border-white/[0.07]' : ''}`}
                >
                  <span className="h-[52px] w-[52px] shrink-0 overflow-hidden rounded-[14px] bg-ink-700" style={{ viewTransitionName: `svc-${sv.id}` }}>
                    {sv.image_url ? <img src={sv.image_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Scissors className="m-3.5 h-6 w-6 text-zinc-500" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px] font-semibold text-white">{sv.name}</span>
                    <span className="block text-[13px] text-zinc-500">{sv.duration_minutes} min</span>
                  </span>
                  <span className="text-[19px] font-bold tabular-nums text-gold-300">{euros(sv.price_cents)}</span>
                  <ChevronRight className="h-5 w-5 text-zinc-600" />
                </a>
              ))}
            </div>
          )}
        </section>

        <section id="reservar" className="scroll-mt-20 pt-16">
          <h2 className="section-title">Tu silla te espera</h2>
          <p className="mt-1 text-zinc-400">Servicio, día y hora. Tres toques y listo.</p>

          <div className="no-scrollbar -mx-5 mt-5 flex gap-2 overflow-x-auto px-5">
            {services.data?.map((sv) => (
              <button
                key={sv.id}
                onClick={() => {
                  setServiceId(sv.id)
                  setSlot(null)
                }}
                className={`shrink-0 pressable rounded-2xl border px-4 py-2.5 text-left ${sv.id === serviceId ? 'border-accent bg-accent/15' : 'border-white/[0.06] bg-ink-800'}`}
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
            Reservar esta hora
          </button>
        </section>

        <section id="rifa" className="scroll-mt-28 pt-16">
          <div className="relative overflow-hidden rounded-[28px] border border-gold/40 bg-gradient-to-b from-[#1b1508] to-ink-800 p-5">
            <div className="pointer-events-none absolute -top-20 left-1/2 h-56 w-72 -translate-x-1/2 rounded-full bg-gold/25 blur-[80px]" />
            <p className="relative flex items-center gap-2 text-sm font-semibold text-gold-300">
              <Crown className="h-4 w-4" /> Participa y gana
            </p>
            <h2 className="font-poster relative mt-1 text-[84px] leading-[0.85] text-gold-grad">Rifa</h2>
            <p className="font-poster relative text-[30px] leading-none text-white">Cuida tu estilo, juega y gana</p>

            <div className="relative mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-black/50 p-4">
                <Ticket className="h-6 w-6 text-gold" />
                <p className="font-poster mt-2 text-[44px] leading-none text-gold-300">10€</p>
                <p className="text-sm text-zinc-400">cada boleto</p>
              </div>
              <div className="rounded-2xl bg-black/50 p-4">
                <Hash className="h-6 w-6 text-gold" />
                <p className="font-poster mt-2 text-[44px] leading-none text-white">00–99</p>
                <p className="text-sm text-zinc-400">solo 100 boletos</p>
              </div>
            </div>

            <ol className="relative mt-4 overflow-hidden rounded-2xl bg-black/50">
              {PRIZES.map((p, i) => (
                <li key={p} className={`flex items-center gap-3.5 px-4 py-3 ${i ? 'border-t border-white/[0.07]' : ''}`}>
                  <span className={`font-poster flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[22px] ${i < 3 ? 'bg-gradient-to-b from-gold-300 to-gold-600 text-black' : 'bg-ink-700 text-gold-300'}`}>{i + 1}º</span>
                  <span className="text-[16px] font-semibold text-white">{p}</span>
                </li>
              ))}
            </ol>

            <p className="relative mt-4 flex items-start gap-2.5 text-[15px] text-zinc-300">
              <Radio className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
              El sorteo se hace en directo por TikTok: los boletos se sacan delante de todos.
            </p>
            {wa && (
              <a href={waLink(wa, 'Hola Juan, quiero un boleto para la rifa. Mi número: ')} target="_blank" rel="noreferrer" className="btn-primary relative mt-4 w-full py-4 text-[17px]">
                <Ticket className="h-5 w-5" /> Pedir mi boleto
              </a>
            )}
            <p className="relative mt-3 text-center text-sm text-zinc-500">Dime por WhatsApp el número que quieres y te digo si está libre. ¡Suerte a todos!</p>
          </div>
        </section>

        {reviews.data && reviews.data.total > 0 && (
          <section id="opiniones" className="scroll-mt-20 pt-16">
            <div className="flex items-end justify-between">
              <h2 className="section-title">Lo dicen ellos</h2>
              <p className="flex items-center gap-1.5 text-lg font-semibold">
                <Star className="h-5 w-5 fill-gold text-gold" /> {Number(reviews.data.avg_rating).toFixed(1)}
                <span className="text-sm font-normal text-zinc-500">({reviews.data.total})</span>
              </p>
            </div>
            <div className="no-scrollbar -mx-5 mt-5 flex gap-3 overflow-x-auto px-5">
              {reviews.data.recent.map((r, i) => (
                <figure key={i} className="card w-72 shrink-0 p-4">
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

        {galleryImgs.length > 0 && (
          <section id="galeria" className="scroll-mt-20 pt-16">
            <h2 className="section-title">Recién salidos</h2>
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
            <p className="font-poster text-[34px] leading-[0.95]">
              Tú siéntate.
              <span className="block text-gold-grad">Del resto me encargo yo.</span>
            </p>
            <button onClick={() => scrollTo('#reservar')} className="btn-primary px-8">
              Coger mi hora
            </button>
          </div>
        </section>

        <section className="grid gap-8 pb-16 pt-16 md:grid-cols-2">
          <div id="horarios" className="scroll-mt-20">
            <h2 className="section-title">Cuándo pillarme</h2>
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
            <h2 className="section-title">Dónde estoy</h2>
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
