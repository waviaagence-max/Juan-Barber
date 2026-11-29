import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import { corsHeaders, json } from '../_shared/cors.ts'
import { sendEmail, sendPushToStaff } from '../_shared/notify.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const admin = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

const ERR: Record<string, [number, string]> = {
  TOO_LATE: [409, 'Solo puedes cancelar con al menos 2 horas de antelación. Escríbenos por WhatsApp.'],
  NOT_CANCELLABLE: [409, 'Esta cita ya no se puede cancelar.'],
  NOT_FOUND: [404, 'No encontramos esta cita en tu cuenta.']
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) })
  if (req.method !== 'POST') return json(req, { error: 'Método no permitido' }, 405)
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: u } = await admin.auth.getUser(token)
  if (!u?.user) return json(req, { error: 'Inicia sesión de nuevo' }, 401)

  const body = await req.json().catch(() => ({}))
  const id = String(body.booking_id ?? '')
  const userClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false }
  })
  const { error } = await userClient.rpc('cancel_my_booking', { p_id: id })
  if (error) {
    const k = Object.keys(ERR).find((x) => error.message.includes(x))
    return json(req, { error: k ? ERR[k][1] : 'No se pudo cancelar la cita' }, k ? ERR[k][0] : 500)
  }

  const task = (async () => {
    const { data: b } = await admin.from('bookings').select('*').eq('id', id).single()
    const { data: s } = await admin.from('business_settings').select('*').limit(1).single()
    if (!b || !s) return
    const tz = s.timezone
    const d = new Date(b.starts_at)
    const day = new Intl.DateTimeFormat('es-ES', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(d)
    const time = new Intl.DateTimeFormat('es-ES', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(d)
    const text = `${b.customer_name.split(' ')[0]} ha cancelado su cita: ${b.service_name}, ${day} a las ${time}. La hora vuelve a estar libre.`
    const push = await sendPushToStaff(admin, { title: 'Juan Barber · Cita cancelada', body: text, path: `#/admin/citas/${b.id}`, tag: `cancel-${b.id}` })
    if (s.notify_email && (s.email_notifications || push.sent === 0)) await sendEmail(s.notify_email, `Cita cancelada · ${b.customer_name}`, text)
    await admin.from('notification_events').update({ status: push.sent ? 'sent' : 'failed', sent_at: new Date().toISOString() }).eq('booking_id', id).eq('type', 'cancelled')
  })().catch((e) => console.error('notify cancel', e))
  // @ts-ignore EdgeRuntime existe en Supabase Edge Functions
  if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(task)
  else await task

  return json(req, { ok: true })
})
