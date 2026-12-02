import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowRight, ArrowUp, CalendarDays, Check, Euro, MessageCircle, MoreVertical, Star, UserCheck, Users, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, useSettings, unwrap } from '../../hooks/useData'
import { useBookingsRealtime } from '../../hooks/useBookingsRealtime'
import { CountUp, ErrorBox, Seg, Sheet, Spinner, WhatsAppIcon } from '../../components/ui'
import { Bars, RankBars, type Bucket } from '../../components/Charts'
import { PageHeader } from './AdminLayout'
import { MONTHS, STATUS_LABEL, WEEKDAYS_SHORT, WEEKDAY_NAMES, addDays, dayKey, dayRangeUtc, euros, fmtLongDate, fmtTime, todayKey, weekdayOf } from '../../lib/format'
import { markReminderSent, reminderLink } from '../../lib/reminders'
import { finishBooking } from '../../lib/payments'
import { emitBookingsChanged } from '../../lib/events'
import type { Booking, BookingStatus } from '../../lib/types'

type Metric = 'ingresos' | 'reservas'
type RangeKey = '7' | '30' | '90'
const RANGE_OPTS: [RangeKey, string][] = [['7', '7 días'], ['30', '30 días'], ['90', '90 días']]
const METRIC_OPTS: [Metric, string][] = [['ingresos', 'Ingresos'], ['reservas', 'Citas']]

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

function useMobile() {
  const q = '(max-width: 767px)'
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return m
}

