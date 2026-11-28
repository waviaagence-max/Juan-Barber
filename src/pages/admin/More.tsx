import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, BellOff, ChevronRight, Clock, Globe, ImagePlus, KeyRound, Loader2, LogOut, Mail, Smartphone, Store, Trash2 } from 'lucide-react'
import { supabase, uploadMedia } from '../../lib/supabase'
import { useAsync, useSettings, unwrap } from '../../hooks/useData'
import { useAuth } from '../../hooks/useAuth'
import { ErrorBox, ImageInput, Sheet, Spinner, SuccessBox, Toggle, WhatsAppIcon } from '../../components/ui'
import { DEFAULT_REMINDER, reminderText } from '../../lib/reminders'
import { PageHeader } from './AdminLayout'
import { disablePush, enablePush, getPushState, sendTestEmail, sendTestPush, type PushState } from '../../lib/push'
import type { GalleryImage, Settings } from '../../lib/types'

const PUSH_TEXT: Record<PushState, string> = {
  unsupported: 'Este navegador no admite notificaciones push. Usa los avisos por email.',
  'needs-install': 'En iPhone, primero instala la app en la pantalla de inicio y ábrela desde el icono.',
  'no-vapid': 'Falta configurar VITE_VAPID_PUBLIC_KEY en el despliegue.',
  denied: 'Has bloqueado las notificaciones. Actívalas en Ajustes → Notificaciones → Juan Barber.',
  default: 'Recibe un aviso en este dispositivo cada vez que alguien reserve.',
  granted: 'Permiso concedido. Pulsa activar para registrar este dispositivo.',
  subscribed: 'Este dispositivo recibe avisos de nuevas citas.'
}

