import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import { corsHeaders, json, originAllowed } from '../_shared/cors.ts'

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false }
})

const NOT_FOUND = 'No encontramos ninguna reserva con ese teléfono y ese nombre.'

function normalizePhone(p: string) {
  const d = p.replace(/[^0-9]/g, '').replace(/^00/, '')
  return /^34[6789][0-9]{8}$/.test(d) ? d.slice(2) : d
}

function normalizeName(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-zñ0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
}

function nameMatches(typed: string, stored: string[]) {
  const t = normalizeName(typed)
  if (!t) return false
  const first = t.split(' ')[0]
  return stored.some((s) => {
    const n = normalizeName(s)
    return n === t || n.split(' ')[0] === first
  })
}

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

  const name = String(body.name ?? '').trim()
  const phone = normalizePhone(String(body.phone ?? ''))
  if (name.length < 2 || name.length > 80) return json(req, { error: 'Escribe tu nombre.' }, 400)
  if (!/^[0-9]{6,15}$/.test(phone)) return json(req, { error: 'Escribe un teléfono válido.' }, 400)

  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown'
  const [{ data: ipOk }, { data: phoneOk }] = await Promise.all([
    admin.rpc('check_rate_limit', { p_key: `login-ip:${await sha256(ip)}`, p_max: 10, p_window_seconds: 3600 }),
    admin.rpc('check_rate_limit', { p_key: `login-phone:${await sha256(phone)}`, p_max: 5, p_window_seconds: 3600 })
  ])
  if (ipOk === false || phoneOk === false) return json(req, { error: 'Demasiados intentos. Prueba de nuevo más tarde.' }, 429)

  const [{ data: customer }, { data: bookings }] = await Promise.all([
    admin.from('customers').select('name').eq('phone', phone).maybeSingle(),
    admin.from('bookings').select('customer_name').eq('customer_phone', phone).limit(50)
  ])
  const stored = [customer?.name, ...(bookings ?? []).map((b) => b.customer_name)].filter(Boolean) as string[]
  if (!stored.length || !nameMatches(name, stored)) return json(req, { error: NOT_FOUND }, 401)

  const fullName = customer?.name ?? stored[0]
  const email = `${phone}@tel.juanbarber.local`

  let { data: userId } = await admin.rpc('find_phone_user', { p_phone: phone })
  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      app_metadata: { login_phone: phone },
      user_metadata: { full_name: fullName, phone }
    })
    if (error || !data.user) {
      console.error('createUser', error)
      return json(req, { error: 'No se pudo entrar. Inténtalo de nuevo.' }, 500)
    }
    userId = data.user.id
  }

  const { data: profile } = await admin.from('client_profiles').select('user_id').eq('user_id', userId).maybeSingle()
  if (!profile) await admin.from('client_profiles').insert({ user_id: userId, full_name: fullName, phone })
  await admin.rpc('link_bookings_to_user', { p_user: userId, p_phone: phone })

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (linkError || !link.properties?.hashed_token) {
    console.error('generateLink', linkError)
    return json(req, { error: 'No se pudo entrar. Inténtalo de nuevo.' }, 500)
  }
  return json(req, { token_hash: link.properties.hashed_token })
})