export default function Dashboard() {
  const navigate = useNavigate()
  const mobile = useMobile()
  const { tz, data: settings } = useSettings()
  const today = todayKey(tz)
  const [range, setRange] = useState(30)
  const [metric, setMetric] = useState<Metric>('ingresos')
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
      supabase.from('bookings').select('paid_at, paid_cents, tip_cents').not('paid_at', 'is', null).gte('paid_at', cur.from).lt('paid_at', cur.to),
      supabase.from('bookings').select('paid_cents, tip_cents').not('paid_at', 'is', null).gte('paid_at', prev.from).lt('paid_at', prev.to)
    ])
    const sumPaid = (r: typeof pp) => ((unwrap(r) as { paid_cents: number | null; tip_cents: number | null }[]) ?? []).reduce((s, b) => s + (b.paid_cents ?? 0) + (b.tip_cents ?? 0), 0)
    const ratings = ((rv.data as { rating: number }[] | null) ?? []).map((r) => r.rating)
    const optOut = new Set(((oo.data as { user_id: string }[] | null) ?? []).map((x) => x.user_id))
    return { paid: ((pc.data as { paid_at: string; paid_cents: number | null; tip_cents: number | null }[] | null) ?? []), revCur: sumPaid(pc), revPrev: sumPaid(pp), avg: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null, nReviews: ratings.length, cur: unwrap(c) as Booking[], prev: unwrap(p) as Booking[], upcoming: unwrap(up) as Booking[], tomorrow: (unwrap(tm) as (Booking & { user_id: string | null })[]).filter((b) => !b.user_id || !optOut.has(b.user_id)) }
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

  const days: string[] = []
  for (let d = addDays(today, -range + 1); d <= today; d = addDays(d, 1)) days.push(d)
  const valid = data.cur.filter((b) => b.status !== 'cancelled')
  const perDay = (metric: Metric, d: string) =>
    metric === 'ingresos' ? data.paid.filter((x) => dayKey(x.paid_at, tz) === d).reduce((t, x) => t + (x.paid_cents ?? 0) + (x.tip_cents ?? 0), 0) : valid.filter((b) => dayKey(b.starts_at, tz) === d).length
  const shortDay = (d: string) => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1].slice(0, 3).toLowerCase()}`
  const series: Bucket[] =
    range === 90
      ? Array.from({ length: Math.ceil(days.length / 7) }, (_, w) => {
          const chunk = days.slice(w * 7, w * 7 + 7)
          return { key: chunk[0], label: shortDay(chunk[0]), tip: `Semana del ${shortDay(chunk[0])}`, value: chunk.reduce((t, d) => t + perDay(metric, d), 0) }
        })
      : days.map((d) => ({ key: d, label: range === 7 ? WEEKDAYS_SHORT[(weekdayOf(d) + 6) % 7] : String(+d.slice(8)), tip: d === today ? 'Hoy' : `${WEEKDAY_NAMES[weekdayOf(d)]} ${shortDay(d)}`, value: perDay(metric, d) }))
  const seriesTotal = series.reduce((t, x) => t + x.value, 0)
  const fmtMetric = (v: number) => (metric === 'ingresos' ? euros(Math.round(v)) : String(v))

  const topServices = Object.values(
    valid.reduce<Record<string, { key: string; label: string; value: number }>>((acc, b) => {
      acc[b.service_name] ??= { key: b.service_name, label: b.service_name, value: 0 }
      acc[b.service_name].value++
      return acc
    }, {})
  )
    .sort((x, y) => y.value - x.value)
    .slice(0, 5)
  const byWeekday: Bucket[] = [1, 2, 3, 4, 5, 6, 0].map((wd, i) => ({ key: String(wd), label: WEEKDAYS_SHORT[i], tip: WEEKDAY_NAMES[wd], value: valid.filter((b) => weekdayOf(dayKey(b.starts_at, tz)) === wd).length }))

  const todayList = valid.filter((b) => dayKey(b.starts_at, tz) === today).sort((x, y) => x.starts_at.localeCompare(y.starts_at))
  const todayDone = todayList.filter((b) => b.status === 'completed').length
  const todayPaid = perDay('ingresos', today)
  const nextUp = todayList.find((b) => (b.status === 'pending' || b.status === 'confirmed') && new Date(b.ends_at) > new Date())
  const menuBooking = mobile ? data.upcoming.find((b) => b.id === menu) : undefined

  const actions = (b: Booking, big: boolean) => {
    const row = `flex w-full items-center text-left hover:bg-white/5 ${big ? 'gap-3.5 px-4 py-4 text-[16px]' : 'gap-2.5 px-4 py-3 text-sm'}`
    const ic = big ? 'h-5 w-5' : 'h-4 w-4'
    return (
      <>
        {b.status === 'pending' && (
          <button onClick={() => setStatus(b.id, 'confirmed')} className={row}>
            <Check className={`${ic} text-emerald-400`} /> Confirmar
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
          className={row}
        >
          <WhatsAppIcon className={`${ic} text-emerald-400`} /> Enviar recordatorio
        </a>
        <button onClick={() => { setMenu(null); finishBooking(b).catch((e) => alert(e.message)) }} className={row}>
          <Euro className={`${ic} text-emerald-400`} /> Terminado y cobrado ({euros(b.price_cents)})
        </button>
        <button onClick={() => { setMenu(null); navigate(`/admin/citas/${b.id}`) }} className={row}>
          <MessageCircle className={`${ic} text-zinc-400`} /> Ver detalle
        </button>
        <button onClick={() => setStatus(b.id, 'cancelled')} className={`${row} text-red-300`}>
          <X className={ic} /> Cancelar
        </button>
      </>
    )
  }

  const todayCard = (
    <section className="card relative overflow-hidden p-4 md:p-5">
      <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-accent/10 blur-3xl" />
      <div className="relative flex items-baseline justify-between">
        <h2 className="text-[17px] font-semibold">Hoy</h2>
        {todayList.length > 0 && <span className="text-sm tabular-nums text-zinc-400">{todayDone}/{todayList.length} terminadas</span>}
      </div>
      <dl className="relative mt-4 grid grid-cols-3 gap-2.5 text-center sm:gap-3">
        <div className="min-w-0 rounded-2xl bg-white/[0.04] px-2 py-3">
          <dd className="text-[22px] font-bold leading-none tabular-nums sm:text-[24px]">{todayList.length}</dd>
          <dt className="mt-1.5 text-xs text-zinc-400">citas</dt>
        </div>
        <div className="min-w-0 rounded-2xl bg-white/[0.04] px-2 py-3">
          <dd className="text-[22px] font-bold leading-none tabular-nums sm:text-[24px]">{todayDone}</dd>
          <dt className="mt-1.5 text-xs text-zinc-400">terminadas</dt>
        </div>
        <div className="min-w-0 rounded-2xl bg-white/[0.04] px-2 py-3">
          <dd className="truncate text-[22px] font-bold leading-none tabular-nums text-gold-300 sm:text-[24px]">{euros(todayPaid)}</dd>
          <dt className="mt-1.5 text-xs text-zinc-400">cobrado</dt>
        </div>
      </dl>
      {todayList.length > 0 && (
        <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-white/[0.06]" role="progressbar" aria-valuemin={0} aria-valuemax={todayList.length} aria-valuenow={todayDone} aria-label="Citas terminadas hoy">
          <div className="bar-grow-x h-full rounded-full bg-emerald-500" style={{ width: `${(todayDone / todayList.length) * 100}%` }} />
        </div>
      )}
      {nextUp ? (
        <button onClick={() => navigate(`/admin/citas/${nextUp.id}`)} className="relative mt-4 flex w-full items-center gap-3 rounded-2xl bg-accent/10 p-3 text-left">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">{fmtTime(nextUp.starts_at, tz)}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-zinc-400">{new Date(nextUp.starts_at) <= new Date() ? 'En curso' : 'Siguiente cita'}</span>
            <span className="block truncate font-semibold">{nextUp.customer_name}</span>
            <span className="block truncate text-sm text-zinc-400">{nextUp.service_name}</span>
          </span>
          <ArrowRight className="h-4 w-4 text-zinc-500" />
        </button>
      ) : (
        <p className="relative mt-4 text-sm text-zinc-500">{todayList.length ? 'No quedan citas por atender hoy.' : 'Hoy no hay citas.'}</p>
      )}
    </section>
  )

  return (
    <div>
      <PageHeader title="Resumen" subtitle={fmtLongDate(new Date(), tz)} action={
          <div className="hidden sm:block">
            <Seg<RangeKey> className="w-[230px]" options={RANGE_OPTS} value={String(range) as RangeKey} onChange={(v) => setRange(Number(v))} />
          </div>
        }
      />
      <div className="mb-4 sm:hidden">
        <Seg<RangeKey> options={RANGE_OPTS} value={String(range) as RangeKey} onChange={(v) => setRange(Number(v))} />
      </div>


      <div className="mb-4 xl:hidden">{todayCard}</div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className={`card min-w-0 p-3.5 sm:p-4 ${'to' in k && k.to ? 'hover-lift cursor-pointer' : ''}`} onClick={() => 'to' in k && k.to && navigate(k.to as string)}>
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/10 sm:h-9 sm:w-9">
                <k.icon className="h-[18px] w-[18px] text-accent sm:h-5 sm:w-5" strokeWidth={1.9} />
              </span>
              {k.trend}
            </div>
            <p className="mt-3 truncate text-[24px] font-bold leading-none tracking-tight tabular-nums sm:text-[28px]"><CountUp text={k.value} /></p>
            <p className="mt-1.5 truncate text-[13px] text-zinc-400 sm:text-sm">{k.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
        <div className="min-w-0 space-y-4 xl:col-span-2">
          <section className="card p-4 md:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-semibold">{metric === 'ingresos' ? 'Ingresos cobrados' : 'Citas'}</h2>
                <p className="mt-1 text-[32px] font-bold leading-none tracking-tight tabular-nums">{fmtMetric(seriesTotal)}</p>
                <p className="mt-1.5 text-sm text-zinc-400">
                  {range === 90 ? 'Por semana' : 'Por día'}, últimos {range} días
                </p>
              </div>
              <Seg<Metric> className="w-full sm:w-[190px]" options={METRIC_OPTS} value={metric} onChange={setMetric} />
            </div>
            <div className="mt-5 sm:mt-6" key={`${metric}-${range}`}>
              <Bars data={series} fmt={fmtMetric} height={mobile ? 160 : 200} integer={metric === 'reservas'} minMax={metric === 'ingresos' ? 1000 : 2} empty={metric === 'ingresos' ? 'Todavía no hay cobros en este periodo.' : 'No hay citas en este periodo.'} />
            </div>
          </section>

          <section className="card overflow-visible">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5">
              <h2 className="text-[17px] font-semibold">Próximas reservas</h2>
              <Link to="/admin/calendario" className="flex items-center gap-1 text-sm font-medium text-accent">
                Ver todas <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            {data.upcoming.length === 0 && <p className="px-4 py-6 text-center text-sm text-zinc-500">No hay reservas próximas.</p>}
            <ul className="divide-y divide-white/[0.06]">
              {data.upcoming.map((b) => (
                <li key={b.id} className="relative flex items-center gap-3 px-4 py-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink-600 text-sm font-semibold text-zinc-300">{initials(b.customer_name)}</span>
                  <button onClick={() => navigate(`/admin/citas/${b.id}`)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[15px] font-semibold">{b.customer_name}</span>
                    <span className="mt-0.5 block truncate text-[13px] font-medium text-accent-300">{whenLabel(b)}</span>
                    <span className="block truncate text-[13px] text-zinc-400">{b.service_name}</span>
                  </button>
                  {new Date(b.starts_at) <= new Date() ? (
                    <button onClick={() => finishBooking(b).catch((e) => alert(e.message))} className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
                      <Check className="h-3.5 w-3.5" /> Terminado
                    </button>
                  ) : (
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${PILL[b.status]}`}>{STATUS_LABEL[b.status]}</span>
                  )}
                  <button onClick={() => setMenu(menu === b.id ? null : b.id)} className="-mr-2 rounded-full p-2 text-zinc-400 hover:bg-white/5" aria-label="Acciones">
                    <MoreVertical className="h-5 w-5" />
                  </button>
                  {menu === b.id && !mobile && (
                    <div className="menu-in absolute right-3 top-12 z-20 w-56 overflow-hidden rounded-xl border border-white/10 bg-ink-700 shadow-2xl">{actions(b, false)}</div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <div className="hidden xl:block">{todayCard}</div>

          <section className="card">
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

          <section className="card p-4 md:p-5">
            <h2 className="mb-4 text-[17px] font-semibold">Servicios más pedidos</h2>
            <RankBars data={topServices} fmt={(v) => `${v} ${v === 1 ? 'cita' : 'citas'}`} empty="No hay citas en este periodo." />
          </section>

          <section className="card p-4 md:p-5">
            <h2 className="text-[17px] font-semibold">Días con más citas</h2>
            <p className="mb-5 mt-1 text-sm text-zinc-400">Últimos {range} días</p>
            <Bars data={byWeekday} fmt={(v) => String(v)} height={110} integer minMax={2} empty="No hay citas en este periodo." />
          </section>
        </div>
      </div>

      <Sheet open={!!menuBooking} onClose={() => setMenu(null)} title={menuBooking ? `${menuBooking.customer_name} · ${whenLabel(menuBooking)}` : ''}>
        {menuBooking && <div className="-mx-5 -my-2 divide-y divide-white/[0.06]">{actions(menuBooking, true)}</div>}
      </Sheet>
    </div>
  )
}
