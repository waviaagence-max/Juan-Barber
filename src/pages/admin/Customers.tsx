import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Search } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, useSettings, unwrap } from '../../hooks/useData'
import { ErrorBox, Spinner } from '../../components/ui'
import { PageHeader } from './AdminLayout'
import { fmtShortDate } from '../../lib/format'
import type { CustomerStats } from '../../lib/types'

export default function Customers() {
  const { tz } = useSettings()
  const [q, setQ] = useState('')
  const { data, loading, error } = useAsync(
    async () => unwrap(await supabase.from('customer_stats').select('*').order('name')) as CustomerStats[],
    []
  )
  const term = q.trim().toLowerCase()
  const list = (data ?? []).filter((c) => !term || c.name.toLowerCase().includes(term) || c.phone.includes(term.replace(/\s/g, '')))

  return (
    <div>
      <PageHeader title="Clientes" action={<span className="text-sm text-zinc-400">{data?.length ?? 0}</span>} />
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500" />
        <input className="input pl-12" placeholder="Buscar por nombre o teléfono" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {loading && <Spinner />}
      {error && <ErrorBox>{error}</ErrorBox>}
      {data && list.length === 0 && <p className="card p-4 text-center text-zinc-400">{data.length ? 'Sin resultados.' : 'Aún no hay clientes. Aparecerán con la primera reserva.'}</p>}
      <div className="card divide-y divide-white/5 overflow-hidden">
        {list.map((c) => (
          <Link key={c.id} to={`/admin/clientes/${c.id}`} className="flex items-center gap-3 p-3 hover:bg-ink-700">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 font-bold text-accent">
              {c.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{c.name}</span>
              <span className="block text-sm text-zinc-400">{c.phone}</span>
            </span>
            <span className="text-right text-xs text-zinc-400">
              <span className="block font-bold text-bone">{c.total_bookings} citas</span>
              {c.last_visit ? `Última: ${fmtShortDate(c.last_visit, tz)}` : 'Sin visitas'}
            </span>
            <ChevronRight className="h-4 w-4 text-zinc-500" />
          </Link>
        ))}
      </div>
    </div>
  )
}
