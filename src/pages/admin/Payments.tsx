import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, Banknote, CheckCircle2, CreditCard, Euro, HandCoins, Receipt, RotateCcw, Smartphone } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, useSettings, unwrap } from '../../hooks/useData'
import { useBookingsRealtime } from '../../hooks/useBookingsRealtime'
import { CountUp, ErrorBox, Spinner } from '../../components/ui'
import { PageHeader } from './AdminLayout'
import { addDays, dayKey, dayRangeUtc, euros, fmtShortDate, fmtTime, startOfWeek, todayKey, weekdayOf } from '../../lib/format'
import { METHOD_LABEL, finishBooking, undoPayment, type PayMethod } from '../../lib/payments'
import type { Booking } from '../../lib/types'

type Range = 'hoy' | 'semana' | 'mes' | 'anio'
const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const WD = ['D', 'L', 'M', 'X', 'J', 'V', 'S']
const METHOD_ICON: Record<PayMethod, typeof Banknote> = { efectivo: Banknote, tarjeta: CreditCard, bizum: Smartphone }

function periods(r: Range, today: string) {
  if (r === 'hoy') return { from: today, to: addDays(today, 1), pFrom: addDays(today, -1), pTo: today }
  if (r === 'semana') {
    const s = startOfWeek(today)
    return { from: s, to: addDays(s, 7), pFrom: addDays(s, -7), pTo: s }
  }
  if (r === 'mes') {
    const s = `${today.slice(0, 7)}-01`
    const n = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7), 1)).toISOString().slice(0, 10)
    const p = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 2, 1)).toISOString().slice(0, 10)
    return { from: s, to: n, pFrom: p, pTo: s }
  }
  const y = +today.slice(0, 4)
  return { from: `${y}-01-01`, to: `${y + 1}-01-01`, pFrom: `${y - 1}-01-01`, pTo: `${y}-01-01` }
}

const total = (l: Booking[]) => l.reduce((s, b) => s + (b.paid_cents ?? 0) + (b.tip_cents ?? 0), 0)

