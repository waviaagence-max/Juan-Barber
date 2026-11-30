import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Phone, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, useSettings, unwrap } from '../../hooks/useData'
import { ErrorBox, Sheet, Spinner, StatusBadge, SuccessBox, WhatsAppIcon } from '../../components/ui'
import { PageHeader } from './AdminLayout'
import { emitBookingsChanged } from '../../lib/events'
import { useBookingsRealtime } from '../../hooks/useBookingsRealtime'
import { euros, fmtShortDate, fmtTime, waLink } from '../../lib/format'
import type { Booking, CustomerStats } from '../../lib/types'

export default function CustomerDetail() {
  const { id } = useParams()
  const { tz } = useSettings()
  const { data, loading, error, reload } = useAsync(async () => {
    const [c, b] = await Promise.all([
      supabase.from('customer_stats').select('*').eq('id', id!).single(),
      supabase.from('bookings').select('*').eq('customer_id', id!).order('starts_at', { ascending: false })
    ])
    return { customer: unwrap(c) as CustomerStats, bookings: unwrap(b) as Booking[] }
  }, [id])
  useBookingsRealtime(reload)

  const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [edit, setEdit] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [withBookings, setWithBookings] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const navigate = useNavigate()

  const remove = async () => {
    setDeleting(true)
    setMsg(null)
    if (withBookings) {
      const r = await supabase.from('bookings').delete().eq('customer_id', id!)
      if (r.error) {
        setDeleting(false)
        setMsg({ ok: false, text: r.error.message })
        return
      }
    }
    const { error, count } = await supabase.from('customers').delete({ count: 'exact' }).eq('id', id!)
    setDeleting(false)
    if (error || !count) {
      setMsg({ ok: false, text: error?.message ?? 'No se ha podido borrar el cliente.' })
      setConfirmDelete(false)
      return
    }
    emitBookingsChanged()
    navigate('/admin/clientes', { replace: true })
  }
  const [form, setForm] = useState({ name: '', phone: '', email: '' })

  useEffect(() => {
    if (data) {
      setNotes(data.customer.notes ?? '')
      setForm({ name: data.customer.name, phone: data.customer.phone, email: data.customer.email ?? '' })
    }
  }, [data])

  const save = async (patch: Record<string, string | null>) => {
    setMsg(null)
    const { error } = await supabase.from('customers').update(patch).eq('id', id!)
    if (error) setMsg({ ok: false, text: error.message.includes('customers_phone_key') ? 'Ya existe otro cliente con ese teléfono' : error.message })
    else {
      setMsg({ ok: true, text: 'Cliente actualizado' })
      setEdit(false)
      reload()
    }
  }

  if (loading && !data) return <Spinner />
  if (error || !data) return <ErrorBox>{error ?? 'Cliente no encontrado'}</ErrorBox>
  const { customer: c, bookings } = data
  const spent = bookings.reduce((s, b) => s + (b.paid_at ? (b.paid_cents ?? 0) + (b.tip_cents ?? 0) : b.status === 'completed' ? b.price_cents : 0), 0)
  const noShows = bookings.filter((b) => b.status === 'no_show').length

  return (
    <div>
      <PageHeader title="Cliente" back />
      <div className="flex flex-col items-center text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-accent bg-accent/15 font-display text-4xl text-accent">
          {(c.name ?? '').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
        </span>
        <h2 className="mt-3 text-2xl font-bold">{c.name}</h2>
        <p className="text-zinc-400">{c.phone}</p>
        {c.email && <p className="text-sm text-zinc-500">{c.email}</p>}
        <div className="mt-4 flex gap-2">
          <a href={`tel:${c.phone}`} className="btn-ghost py-2 text-sm">
            <Phone className="h-4 w-4" /> Llamar
          </a>
          <a href={waLink(c.phone)} target="_blank" rel="noreferrer" className="btn bg-emerald-500/20 py-2 text-sm text-emerald-300">
            <WhatsAppIcon className="h-4 w-4" /> WhatsApp
          </a>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2 text-center">
        <div className="card py-3">
          <p className="font-display text-3xl">{c.total_bookings}</p>
          <p className="text-xs text-zinc-400">Reservas</p>
        </div>
        <div className="card py-3">
          <p className="font-display text-xl leading-9">{c.last_visit ? fmtShortDate(c.last_visit, tz) : '—'}</p>
          <p className="text-xs text-zinc-400">Última visita</p>
        </div>
        <div className="card py-3">
          <p className="font-display text-3xl">{euros(spent)}</p>
          <p className="text-xs text-zinc-400">Gastado</p>
        </div>
      </div>
      {noShows > 0 && <p className="mt-2 text-center text-sm text-red-300">{noShows} cita(s) sin presentarse</p>}

      {msg && <div className="mt-3">{msg.ok ? <SuccessBox>{msg.text}</SuccessBox> : <ErrorBox>{msg.text}</ErrorBox>}</div>}

      <h3 className="mb-2 mt-6 font-bold">Historial de citas ({bookings.length})</h3>
      <div className="card divide-y divide-white/5 overflow-hidden">
        {bookings.length === 0 && <p className="p-4 text-center text-zinc-400">Sin citas</p>}
        {bookings.map((b) => (
          <Link key={b.id} to={`/admin/citas/${b.id}`} className="flex items-center gap-3 p-3 text-sm hover:bg-ink-700">
            <span className="w-32 shrink-0">
              {fmtShortDate(b.starts_at, tz)} {fmtTime(b.starts_at, tz)}
            </span>
            <span className="flex-1 truncate text-zinc-300">{b.service_name}</span>
            <StatusBadge status={b.status} />
          </Link>
        ))}
      </div>

      <h3 className="mb-2 mt-6 font-bold">Notas</h3>
      <textarea className="input min-h-[90px]" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Preferencias, alergias, tipo de corte habitual…" />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="btn-ghost" onClick={() => setEdit(true)}>
          Editar cliente
        </button>
        <button className="btn-primary" disabled={notes === (c.notes ?? '')} onClick={() => save({ notes: notes || null })}>
          Guardar notas
        </button>
      </div>

      <div className="card mt-4 p-4">
        <p className="font-semibold">Borrar cliente</p>
        <p className="mt-1 text-sm text-zinc-400">Se elimina su ficha y sus notas. No se puede deshacer.</p>
        {confirmDelete ? (
          <>
            <label className="mt-3 flex items-center gap-3 text-[15px]">
              <input type="checkbox" className="h-5 w-5 accent-[#FF6A00]" checked={withBookings} onChange={(e) => setWithBookings(e.target.checked)} />
              Borrar también sus {bookings.length} citas (dejan de contar en Cobros)
            </label>
            <div className="mt-3 flex gap-3">
              <button className="btn-ghost flex-1" disabled={deleting} onClick={() => setConfirmDelete(false)}>
                No, conservar
              </button>
              <button className="btn-danger flex-1" disabled={deleting} onClick={remove}>
                <Trash2 className="h-5 w-5" /> Sí, borrar
              </button>
            </div>
          </>
        ) : (
          <button className="btn-ghost mt-3 w-full text-red-300" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="h-5 w-5" /> Borrar cliente
          </button>
        )}
      </div>

      <Sheet open={edit} onClose={() => setEdit(false)} title="Editar cliente">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            save({ name: form.name.trim(), phone: form.phone.replace(/[^0-9]/g, '').replace(/^00/, '').replace(/^34(?=[6789]\d{8}$)/, ''), email: form.email.trim() || null })
          }}
        >
          <div>
            <label className="label">Nombre</label>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={80} />
          </div>
          <div>
            <label className="label">Teléfono</label>
            <input className="input" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required pattern="[0-9+ ]{6,20}" />
          </div>
          <div>
            <label className="label">Email</label>
            <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <button className="btn-primary w-full">Guardar</button>
        </form>
      </Sheet>
    </div>
  )
}
