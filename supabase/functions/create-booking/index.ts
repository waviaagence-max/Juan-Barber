import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import { corsHeaders, json, originAllowed } from '../_shared/cors.ts'
import { processBookingEvent } from '../_shared/notify.ts'

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false }
})

const ERRORS: Record<string, [number, string]> = {
  SLOT_UNAVAILABLE: [409, 'Esa hora ya no está disponible. Elige otra, por favor.'],
  DUPLICATE_BOOKING: [409, 'Ya tienes una cita ese día con este teléfono.'],
  TOO_MANY_BOOKINGS: [409, 'Has alcanzado el máximo de citas pendientes con este teléfono.'],
  INVALID_NAME: [400, 'Introduce un nombre válido.'],
  INVALID_PHONE: [400, 'Introduce un teléfono válido.'],
  INVALID_COMMENT: [400, 'El comentario es demasiado largo (máx. 500 caracteres).'],
  INVALID_PEOPLE: [400, 'Elige entre 1 y 4 personas.'],
  SERVICE_NOT_FOUND: [400, 'El servicio no existe o no está disponible.']
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) })
  if (req.method !== 'POST') return json(req, { error: 'Método no permitido' }, 405)
  if (!originAllowed(req)) return json(req, { error: 'Origen no permitido' }, 403)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return json(req, { error: 'JSON inválido' }, 400)
  }

  if (typeof body.website === 'string' && body.website.length > 0) {
    return json(req, { error: 'Solicitud rechazada' }, 400)
  }

  const serviceIds = Array.isArray(body.service_ids) ? body.service_ids.map(String) : null
  const serviceId = serviceIds?.[0] ?? String(body.service_id ?? '')
  const startsAt = String(body.starts_at ?? '')
  const name = String(body.name ?? '').trim()
  const phone = String(body.phone ?? '').trim()
  const comment = body.comment ? String(body.comment).trim() : null

  if (serviceIds && (serviceIds.length < 1 || serviceIds.length > 4)) return json(req, { error: ERRORS.INVALID_PEOPLE[1] }, 400)
  if (!UUID.test(serviceId) || (serviceIds && !serviceIds.every((id) => UUID.test(id)))) return json(req, { error: 'Servicio inválido' }, 400)
  const start = new Date(startsAt)
  if (Number.isNaN(start.getTime())) return json(req, { error: 'Fecha inválida' }, 400)
  if (name.length < 2 || name.length > 80) return json(req, { error: ERRORS.INVALID_NAME[1] }, 400)
  if (!/^\+?[0-9\s().-]{6,20}$/.test(phone)) return json(req, { error: ERRORS.INVALID_PHONE[1] }, 400)
  if (comment && comment.length > 500) return json(req, { error: ERRORS.INVALID_COMMENT[1] }, 400)

  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown'
  const ipKey = `ip:${await sha256(ip)}`
  const phoneKey = `phone:${await sha256(phone.replace(/[^0-9+]/g, ''))}`
  const [{ data: ipOk }, { data: phoneOk }] = await Promise.all([
    admin.rpc('check_rate_limit', { p_key: ipKey, p_max: 6, p_window_seconds: 3600 }),
    admin.rpc('check_rate_limit', { p_key: phoneKey, p_max: 4, p_window_seconds: 3600 })
  ])
  if (ipOk === false || phoneOk === false) {
    return json(req, { error: 'Demasiados intentos. Prueba de nuevo más tarde.' }, 429)
  }

  let userId: string | null = null
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (token && token.split('.').length === 3) {
    const { data: u } = await admin.auth.getUser(token)
    userId = u?.user?.id ?? null
  }

  const { data: booking, error } = await admin.rpc('create_booking_v2', {
    p_service_id: serviceId,
    p_start: start.toISOString(),
    p_name: name,
    p_phone: phone,
    p_comment: comment,
    p_user_id: userId,
    p_service_ids: serviceIds
  })

  if (error) {
    const code = Object.keys(ERRORS).find((k) => error.message.includes(k))
    if (code) return json(req, { error: ERRORS[code][1], code }, ERRORS[code][0])
    console.error('create_booking', error)
    return json(req, { error: 'No se pudo crear la reserva. Inténtalo de nuevo.' }, 500)
  }

  const { data: ev } = await admin
    .from('notification_events')
    .select('id')
    .eq('booking_id', booking.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  if (ev) {
    const task = processBookingEvent(admin, ev.id).catch((e) => console.error('notify', e))
    // @ts-ignore EdgeRuntime existe en Supabase Edge Functions
    if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(task)
    else await task
  }

  return json(req, {
    booking: {
      id: booking.id,
      status: booking.status,
      starts_at: booking.starts_at,
      ends_at: booking.ends_at,
      service_name: booking.service_name,
      price_cents: booking.price_cents,
      duration_minutes: booking.duration_minutes,
      customer_name: booking.customer_name,
      people: booking.people
    }
  })
})
