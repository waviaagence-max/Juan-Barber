import { supabase } from './supabase'

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function pushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export type PushState = 'unsupported' | 'needs-install' | 'no-vapid' | 'denied' | 'default' | 'subscribed' | 'granted'

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null
  try {
    return await navigator.serviceWorker.register('./sw.js', { scope: './' })
  } catch (e) {
    console.error('SW', e)
    return null
  }
}

export async function getPushState(): Promise<PushState> {
  if (isIOS() && !isStandalone()) return 'needs-install'
  if (!pushSupported()) return 'unsupported'
  if (!VAPID) return 'no-vapid'
  if (Notification.permission === 'denied') return 'denied'
  const reg = await navigator.serviceWorker.getRegistration('./')
  const sub = await reg?.pushManager.getSubscription()
  if (sub) return 'subscribed'
  return Notification.permission === 'granted' ? 'granted' : 'default'
}

function b64ToUint8(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

async function saveSubscription(sub: PushSubscription) {
  const { data: u } = await supabase.auth.getUser()
  if (!u.user) throw new Error('Sesión no válida')
  const json = sub.toJSON()
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: u.user.id,
      endpoint: sub.endpoint,
      p256dh: json.keys?.p256dh ?? '',
      auth: json.keys?.auth ?? '',
      user_agent: navigator.userAgent.slice(0, 250)
    },
    { onConflict: 'endpoint' }
  )
  if (error) throw error
}

export async function enablePush() {
  if (!VAPID) throw new Error('Falta VITE_VAPID_PUBLIC_KEY en la configuración')
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Permiso de notificaciones denegado')
  const reg = (await navigator.serviceWorker.getRegistration('./')) ?? (await registerServiceWorker())
  if (!reg) throw new Error('No se pudo registrar el Service Worker')
  await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(VAPID) })
  }
  await saveSubscription(sub)
}

export async function refreshSubscription() {
  if (!pushSupported() || Notification.permission !== 'granted' || !VAPID) return
  const reg = await navigator.serviceWorker.getRegistration('./')
  if (!reg) return
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(VAPID) })
  await saveSubscription(sub)
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration('./')
  const sub = await reg?.pushManager.getSubscription()
  if (sub) {
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  }
}

export async function sendTestPush() {
  const { data, error } = await supabase.functions.invoke('send-push', { body: { action: 'test' } })
  if (error) throw new Error(await errorMessage(error, 'No se pudo enviar la notificación de prueba'))
  return data
}

export async function sendTestEmail() {
  const { data, error } = await supabase.functions.invoke('send-push', { body: { action: 'test-email' } })
  if (error) throw new Error(await errorMessage(error, 'No se pudo enviar el email de prueba'))
  return data
}

export async function errorMessage(error: unknown, fallback: string) {
  const ctx = (error as { context?: Response }).context
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = await ctx.json()
      if (body?.error) return String(body.error)
    } catch {
      return fallback
    }
  }
  return fallback
}
