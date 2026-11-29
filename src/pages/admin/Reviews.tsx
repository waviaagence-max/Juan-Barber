import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, useSettings } from '../../hooks/useData'
import { ErrorBox, Spinner } from '../../components/ui'
import { PageHeader } from './AdminLayout'
import { fmtShortDate } from '../../lib/format'

interface Row {
  id: string
  rating: number
  comment: string | null
  author_name: string | null
  created_at: string
  booking: { id: string; service_name: string; customer_name: string } | null
}

export default function Reviews() {
  const { tz } = useSettings()
  const { data, loading, error } = useAsync(async () => {
    const { data, error } = await supabase
      .from('reviews')
      .select('id, rating, comment, author_name, created_at, booking:bookings(id, service_name, customer_name)')
      .order('created_at', { ascending: false })
    if (error) throw error
    return data as unknown as Row[]
  }, [])

  const avg = data?.length ? data.reduce((s, r) => s + r.rating, 0) / data.length : 0
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: data?.filter((r) => r.rating === n).length ?? 0 }))

  return (
    <div>
      <PageHeader title="Opiniones" subtitle="Lo que dicen tus clientes" />
      {loading && <Spinner />}
      {error && <ErrorBox>{error}</ErrorBox>}
      {data && (
        <>
          <div className="card flex items-center gap-6 p-5">
            <div className="text-center">
              <p className="text-5xl font-bold">{data.length ? avg.toFixed(1) : '—'}</p>
              <div className="mt-1 flex justify-center gap-0.5">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className={`h-4 w-4 ${i <= Math.round(avg) ? 'fill-accent text-accent' : 'text-zinc-600'}`} />
                ))}
              </div>
              <p className="mt-1 text-xs text-zinc-500">{data.length} valoraciones</p>
            </div>
            <div className="flex-1 space-y-1.5">
              {dist.map((d) => (
                <div key={d.n} className="flex items-center gap-2 text-xs text-zinc-400">
                  <span className="w-3">{d.n}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-600">
                    <div className="bar-grow-x h-full rounded-full bg-accent" style={{ width: `${data.length ? (d.c / data.length) * 100 : 0}%` }} />
                  </div>
                  <span className="w-5 text-right">{d.c}</span>
                </div>
              ))}
            </div>
          </div>
          {data.length === 0 && <p className="card mt-4 p-6 text-center text-zinc-400">Aún no hay valoraciones. Los clientes con cuenta pueden valorar sus citas completadas.</p>}
          <div className="mt-4 space-y-3">
            {data.map((r) => (
              <div key={r.id} className="card p-4">
                <div className="flex items-center justify-between">
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className={`h-4 w-4 ${i <= r.rating ? 'fill-accent text-accent' : 'text-zinc-600'}`} />
                    ))}
                  </div>
                  <span className="text-xs text-zinc-500">{fmtShortDate(r.created_at, tz)}</span>
                </div>
                {r.comment && <p className="mt-2 text-[15px] text-zinc-200">“{r.comment}”</p>}
                <p className="mt-2 text-sm text-zinc-400">
                  {r.booking?.customer_name ?? r.author_name} · {r.booking ? <Link to={`/admin/citas/${r.booking.id}`} className="text-accent">{r.booking.service_name}</Link> : null}
                </p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
