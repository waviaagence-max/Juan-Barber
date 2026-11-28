import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, useSettings, unwrap } from '../../hooks/useData'
import { useBookingsRealtime } from '../../hooks/useBookingsRealtime'
import { ErrorBox, MonthCalendar, Spinner, StatusBadge } from '../../components/ui'
import { PageHeader } from './AdminLayout'
import { MONTHS, STATUS_DOT, WEEKDAYS_SHORT, addDays, dayKey, dayRangeUtc, fmtDayLabel, fmtTime, startOfWeek, todayKey } from '../../lib/format'
import type { Booking } from '../../lib/types'

type View = 'day' | 'week' | 'month'

export default function CalendarPage() {
  const { tz } = useSettings()
  const today = todayKey(tz)
  const [params, setParams] = useSearchParams()
  const view = (params.get('vista') as View) || 'week'
  const selected = params.get('dia') || today
  const [month, setMonth] = useState(selected.slice(0, 7))
  const [showCancelled, setShowCancelled] = useState(false)

  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([k, v]) => next.set(k, v))
    setParams(next, { replace: true })
  }

  const range = useMemo(() => {
    if (view === 'day') return { from: selected, to: addDays(selected, 1) }
    if (view === 'week') {
      const s = startOfWeek(selected)
      return { from: s, to: addDays(s, 7) }
    }
    const first = `${month}-01`
    const s = startOfWeek(first)
    return { from: s, to: addDays(s, 42) }
  }, [view, selected, month])

  const { data, loading, error, reload } = useAsync(async () => {
    const r = dayRangeUtc(range.from, range.to, tz)
    return unwrap(await supabase.from('bookings').select('*').gte('starts_at', r.from).lt('starts_at', r.to).order('starts_at')) as Booking[]
  }, [range.from, range.to, tz])

  useBookingsRealtime(reload)

  const visible = (data ?? []).filter((b) => showCancelled || b.status !== 'cancelled')
  const byDay = useMemo(() => {
    const m: Record<string, Booking[]> = {}
    for (const b of visible) (m[dayKey(b.starts_at, tz)] ||= []).push(b)
    return m
  }, [visible, tz])

  const markers = useMemo(() => {
    const m: Record<string, string[]> = {}
    for (const [d, list] of Object.entries(byDay)) m[d] = list.map((b) => STATUS_DOT[b.status])
    return m
  }, [byDay])

  const dayList = byDay[selected] ?? []
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(selected), i))
  const [wy, wm] = weekDays[3].split('-').map(Number)

  const BookingRow = ({ b }: { b: Booking }) => (
    <Link to={`/admin/citas/${b.id}`} className={`flex items-center gap-3 p-3 hover:bg-ink-700 ${b.status === 'confirmed' ? 'bg-accent/[0.04]' : ''}`}>
      <span className="w-14 text-sm font-bold">{fmtTime(b.starts_at, tz)}</span>
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_DOT[b.status]}`} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{b.service_name}</span>
        <span className="block truncate text-sm text-zinc-400">{b.customer_name}</span>
      </span>
      <StatusBadge status={b.status} />
    </Link>
  )

  return (
    <div>
      <PageHeader title="Calendario" />
      <div className="mb-4 grid grid-cols-3 rounded-full bg-ink-800 p-1">
        {(['day', 'week', 'month'] as View[]).map((v) => (
          <button key={v} onClick={() => set({ vista: v })} className={`rounded-full py-2 text-sm font-bold ${view === v ? 'bg-accent text-white' : 'text-zinc-300'}`}>
            {{ day: 'Día', week: 'Semana', month: 'Mes' }[v]}
          </button>
        ))}
      </div>

      {error && <ErrorBox>{error}</ErrorBox>}

      {view === 'month' && (
        <MonthCalendar month={month} onMonthChange={setMonth} selected={selected} onSelect={(d) => set({ dia: d })} markers={markers} today={today} />
      )}

      {(view === 'week' || view === 'day') && (
        <div className="card p-3">
          <div className="mb-2 flex items-center justify-between">
            <button className="rounded-full p-2 hover:bg-ink-600" onClick={() => set({ dia: addDays(selected, view === 'week' ? -7 : -1) })} aria-label="Anterior">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="font-bold">{view === 'day' ? fmtDayLabel(selected) : `${MONTHS[wm - 1]} ${wy}`}</span>
            <button className="rounded-full p-2 hover:bg-ink-600" onClick={() => set({ dia: addDays(selected, view === 'week' ? 7 : 1) })} aria-label="Siguiente">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          {view === 'week' && (
            <div className="grid grid-cols-7 gap-1 text-center">
              {weekDays.map((d, i) => (
                <button key={d} onClick={() => set({ dia: d })} className="flex flex-col items-center gap-1 py-1">
                  <span className="text-xs text-zinc-500">{WEEKDAYS_SHORT[i]}</span>
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
                      d === selected ? 'bg-accent text-white' : d === today ? 'ring-1 ring-accent text-accent' : ''
                    }`}
                  >
                    {Number(d.slice(8))}
                  </span>
                  <span className="flex h-1.5 gap-0.5">
                    {(markers[d] ?? []).slice(0, 3).map((c, k) => (
                      <span key={k} className={`h-1.5 w-1.5 rounded-full ${c}`} />
                    ))}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between">
        <button onClick={() => set({ dia: today })} className="text-sm font-semibold text-accent">
          Ir a hoy
        </button>
        <label className="flex items-center gap-2 text-sm text-zinc-400">
          <input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} className="accent-[#2F7CF6]" /> Ver canceladas
        </label>
      </div>

      {loading && !data ? (
        <Spinner />
      ) : view === 'week' ? (
        <div className="mt-3 space-y-4">
          {weekDays.map((d) => (
            <section key={d}>
              <h3 className={`mb-1.5 text-sm font-bold ${d === selected ? 'text-accent' : 'text-zinc-400'}`}>
                {fmtDayLabel(d)} {byDay[d]?.length ? `· ${byDay[d].length}` : ''}
              </h3>
              {byDay[d]?.length ? (
                <div className="card divide-y divide-white/5 overflow-hidden">
                  {byDay[d].map((b) => (
                    <BookingRow key={b.id} b={b} />
                  ))}
                </div>
              ) : (
                <p className="px-1 text-sm text-zinc-600">Sin citas</p>
              )}
            </section>
          ))}
        </div>
      ) : (
        <section className="mt-3">
          <h3 className="mb-1.5 text-sm font-bold text-accent">{fmtDayLabel(selected)}</h3>
          {dayList.length ? (
            <div className="card divide-y divide-white/5 overflow-hidden">
              {dayList.map((b) => (
                <BookingRow key={b.id} b={b} />
              ))}
            </div>
          ) : (
            <p className="card p-4 text-center text-zinc-400">Sin citas este día.</p>
          )}
        </section>
      )}
    </div>
  )
}
