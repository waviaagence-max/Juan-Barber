import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAsync, useSettings, unwrap } from '../../hooks/useData'
import { ErrorBox, Sheet, Spinner, SuccessBox, Toggle } from '../../components/ui'
import { PageHeader } from './AdminLayout'
import { WEEKDAY_NAMES, addDays, fmtShortDate, fmtTime, hhmm, todayKey, zonedToUtc } from '../../lib/format'
import type { BlockKind, BlockedSlot, BusinessBreak, BusinessHour } from '../../lib/types'

const ORDER = [1, 2, 3, 4, 5, 6, 0]
const KIND_LABEL: Record<BlockKind, string> = { block: 'Hora bloqueada', break: 'Descanso puntual', holiday: 'Festivo', vacation: 'Vacaciones', closed: 'Día cerrado' }
const KIND_STYLE: Record<BlockKind, string> = {
  block: 'bg-zinc-500/20 text-zinc-300',
  break: 'bg-sky-500/20 text-sky-300',
  holiday: 'bg-barber-red/20 text-red-300',
  vacation: 'bg-barber-blue/30 text-blue-200',
  closed: 'bg-barber-red/20 text-red-300'
}

export default function Schedule() {
  const settings = useSettings()
  const tz = settings.tz
  const { data, loading, error, reload } = useAsync(async () => {
    const [h, b, bl] = await Promise.all([
      supabase.from('business_hours').select('*').order('weekday'),
      supabase.from('business_breaks').select('*').order('weekday').order('start_time'),
      supabase.from('blocked_slots').select('*').gte('ends_at', new Date().toISOString()).order('starts_at')
    ])
    return { hours: unwrap(h) as BusinessHour[], breaks: unwrap(b) as BusinessBreak[], blocks: unwrap(bl) as BlockedSlot[] }
  }, [])

  const [hours, setHours] = useState<BusinessHour[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [breakForm, setBreakForm] = useState<{ weekday: number; start: string; end: string; label: string } | null>(null)
  const [blockForm, setBlockForm] = useState<{ kind: BlockKind; from: string; to: string; start: string; end: string; reason: string } | null>(null)
  const [rules, setRules] = useState({ slot_interval_minutes: 30, buffer_minutes: 0, min_notice_minutes: 60, max_days_ahead: 60, auto_confirm: false })

  useEffect(() => {
    if (data) setHours(data.hours)
  }, [data])
  useEffect(() => {
    const s = settings.data
    if (s) setRules({ slot_interval_minutes: s.slot_interval_minutes, buffer_minutes: s.buffer_minutes, min_notice_minutes: s.min_notice_minutes, max_days_ahead: s.max_days_ahead, auto_confirm: s.auto_confirm })
  }, [settings.data])

  const flash = (ok: boolean, text: string) => {
    setMsg({ ok, text })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const saveHours = async () => {
    for (const h of hours) {
      if (h.is_open && hhmm(h.close_time) <= hhmm(h.open_time)) return flash(false, `${WEEKDAY_NAMES[h.weekday]}: el cierre debe ser posterior a la apertura`)
    }
    const { error } = await supabase.from('business_hours').upsert(hours.map(({ id, weekday, is_open, open_time, close_time }) => ({ id, weekday, is_open, open_time, close_time })))
    if (error) flash(false, error.message)
    else {
      flash(true, 'Horario semanal guardado')
      reload()
    }
  }

  const saveRules = async () => {
    const { error } = await supabase.from('business_settings').update(rules).eq('id', settings.data!.id)
    if (error) flash(false, error.message)
    else {
      flash(true, 'Reglas de reserva guardadas')
      settings.reload()
    }
  }

  const addBreak = async () => {
    if (!breakForm) return
    if (breakForm.end <= breakForm.start) return flash(false, 'El fin del descanso debe ser posterior al inicio')
    const { error } = await supabase.from('business_breaks').insert({ weekday: breakForm.weekday, start_time: breakForm.start, end_time: breakForm.end, label: breakForm.label || null })
    setBreakForm(null)
    if (error) flash(false, error.message)
    else reload()
  }

  const addBlock = async () => {
    if (!blockForm) return
    const fullDay = blockForm.kind !== 'block' && blockForm.kind !== 'break'
    const to = blockForm.to || blockForm.from
    const starts = fullDay ? zonedToUtc(blockForm.from, '00:00', tz) : zonedToUtc(blockForm.from, blockForm.start, tz)
    const ends = fullDay ? zonedToUtc(addDays(to, 1), '00:00', tz) : zonedToUtc(blockForm.from, blockForm.end, tz)
    if (ends <= starts) return flash(false, 'El final debe ser posterior al inicio')
    const { error } = await supabase.from('blocked_slots').insert({ kind: blockForm.kind, starts_at: starts.toISOString(), ends_at: ends.toISOString(), reason: blockForm.reason || null })
    setBlockForm(null)
    if (error) flash(false, error.message)
    else {
      flash(true, 'Bloqueo añadido. Las citas ya existentes en ese periodo no se cancelan automáticamente: revísalas en el calendario.')
      reload()
    }
  }

  const del = async (table: 'business_breaks' | 'blocked_slots', id: string) => {
    const { error } = await supabase.from(table).delete().eq('id', id)
    if (error) flash(false, error.message)
    else reload()
  }

  if (loading && !data) return <Spinner />
  if (error) return <ErrorBox>{error}</ErrorBox>

  const today = todayKey(tz)

  return (
    <div>
      <PageHeader title="Horarios" />
      {msg && <div className="mb-4">{msg.ok ? <SuccessBox>{msg.text}</SuccessBox> : <ErrorBox>{msg.text}</ErrorBox>}</div>}

      <section className="card p-4">
        <h2 className="mb-3 font-bold">Horario semanal</h2>
        <div className="space-y-2">
          {ORDER.map((wd) => {
            const h = hours.find((x) => x.weekday === wd)
            if (!h) return null
            const patch = (p: Partial<BusinessHour>) => setHours(hours.map((x) => (x.weekday === wd ? { ...x, ...p } : x)))
            return (
              <div key={wd} className="flex flex-wrap items-center gap-2 rounded-xl bg-ink-700/60 p-2.5">
                <span className="w-24 font-semibold">{WEEKDAY_NAMES[wd]}</span>
                <Toggle checked={h.is_open} onChange={(v) => patch({ is_open: v })} label={`Abierto ${WEEKDAY_NAMES[wd]}`} />
                {h.is_open ? (
                  <span className="flex flex-1 items-center justify-end gap-1.5">
                    <input type="time" className="input w-[7.5rem] px-2 py-2" value={hhmm(h.open_time)} onChange={(e) => patch({ open_time: e.target.value })} />
                    <span>–</span>
                    <input type="time" className="input w-[7.5rem] px-2 py-2" value={hhmm(h.close_time)} onChange={(e) => patch({ close_time: e.target.value })} />
                  </span>
                ) : (
                  <span className="flex-1 text-right text-sm text-red-300">Cerrado</span>
                )}
              </div>
            )
          })}
        </div>
        <button className="btn-primary mt-4 w-full" onClick={saveHours}>
          Guardar horario
        </button>
      </section>

      <section className="card mt-4 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">Descansos semanales</h2>
          <button className="btn-ghost py-2 text-sm" onClick={() => setBreakForm({ weekday: 1, start: '14:00', end: '15:00', label: '' })}>
            <Plus className="h-4 w-4" /> Añadir
          </button>
        </div>
        {data!.breaks.length === 0 && <p className="text-sm text-zinc-400">Sin descansos.</p>}
        <div className="space-y-2">
          {ORDER.flatMap((wd) => data!.breaks.filter((b) => b.weekday === wd)).map((b) => (
            <div key={b.id} className="flex items-center justify-between rounded-xl bg-ink-700/60 px-3 py-2">
              <span>
                <span className="font-semibold">{WEEKDAY_NAMES[b.weekday]}</span> · {hhmm(b.start_time)}–{hhmm(b.end_time)}
                {b.label && <span className="text-zinc-400"> · {b.label}</span>}
              </span>
              <button onClick={() => del('business_breaks', b.id)} className="rounded-full p-2 text-red-300 hover:bg-ink-600" aria-label="Eliminar">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="card mt-4 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">Festivos, vacaciones y bloqueos</h2>
          <button className="btn-ghost py-2 text-sm" onClick={() => setBlockForm({ kind: 'block', from: today, to: '', start: '10:00', end: '11:00', reason: '' })}>
            <Plus className="h-4 w-4" /> Añadir
          </button>
        </div>
        {data!.blocks.length === 0 && <p className="text-sm text-zinc-400">No hay bloqueos próximos.</p>}
        <div className="space-y-2">
          {data!.blocks.map((b) => {
            const full = b.kind !== 'block' && b.kind !== 'break'
            const lastDay = new Date(new Date(b.ends_at).getTime() - 1)
            return (
              <div key={b.id} className="flex items-center gap-3 rounded-xl bg-ink-700/60 px-3 py-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${KIND_STYLE[b.kind]}`}>{KIND_LABEL[b.kind]}</span>
                <span className="flex-1 text-sm">
                  {full
                    ? `${fmtShortDate(b.starts_at, tz)}${fmtShortDate(lastDay, tz) !== fmtShortDate(b.starts_at, tz) ? ` → ${fmtShortDate(lastDay, tz)}` : ''}`
                    : `${fmtShortDate(b.starts_at, tz)} · ${fmtTime(b.starts_at, tz)}–${fmtTime(b.ends_at, tz)}`}
                  {b.reason && <span className="block text-zinc-400">{b.reason}</span>}
                </span>
                <button onClick={() => del('blocked_slots', b.id)} className="rounded-full p-2 text-red-300 hover:bg-ink-600" aria-label="Eliminar">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )
          })}
        </div>
      </section>

      <section className="card mt-4 p-4">
        <h2 className="mb-3 font-bold">Reglas de reserva</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Intervalo entre horas (min)</label>
            <input className="input" type="number" min={5} max={120} step={5} value={rules.slot_interval_minutes} onChange={(e) => setRules({ ...rules, slot_interval_minutes: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Tiempo extra entre citas (min)</label>
            <input className="input" type="number" min={0} max={120} step={5} value={rules.buffer_minutes} onChange={(e) => setRules({ ...rules, buffer_minutes: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Antelación mínima (min)</label>
            <input className="input" type="number" min={0} step={15} value={rules.min_notice_minutes} onChange={(e) => setRules({ ...rules, min_notice_minutes: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Reservar hasta (días)</label>
            <input className="input" type="number" min={1} max={365} value={rules.max_days_ahead} onChange={(e) => setRules({ ...rules, max_days_ahead: Number(e.target.value) })} />
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between rounded-xl bg-ink-700/60 p-3">
          <span>
            <span className="block font-semibold">Confirmar automáticamente</span>
            <span className="text-sm text-zinc-400">Si está desactivado, las nuevas citas quedan pendientes</span>
          </span>
          <Toggle checked={rules.auto_confirm} onChange={(v) => setRules({ ...rules, auto_confirm: v })} />
        </div>
        <button className="btn-primary mt-4 w-full" onClick={saveRules}>
          Guardar reglas
        </button>
      </section>

      <Sheet open={!!breakForm} onClose={() => setBreakForm(null)} title="Nuevo descanso">
        {breakForm && (
          <div className="space-y-4">
            <div>
              <label className="label">Día</label>
              <select className="input" value={breakForm.weekday} onChange={(e) => setBreakForm({ ...breakForm, weekday: Number(e.target.value) })}>
                {ORDER.map((d) => (
                  <option key={d} value={d}>
                    {WEEKDAY_NAMES[d]}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Desde</label>
                <input type="time" className="input" value={breakForm.start} onChange={(e) => setBreakForm({ ...breakForm, start: e.target.value })} />
              </div>
              <div>
                <label className="label">Hasta</label>
                <input type="time" className="input" value={breakForm.end} onChange={(e) => setBreakForm({ ...breakForm, end: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="label">Nombre (opcional)</label>
              <input className="input" value={breakForm.label} onChange={(e) => setBreakForm({ ...breakForm, label: e.target.value })} placeholder="Comida" />
            </div>
            <button className="btn-primary w-full" onClick={addBreak}>
              Añadir descanso
            </button>
          </div>
        )}
      </Sheet>

      <Sheet open={!!blockForm} onClose={() => setBlockForm(null)} title="Nuevo bloqueo">
        {blockForm && (
          <div className="space-y-4">
            <div>
              <label className="label">Tipo</label>
              <select className="input" value={blockForm.kind} onChange={(e) => setBlockForm({ ...blockForm, kind: e.target.value as BlockKind })}>
                {(['block', 'break', 'holiday', 'vacation', 'closed'] as BlockKind[]).map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>
            {blockForm.kind === 'block' || blockForm.kind === 'break' ? (
              <>
                <div>
                  <label className="label">Día</label>
                  <input type="date" className="input" min={today} value={blockForm.from} onChange={(e) => setBlockForm({ ...blockForm, from: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Desde</label>
                    <input type="time" className="input" value={blockForm.start} onChange={(e) => setBlockForm({ ...blockForm, start: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Hasta</label>
                    <input type="time" className="input" value={blockForm.end} onChange={(e) => setBlockForm({ ...blockForm, end: e.target.value })} />
                  </div>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Desde</label>
                  <input type="date" className="input" min={today} value={blockForm.from} onChange={(e) => setBlockForm({ ...blockForm, from: e.target.value })} />
                </div>
                <div>
                  <label className="label">Hasta (incl.)</label>
                  <input type="date" className="input" min={blockForm.from} value={blockForm.to} onChange={(e) => setBlockForm({ ...blockForm, to: e.target.value })} />
                </div>
              </div>
            )}
            <div>
              <label className="label">Motivo (opcional)</label>
              <input className="input" value={blockForm.reason} onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })} />
            </div>
            <button className="btn-primary w-full" onClick={addBlock}>
              Añadir
            </button>
          </div>
        )}
      </Sheet>
    </div>
  )
}
