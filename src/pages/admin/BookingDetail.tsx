import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CalendarDays, Check, CheckCheck, Clock, Euro, Loader2, MessageSquare, Phone, Scissors, Trash2, User, UserX, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, useSettings, unwrap } from '../../hooks/useData'
import { ErrorBox, MonthCalendar, Sheet, Spinner, StatusBadge, SuccessBox, WhatsAppIcon } from '../../components/ui'
import { PageHeader } from './AdminLayout'
import { markReminderSent, reminderLink } from '../../lib/reminders'
import { emitBookingsChanged } from '../../lib/events'
import { METHOD_LABEL, finishBooking, undoPayment, type PayMethod } from '../../lib/payments'
import { dayKey, euros, fmtLongDate, fmtTime, todayKey, waLink, zonedToUtc } from '../../lib/format'
import type { Booking, BookingStatus, Service } from '../../lib/types'

export default function BookingDetail() {
  const { id } = useParams()
  const { tz, data: settings } = useSettings()
  const { data: b, loading, error, reload } = useAsync(
    async () => unwrap(await supabase.from('bookings').select('*').eq('id', id!).single()) as Booking,
    [id]
  )
  const review = useAsync(async () => {
    const { data } = await supabase.from('reviews').select('rating, comment').eq('booking_id', id!).maybeSingle()
    return data as { rating: number; comment: string | null } | null
  }, [id])
  const services = useAsync(async () => unwrap(await supabase.from('services').select('*').order('sort_order')) as Service[], [])

  const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const navigate = useNavigate()

  const remove = async () => {
    setBusy('delete')
    setMsg(null)
    const { error, count } = await supabase.from('bookings').delete({ count: 'exact' }).eq('id', id!)
    setBusy(null)
    if (error || !count) {
      setMsg({ ok: false, text: error?.message ?? 'No se ha podido borrar la cita.' })
      setConfirmDelete(false)
      return
    }
    emitBookingsChanged()
    navigate(-1)
  }

  useEffect(() => {
    if (b) setNotes(b.private_notes ?? '')
  }, [b])

  const update = async (patch: Partial<Booking>, label: string) => {
    setBusy(label)
    setMsg(null)
    const { error } = await supabase.from('bookings').update(patch).eq('id', id!)
    setBusy(null)
    if (error) {
      setMsg({ ok: false, text: error.message.includes('bookings_no_overlap') ? 'Ese horario se solapa con otra cita.' : error.message })
      return false
    }
    setMsg({ ok: true, text: 'Cambios guardados' })
    reload()
    emitBookingsChanged()
    return true
  }

  const setStatus = (status: BookingStatus) => update({ status }, status)

  if (loading && !b) return <Spinner />
  if (error || !b) return <ErrorBox>{error ?? 'Cita no encontrada'}</ErrorBox>

  const active = b.status === 'pending' || b.status === 'confirmed'
  const past = new Date(b.starts_at) < new Date()

  return (
    <div>
      <PageHeader title="Cita" back action={<StatusBadge status={b.status} />} />

      <div className="card space-y-3 p-5">
        <p className="flex items-center gap-3 text-lg font-bold">
          <User className="h-5 w-5 text-accent" />
          {b.customer_id ? (
            <Link to={`/admin/clientes/${b.customer_id}`} className="underline decoration-accent/50 underline-offset-4">
              {b.customer_name}
            </Link>
          ) : (
            b.customer_name
          )}
        </p>
        <p className="flex items-center gap-3">
          <CalendarDays className="h-5 w-5 text-accent" /> {fmtLongDate(b.starts_at, tz)}
        </p>
        <p className="flex items-center gap-3">
          <Clock className="h-5 w-5 text-accent" /> {fmtTime(b.starts_at, tz)} – {fmtTime(b.ends_at, tz)} ({b.duration_minutes} min)
        </p>
        <p className="flex items-center gap-3">
          <Scissors className="h-5 w-5 text-accent" /> {b.service_name}
        </p>
        <p className="flex items-center gap-3">
          <Euro className="h-5 w-5 text-accent" /> {euros(b.price_cents)}
        </p>
        {b.customer_comment && (
          <p className="flex items-start gap-3 rounded-xl bg-ink-700 p-3 text-sm">
            <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> {b.customer_comment}
          </p>
        )}
        <div className="flex gap-2 pt-1">
          <a href={`tel:${b.customer_phone}`} className="btn-ghost flex-1 py-2.5 text-sm">
            <Phone className="h-4 w-4" /> {b.customer_phone}
          </a>
          <a
            href={waLink(b.customer_phone, `Hola ${b.customer_name.split(' ')[0]}, te escribo de Juan Barber sobre tu cita del ${fmtLongDate(b.starts_at, tz)} a las ${fmtTime(b.starts_at, tz)}.`)}
            target="_blank"
            rel="noreferrer"
            className="btn flex-1 bg-emerald-500/20 py-2.5 text-sm text-emerald-300"
          >
            <WhatsAppIcon className="h-4 w-4" /> WhatsApp
          </a>
        </div>
      </div>

      {active && (
        <a
          href={reminderLink(settings?.reminder_template, b, tz)}
          target="_blank"
          rel="noreferrer"
          onClick={() => markReminderSent(b.id).then(reload)}
          className="btn mt-3 w-full bg-emerald-600 py-3.5 text-white hover:bg-emerald-500"
        >
          <WhatsAppIcon className="h-5 w-5" /> {b.reminder_sent_at ? 'Reenviar recordatorio' : 'Enviar recordatorio por WhatsApp'}
        </a>
      )}
      {b.reminder_sent_at && (
        <p className="mt-2 text-center text-xs text-emerald-400">
          Recordatorio enviado el {fmtLongDate(b.reminder_sent_at, tz)} a las {fmtTime(b.reminder_sent_at, tz)}
        </p>
      )}

      {review.data && (
        <div className="card mt-3 p-4">
          <p className="text-sm text-zinc-400">Valoración del cliente</p>
          <p className="mt-1 text-lg text-accent">{'★'.repeat(review.data.rating)}<span className="text-zinc-600">{'★'.repeat(5 - review.data.rating)}</span></p>
          {review.data.comment && <p className="mt-1 text-sm text-zinc-300">“{review.data.comment}”</p>}
        </div>
      )}
      <FinishPanel b={b} tz={tz} onDone={reload} />

      {msg && <div className="mt-3">{msg.ok ? <SuccessBox>{msg.text}</SuccessBox> : <ErrorBox>{msg.text}</ErrorBox>}</div>}

      <div className="mt-4 grid grid-cols-2 gap-2">
        {b.status === 'pending' && (
          <button className="btn col-span-2 bg-emerald-500 text-ink" disabled={!!busy} onClick={() => setStatus('confirmed')}>
            {busy === 'confirmed' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-5 w-5" />} Confirmar cita
          </button>
        )}
        {(active || b.status === 'completed') && (past || b.status === 'completed') && (
          <button className="btn-ghost" disabled={!!busy} onClick={() => setStatus('no_show')}>
            <UserX className="h-5 w-5 text-zinc-300" /> No presentada
          </button>
        )}
        {active && (
          <button className="btn-ghost" onClick={() => setEditOpen(true)}>
            <CalendarDays className="h-5 w-5 text-accent" /> Modificar
          </button>
        )}
        {active &&
          (confirmCancel ? (
            <button className="btn-danger" disabled={!!busy} onClick={() => setStatus('cancelled').then(() => setConfirmCancel(false))}>
              ¿Seguro? Cancelar
            </button>
          ) : (
            <button className="btn-ghost text-red-300" onClick={() => setConfirmCancel(true)}>
              <X className="h-5 w-5" /> Cancelar
            </button>
          ))}
        {(b.status === 'cancelled' || b.status === 'completed' || b.status === 'no_show') && (
          <button className="btn-ghost" disabled={!!busy} onClick={() => setStatus('confirmed')}>
            <Check className="h-5 w-5 text-emerald-300" /> Reactivar
          </button>
        )}
      </div>

      <div className="card mt-4 p-4">
        <label className="label" htmlFor="notes">
          Notas privadas
        </label>
        <textarea id="notes" className="input min-h-[100px]" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Solo visibles para ti" />
        <button className="btn-primary mt-3 w-full" disabled={busy === 'notes' || notes === (b.private_notes ?? '')} onClick={() => update({ private_notes: notes || null }, 'notes')}>
          Guardar notas
        </button>
      </div>

      <div className="card mt-4 p-4">
        <p className="font-semibold">Borrar cita</p>
        <p className="mt-1 text-sm text-zinc-400">Desaparece del panel y de las estadísticas{b.paid_at ? ', y su cobro deja de contar en Cobros' : ''}. No se puede deshacer.</p>
        {confirmDelete ? (
          <div className="mt-3 flex gap-3">
            <button className="btn-ghost flex-1" disabled={busy === 'delete'} onClick={() => setConfirmDelete(false)}>
              No, dejarla
            </button>
            <button className="btn-danger flex-1" disabled={busy === 'delete'} onClick={remove}>
              <Trash2 className="h-5 w-5" /> Sí, borrar
            </button>
          </div>
        ) : (
          <button className="btn-ghost mt-3 w-full text-red-300" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="h-5 w-5" /> Borrar cita
          </button>
        )}
      </div>

      <p className="mt-4 text-center text-xs text-zinc-600">
        Reservada el {fmtLongDate(b.created_at, tz)} a las {fmtTime(b.created_at, tz)} · {b.source === 'web' ? 'web' : 'panel'}
      </p>

      {editOpen && (
        <RescheduleSheet
          booking={b}
          services={services.data ?? []}
          tz={tz}
          onClose={() => setEditOpen(false)}
          onSave={async (patch) => {
            const ok = await update(patch, 'edit')
            if (ok) setEditOpen(false)
            return ok
          }}
        />
      )}
    </div>
  )
}

function RescheduleSheet({
  booking,
  services,
  tz,
  onClose,
  onSave
}: {
  booking: Booking
  services: Service[]
  tz: string
  onClose: () => void
  onSave: (patch: Partial<Booking>) => Promise<boolean>
}) {
  const today = todayKey(tz)
  const [serviceId, setServiceId] = useState(booking.service_id)
  const [day, setDay] = useState(dayKey(booking.starts_at, tz))
  const [month, setMonth] = useState(day.slice(0, 7))
  const [slot, setSlot] = useState<string | null>(null)
  const [manual, setManual] = useState('')
  const [saving, setSaving] = useState(false)

  const slots = useAsync(async () => {
    const { data, error } = await supabase.rpc('get_available_slots', { p_service_id: serviceId, p_date: day, p_ignore_booking: booking.id })
    if (error) throw error
    return data as string[]
  }, [serviceId, day, booking.id])

  const target = manual ? zonedToUtc(day, manual, tz).toISOString() : slot
  const changedService = serviceId !== booking.service_id

  const save = async () => {
    const patch: Partial<Booking> = {}
    if (changedService) patch.service_id = serviceId
    patch.starts_at = target ?? booking.starts_at
    setSaving(true)
    await onSave(patch)
    setSaving(false)
  }

  return (
    <Sheet open onClose={onClose} title="Modificar cita">
      <label className="label">Servicio</label>
      <select className="input mb-4" value={serviceId} onChange={(e) => { setServiceId(e.target.value); setSlot(null) }}>
        {services.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name} · {euros(s.price_cents)} · {s.duration_minutes} min {s.active ? '' : '(inactivo)'}
          </option>
        ))}
      </select>
      <label className="label">Fecha</label>
      <MonthCalendar month={month} onMonthChange={setMonth} selected={day} onSelect={(d) => { setDay(d); setSlot(null); setManual('') }} today={today} />
      <label className="label mt-4">Hora disponible</label>
      {slots.loading ? (
        <Spinner />
      ) : slots.error ? (
        <ErrorBox>{slots.error}</ErrorBox>
      ) : slots.data?.length ? (
        <div className="grid grid-cols-4 gap-2">
          {slots.data.map((t) => (
            <button key={t} onClick={() => { setSlot(t); setManual('') }} className={`chip text-sm ${slot === t && !manual ? 'chip-active' : ''}`}>
              {fmtTime(t, tz)}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-sm text-zinc-400">No hay huecos libres este día.</p>
      )}
      <label className="label mt-4" htmlFor="manual">
        O una hora concreta
      </label>
      <input id="manual" type="time" step={300} className="input" value={manual} onChange={(e) => setManual(e.target.value)} />
      <p className="mt-1 text-xs text-zinc-500">La base de datos impide guardar si se solapa con otra cita.</p>
      <button className="btn-primary mt-5 w-full" disabled={saving || (!target && !changedService)} onClick={save}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />} Guardar cambios
      </button>
    </Sheet>
  )
}