export default function More() {
  const navigate = useNavigate()
  const { signOut, session } = useAuth()
  const settings = useSettings()
  const [pushState, setPushState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [panel, setPanel] = useState<null | 'business' | 'gallery' | 'password'>(null)
  const [email, setEmail] = useState({ notify_email: '', email_notifications: false })

  useEffect(() => {
    getPushState().then(setPushState)
  }, [])
  useEffect(() => {
    if (settings.data) setEmail({ notify_email: settings.data.notify_email ?? '', email_notifications: settings.data.email_notifications })
  }, [settings.data])

  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key)
    setMsg(null)
    try {
      await fn()
      setMsg({ ok: true, text: ok })
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Error' })
    } finally {
      setBusy(null)
      setPushState(await getPushState())
    }
  }

  const saveEmail = () =>
    run(
      'email',
      async () => {
        const { error } = await supabase
          .from('business_settings')
          .update({ notify_email: email.notify_email.trim() || null, email_notifications: email.email_notifications })
          .eq('id', settings.data!.id)
        if (error) throw error
        settings.reload()
      },
      'Avisos por email guardados'
    )

  const logout = async () => {
    await signOut()
    navigate('/admin/login', { replace: true })
  }

  return (
    <div>
      <PageHeader title="Más" />
      {msg && <div className="mb-4">{msg.ok ? <SuccessBox>{msg.text}</SuccessBox> : <ErrorBox>{msg.text}</ErrorBox>}</div>}

      <section className="card p-4">
        <h2 className="mb-1 flex items-center gap-2 font-bold">
          <Bell className="h-5 w-5 text-accent" /> Notificaciones push
        </h2>
        <p className="text-sm text-zinc-400">{pushState ? PUSH_TEXT[pushState] : 'Comprobando…'}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {pushState === 'needs-install' && (
            <Link to="/instalar" className="btn-primary py-2.5 text-sm">
              <Smartphone className="h-4 w-4" /> Cómo instalar
            </Link>
          )}
          {(pushState === 'default' || pushState === 'granted') && (
            <button className="btn-primary py-2.5 text-sm" disabled={busy === 'push'} onClick={() => run('push', async () => { await enablePush(); await sendTestPush() }, 'Notificaciones activadas. Deberías recibir un aviso de prueba.')}>
              {busy === 'push' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />} Activar notificaciones
            </button>
          )}
          {pushState === 'subscribed' && (
            <>
              <button className="btn-primary py-2.5 text-sm" disabled={busy === 'test'} onClick={() => run('test', sendTestPush, 'Notificación de prueba enviada')}>
                {busy === 'test' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />} Enviar prueba
              </button>
              <button className="btn-ghost py-2.5 text-sm" disabled={busy === 'off'} onClick={() => run('off', disablePush, 'Notificaciones desactivadas en este dispositivo')}>
                <BellOff className="h-4 w-4" /> Desactivar
              </button>
            </>
          )}
        </div>
      </section>

      <section className="card mt-4 p-4">
        <h2 className="mb-1 flex items-center gap-2 font-bold">
          <Mail className="h-5 w-5 text-accent" /> Avisos por email
        </h2>
        <p className="text-sm text-zinc-400">Se envía email si no hay ningún dispositivo con push activo, o siempre si activas la opción.</p>
        <input className="input mt-3" type="email" placeholder="tu@email.com" value={email.notify_email} onChange={(e) => setEmail({ ...email, notify_email: e.target.value })} />
        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm">Enviar email en todas las reservas</span>
          <Toggle checked={email.email_notifications} onChange={(v) => setEmail({ ...email, email_notifications: v })} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button className="btn-primary py-2.5 text-sm" disabled={busy === 'email'} onClick={saveEmail}>
            Guardar
          </button>
          <button className="btn-ghost py-2.5 text-sm" disabled={busy === 'temail' || !settings.data?.notify_email} onClick={() => run('temail', sendTestEmail, 'Email de prueba enviado')}>
            {busy === 'temail' && <Loader2 className="h-4 w-4 animate-spin" />} Probar email
          </button>
        </div>
      </section>

      <ReminderTemplate settings={settings.data} onSaved={() => { settings.reload(); setMsg({ ok: true, text: 'Mensaje de recordatorio guardado' }) }} />

      <div className="card mt-4 divide-y divide-white/5 overflow-hidden">
        {[
          { icon: Clock, label: 'Horarios y disponibilidad', onClick: () => navigate('/admin/horarios') },
          { icon: Store, label: 'Datos del negocio', onClick: () => setPanel('business') },
          { icon: ImagePlus, label: 'Galería de la web', onClick: () => setPanel('gallery') },
          { icon: Smartphone, label: 'Instalar en iPhone', onClick: () => navigate('/instalar') },
          { icon: Globe, label: 'Ver web pública', onClick: () => window.open(`${window.location.pathname}#/`, '_blank') },
          { icon: KeyRound, label: 'Cambiar contraseña', onClick: () => setPanel('password') }
        ].map((i) => (
          <button key={i.label} onClick={i.onClick} className="flex w-full items-center gap-3 p-4 text-left hover:bg-ink-700">
            <i.icon className="h-5 w-5 text-accent" />
            <span className="flex-1 font-semibold">{i.label}</span>
            <ChevronRight className="h-4 w-4 text-zinc-500" />
          </button>
        ))}
      </div>

      <button onClick={logout} className="btn-ghost mt-4 w-full text-red-300">
        <LogOut className="h-5 w-5" /> Cerrar sesión
      </button>
      <p className="mt-3 text-center text-xs text-zinc-600">{session?.user.email}</p>

      <Sheet open={panel === 'business'} onClose={() => setPanel(null)} title="Datos del negocio">
        {settings.data && <BusinessForm settings={settings.data} onSaved={() => { settings.reload(); setPanel(null); setMsg({ ok: true, text: 'Datos guardados' }) }} />}
      </Sheet>
      <Sheet open={panel === 'gallery'} onClose={() => setPanel(null)} title="Galería">
        {panel === 'gallery' && <GalleryManager />}
      </Sheet>
      <Sheet open={panel === 'password'} onClose={() => setPanel(null)} title="Cambiar contraseña">
        <PasswordForm onDone={() => { setPanel(null); setMsg({ ok: true, text: 'Contraseña actualizada' }) }} />
      </Sheet>
    </div>
  )
}

function BusinessForm({ settings, onSaved }: { settings: Settings; onSaved: () => void }) {
  const [f, setF] = useState({
    name: settings.name,
    tagline: settings.tagline,
    subtitle: settings.subtitle,
    phone: settings.phone ?? '',
    whatsapp: settings.whatsapp ?? '',
    address: settings.address ?? '',
    maps_url: settings.maps_url ?? '',
    instagram: settings.instagram ?? '',
    hero_image_url: settings.hero_image_url
  })
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const field = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label">{label}</label>
      <input className="input" value={(f[k] as string) ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} />
    </div>
  )
  const save = async () => {
    setSaving(true)
    const clean = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]))
    clean.name = clean.name || 'Juan Barber'
    clean.tagline = clean.tagline || 'Tu barbería de confianza'
    clean.subtitle = clean.subtitle || ''
    const { error } = await supabase.from('business_settings').update(clean).eq('id', settings.id)
    setSaving(false)
    if (error) setErr(error.message)
    else onSaved()
  }
  return (
    <div className="space-y-4">
      <div>
        <label className="label">Foto de portada</label>
        <ImageInput value={f.hero_image_url} onChange={(url) => setF({ ...f, hero_image_url: url })} folder="hero" />
      </div>
      {field('name', 'Nombre')}
      {field('tagline', 'Frase principal', { placeholder: 'Tu barbería de confianza' })}
      {field('subtitle', 'Subtítulo')}
      {field('phone', 'Teléfono', { type: 'tel' })}
      {field('whatsapp', 'WhatsApp (con prefijo, ej. 34600000000)', { type: 'tel' })}
      {field('address', 'Dirección')}
      {field('maps_url', 'Enlace de Google Maps', { type: 'url' })}
      {field('instagram', 'Instagram (usuario)')}
      {err && <ErrorBox>{err}</ErrorBox>}
      <button className="btn-primary w-full" disabled={saving} onClick={save}>
        Guardar
      </button>
    </div>
  )
}

