import { supabase } from './supabase'
import type { BookingStatus } from './types'

export interface ClientProfile {
  user_id: string
  full_name: string
  phone: string
  reminders_opt_in: boolean
}

export interface MyBooking {
  id: string
  starts_at: string
  ends_at: string
  status: BookingStatus
  service_name: string
  price_cents: number
  duration_minutes: number
  customer_comment: string | null
  rating: number | null
  review_comment: string | null
}

export async function getMyProfile(): Promise<ClientProfile | null> {
  const { data: u } = await supabase.auth.getUser()
  if (!u.user) return null
  const { data } = await supabase.from('client_profiles').select('*').eq('user_id', u.user.id).maybeSingle()
  if (data) return data as ClientProfile
  const meta = u.user.user_metadata as { full_name?: string; phone?: string }
  if (meta?.full_name && meta?.phone) {
    const { data: created } = await supabase
      .from('client_profiles')
      .insert({ user_id: u.user.id, full_name: meta.full_name, phone: meta.phone })
      .select()
      .single()
    return (created as ClientProfile) ?? null
  }
  return null
}

export async function saveMyProfile(p: { full_name: string; phone: string; reminders_opt_in?: boolean }) {
  const { data: u } = await supabase.auth.getUser()
  if (!u.user) throw new Error('Sesión no válida')
  const { error } = await supabase.from('client_profiles').upsert({ user_id: u.user.id, ...p, updated_at: new Date().toISOString() })
  if (error) throw new Error(error.message)
  await supabase.auth.updateUser({ data: { full_name: p.full_name, phone: p.phone } })
}

export async function getMyBookings(): Promise<MyBooking[]> {
  const { data, error } = await supabase.rpc('get_my_bookings')
  if (error) throw new Error(error.message)
  return (data ?? []) as MyBooking[]
}

const ERR: Record<string, string> = {
  TOO_LATE: 'Solo puedes cancelar con al menos 2 horas de antelación. Escríbenos por WhatsApp.',
  NOT_CANCELLABLE: 'Esta cita ya no se puede cancelar.',
  NOT_FOUND: 'No encontramos esta cita en tu cuenta.',
  NOT_RATEABLE: 'Podrás valorar la cita cuando se haya realizado.',
  INVALID_RATING: 'Elige de 1 a 5 estrellas.'
}

function friendly(message: string) {
  const k = Object.keys(ERR).find((x) => message.includes(x))
  return k ? ERR[k] : message
}

export async function cancelMyBooking(id: string) {
  const { data, error } = await supabase.functions.invoke('cancel-booking', { body: { booking_id: id } })
  if (error) {
    const ctx = (error as { context?: Response }).context
    let msg = 'No se pudo cancelar la cita'
    try {
      const b = await ctx?.json()
      if (b?.error) msg = b.error
    } catch {
      msg = friendly(error.message)
    }
    throw new Error(msg)
  }
  return data
}

export async function rateBooking(id: string, rating: number, comment: string) {
  const { error } = await supabase.rpc('rate_booking', { p_id: id, p_rating: rating, p_comment: comment || null })
  if (error) throw new Error(friendly(error.message))
}

export function icsFor(b: MyBooking) {
  const f = (d: string) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const body = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Juan Barber//Reservas//ES',
    'BEGIN:VEVENT',
    `UID:${b.id}@juanbarber`,
    `DTSTAMP:${f(new Date().toISOString())}`,
    `DTSTART:${f(b.starts_at)}`,
    `DTEND:${f(b.ends_at)}`,
    `SUMMARY:Juan Barber · ${b.service_name}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT2H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Cita en Juan Barber',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n')
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(body)}`
}