function Delta({ cur, prev }: { cur: number; prev: number }) {
  if (!prev && !cur) return null
  const pct = prev ? Math.round(((cur - prev) / prev) * 100) : 100
  const up = pct >= 0
  return (
    <span className={`flex items-center text-xs font-medium ${up ? 'text-emerald-400' : 'text-red-400'}`}>
      {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
      {up ? '+' : ''}
      {pct}% vs anterior
    </span>
  )
}

export default function Payments() {
  const { tz } = useSettings()
  const today = todayKey(tz)
  const [range, setRange] = useState<Range>('mes')
  const p = periods(range, today)

  const { data, loading, error, reload } = useAsync(async () => {
    const cur = dayRangeUtc(p.from, p.to, tz)
    const prev = dayRangeUtc(p.pFrom, p.pTo, tz)
    const [c, pr, open] = await Promise.all([
      supabase.from('bookings').select('*').not('paid_at', 'is', null).gte('paid_at', cur.from).lt('paid_at', cur.to).order('paid_at', { ascending: false }),
      supabase.from('bookings').select('paid_cents, tip_cents').not('paid_at', 'is', null).gte('paid_at', prev.from).lt('paid_at', prev.to),
      supabase.from('bookings').select('*').in('status', ['pending', 'confirmed']).lt('starts_at', new Date().toISOString()).order('starts_at', { ascending: false }).limit(20)
    ])
    return { cur: unwrap(c) as Booking[], prev: unwrap(pr) as Booking[], open: unwrap(open) as Booking[] }
  }, [range, tz, p.from])
  useBookingsRealtime(reload)

  const [busy, setBusy] = useState<string | null>(null)
  const act = async (id: string, fn: () => Promise<void>) => {
    setBusy(id)
    try {
      await fn()
      await reload()
    } finally {
      setBusy(null)
    }
  }

  if (loading && !data) return <Spinner />
  if (error) return <ErrorBox>{error}</ErrorBox>
  if (!data) return null

  const sum = total(data.cur)
  const prevSum = total(data.prev)
  const tips = data.cur.reduce((s, b) => s + (b.tip_cents ?? 0), 0)
  const n = data.cur.length
  const avg = n ? Math.round(sum / n) : 0

  let buckets: { label: string; value: number; key: string }[] = []
  if (range === 'anio') {
    buckets = MONTHS.map((m, i) => ({ label: m, key: String(i), value: 0 }))
    data.cur.forEach((b) => (buckets[+dayKey(b.paid_at!, tz).slice(5, 7) - 1].value += (b.paid_cents ?? 0) + b.tip_cents))
  } else if (range === 'hoy') {
    buckets = Array.from({ length: 12 }, (_, i) => ({ label: String(9 + i), key: String(9 + i), value: 0 }))
    data.cur.forEach((b) => {
      const h = +fmtTime(b.paid_at!, tz).slice(0, 2)
      const bk = buckets.find((x) => +x.key === h)
      if (bk) bk.value += (b.paid_cents ?? 0) + b.tip_cents
    })
  } else {
    let d = p.from
    while (d < p.to) {
      buckets.push({ key: d, label: range === 'semana' ? WD[weekdayOf(d)] : String(+d.slice(8)), value: 0 })
      d = addDays(d, 1)
    }
    data.cur.forEach((b) => {
      const bk = buckets.find((x) => x.key === dayKey(b.paid_at!, tz))
      if (bk) bk.value += (b.paid_cents ?? 0) + b.tip_cents
    })
  }
  const max = Math.max(1, ...buckets.map((b) => b.value))

  const byMethod = (['efectivo', 'tarjeta', 'bizum'] as PayMethod[]).map((m) => {
    const l = data.cur.filter((b) => b.payment_method === m)
    return { m, n: l.length, v: total(l) }
  })
  const byService = Object.values(
    data.cur.reduce<Record<string, { name: string; n: number; v: number }>>((acc, b) => {
      acc[b.service_name] ??= { name: b.service_name, n: 0, v: 0 }
      acc[b.service_name].n++
      acc[b.service_name].v += (b.paid_cents ?? 0) + b.tip_cents
      return acc
    }, {})
  ).sort((a, b) => b.v - a.v)

  return (
    <div>
      <PageHeader title="Cobros" subtitle="Ingresos y estadísticas" />
      <div className="mb-4 grid grid-cols-4 rounded-full bg-ink-800 p-1">
        {(
          [
            ['hoy', 'Hoy'],
            ['semana', 'Semana'],
            ['mes', 'Mes'],
            ['anio', 'Año']
          ] as [Range, string][]
        ).map(([k, l]) => (
          <button key={k} onClick={() => setRange(k)} className={`rounded-full py-2 text-sm font-semibold ${range === k ? 'bg-accent text-ink' : 'text-zinc-300'}`}>
            {l}
          </button>
        ))}
      </div>

      <div className="card relative overflow-hidden p-5">
        <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-accent/10 blur-2xl" />
        <p className="text-sm text-zinc-400">Total cobrado</p>
        <p className="mt-1 text-[44px] font-bold leading-none tracking-tight"><CountUp text={euros(sum)} /></p>
        <div className="mt-2">
          <Delta cur={sum} prev={prevSum} />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-3">
        {[
          { icon: Receipt, v: String(n), l: 'Servicios' },
          { icon: Euro, v: euros(avg), l: 'Ticket medio' },
          { icon: HandCoins, v: euros(tips), l: 'Propinas' }
        ].map((k) => (
          <div key={k.l} className="card p-3.5">
            <k.icon className="h-5 w-5 text-accent" strokeWidth={1.8} />
            <p className="mt-2 text-xl font-bold"><CountUp text={String(k.v)} /></p>
            <p className="text-xs text-zinc-400">{k.l}</p>
          </div>
        ))}
      </div>

      <section className="card mt-4 p-4">
        <h2 className="mb-4 font-semibold">{range === 'hoy' ? 'Por hora' : range === 'anio' ? 'Por mes' : 'Por día'}</h2>
        <div className="flex h-40 items-end gap-1">
          {buckets.map((b, bi) => (
            <div key={`${range}-${b.key}`} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <div className={`bar-grow w-full rounded-t-md ${b.value ? 'bg-gradient-to-t from-accent-600 to-accent-300' : 'bg-ink-600'}`} style={{ animationDelay: `${Math.min(bi * 25, 500)}ms`, height: `${Math.max(3, (b.value / max) * 100)}%` }} title={euros(b.value)} />
              {buckets.length <= 14 || +b.label % 5 === 0 || b.label === '1' ? <span className="text-[10px] text-zinc-500">{b.label}</span> : <span className="text-[10px]">&nbsp;</span>}
            </div>
          ))}
        </div>
      </section>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Por método de pago</h2>
          {byMethod.map(({ m, n: c, v }) => {
            const Icon = METHOD_ICON[m]
            return (
              <div key={m} className="mb-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-accent" /> {METHOD_LABEL[m]} <span className="text-zinc-500">· {c}</span>
                  </span>
                  <span className="font-semibold">{euros(v)}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-600">
                  <div className="bar-grow-x h-full rounded-full bg-accent" style={{ width: `${sum ? (v / sum) * 100 : 0}%` }} />
                </div>
              </div>
            )
          })}
        </section>
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Por servicio</h2>
          {byService.length === 0 && <p className="text-sm text-zinc-500">Sin cobros en este periodo.</p>}
          {byService.slice(0, 6).map((s) => (
            <div key={s.name} className="flex items-center justify-between border-b border-white/[0.06] py-2 text-sm last:border-0">
              <span>
                {s.name} <span className="text-zinc-500">× {s.n}</span>
              </span>
              <span className="font-semibold">{euros(s.v)}</span>
            </div>
          ))}
        </section>
      </div>

      {data.open.length > 0 && (
        <section className="card mt-4">
          <div className="border-b border-white/[0.06] px-4 py-3.5">
            <h2 className="font-semibold">Sin cerrar ({data.open.length})</h2>
            <p className="text-xs text-zinc-500">Citas que ya han empezado y aún no están cobradas</p>
          </div>
          {data.open.map((b) => (
            <div key={b.id} className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3 last:border-0">
              <Link to={`/admin/citas/${b.id}`} className="min-w-0 flex-1">
                <p className="truncate font-medium">{b.customer_name}</p>
                <p className="truncate text-sm text-zinc-400">
                  {fmtShortDate(b.starts_at, tz)} {fmtTime(b.starts_at, tz)} · {b.service_name}
                </p>
              </Link>
              <button disabled={busy === b.id} onClick={() => act(b.id, () => finishBooking(b))} className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white">
                <CheckCircle2 className="h-4 w-4" /> {euros(b.price_cents)}
              </button>
            </div>
          ))}
        </section>
      )}

      <section className="card mt-4">
        <div className="border-b border-white/[0.06] px-4 py-3.5">
          <h2 className="font-semibold">Últimos cobros</h2>
        </div>
        {data.cur.length === 0 && <p className="px-4 py-6 text-center text-sm text-zinc-500">Todavía no hay cobros en este periodo.</p>}
        {data.cur.slice(0, 30).map((b) => {
          const Icon = METHOD_ICON[(b.payment_method ?? 'efectivo') as PayMethod]
          return (
            <div key={b.id} className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3 last:border-0">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/10 text-accent">
                <Icon className="h-4 w-4" />
              </span>
              <Link to={`/admin/citas/${b.id}`} className="min-w-0 flex-1">
                <p className="truncate font-medium">{b.customer_name}</p>
                <p className="truncate text-xs text-zinc-400">
                  {fmtShortDate(b.paid_at!, tz)} {fmtTime(b.paid_at!, tz)} · {b.service_name}
                  {b.tip_cents ? ` · propina ${euros(b.tip_cents)}` : ''}
                </p>
              </Link>
              <span className="font-semibold">{euros((b.paid_cents ?? 0) + b.tip_cents)}</span>
              <button disabled={busy === b.id} onClick={() => act(b.id, () => undoPayment(b.id))} className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/5" aria-label="Deshacer cobro">
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          )
        })}
      </section>
    </div>
  )
}
