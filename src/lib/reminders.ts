import { supabase } from './supabase'
import { fmtTime, waLink } from './format'
import type { Booking } from './types'

export const DEFAULT_REMINDER =
  'Hola {nombre} 👋 Te recordamos tu cita en Juan Barber el {fecha} a las {hora} para {servicio}. Si no puedes venir, avísanos respondiendo a este mensaje. ¡Te esperamos! 💈'

export function reminderText(template: string | null | undefined, b: Pick<Booking, 'customer_name' | 'service_name' | 'starts_at'>, tz: string) {
  const fecha = new Intl.DateTimeFormat('es-ES', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(b.starts_at))
  return (template || DEFAULT_REMINDER)
    .replaceAll('{nombre}', b.customer_name.split(' ')[0])
    .replaceAll('{servicio}', b.service_name)
    .replaceAll('{fecha}', fecha)
    .replaceAll('{hora}', fmtTime(b.starts_at, tz))
}

export function reminderLink(template: string | null | undefined, b: Booking, tz: string) {
  return waLink(b.customer_phone, reminderText(template, b, tz))
}

export async function markReminderSent(id: string) {
  await supabase.from('bookings').update({ reminder_sent_at: new Date().toISOString() }).eq('id', id)
}
