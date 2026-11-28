import { Link } from 'react-router-dom'
import { Bell, CalendarDays, Check, ChevronRight, Clock, TrendingUp } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, useSettings, unwrap } from '../../hooks/useData'
import { useBookingsRealtime } from '../../hooks/useBookingsRealtime'
import { ErrorBox, Spinner, StatusBadge } from '../../components/ui'
import { PageHeader } from './AdminLayout'
import { STATUS_DOT, addDays, dayKey, dayRangeUtc, euros, fmtDayLabel, fmtTime, startOfWeek, todayKey } from '../../lib/format'
import type { Booking } from '../../lib/types'

export default function Dashboard() {
  const { tz, data: settings } = useSettings()
  const today = todayKey(tz)
  const weekStart = startOfWeek(today)
  const { data, loading, error, reload } = useAsync(async () => {
    const week = dayRangeUtc(weekStart, addDays(weekStart, 7), tz)
    const [weekRes, upcomingRes, pendingRes] = await Promise.all([
      supabase.from('bookings').select('*').gte('starts_at', week.from).lt('starts_at', week.to).order('starts_at'),
      supabase.from('bookings').select('*').in('status', ['pending', 'confirmed']).gte('ends_at', new Date().toISOString()).order('starts_at').limit(1),
      supabase.from('bookings').select('*').eq('status', 'pending').gte('starts_at', new Date().toISOString()).order('starts_at').limit(20)
    ])
    return {
      week: unwrap(weekRes) as Booking[],
      next: (unwrap(upcomingRes) as Booking[])[0] ?? null,
      pending: unwrap(pendingRes) as Booking[]
    }
  }, [tz, weekStart])

  useBookingsRealtime(reload)

  const confirm = async (id: string) => {
    await supabase.from('bookings').update({ status: 'confirmed' }).eq('id', id)
    reload()
  }

  if (loading && !data) return <Spinner />
  if (error) return <ErrorBox>{error}</ErrorBox>
  if (!data) return null

  const todays = data.week.filter((b) => dayKey(b.starts_at, tz) === today && b.status !== 'cancelled')
  const active = data.week.filter((b) => b.status !== 'cancelled')
  const counts = {
    pending: active.filter((b) => b.status === 'pending').length,
    confirmed: active.filter((b) => b.status === 'confirmed').length,
    completed: active.filter((b) => b.status === 'completed').length,
    no_show: active.filter((b) => b.status === 'no_show').length
  }
  const total = counts.pending + counts.confirmed + counts.completed || 1
  const revenue = data.week.filter((b) => ['confirmed', 'completed', 'pending'].includes(b.status)).reduce((s, b) => s + b.price_cents, 0)
  const segs = [
    { k: 'confirmed', v: counts.confirmed, c: '#34d399' },
    { k: 'pending', v: counts.pending, c: '#F4B41A' },
    { k: 'completed', v: counts.completed, c: '#38bdf8' }
  ]
  let acc = 0
  const gradient = segs
    .map((s) => {
      const start = (acc / total) * 360
      acc += s.v
      return `${s.c} ${start}deg ${(acc / total) * 360}deg`
    })
    .join(', ')

  return (
    <div>
      <PageHeader title="Dashboard" action={<span className="text-sm text-zinc-400">{settings?.name}</span>} />

      <div className="grid grid-cols-3 gap-3">
        <div className="card flex flex-col items-center py-4 text-center">
          <CalendarDays className="h-6 w-6 text-gold" />
          <span className="mt-1 text-xs text-zinc-400">Hoy</span>
          <span className="font-display text-4xl">{todays.length}</span>
          <span className="text-xs text-zinc-500">citas</span>
        </div>
        <Link to={data.next ? `/admin/citas/${data.next.id}` : '/admin/calendario'} className="card flex flex-col items-center py-4 text-center">
          <Clock className="h-6 w-6 text-gold" />
          <span className="mt-1 text-xs text-zinc-400">Próxima</span>
          <span className="font-display text-4xl">{data.next ? fmtTime(data.next.starts_at, tz) : '—'}</span>
          <span className="line-clamp-1 px-1 text-xs text-zinc-500">{data.next ? (dayKey(data.next.starts_at, tz) === today ? data.next.customer_name : fmtDayLabel(dayKey(data.next.starts_at, tz)).split(' ')[0]) : 'sin citas'}</span>
        </Link>
        <div className="card flex flex-col items-center py-4 text-center">
          <TrendingUp className="h-6 w-6 text-gold" />
          <span className="mt-1 text-xs text-zinc-400">Semana</span>
          <span className="font-display text-4xl">{active.length}</span>
          <span className="text-xs text-zinc-500">reservas</span>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-3 font-bold">Estado de citas · semana</h2>
          <div className="flex items-center gap-6">
            <div className="relative h-28 w-28 shrink-0 rounded-full" style={{ background: active.length ? `conic-gradient(${gradient})` : '#26262B' }}>
              <div className="absolute inset-5 rounded-full bg-ink-800" />
            </div>
            <ul className="flex-1 space-y-2 text-sm">
              {([['confirmed', 'Confirmadas'], ['pending', 'Pendientes'], ['completed', 'Completadas'], ['no_show', 'No presentadas']] as const).map(([k, l]) => (
                <li key={k} className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[k]}`} /> {l}
                  </span>
                  <span className="font-bold">{counts[k]}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="card flex items-center justify-between border-gold/30 bg-gradient-to-br from-gold/10 to-transparent p-5">
          <div>
            <p className="text-sm text-gold">Ingresos estimados · semana</p>
            <p className="font-display text-5xl">{euros(revenue)}</p>
            <p className="text-xs text-zinc-500">Pendientes, confirmadas y completadas</p>
          </div>
          <TrendingUp className="h-10 w-10 text-gold" />
        </div>
      </div>

      {data.pending.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 flex items-center gap-2 font-bold">
            <Bell className="h-4 w-4 text-gold" /> Pendientes de confirmar ({data.pending.length})
          </h2>
          <div className="space-y-2">
            {data.pending.map((b) => (
              <div key={b.id} className="card flex items-center gap-3 p-3">
                <Link to={`/admin/citas/${b.id}`} className="flex-1">
                  <p className="font-semibold">{b.customer_name}</p>
                  <p className="text-sm text-zinc-400">
                    {fmtDayLabel(dayKey(b.starts_at, tz))} · {fmtTime(b.starts_at, tz)} · {b.service_name}
                  </p>
                </Link>
                <button onClick={() => confirm(b.id)} className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300" aria-label="Confirmar">
                  <Check className="h-5 w-5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-bold">Citas de hoy ({todays.length})</h2>
          <Link to="/admin/calendario" className="text-sm text-gold">
            Ver calendario →
          </Link>
        </div>
        {todays.length === 0 ? (
          <p className="card p-4 text-center text-zinc-400">No hay citas para hoy.</p>
        ) : (
          <div className="card divide-y divide-white/5">
            {todays.map((b) => (
              <Link key={b.id} to={`/admin/citas/${b.id}`} className="flex items-center gap-3 p-3 hover:bg-ink-700">
                <span className="w-14 font-display text-2xl text-gold">{fmtTime(b.starts_at, tz)}</span>
                <span className="flex-1">
                  <span className="block font-semibold">{b.service_name}</span>
                  <span className="block text-sm text-zinc-400">{b.customer_name}</span>
                </span>
                <StatusBadge status={b.status} />
                <ChevronRight className="h-4 w-4 text-zinc-500" />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
