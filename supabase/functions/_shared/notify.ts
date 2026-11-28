import webpush from 'npm:web-push@3.6.7'
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.45.4'

const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY') ?? ''
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY') ?? ''
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com'
const RESEND_KEY = Deno.env.get('RESEND_API_KEY') ?? ''
const EMAIL_FROM = Deno.env.get('EMAIL_FROM') ?? 'Juan Barber <onboarding@resend.dev>'
const APP_URL = Deno.env.get('APP_URL') ?? ''

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE)
}

export type PushMessage = { title: string; body: string; path: string; tag?: string }

type BookingLike = {
  id: string
  customer_name: string
  customer_phone: string
  customer_comment: string | null
  service_name: string
  price_cents: number
  starts_at: string
}

export function describeBooking(b: BookingLike, timezone: string): PushMessage {
  const d = new Date(b.starts_at)
  const now = new Date()
  const fmtDay = new Intl.DateTimeFormat('es-ES', { timeZone: timezone, weekday: 'long' })
  const fmtDate = new Intl.DateTimeFormat('es-ES', { timeZone: timezone, day: 'numeric', month: 'long' })
  const fmtTime = new Intl.DateTimeFormat('es-ES', { timeZone: timezone, hour: '2-digit', minute: '2-digit' })
  const key = new Intl.DateTimeFormat('en-CA', { timeZone: timezone })
  const tomorrow = new Date(now.getTime() + 86400000)
  let when: string
  if (key.format(d) === key.format(now)) when = 'Hoy'
  else if (key.format(d) === key.format(tomorrow)) when = 'Mañana'
  else if (d.getTime() - now.getTime() < 6 * 86400000) when = cap(fmtDay.format(d))
  else when = `${cap(fmtDay.format(d))} ${fmtDate.format(d)}`
  const first = b.customer_name.split(' ')[0]
  return {
    title: 'Juan Barber',
    body: `Nueva cita de ${first}. ${b.service_name}. ${when} a las ${fmtTime.format(d)}.`,
    path: `#/admin/citas/${b.id}`,
    tag: `booking-${b.id}`
  }
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export async function sendPushToStaff(admin: SupabaseClient, msg: PushMessage, userId?: string) {
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return { sent: 0, failed: 0, total: 0, error: 'VAPID no configurado' }
  let q = admin.from('push_subscriptions').select('id, endpoint, p256dh, auth')
  if (userId) q = q.eq('user_id', userId)
  const { data: subs, error } = await q
  if (error) return { sent: 0, failed: 0, total: 0, error: error.message }
  let sent = 0
  let failed = 0
  const errors: string[] = []
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(msg),
          { TTL: 60 * 60 * 24, urgency: 'high', topic: msg.tag?.slice(0, 32).replace(/[^A-Za-z0-9_-]/g, '') }
        )
        sent++
        await admin.from('push_subscriptions').update({ last_used_at: new Date().toISOString() }).eq('id', s.id)
      } catch (e) {
        failed++
        const status = (e as { statusCode?: number }).statusCode
        errors.push(`${status ?? ''} ${(e as Error).message}`)
        if (status === 404 || status === 410) {
          await admin.from('push_subscriptions').delete().eq('id', s.id)
        }
      }
    })
  )
  return { sent, failed, total: subs?.length ?? 0, error: errors.join('; ') || undefined }
}

export async function sendEmail(to: string, subject: string, text: string, link?: string) {
  if (!RESEND_KEY || !to) return false
  const html = `<div style="font-family:Arial,sans-serif;background:#0A0A0B;color:#F5F1E8;padding:24px;border-radius:12px">
    <h2 style="color:#F4B41A;margin:0 0 12px">Juan Barber</h2>
    <p style="font-size:16px;line-height:1.5">${escapeHtml(text).replace(/\n/g, '<br>')}</p>
    ${link ? `<p><a href="${link}" style="display:inline-block;background:#F4B41A;color:#0A0A0B;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:bold">Ver cita</a></p>` : ''}
  </div>`
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, text, html })
  })
  return res.ok
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

export async function processBookingEvent(admin: SupabaseClient, eventId: string) {
  const { data: ev } = await admin.from('notification_events').select('*').eq('id', eventId).single()
  if (!ev) return { ok: false, error: 'event not found' }
  const { data: booking } = await admin.from('bookings').select('*').eq('id', ev.booking_id).single()
  const { data: settings } = await admin.from('business_settings').select('*').limit(1).single()
  if (!booking || !settings) return { ok: false, error: 'booking/settings not found' }

  const msg = describeBooking(booking, settings.timezone)
  const push = await sendPushToStaff(admin, msg)

  let emailed = false
  if (settings.notify_email && (settings.email_notifications || push.sent === 0)) {
    const link = APP_URL ? `${APP_URL.replace(/\/?$/, '/')}${msg.path}` : undefined
    const details = [
      msg.body,
      '',
      `Cliente: ${booking.customer_name}`,
      `Teléfono: ${booking.customer_phone}`,
      `Precio: ${(booking.price_cents / 100).toFixed(2)} €`,
      booking.customer_comment ? `Comentario: ${booking.customer_comment}` : ''
    ].filter(Boolean).join('\n')
    emailed = await sendEmail(settings.notify_email, `Nueva cita · ${booking.customer_name}`, details, link)
  }

  const status = push.sent > 0 ? (push.failed > 0 ? 'partial' : 'sent') : emailed ? 'email' : 'failed'
  await admin
    .from('notification_events')
    .update({ status, sent_at: new Date().toISOString(), error: push.error ?? null })
    .eq('id', eventId)
  return { ok: status !== 'failed', status, push, emailed }
}
