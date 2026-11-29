import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowRight, ArrowUp, CalendarDays, Check, Euro, MessageCircle, MoreVertical, Star, UserCheck, Users, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, useSettings, unwrap } from '../../hooks/useData'
import { useBookingsRealtime } from '../../hooks/useBookingsRealtime'
import { CountUp, ErrorBox, Spinner, WhatsAppIcon } from '../../components/ui'
import { PageHeader } from './AdminLayout'
import { STATUS_LABEL, addDays, dayKey, dayRangeUtc, euros, fmtTime, todayKey } from '../../lib/format'
import { markReminderSent, reminderLink } from '../../lib/reminders'
import { finishBooking } from '../../lib/payments'
import { emitBookingsChanged } from '../../lib/events'
import type { Booking, BookingStatus } from '../../lib/types'

const PILL: Record<BookingStatus, string> = {
  pending: 'bg-accent/15 text-accent-300',
  confirmed: 'bg-emerald-500/15 text-emerald-300',
  completed: 'bg-zinc-500/20 text-zinc-300',
  cancelled: 'bg-barber-red/15 text-red-300',
  no_show: 'bg-zinc-500/20 text-zinc-400'
}

function initials(name: string) {
  return name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function Trend({ cur, prev, suffix = '%' }: { cur: number; prev: number; suffix?: string }) {
  if (prev === 0 && cur === 0) return <span className="text-xs text-zinc-500">—</span>
  const pct = prev === 0 ? 100 : Math.round(((cur - prev) / prev) * 100)
  const up = pct >= 0
  return (
    <span className={`flex items-center gap-0.5 text-xs font-medium ${up ? 'text-emerald-400' : 'text-red-400'}`}>
      {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
      {up ? '+' : ''}
      {pct}
      {suffix}
    </span>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { tz, data: settings } = useSettings()
  const today = todayKey(tz)
  const [range, setRange] = useState(30)
  const [menu, setMenu] = useState<string | null>(null)

  const { data, loading, error, reload } = useAsync(async () => {
    const cur = dayRangeUtc(addDays(today, -range + 1), addDays(today, 1), tz)
    const prev = dayRangeUtc(addDays(today, -2 * range + 1), addDays(today, -range + 1), tz)
    const tomorrow = dayRangeUtc(addDays(today, 1), addDays(today, 2), tz)
    const [oo, rv, c, p, up, tm, pc, pp] = await Promise.all([
      supabase.from('client_profiles').select('user_id').eq('reminders_opt_in', false),
      supabase.from('reviews').select('rating'),
      supabase.from('bookings').select('*').gte('starts_at', cur.from).lt('starts_at', cur.to),
      supabase.from('bookings').select('*').gte('starts_at', prev.from).lt('starts_at', prev.to),
      supabase.from('bookings').select('*').in('status', ['pending', 'confirmed']).gte('ends_at', new Date().toISOString()).order('starts_at').limit(6),
      supabase.from('bookings').select('*').in('status', ['pending', 'confirmed']).gte('starts_at', tomorrow.from).lt('starts_at', tomorrow.to).order('starts_at'),
      supabase.from('bookings').select('paid_cents, tip_cents').not('paid_at', 'is', null).gte('paid_at', cur.from).lt('paid_at', cur.to),
      supabase.from('bookings').select('paid_cents, tip_cents').not('paid_at', 'is', null).gte('paid_at', prev.from).lt('paid_at', prev.to)
    ])
    const sumPaid = (r: typeof pc) => ((unwrap(r) as { paid_cents: number | null; tip_cents: number | null }[]) ?? []).reduce((s, b) => s + (b.paid_cents ?? 0) + (b.tip_cents ?? 0), 0)
    const ratings = ((rv.data as { rating: number }[] | null) ?? []).map((r) => r.rating)
    const optOut = new Set(((oo.data as { user_id: string }[] | null) ?? []).map((x) => x.user_id))
    return { revCur: sumPaid(pc), revPrev: sumPaid(pp), avg: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null, nReviews: ratings.length, cur: unwrap(c) as Booking[], prev: unwrap(p) as Booking[], upcoming: unwrap(up) as Booking[], tomorrow: (unwrap(tm) as (Booking & { user_id: string | null })[]).filter((b) => !b.user_id || !optOut.has(b.user_id)) }
  }, [tz, today, range])

  useBookingsRealtime(reload)

  const setStatus = async (id: string, status: BookingStatus) => {
    setMenu(null)
    await supabase.from('bookings').update({ status }).eq('id', id)
    emitBookingsChanged()
  }

  if (loading && !data) return <Spinner />
  if (error) return <ErrorBox>{error}</ErrorBox>
  if (!data) return null

  const stats = (list: Booking[]) => {
    const valid = list.filter((b) => b.status !== 'cancelled')
    const done = list.filter((b) => b.status === 'completed').length
    const noShow = list.filter((b) => b.status === 'no_show').length
    return {
      bookings: valid.length,
      clients: new Set(valid.map((b) => b.customer_phone)).size,
      attendance: done + noShow ? Math.round((done / (done + noShow)) * 100) : 0
    }
  }
  const cur = stats(data.cur)
  const prev = stats(data.prev)

  const kpis = [
    { icon: CalendarDays, value: String(cur.bookings), label: 'Reservas totales', trend: <Trend cur={cur.bookings} prev={prev.bookings} /> },
    { icon: Users, value: String(cur.clients), label: 'Clientes únicos', trend: <Trend cur={cur.clients} prev={prev.clients} /> },
    data.avg != null
      ? { icon: Star, value: data.avg.toFixed(1), label: `Valoración media (${data.nReviews})`, trend: <span className="text-xs text-zinc-500">★</span> }
      : { icon: UserCheck, value: cur.attendance ? `${cur.attendance}%` : '—', label: 'Asistencia', trend: <Trend cur={cur.attendance} prev={prev.attendance} suffix=" pts" /> },
    { icon: Euro, value: euros(data.revCur), label: 'Cobrado', trend: <Trend cur={data.revCur} prev={data.revPrev} />, to: '/admin/cobros' }
  ]

  const whenLabel = (b: Booking) => {
    const d = dayKey(b.starts_at, tz)
    const name = d === today ? 'Hoy' : d === addDays(today, 1) ? 'Mañana' : new Intl.DateTimeFormat('es-ES', { timeZone: tz, weekday: 'short', day: 'numeric' }).format(new Date(b.starts_at))
    return `${name} · ${fmtTime(b.starts_at, tz)}`
  }

  const pendingReminders = data.tomorrow.filter((b) => !b.reminder_sent_at)

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Resumen general de tu negocio"
        action={
          <select value={range} onChange={(e) => setRange(Number(e.target.value))} className="rounded-xl border border-white/10 bg-ink-800 px-3 py-2 text-sm text-bone outline-none">
            <option value={7}>Últimos 7 días</option>
            <option value={30}>Últimos 30 días</option>
            <option value={90}>Últimos 90 días</option>
          </select>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className={`card p-4 ${'to' in k && k.to ? 'hover-lift cursor-pointer' : ''}`} onClick={() => 'to' in k && k.to && navigate(k.to as string)}>
            <div className="flex items-start justify-between">
              <k.icon className="h-6 w-6 text-accent" strokeWidth={1.8} />
              {k.trend}
            </div>
            <p className="mt-3 text-[28px] font-bold leading-none tracking-tight"><CountUp text={k.value} /></p>
            <p className="mt-1.5 text-sm text-zinc-400">{k.label}</p>
          </div>
        ))}
      </div>

      <section className="card mt-4 overflow-visible">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5">
          <h2 className="text-[17px] font-semibold">Próximas reservas</h2>
          <Link to="/admin/calendario" className="flex items-center gap-1 text-sm font-medium text-accent">
            Ver todas <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {data.upcoming.length === 0 && <p className="px-4 py-6 text-center text-sm text-zinc-500">No hay reservas próximas.</p>}
        <ul className="divide-y divide-white/[0.06]">
          {data.upcoming.map((b) => (
            <li key={b.id} className="relative flex items-center gap-3 px-4 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-600 text-sm font-semibold text-zinc-300">{initials(b.customer_name)}</span>
              <button onClick={() => navigate(`/admin/citas/${b.id}`)} className="min-w-0 flex-1 text-left">
                <span className="block truncate font-medium">{b.customer_name}</span>
                <span className="block truncate text-sm text-zinc-400">
                  {whenLabel(b)} · {b.service_name}
                </span>
              </button>
              {new Date(b.starts_at) <= new Date() ? (
                <button onClick={() => finishBooking(b).catch((e) => alert(e.message))} className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
                  <Check className="h-3.5 w-3.5" /> Terminado
                </button>
              ) : (
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${PILL[b.status]}`}>{STATUS_LABEL[b.status]}</span>
              )}
              <button onClick={() => setMenu(menu === b.id ? null : b.id)} className="-mr-2 rounded-lg p-1.5 text-zinc-400 hover:bg-white/5" aria-label="Acciones">
                <MoreVertical className="h-5 w-5" />
              </button>
              {menu === b.id && (
                <div className="menu-in absolute right-3 top-12 z-20 w-56 overflow-hidden rounded-xl border border-white/10 bg-ink-700 shadow-2xl">
                  {b.status === 'pending' && (
                    <button onClick={() => setStatus(b.id, 'confirmed')} className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm hover:bg-white/5">
                      <Check className="h-4 w-4 text-emerald-400" /> Confirmar
                    </button>
                  )}
                  <a
                    href={reminderLink(settings?.reminder_template, b, tz)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => {
                      setMenu(null)
                      markReminderSent(b.id).then(reload)
                    }}
                    className="flex items-center gap-2.5 px-4 py-3 text-sm hover:bg-white/5"
                  >
                    <WhatsAppIcon className="h-4 w-4 text-emerald-400" /> Enviar recordatorio
                  </a>
                  <button onClick={() => { setMenu(null); finishBooking(b).catch((e) => alert(e.message)) }} className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm hover:bg-white/5">
                    <Euro className="h-4 w-4 text-emerald-400" /> Terminado y cobrado ({euros(b.price_cents)})
                  </button>
                  <button onClick={() => navigate(`/admin/citas/${b.id}`)} className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm hover:bg-white/5">
                    <MessageCircle className="h-4 w-4 text-zinc-400" /> Ver detalle
                  </button>
                  <button onClick={() => setStatus(b.id, 'cancelled')} className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm text-red-300 hover:bg-white/5">
                    <X className="h-4 w-4" /> Cancelar
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="card mt-4">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5">
          <h2 className="text-[17px] font-semibold">Recordatorios de mañana</h2>
          <span className="text-sm text-zinc-500">
            {data.tomorrow.length - pendingReminders.length}/{data.tomorrow.length} enviados
          </span>
        </div>
        {data.tomorrow.length === 0 && <p className="px-4 py-6 text-center text-sm text-zinc-500">Mañana no hay citas.</p>}
        <ul className="divide-y divide-white/[0.06]">
          {data.tomorrow.map((b) => (
            <li key={b.id} className="flex items-center gap-3 px-4 py-3">
              <span className="w-12 text-sm font-semibold tabular-nums">{fmtTime(b.starts_at, tz)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{b.customer_name}</span>
                <span className="block truncate text-sm text-zinc-400">{b.service_name}</span>
              </span>
              {b.reminder_sent_at ? (
                <span className="flex items-center gap-1 text-xs text-emerald-400">
                  <Check className="h-4 w-4" /> Enviado
                </span>
              ) : (
                <a
                  href={reminderLink(settings?.reminder_template, b, tz)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => markReminderSent(b.id).then(reload)}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-2 text-sm font-medium text-emerald-300"
                >
                  <WhatsAppIcon className="h-4 w-4" /> Enviar
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
