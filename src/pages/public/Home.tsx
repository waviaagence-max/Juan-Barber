import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, Clock, Instagram, MapPin, Menu, Phone, Scissors, Sparkles, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, usePublicSettings, unwrap } from '../../hooks/useData'
import { Logo, Spinner, WhatsAppIcon } from '../../components/ui'
import { WEEKDAY_NAMES, euros, hhmm, waLink } from '../../lib/format'
import type { BusinessBreak, BusinessHour, GalleryImage, Service } from '../../lib/types'

const base = import.meta.env.BASE_URL
const FALLBACK_HERO = `${base}images/corte-diseno.jpg`
const POSTER = `${base}images/cartel.jpg`

function serviceIcon(name: string) {
  const n = name.toLowerCase()
  if (n.includes('barba') && !n.includes('corte')) return <span className="text-2xl">🧔</span>
  if (n.includes('degrad') || n.includes('premium')) return <Sparkles className="h-7 w-7" />
  return <Scissors className="h-7 w-7" />
}

export default function Home() {
  const [menu, setMenu] = useState(false)
  const settings = usePublicSettings()
  const services = useAsync(
    async () => unwrap(await supabase.from('services').select('*').eq('active', true).order('sort_order')) as Service[],
    []
  )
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

  const s = settings.data
  const hero = s?.hero_image_url || FALLBACK_HERO
  const wa = s?.whatsapp || s?.phone
  const tagline = s?.tagline || 'Tu barbería de confianza'
  const words = tagline.split(' ')
  const lastWord = words.pop()

  const orderedHours = hours.data ? [1, 2, 3, 4, 5, 6, 0].map((d) => hours.data!.hours.find((h) => h.weekday === d)).filter(Boolean) as BusinessHour[] : []

  const nav = [
    ['Servicios', '#servicios'],
    ['Galería', '#galeria'],
    ['Horarios', '#horarios'],
    ['Contacto', '#contacto']
  ]

  const scrollTo = (id: string) => {
    setMenu(false)
    document.querySelector(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen bg-ink">
      <header className="pt-safe fixed inset-x-0 top-0 z-40 bg-gradient-to-b from-black/80 to-transparent">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <Link to="/" aria-label="Juan Barber">
            <Logo size="sm" />
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            {nav.map(([l, h]) => (
              <button key={h} onClick={() => scrollTo(h)} className="text-sm font-semibold text-zinc-200 hover:text-gold">
                {l}
              </button>
            ))}
            <Link to="/reservar" className="btn-gold py-2 text-sm">
              Reservar cita
            </Link>
          </nav>
          <button className="rounded-full p-2 md:hidden" onClick={() => setMenu(true)} aria-label="Abrir menú">
            <Menu className="h-7 w-7" />
          </button>
        </div>
      </header>

      {menu && (
        <div className="pt-safe fixed inset-0 z-50 flex flex-col bg-ink/95 backdrop-blur md:hidden">
          <div className="flex items-center justify-between px-5 py-3">
            <Logo size="sm" />
            <button onClick={() => setMenu(false)} className="rounded-full p-2" aria-label="Cerrar menú">
              <X className="h-7 w-7" />
            </button>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center gap-7">
            {nav.map(([l, h]) => (
              <button key={h} onClick={() => scrollTo(h)} className="font-display text-5xl tracking-wide hover:text-gold">
                {l}
              </button>
            ))}
            <Link to="/reservar" className="btn-gold mt-4 text-lg" onClick={() => setMenu(false)}>
              <CalendarDays className="h-5 w-5" /> Reservar cita
            </Link>
          </div>
        </div>
      )}

      <section className="relative flex min-h-[92svh] items-end overflow-hidden">
        <img src={hero} alt="Corte de pelo con diseño" className="absolute inset-0 h-full w-full object-cover object-[50%_40%]" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-black/30" />
        <div className="absolute inset-y-0 left-0 w-2 pole-stripes opacity-80 md:w-3" />
        <div className="relative mx-auto w-full max-w-6xl px-6 pb-14 pt-32">
          <h1 className="font-display text-[4.2rem] leading-[0.9] tracking-wide text-white sm:text-8xl">
            {words.join(' ')}{' '}
            <span className="font-serif italic text-gold">{lastWord}</span>
          </h1>
          <p className="mt-4 max-w-md text-sm font-semibold text-zinc-200 sm:text-base">{s?.subtitle || 'Cortes modernos · Estilo único · Calidad garantizada'}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/reservar" className="btn-gold px-7 text-lg">
              <CalendarDays className="h-5 w-5" /> Reservar cita <ArrowRight className="h-5 w-5" />
            </Link>
            {wa && (
              <a href={waLink(wa, 'Hola Juan, quería información para una cita.')} target="_blank" rel="noreferrer" className="btn-outline border-white/40 text-white">
                <WhatsAppIcon /> WhatsApp
              </a>
            )}
          </div>
        </div>
      </section>

      <section id="servicios" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16">
        <div className="mb-8 text-center">
          <h2 className="section-title">Nuestros servicios</h2>
          <div className="mx-auto mt-2 h-1 w-16 rounded bg-gold" />
        </div>
        {services.loading ? (
          <Spinner />
        ) : services.data && services.data.length > 0 ? (
          <>
            <div className="mb-8 grid grid-cols-3 gap-3 sm:grid-cols-4 md:hidden">
              {services.data.slice(0, 3).map((sv) => (
                <Link key={sv.id} to={`/reservar?servicio=${sv.id}`} className="card flex flex-col items-center gap-1 px-2 py-4 text-center">
                  <span className="text-gold">{serviceIcon(sv.name)}</span>
                  <span className="text-xs font-bold leading-tight">{sv.name}</span>
                  <span className="font-display text-xl text-gold">{euros(sv.price_cents)}</span>
                </Link>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {services.data.map((sv) => (
                <article key={sv.id} className="card group overflow-hidden">
                  <div className="relative aspect-[4/3] overflow-hidden bg-ink-700">
                    {sv.image_url ? (
                      <img src={sv.image_url} alt={sv.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-gold/70">{serviceIcon(sv.name)}</div>
                    )}
                    <span className="absolute right-3 top-3 rounded-full bg-gold px-3 py-1 font-display text-xl text-ink">{euros(sv.price_cents)}</span>
                  </div>
                  <div className="p-4">
                    <h3 className="text-lg font-bold">{sv.name}</h3>
                    {sv.description && <p className="mt-1 text-sm text-zinc-400">{sv.description}</p>}
                    <div className="mt-4 flex items-center justify-between">
                      <span className="flex items-center gap-1 text-sm text-zinc-400">
                        <Clock className="h-4 w-4" /> {sv.duration_minutes} min
                      </span>
                      <Link to={`/reservar?servicio=${sv.id}`} className="text-sm font-bold text-gold hover:underline">
                        Reservar →
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        ) : (
          <p className="text-center text-zinc-400">Pronto publicaremos nuestros servicios.</p>
        )}
      </section>

      <section id="galeria" className="scroll-mt-20 bg-ink-800/60 py-16">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-8 text-center">
            <h2 className="section-title">Galería</h2>
            <div className="mx-auto mt-2 h-1 w-16 rounded bg-gold" />
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <figure className="row-span-2 overflow-hidden rounded-2xl">
              <img src={POSTER} alt="Cartel de Juan Barber" className="h-full w-full object-cover" loading="lazy" />
            </figure>
            {(gallery.data ?? []).map((g) => (
              <figure key={g.id} className="relative aspect-square overflow-hidden rounded-2xl">
                <img src={g.image_url} alt={g.caption || 'Corte de Juan Barber'} className="h-full w-full object-cover" loading="lazy" />
                {g.caption && <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 p-3 text-sm font-semibold">{g.caption}</figcaption>}
              </figure>
            ))}
            {(gallery.data ?? []).length === 0 && (
              <figure className="relative aspect-square overflow-hidden rounded-2xl">
                <img src={FALLBACK_HERO} alt="Diseño de corte" className="h-full w-full object-cover" loading="lazy" />
              </figure>
            )}
          </div>
        </div>
      </section>

      <section id="horarios" className="mx-auto grid max-w-6xl scroll-mt-20 gap-10 px-5 py-16 md:grid-cols-2">
        <div>
          <h2 className="section-title">Horarios</h2>
          <div className="mt-2 h-1 w-16 rounded bg-gold" />
          <div className="card mt-6 divide-y divide-white/5">
            {hours.loading && <Spinner />}
            {orderedHours.map((h) => {
              const br = hours.data!.breaks.filter((b) => b.weekday === h.weekday)
              return (
                <div key={h.weekday} className="flex items-center justify-between px-5 py-3.5">
                  <span className="font-semibold">{WEEKDAY_NAMES[h.weekday]}</span>
                  {h.is_open ? (
                    <span className="text-right text-zinc-300">
                      {hhmm(h.open_time)} – {hhmm(h.close_time)}
                      {br.map((b) => (
                        <span key={b.id} className="block text-xs text-zinc-500">
                          Cerrado {hhmm(b.start_time)}–{hhmm(b.end_time)}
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
          <h2 className="section-title">Contacto</h2>
          <div className="mt-2 h-1 w-16 rounded bg-gold" />
          <div className="mt-6 space-y-3">
            {s?.address && (
              <a href={s.maps_url || `https://maps.google.com/?q=${encodeURIComponent(s.address)}`} target="_blank" rel="noreferrer" className="card flex items-center gap-4 p-4 hover:border-gold/40">
                <MapPin className="h-6 w-6 shrink-0 text-gold" />
                <span>{s.address}</span>
              </a>
            )}
            {s?.phone && (
              <a href={`tel:${s.phone}`} className="card flex items-center gap-4 p-4 hover:border-gold/40">
                <Phone className="h-6 w-6 shrink-0 text-gold" />
                <span>{s.phone}</span>
              </a>
            )}
            {wa && (
              <a href={waLink(wa)} target="_blank" rel="noreferrer" className="card flex items-center gap-4 p-4 hover:border-emerald-500/40">
                <WhatsAppIcon className="h-6 w-6 shrink-0 text-emerald-400" />
                <span>Escríbenos por WhatsApp</span>
              </a>
            )}
            {s?.instagram && (
              <a href={`https://instagram.com/${s.instagram.replace(/^@/, '')}`} target="_blank" rel="noreferrer" className="card flex items-center gap-4 p-4 hover:border-gold/40">
                <Instagram className="h-6 w-6 shrink-0 text-gold" />
                <span>@{s.instagram.replace(/^@/, '')}</span>
              </a>
            )}
            <Link to="/reservar" className="btn-gold mt-3 w-full text-lg">
              <CalendarDays className="h-5 w-5" /> Reservar cita
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/5 py-10 pb-28 text-center md:pb-10">
        <div className="flex justify-center">
          <Logo size="sm" />
        </div>
        <p className="mt-4 text-sm text-zinc-500">© {new Date().getFullYear()} Juan Barber</p>
        <Link to="/admin" className="mt-2 inline-block text-xs text-zinc-600 hover:text-zinc-400">
          Acceso propietario
        </Link>
      </footer>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 bg-gradient-to-t from-ink via-ink/95 to-transparent px-4 pb-3 pt-6 md:hidden">
        <Link to="/reservar" className="btn-gold flex-1 text-base">
          <CalendarDays className="h-5 w-5" /> Reservar cita
        </Link>
        {wa && (
          <a href={waLink(wa, 'Hola Juan, quería información para una cita.')} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg">
            <WhatsAppIcon className="h-6 w-6" />
          </a>
        )}
      </div>
      {wa && (
        <a href={waLink(wa)} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="fixed bottom-6 right-6 z-30 hidden h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl hover:scale-105 md:flex">
          <WhatsAppIcon className="h-7 w-7" />
        </a>
      )}
    </div>
  )
}
