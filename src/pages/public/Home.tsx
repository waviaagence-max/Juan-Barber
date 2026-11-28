import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarCheck, CalendarDays, Clock, Instagram, MapPin, Menu, Phone, Scissors, ShieldCheck, Sparkles, Star, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, usePublicSettings, unwrap } from '../../hooks/useData'
import { Logo, LogoMark, Spinner, WhatsAppIcon } from '../../components/ui'
import { WEEKDAY_NAMES, euros, hhmm, waLink } from '../../lib/format'
import type { BusinessBreak, BusinessHour, GalleryImage, Service } from '../../lib/types'

const base = import.meta.env.BASE_URL
const POSTER = `${base}images/cartel.jpg`

function SectionHead({ kicker, title, center = true }: { kicker: string; title: string; center?: boolean }) {
  return (
    <div className={center ? 'text-center' : ''}>
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold">{kicker}</p>
      <h2 className="mt-2 font-display text-5xl tracking-wide text-white sm:text-6xl">{title}</h2>
      <div className={`mt-3 flex h-1 w-20 overflow-hidden rounded-full ${center ? 'mx-auto' : ''}`}>
        <span className="flex-1 bg-barber-red" />
        <span className="flex-1 bg-white" />
        <span className="flex-1 bg-barber-blue" />
      </div>
    </div>
  )
}

