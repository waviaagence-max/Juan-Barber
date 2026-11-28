import { useState } from 'react'
import { Clock, Pencil, Plus, Scissors, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, unwrap } from '../../hooks/useData'
import { ErrorBox, ImageInput, Sheet, Spinner, Toggle } from '../../components/ui'
import { PageHeader } from './AdminLayout'
import { euros } from '../../lib/format'
import type { Service } from '../../lib/types'

type Form = { id?: string; name: string; description: string; price: string; duration: string; image_url: string | null; active: boolean; sort_order: number }
const empty: Form = { name: '', description: '', price: '', duration: '30', image_url: null, active: true, sort_order: 0 }

export default function Services() {
  const { data, loading, error, reload } = useAsync(
    async () => unwrap(await supabase.from('services').select('*').order('sort_order').order('created_at')) as Service[],
    []
  )
  const [form, setForm] = useState<Form | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const open = (s?: Service) => {
    setErr(null)
    setConfirmDelete(false)
    setForm(
      s
        ? { id: s.id, name: s.name, description: s.description ?? '', price: String(s.price_cents / 100).replace('.', ','), duration: String(s.duration_minutes), image_url: s.image_url, active: s.active, sort_order: s.sort_order }
        : { ...empty, sort_order: (data?.length ?? 0) + 1 }
    )
  }

  const toggle = async (s: Service) => {
    await supabase.from('services').update({ active: !s.active }).eq('id', s.id)
    reload()
  }

  const save = async () => {
    if (!form) return
    const price = Math.round(parseFloat(form.price.replace(',', '.')) * 100)
    const duration = parseInt(form.duration, 10)
    if (form.name.trim().length < 2) return setErr('El nombre es obligatorio')
    if (!Number.isFinite(price) || price < 0) return setErr('Precio no válido')
    if (!Number.isFinite(duration) || duration < 5 || duration > 480) return setErr('Duración entre 5 y 480 minutos')
    setSaving(true)
    const row = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      price_cents: price,
      duration_minutes: duration,
      image_url: form.image_url,
      active: form.active,
      sort_order: form.sort_order
    }
    const { error } = form.id ? await supabase.from('services').update(row).eq('id', form.id) : await supabase.from('services').insert(row)
    setSaving(false)
    if (error) return setErr(error.message)
    setForm(null)
    reload()
  }

  const remove = async () => {
    if (!form?.id) return
    const { error } = await supabase.from('services').delete().eq('id', form.id)
    if (error) {
      setErr(error.code === '23503' ? 'Este servicio tiene citas asociadas. Desactívalo en lugar de eliminarlo.' : error.message)
      setConfirmDelete(false)
      return
    }
    setForm(null)
    reload()
  }

  return (
    <div>
      <PageHeader
        title="Servicios"
        action={
          <button className="btn-primary py-2 text-sm" onClick={() => open()}>
            <Plus className="h-4 w-4" /> Nuevo
          </button>
        }
      />
      {loading && <Spinner />}
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="space-y-3">
        {data?.map((s) => (
          <div key={s.id} className={`card flex items-center gap-3 p-3 ${s.active ? '' : 'opacity-60'}`}>
            <button onClick={() => open(s)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-ink-700">
                {s.image_url ? <img src={s.image_url} alt="" className="h-full w-full object-cover" /> : <Scissors className="h-6 w-6 text-accent" />}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-bold">{s.name}</span>
                <span className="flex items-center gap-2 text-sm text-zinc-400">
                  <span className="font-bold text-accent">{euros(s.price_cents)}</span> · <Clock className="h-3.5 w-3.5" /> {s.duration_minutes} min
                </span>
              </span>
            </button>
            <button onClick={() => open(s)} className="rounded-full p-2 hover:bg-ink-600" aria-label="Editar">
              <Pencil className="h-4 w-4" />
            </button>
            <Toggle checked={s.active} onChange={() => toggle(s)} label="Activo" />
          </div>
        ))}
      </div>
      <p className="mt-4 rounded-xl border border-accent/20 bg-accent/5 p-3 text-sm text-accent/90">
        Los precios se cobran siempre desde la base de datos: un cliente no puede modificarlos al reservar.
      </p>

      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Editar servicio' : 'Nuevo servicio'}>
        {form && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <div>
              <label className="label">Imagen</label>
              <ImageInput value={form.image_url} onChange={(url) => setForm({ ...form, image_url: url })} folder="services" />
            </div>
            <div>
              <label className="label">Nombre</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} required />
            </div>
            <div>
              <label className="label">Descripción</label>
              <textarea className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={500} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Precio (€)</label>
                <input className="input" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
              </div>
              <div>
                <label className="label">Duración (min)</label>
                <input className="input" type="number" min={5} max={480} step={5} value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} required />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Orden</label>
                <input className="input" type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} />
              </div>
              <div>
                <label className="label">Activo</label>
                <div className="flex h-[50px] items-center">
                  <Toggle checked={form.active} onChange={(v) => setForm({ ...form, active: v })} />
                </div>
              </div>
            </div>
            {err && <ErrorBox>{err}</ErrorBox>}
            <button className="btn-primary w-full" disabled={saving}>
              Guardar
            </button>
            {form.id &&
              (confirmDelete ? (
                <button type="button" className="btn-danger w-full" onClick={remove}>
                  Confirmar eliminación
                </button>
              ) : (
                <button type="button" className="btn-ghost w-full text-red-300" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="h-4 w-4" /> Eliminar servicio
                </button>
              ))}
          </form>
        )}
      </Sheet>
    </div>
  )
}