function FinishPanel({ b, tz, onDone }: { b: Booking; tz: string; onDone: () => void }) {
  const [method, setMethod] = useState<PayMethod>('efectivo')
  const [tip, setTip] = useState('')
  const [showTip, setShowTip] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setErr(null)
    try {
      await fn()
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy(false)
    }
  }
  if (b.paid_at) {
    return (
      <div className="mt-3 flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
        <CheckCheck className="h-7 w-7 shrink-0 text-emerald-400" />
        <div className="flex-1">
          <p className="font-semibold text-emerald-300">Terminado y cobrado · {euros((b.paid_cents ?? 0) + b.tip_cents)}</p>
          <p className="text-sm text-emerald-200/70">
            {METHOD_LABEL[(b.payment_method ?? 'efectivo') as PayMethod]}
            {b.tip_cents ? ` · propina ${euros(b.tip_cents)}` : ''} · {fmtTime(b.paid_at, tz)}
          </p>
        </div>
        <button className="rounded-lg px-2 py-1 text-xs text-zinc-300 underline" disabled={busy} onClick={() => run(() => undoPayment(b.id))}>
          Deshacer
        </button>
      </div>
    )
  }
  if (b.status === 'cancelled') return null
  const tipCents = Math.round(parseFloat((tip || '0').replace(',', '.')) * 100) || 0
  return (
    <div className="mt-3 rounded-2xl border border-white/[0.06] bg-ink-800 p-3">
      <div className="mb-3 grid grid-cols-3 gap-2">
        {(['efectivo', 'tarjeta', 'bizum'] as PayMethod[]).map((m) => (
          <button key={m} onClick={() => setMethod(m)} className={`chip py-2 text-sm ${method === m ? 'chip-active' : ''}`}>
            {METHOD_LABEL[m]}
          </button>
        ))}
      </div>
      {showTip ? (
        <input className="input mb-3" inputMode="decimal" placeholder="Propina en € (opcional)" value={tip} onChange={(e) => setTip(e.target.value)} />
      ) : (
        <button onClick={() => setShowTip(true)} className="mb-3 text-sm text-accent">
          + Añadir propina
        </button>
      )}
      <button disabled={busy} onClick={() => run(() => finishBooking(b, method, tipCents))} className="btn w-full bg-emerald-600 py-4 text-lg text-white hover:bg-emerald-500">
        <CheckCheck className="h-6 w-6" /> Terminado · {euros(b.price_cents + tipCents)}
      </button>
      {err && <p className="mt-2 text-sm text-red-300">{err}</p>}
    </div>
  )
}