export default function Home() {
  const [menu, setMenu] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const settings = usePublicSettings()
  const services = useAsync(async () => unwrap(await supabase.from('services').select('*').eq('active', true).order('sort_order')) as Service[], [])
  const hours = useAsync(async () => {
    const [h, b] = await Promise.all([
      supabase.from('business_hours').select('*').order('weekday'),
      supabase.from('business_breaks').select('*').order('start_time')
    ])
    return { hours: unwrap(h) as BusinessHour[], breaks: unwrap(b) as BusinessBreak[] }
  }, [])
  const gallery = useAsync(
    async () => unwrap(await supabase.from('gallery_images').select('*').order('sort_order').order('created_at', { ascending: false })) as GalleryImage[],
    []
  )

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const s = settings.data
  const hero = s?.hero_image_url || null
  const wa = s?.whatsapp || s?.phone
  const tagline = s?.tagline || 'Tu barbería de confianza'
  const words = tagline.split(' ')
  const lastWord = words.pop()
  const orderedHours = hours.data ? ([1, 2, 3, 4, 5, 6, 0].map((d) => hours.data!.hours.find((h) => h.weekday === d)).filter(Boolean) as BusinessHour[]) : []
  const openDays = orderedHours.filter((h) => h.is_open)
  const minPrice = services.data?.length ? Math.min(...services.data.map((x) => x.price_cents)) : null
  const galleryImgs = (gallery.data ?? []).map((g) => ({ src: g.image_url, alt: g.caption || 'Trabajo de Juan Barber' }))

  const nav = [['Servicios', '#servicios'], ...(galleryImgs.length ? [['Galería', '#galeria']] : []), ['Horarios', '#horarios'], ['Contacto', '#contacto']]
  const scrollTo = (id: string) => {
    setMenu(false)
    document.querySelector(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen bg-ink text-bone">
      <header className={`pt-safe fixed inset-x-0 top-0 z-40 transition-all duration-300 ${scrolled ? 'border-b border-white/5 bg-ink/85 backdrop-blur-xl' : 'bg-transparent'}`}>
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <Link to="/" aria-label="Juan Barber">
            <Logo size="sm" />
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            {nav.map(([l, h]) => (
              <button key={h} onClick={() => scrollTo(h)} className="text-sm font-semibold text-zinc-300 transition hover:text-gold">
                {l}
              </button>
            ))}
            <Link to="/reservar" className="btn-gold py-2.5 text-sm">
              Reservar cita
            </Link>
          </nav>
          <button className="rounded-full border border-white/15 bg-black/30 p-2.5 backdrop-blur md:hidden" onClick={() => setMenu(true)} aria-label="Abrir menú">
            <Menu className="h-6 w-6" />
          </button>
        </div>
      </header>

      {menu && (
        <div className="pt-safe fixed inset-0 z-50 flex flex-col bg-ink/97 backdrop-blur-xl md:hidden">
          <div className="flex items-center justify-between px-5 py-3">
            <Logo size="sm" />
            <button onClick={() => setMenu(false)} className="rounded-full border border-white/15 p-2.5" aria-label="Cerrar menú">
              <X className="h-6 w-6" />
            </button>
          </div>
          <div className="flex flex-1 flex-col justify-center gap-2 px-8">
            {nav.map(([l, h], i) => (
              <button key={h} onClick={() => scrollTo(h)} className="flex items-baseline gap-4 border-b border-white/5 py-4 text-left">
                <span className="text-sm font-bold text-gold">0{i + 1}</span>
                <span className="font-display text-5xl tracking-wide">{l}</span>
              </button>
            ))}
            <Link to="/reservar" className="btn-gold mt-8 text-lg" onClick={() => setMenu(false)}>
              <CalendarDays className="h-5 w-5" /> Reservar cita
            </Link>
          </div>
        </div>
      )}

      <section className="relative flex min-h-[100svh] items-end overflow-hidden">
        {hero ? (
          <>
            <img src={hero} alt="Juan Barber" className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-black/40" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent" />
          </>
        ) : (
          <>
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_20%,rgba(244,180,26,0.16),transparent_55%),radial-gradient(ellipse_at_10%_90%,rgba(31,78,168,0.14),transparent_50%)]" />
            <div className="absolute inset-0 opacity-[0.04] [background-image:repeating-linear-gradient(135deg,#fff_0_1px,transparent_1px_14px)]" />
            <div className="pointer-events-none absolute right-[-12%] top-24 hidden w-[46%] max-w-xl rotate-3 md:block">
              <img src={POSTER} alt="Cartel de Juan Barber" className="w-full rounded-3xl shadow-2xl ring-1 ring-white/10" />
            </div>
          </>
        )}
        <div className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-32 sm:pb-24">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-black/40 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-gold backdrop-blur">
            <Scissors className="h-3.5 w-3.5" /> Barbería · Cortes masculinos
          </span>
          <h1 className="mt-5 max-w-3xl font-display text-[4.4rem] leading-[0.88] tracking-wide text-white sm:text-[7rem]">
            {words.join(' ')} <span className="font-serif italic text-gold">{lastWord}</span>
          </h1>
          <p className="mt-5 max-w-md text-base text-zinc-300 sm:text-lg">{s?.subtitle || 'Cortes modernos · Estilo único · Calidad garantizada'}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/reservar" className="btn-gold px-7 py-4 text-lg">
              <CalendarDays className="h-5 w-5" /> Reservar cita <ArrowRight className="h-5 w-5" />
            </Link>
            <button onClick={() => scrollTo('#servicios')} className="btn border border-white/25 bg-white/5 px-6 py-4 text-white backdrop-blur hover:bg-white/10">
              Ver servicios
            </button>
          </div>
          <dl className="mt-10 grid max-w-xl grid-cols-3 gap-3 border-t border-white/10 pt-6">
            <div>
              <dt className="text-xs uppercase tracking-wider text-zinc-400">Reserva</dt>
              <dd className="mt-1 font-display text-2xl tracking-wide text-white sm:text-3xl">Online 24h</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-zinc-400">Abrimos</dt>
              <dd className="mt-1 font-display text-2xl tracking-wide text-white sm:text-3xl">{openDays.length ? `${openDays.length} días` : '—'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-zinc-400">Desde</dt>
              <dd className="mt-1 font-display text-2xl tracking-wide text-gold sm:text-3xl">{minPrice != null ? euros(minPrice) : '—'}</dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="overflow-hidden border-y border-white/5 bg-ink-800 py-4">
        <div className="flex w-max animate-[marquee_30s_linear_infinite] gap-10 whitespace-nowrap">
          {[...Array(2)].flatMap((_, k) =>
            (services.data?.length ? services.data.map((x) => x.name) : ['Corte de pelo', 'Fade', 'Barba']).map((n, i) => (
              <span key={`${k}-${i}`} className="flex items-center gap-10 font-display text-2xl tracking-widest text-zinc-500">
                {n.toUpperCase()} <Star className="h-4 w-4 fill-gold text-gold" />
              </span>
            ))
          )}
        </div>
      </div>

      <section id="servicios" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <SectionHead kicker="Lo que hacemos" title="Servicios y precios" />
        {services.loading ? (
          <Spinner />
        ) : (
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.data?.map((sv) => (
              <Link key={sv.id} to={`/reservar?servicio=${sv.id}`} className="group relative overflow-hidden rounded-3xl border border-white/[0.07] bg-ink-800 transition hover:-translate-y-1 hover:border-gold/40 hover:shadow-gold">
                <div className="relative aspect-[4/3] overflow-hidden">
                  {sv.image_url ? (
                    <img src={sv.image_url} alt={sv.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-[radial-gradient(circle_at_50%_40%,rgba(244,180,26,0.12),transparent_60%)] bg-ink-700">
                      <LogoMark className="h-20 w-20 opacity-90" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-800 via-transparent to-transparent" />
                  <span className="absolute right-4 top-4 rounded-full bg-gold px-3.5 py-1 font-display text-2xl text-ink shadow-lg">{euros(sv.price_cents)}</span>
                </div>
                <div className="relative -mt-6 p-5 pt-0">
                  <h3 className="font-display text-3xl tracking-wide text-white">{sv.name}</h3>
                  {sv.description && <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{sv.description}</p>}
                  <div className="mt-5 flex items-center justify-between border-t border-white/5 pt-4">
                    <span className="flex items-center gap-1.5 text-sm text-zinc-400">
                      <Clock className="h-4 w-4 text-gold" /> {sv.duration_minutes} min
                    </span>
                    <span className="flex items-center gap-1 text-sm font-bold text-gold transition group-hover:gap-2">
                      Reservar <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="border-y border-white/5 bg-ink-800/50">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 md:grid-cols-2">
          <div className="relative">
            <img src={POSTER} alt="Cartel de Juan Barber" loading="lazy" className="aspect-[4/5] w-full rounded-3xl object-cover ring-1 ring-white/10" />
            <div className="absolute -bottom-5 -right-2 flex items-center gap-3 rounded-2xl border border-gold/30 bg-ink/90 p-3 pr-5 backdrop-blur sm:-right-6">
              <LogoMark className="h-11 w-11" />
              <div>
                <p className="font-display text-2xl tracking-[0.15em] text-white">JUAN BARBER</p>
                <p className="text-[10px] uppercase tracking-[0.3em] text-zinc-400">Estilo · Precisión · Detalle</p>
              </div>
            </div>
          </div>
          <div>
            <SectionHead kicker="Así trabajamos" title="Reserva en 1 minuto" center={false} />
            <ol className="mt-8 space-y-5">
              {[
                { icon: Scissors, t: 'Elige tu servicio', d: 'Corte, fade, barba o combinado. Precio y duración claros desde el principio.' },
                { icon: CalendarCheck, t: 'Escoge día y hora', d: 'Solo ves las horas libres de verdad, actualizadas al momento.' },
                { icon: ShieldCheck, t: 'Confirma sin registro', d: 'Nombre y teléfono, nada más. Te esperamos sin colas.' }
              ].map((x, i) => (
                <li key={x.t} className="flex gap-4">
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold/10 text-gold ring-1 ring-gold/30">
                    <x.icon className="h-5 w-5" />
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-[11px] font-bold text-ink">{i + 1}</span>
                  </span>
                  <div>
                    <p className="text-lg font-bold">{x.t}</p>
                    <p className="text-sm text-zinc-400">{x.d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Link to="/reservar" className="btn-gold mt-8">
              Empezar reserva <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </section>

      {galleryImgs.length > 0 && (
        <section id="galeria" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <SectionHead kicker="Nuestro trabajo" title="Galería" />
          <div className="mt-12 grid auto-rows-[180px] grid-cols-2 gap-3 sm:auto-rows-[240px] md:grid-cols-4">
            {galleryImgs.slice(0, 8).map((g, i) => (
              <figure key={g.src} className={`group relative overflow-hidden rounded-2xl ${i === 0 ? 'row-span-2 md:col-span-2' : ''}`}>
                <img src={g.src} alt={g.alt} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
              </figure>
            ))}
          </div>
          {s?.instagram && (
            <div className="mt-8 text-center">
              <a href={`https://instagram.com/${s.instagram.replace(/^@/, '')}`} target="_blank" rel="noreferrer" className="btn-outline">
                <Instagram className="h-5 w-5" /> Más en @{s.instagram.replace(/^@/, '')}
              </a>
            </div>
          )}
        </section>
      )}

      <section id="horarios" className="border-t border-white/5 bg-ink-800/50">
        <div className="mx-auto grid max-w-6xl scroll-mt-20 gap-10 px-5 py-20 md:grid-cols-2">
          <div>
            <SectionHead kicker="Cuándo venir" title="Horarios" center={false} />
            <div className="mt-8 overflow-hidden rounded-3xl border border-white/[0.07] bg-ink">
              {hours.loading && <Spinner />}
              {orderedHours.map((h) => {
                const br = hours.data!.breaks.filter((b) => b.weekday === h.weekday)
                const today = new Date().getDay() === h.weekday
                return (
                  <div key={h.weekday} className={`flex items-center justify-between border-b border-white/5 px-5 py-4 last:border-0 ${today ? 'bg-gold/[0.06]' : ''}`}>
                    <span className="flex items-center gap-2 font-semibold">
                      {WEEKDAY_NAMES[h.weekday]}
                      {today && <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold uppercase text-ink">Hoy</span>}
                    </span>
                    {h.is_open ? (
                      <span className="text-right tabular-nums text-zinc-200">
                        {hhmm(h.open_time)} – {hhmm(h.close_time)}
                        {br.map((b) => (
                          <span key={b.id} className="block text-xs text-zinc-500">
                            Descanso {hhmm(b.start_time)}–{hhmm(b.end_time)}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="font-semibold text-barber-red">Cerrado</span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div id="contacto" className="scroll-mt-20">
            <SectionHead kicker="Dónde estamos" title="Contacto" center={false} />
            <div className="mt-8 space-y-3">
              {s?.address && (
                <a href={s.maps_url || `https://maps.google.com/?q=${encodeURIComponent(s.address)}`} target="_blank" rel="noreferrer" className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-ink p-4 transition hover:border-gold/40">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold/10 text-gold">
                    <MapPin className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-xs uppercase tracking-wider text-zinc-500">Dirección</span>
                    {s.address}
                  </span>
                </a>
              )}
              {s?.phone && (
                <a href={`tel:${s.phone}`} className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-ink p-4 transition hover:border-gold/40">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold/10 text-gold">
                    <Phone className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-xs uppercase tracking-wider text-zinc-500">Teléfono</span>
                    {s.phone}
                  </span>
                </a>
              )}
              {wa && (
                <a href={waLink(wa, 'Hola Juan, quería información para una cita.')} target="_blank" rel="noreferrer" className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-ink p-4 transition hover:border-emerald-500/40">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
                    <WhatsAppIcon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-xs uppercase tracking-wider text-zinc-500">WhatsApp</span>
                    Escríbenos
                  </span>
                </a>
              )}
              {s?.instagram && (
                <a href={`https://instagram.com/${s.instagram.replace(/^@/, '')}`} target="_blank" rel="noreferrer" className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-ink p-4 transition hover:border-gold/40">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold/10 text-gold">
                    <Instagram className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-xs uppercase tracking-wider text-zinc-500">Instagram</span>@{s.instagram.replace(/^@/, '')}
                  </span>
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(244,180,26,0.14),transparent_60%)]" />
        <div className="pole-stripes absolute inset-x-0 top-0 h-1 opacity-80" />
        <div className="relative mx-auto max-w-3xl px-6 py-20 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-gold" />
          <h2 className="mt-4 font-display text-5xl tracking-wide text-white sm:text-6xl">¿Listo para tu próximo corte?</h2>
          <p className="mt-3 text-zinc-300">Elige hora en segundos. Sin llamadas, sin esperas.</p>
          <Link to="/reservar" className="btn-gold mt-8 px-8 py-4 text-lg">
            <CalendarDays className="h-5 w-5" /> Reservar ahora
          </Link>
        </div>
      </section>

      <footer className="border-t border-white/5 py-12 pb-32 md:pb-12">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-5 md:flex-row md:justify-between">
          <Logo size="sm" />
          <p className="text-sm text-zinc-500">© {new Date().getFullYear()} Juan Barber · Todos los derechos reservados</p>
          <Link to="/admin" className="text-xs text-zinc-600 hover:text-zinc-400">
            Acceso propietario
          </Link>
        </div>
      </footer>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 bg-gradient-to-t from-ink via-ink/95 to-transparent px-4 pb-3 pt-8 md:hidden">
        <Link to="/reservar" className="btn-gold flex-1 py-3.5 text-base">
          <CalendarDays className="h-5 w-5" /> Reservar cita
        </Link>
        {wa && (
          <a href={waLink(wa, 'Hola Juan, quería información para una cita.')} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg">
            <WhatsAppIcon className="h-6 w-6" />
          </a>
        )}
      </div>
      {wa && (
        <a href={waLink(wa)} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="fixed bottom-6 right-6 z-30 hidden h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl transition hover:scale-105 md:flex">
          <WhatsAppIcon className="h-7 w-7" />
        </a>
      )}
    </div>
  )
}
