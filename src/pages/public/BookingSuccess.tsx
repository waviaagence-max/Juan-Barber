import { InstagramCard } from '../../components/ui'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { CalendarDays, CheckCircle2, Clock, Euro, Scissors } from 'lucide-react'
import { usePublicSettings } from '../../hooks/useData'
import { useAuth } from '../../hooks/useAuth'
import { Logo, WhatsAppIcon } from '../../components/ui'
import { euros, fmtLongDate, fmtTime, waLink } from '../../lib/format'
import type { CreatedBooking } from '../../lib/types'

export default function BookingSuccess() {
  const location = useLocation()
  const settings = usePublicSettings()
  const { session } = useAuth()
  const state = (location.state as { booking: CreatedBooking; tz: string } | null) ??
    (() => {
      try {
        return JSON.parse(sessionStorage.getItem('jb-last-booking') || 'null')
      } catch {
        return null
      }
    })()

  if (!state?.booking) return <Navigate to="/" replace />
  const { booking, tz } = state as { booking: CreatedBooking; tz: string }
  const wa = settings.data?.whatsapp || settings.data?.phone
  const confirmed = booking.status === 'confirmed'
  const msg = `Hola Juan, soy ${booking.customer_name}. He reservado ${booking.service_name} el ${fmtLongDate(booking.starts_at, tz)} a las ${fmtTime(booking.starts_at, tz)}.`

  return (
    <div className="pt-safe pb-safe relative min-h-screen overflow-hidden bg-ink">
      
      <div className="mx-auto flex max-w-md flex-col items-center px-6 py-8 text-center">
        <Logo />
        <CheckCircle2 className="mt-10 h-24 w-24 text-emerald-400" strokeWidth={1.5} />
        <h1 className="mt-4 text-3xl font-bold tracking-tight">¡Cita reservada!</h1>
        <p className="mt-2 text-zinc-300">
          {confirmed ? 'Tu cita ha sido confirmada correctamente.' : 'Hemos recibido tu reserva. Juan la confirmará en breve.'}
        </p>

        <div className="card mt-8 w-full space-y-4 p-5 text-left">
          <p className="flex items-center gap-3">
            <CalendarDays className="h-5 w-5 shrink-0 text-accent" /> {fmtLongDate(booking.starts_at, tz)}
          </p>
          <p className="flex items-center gap-3">
            <Clock className="h-5 w-5 shrink-0 text-accent" /> {fmtTime(booking.starts_at, tz)} · {booking.duration_minutes} min
          </p>
          <p className="flex items-center gap-3">
            <Scissors className="h-5 w-5 shrink-0 text-accent" /> {booking.service_name}
          </p>
          <p className="flex items-center gap-3">
            <Euro className="h-5 w-5 shrink-0 text-accent" /> {euros(booking.price_cents)}
          </p>
        </div>

        <InstagramCard className="mt-6 text-left" />

        {session ? (
          <Link to="/cuenta/reservas" className="btn-primary mt-8 w-full text-lg">
            Ver mis reservas
          </Link>
        ) : (
          <Link to="/" className="btn-primary mt-8 w-full text-lg">
            Volver al inicio
          </Link>
        )}
        {!session && (
          <Link to="/cuenta/entrar" className="mt-3 block text-sm text-accent">
            Crea tu cuenta para ver, cancelar y valorar tus citas →
          </Link>
        )}
        {wa && (
          <a href={waLink(wa, msg)} target="_blank" rel="noreferrer" className="btn mt-4 w-full border border-emerald-500 text-emerald-300 hover:bg-emerald-500/10">
            <WhatsAppIcon /> Contactar por WhatsApp
          </a>
        )}
        <p className="mt-6 text-xs text-zinc-500">Si no puedes acudir, avísanos por WhatsApp o teléfono para liberar la hora.</p>
      </div>
    </div>
  )
}
