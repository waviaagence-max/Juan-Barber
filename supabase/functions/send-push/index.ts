import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import { corsHeaders, json } from '../_shared/cors.ts'
import { processBookingEvent, sendEmail, sendPushToStaff } from '../_shared/notify.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) })
  if (req.method !== 'POST') return json(req, { error: 'Método no permitido' }, 405)

  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return json(req, { error: 'No autorizado' }, 401)

  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false }
  })
  const { data: userData, error: userError } = await userClient.auth.getUser(token)
  if (userError || !userData.user) return json(req, { error: 'No autorizado' }, 401)
  const { data: isStaff } = await userClient.rpc('is_staff')
  if (!isStaff) return json(req, { error: 'Prohibido' }, 403)

  let body: Record<string, unknown> = {}
  try {
    body = await req.json()
  } catch {
    body = {}
  }

  if (body.action === 'retry' && typeof body.event_id === 'string') {
    const result = await processBookingEvent(admin, body.event_id)
    return json(req, result)
  }

  if (body.action === 'test-email') {
    const { data: s } = await admin.from('business_settings').select('notify_email').limit(1).single()
    if (!s?.notify_email) return json(req, { ok: false, error: 'Configura primero el email de avisos.' }, 400)
    const ok = await sendEmail(s.notify_email, 'Prueba de avisos · Juan Barber', 'Los avisos por email funcionan correctamente.')
    return json(req, { ok, error: ok ? undefined : 'No se pudo enviar. Revisa RESEND_API_KEY y EMAIL_FROM.' }, ok ? 200 : 500)
  }

  const result = await sendPushToStaff(
    admin,
    { title: 'Juan Barber', body: 'Notificaciones activadas correctamente.', path: '#/admin', tag: 'test' },
    userData.user.id
  )
  return json(req, { ok: result.sent > 0, ...result }, result.sent > 0 ? 200 : 500)
})