function GalleryManager() {
  const { data, loading, reload } = useAsync(async () => unwrap(await supabase.from('gallery_images').select('*').order('sort_order').order('created_at', { ascending: false })) as GalleryImage[], [])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const add = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    setErr(null)
    try {
      for (const file of Array.from(files)) {
        const url = await uploadMedia(file, 'gallery')
        const { error } = await supabase.from('gallery_images').insert({ image_url: url })
        if (error) throw error
      }
      reload()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al subir')
    } finally {
      setBusy(false)
    }
  }
  const remove = async (g: GalleryImage) => {
    await supabase.from('gallery_images').delete().eq('id', g.id)
    const path = g.image_url.split('/storage/v1/object/public/media/')[1]
    if (path) await supabase.storage.from('media').remove([path])
    reload()
  }
  const caption = async (g: GalleryImage, text: string) => {
    await supabase.from('gallery_images').update({ caption: text || null }).eq('id', g.id)
  }
  return (
    <div>
      <label className="btn-primary w-full cursor-pointer">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Subir fotos
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => add(e.target.files)} />
      </label>
      {err && (
        <div className="mt-3">
          <ErrorBox>{err}</ErrorBox>
        </div>
      )}
      {loading && <Spinner />}
      <div className="mt-4 grid grid-cols-2 gap-3">
        {data?.map((g) => (
          <div key={g.id} className="overflow-hidden rounded-xl bg-ink-700">
            <div className="relative aspect-square">
              <img src={g.image_url} alt="" className="h-full w-full object-cover" />
              <button onClick={() => remove(g)} className="absolute right-2 top-2 rounded-full bg-black/70 p-2 text-red-300" aria-label="Eliminar">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <input className="w-full bg-transparent px-2 py-2 text-sm outline-none" placeholder="Descripción" defaultValue={g.caption ?? ''} onBlur={(e) => caption(g, e.target.value)} />
          </div>
        ))}
      </div>
      {data?.length === 0 && <p className="mt-4 text-center text-sm text-zinc-400">Sube fotos de tus cortes para mostrarlas en la web.</p>}
    </div>
  )
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const save = async () => {
    if (p1.length < 8) return setErr('Mínimo 8 caracteres')
    if (p1 !== p2) return setErr('Las contraseñas no coinciden')
    const { error } = await supabase.auth.updateUser({ password: p1 })
    if (error) setErr(error.message)
    else onDone()
  }
  return (
    <div className="space-y-3">
      <input className="input" type="password" autoComplete="new-password" placeholder="Nueva contraseña" value={p1} onChange={(e) => setP1(e.target.value)} />
      <input className="input" type="password" autoComplete="new-password" placeholder="Repite la contraseña" value={p2} onChange={(e) => setP2(e.target.value)} />
      {err && <ErrorBox>{err}</ErrorBox>}
      <button className="btn-primary w-full" onClick={save}>
        Guardar
      </button>
    </div>
  )
}

function ReminderTemplate({ settings, onSaved }: { settings: Settings | null; onSaved: () => void }) {
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (settings) setText(settings.reminder_template || DEFAULT_REMINDER)
  }, [settings])
  if (!settings) return null
  const preview = reminderText(text, { customer_name: 'Carlos', service_name: 'Fade', starts_at: new Date(Date.now() + 86400000).toISOString() }, settings.timezone)
  const save = async () => {
    setSaving(true)
    const { error } = await supabase.from('business_settings').update({ reminder_template: text.trim() || DEFAULT_REMINDER }).eq('id', settings.id)
    setSaving(false)
    if (!error) onSaved()
  }
  return (
    <section className="card mt-4 p-4">
      <h2 className="mb-1 flex items-center gap-2 font-semibold">
        <WhatsAppIcon className="h-5 w-5 text-emerald-400" /> Recordatorios por WhatsApp
      </h2>
      <p className="text-sm text-zinc-400">
        Mensaje que se abre en WhatsApp al pulsar «Enviar recordatorio». Puedes usar {'{nombre}'}, {'{servicio}'}, {'{fecha}'} y {'{hora}'}.
      </p>
      <textarea className="input mt-3 min-h-[120px]" value={text} onChange={(e) => setText(e.target.value)} maxLength={600} />
      <p className="mt-2 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-100">
        <span className="mb-1 block text-xs text-emerald-400">Vista previa</span>
        {preview}
      </p>
      <button className="btn-primary mt-3 w-full" disabled={saving} onClick={save}>
        Guardar mensaje
      </button>
    </section>
  )
}
