import React, { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { haptic } from '../lib/haptics'
import { Frost, SantaHat } from './Xmas'
import { Check, ChevronLeft, ChevronRight, ImagePlus, Instagram, Loader2, X } from 'lucide-react'
import { MONTHS, STATUS_LABEL, STATUS_STYLE, WEEKDAYS_SHORT, addDays, weekdayOf } from '../lib/format'
import type { BookingStatus } from '../lib/types'
import { uploadMedia } from '../lib/supabase'

export function BarberPole({ className = 'h-12 w-4' }: { className?: string }) {
  return (
    <span className={`relative inline-flex flex-col items-center ${className}`} aria-hidden>
      <span className="h-[14%] w-[130%] rounded-t-full bg-gradient-to-b from-zinc-100 to-zinc-400" />
      <span className="pole-stripes pole-anim w-full flex-1 rounded-sm shadow-inner" style={{ backgroundSize: '100% 56px' }} />
      <span className="h-[14%] w-[130%] rounded-b-full bg-gradient-to-t from-zinc-100 to-zinc-400" />
    </span>
  )
}

export const LOGO_SRC = `${import.meta.env.BASE_URL}images/logo-juan-barber.webp`

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const h = { sm: 'h-12', md: 'h-16', lg: 'h-28', xl: 'h-40' }[size]
  return (
    <span className="relative inline-block">
      <img src={LOGO_SRC} alt="Juan Barber" className={`${h} w-auto select-none object-contain`} draggable={false} />
      <Frost />
      <SantaHat />
    </span>
  )
}

export function Spinner({ full = false, label }: { full?: boolean; label?: string }) {
  if (full || label)
    return (
      <div className={`flex items-center justify-center gap-2 py-8 text-zinc-400 ${full ? 'min-h-screen' : ''}`}>
        <Loader2 className="h-5 w-5 animate-spin text-accent" />
        {label && <span>{label}</span>}
      </div>
    )
  return (
    <div className="space-y-3 py-2" aria-busy>
      {[0, 1, 2].map((i) => (
        <div key={i} className="skeleton h-[68px] rounded-[20px]" style={{ opacity: 1 - i * 0.25 }} />
      ))}
    </div>
  )
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-barber-red/40 bg-barber-red/10 px-4 py-3 text-sm text-red-200">{children}</div>
}

export function SuccessBox({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{children}</div>
}

export function StatusBadge({ status }: { status: BookingStatus }) {
  return <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-start justify-between">
      {steps.map((label, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={label} className="relative flex flex-1 flex-col items-center">
            {i > 0 && (
              <span className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${i <= current ? 'bg-accent' : 'bg-zinc-700'}`} style={{ marginRight: '1rem' }} />
            )}
            <span
              className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-bold ${
                done ? 'border-accent bg-accent text-white' : active ? 'border-accent bg-accent text-white shadow-accent' : 'border-zinc-600 bg-ink text-zinc-400'
              }`}
            >
              {done ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
            </span>
            <span className={`mt-1.5 text-xs font-semibold ${active || done ? 'text-accent' : 'text-zinc-500'}`}>{label}</span>
          </li>
        )
      })}
    </ol>
  )
}

export function MonthCalendar({
  month,
  onMonthChange,
  selected,
  onSelect,
  isDisabled,
  markers,
  minMonth,
  maxMonth,
  today
}: {
  month: string
  onMonthChange: (m: string) => void
  selected?: string | null
  onSelect: (day: string) => void
  isDisabled?: (day: string) => boolean
  markers?: Record<string, string[]>
  minMonth?: string
  maxMonth?: string
  today: string
}) {
  const [y, m] = month.split('-').map(Number)
  const first = `${month}-01`
  const offset = (weekdayOf(first) + 6) % 7
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const cells: (string | null)[] = Array(offset).fill(null)
  for (let d = 0; d < daysInMonth; d++) cells.push(addDays(first, d))
  while (cells.length % 7) cells.push(null)
  const shift = (n: number) => {
    const dt = new Date(Date.UTC(y, m - 1 + n, 1))
    onMonthChange(dt.toISOString().slice(0, 7))
  }
  const canPrev = !minMonth || month > minMonth
  const canNext = !maxMonth || month < maxMonth
  return (
    <div className="card p-3">
      <div className="mb-2 flex items-center justify-between px-1">
        <button type="button" className="rounded-full p-2 hover:bg-ink-600 disabled:opacity-30" disabled={!canPrev} onClick={() => shift(-1)} aria-label="Mes anterior">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="font-bold">
          {MONTHS[m - 1]} {y}
        </span>
        <button type="button" className="rounded-full p-2 hover:bg-ink-600 disabled:opacity-30" disabled={!canNext} onClick={() => shift(1)} aria-label="Mes siguiente">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-zinc-500">
        {WEEKDAYS_SHORT.map((d) => (
          <span key={d} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (!day) return <span key={i} />
          const disabled = isDisabled?.(day) ?? false
          const isSel = selected === day
          const isToday = day === today
          return (
            <button
              key={day}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(day)}
              className={`relative mx-auto flex h-10 w-10 flex-col items-center justify-center rounded-full text-sm font-semibold transition ${
                isSel ? 'bg-accent text-white shadow-accent' : isToday ? 'ring-1 ring-accent/70 text-accent' : 'hover:bg-ink-600'
              } ${disabled ? 'cursor-not-allowed text-zinc-700 hover:bg-transparent' : ''}`}
            >
              {Number(day.slice(8))}
              {markers?.[day] && (
                <span className="absolute bottom-1 flex gap-0.5">
                  {markers[day].slice(0, 3).map((c, k) => (
                    <span key={k} className={`h-1 w-1 rounded-full ${isSel ? 'bg-ink' : c}`} />
                  ))}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])
  if (!open) return null
  const move = (dy: number, animate: boolean) => {
    const el = panel.current
    if (!el) return
    el.style.transition = animate ? 'transform 0.5s var(--spring-soft)' : 'none'
    el.style.transform = dy ? `translateY(${dy}px)` : ''
  }
  const down = (e: React.PointerEvent) => {
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    if (panel.current) panel.current.style.animation = 'none'
  }
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return
    const raw = e.clientY - drag.current.y
    const dy = raw > 0 ? raw : raw / 5
    drag.current.dy = dy
    move(dy, false)
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const v = d.dy / Math.max(1, performance.now() - d.t)
    if (d.dy > 130 || (d.dy > 40 && v > 0.6)) {
      haptic()
      move(window.innerHeight, true)
      setTimeout(onClose, 220)
    } else move(0, true)
  }
  return (
    <div className="fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        ref={panel}
        className="sheet-in glass-dark pb-safe max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] sm:max-w-lg sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal
      >
        <div className="sheet-grab sticky top-0 z-10 rounded-t-[28px] bg-[#161618]/90 backdrop-blur-xl" onPointerDown={down} onPointerMove={onMove} onPointerUp={up} onPointerCancel={up}>
          <span className="mx-auto block h-[5px] w-10 translate-y-2 rounded-full bg-white/30" />
          <div className="flex items-center justify-between border-b border-white/[0.08] px-5 pb-3 pt-4">
            <h2 className="text-lg font-bold">{title}</h2>
            <button onClick={onClose} onPointerDown={(e) => e.stopPropagation()} className="pressable rounded-full bg-white/10 p-2" aria-label="Cerrar">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

export function Seg<T extends string>({ options, value, onChange, className = '' }: { options: [T, string][]; value: T; onChange: (v: T) => void; className?: string }) {
  const i = Math.max(0, options.findIndex(([k]) => k === value))
  return (
    <div className={`seg ${className}`} role="tablist">
      <span className="seg-thumb" style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${i * 100}%)` }} />
      {options.map(([k, l]) => (
        <button key={k} role="tab" aria-selected={k === value} onClick={() => { haptic(); onChange(k) }}>
          {l}
        </button>
      ))}
    </div>
  )
}

export function TabBar({ tabs, className = '' }: { tabs: { to: string; label: string; icon: React.ElementType; end?: boolean }[]; className?: string }) {
  const { pathname } = useLocation()
  const on = (t: { to: string; end?: boolean }) => (t.end ? pathname === t.to : pathname === t.to || pathname.startsWith(t.to + '/'))
  const i = tabs.findIndex(on)
  return (
    <nav className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(12px,env(safe-area-inset-bottom))] ${className}`}>
      <div className="glass-dark pointer-events-auto relative mx-auto grid max-w-md rounded-full p-1.5" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
        {i >= 0 && <span className="tabbar-thumb" style={{ width: `calc((100% - 12px) / ${tabs.length})`, transform: `translateX(${i * 100}%)` }} />}
        {tabs.map((t, k) => (
          <NavLink key={t.to} to={t.to} end={t.end} onClick={() => haptic()} className={`relative z-10 flex flex-col items-center gap-0.5 rounded-full py-1.5 text-[10.5px] font-semibold transition-colors ${k === i ? 'tab-on text-accent' : 'text-zinc-400'}`}>
            <t.icon className="tab-icon h-[22px] w-[22px]" strokeWidth={k === i ? 2.3 : 1.8} />
            {t.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export function ImageInput({ value, onChange, folder }: { value: string | null; onChange: (url: string | null) => void; folder: string }) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const pick = async (file?: File) => {
    if (!file) return
    setBusy(true)
    setErr(null)
    try {
      onChange(await uploadMedia(file, folder))
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al subir la imagen')
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }
  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-ink-700">
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-6 w-6 text-zinc-500" />}
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" className="btn-ghost py-2 text-sm" onClick={() => ref.current?.click()} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            {value ? 'Cambiar imagen' : 'Subir imagen'}
          </button>
          {value && (
            <button type="button" className="text-left text-sm text-zinc-400 underline" onClick={() => onChange(null)}>
              Quitar imagen
            </button>
          )}
        </div>
      </div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      {err && <p className="mt-2 text-sm text-red-300">{err}</p>}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-accent' : 'bg-zinc-700'}`}
    >
      <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  )
}

export function WhatsAppIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.43 9.43 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44a9.4 9.4 0 0 1 6.68 2.77 9.38 9.38 0 0 1 2.76 6.68c0 5.21-4.24 9.44-9.45 9.44m8.04-17.48A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.7l6.1-1.6a11.33 11.33 0 0 0 5.37 1.37h.01c6.27 0 11.37-5.1 11.37-11.37 0-3.04-1.18-5.89-3.33-8.04" />
    </svg>
  )
}

export function CountUp({ text, ms = 900 }: { text: string; ms?: number }) {
  const m = text.match(/-?\d[\d.]*(?:,\d+)?/)
  const raw = m ? m[0] : ''
  const es = raw.includes(',') || /^-?\d{1,3}(\.\d{3})+$/.test(raw)
  const dec = es ? (raw.split(',')[1]?.length ?? 0) : (raw.split('.')[1]?.length ?? 0)
  const target = m ? parseFloat(es ? raw.replace(/\./g, '').replace(',', '.') : raw) : 0
  const [v, setV] = useState(target)
  const from = useRef(0)
  useEffect(() => {
    if (!m || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setV(target)
      from.current = target
      return
    }
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms)
      const e = 1 - Math.pow(1 - k, 3)
      setV(a + (target - a) * e)
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      from.current = target
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, ms])
  if (!m) return <>{text}</>
  const num = es ? v.toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec)
  return <span className="tabular-nums">{text.slice(0, m.index) + num + text.slice(m.index! + m[0].length)}</span>
}

export const INSTAGRAM = 'steven_peluquero'
export const igUrl = (h?: string | null) => `https://www.instagram.com/${(h || INSTAGRAM).replace(/^@/, '')}`

export function InstagramCard({ handle, className = '' }: { handle?: string | null; className?: string }) {
  const h = (handle || INSTAGRAM).replace(/^@/, '')
  return (
    <a href={igUrl(h)} target="_blank" rel="noreferrer" data-haptic className={`ig-card pressable relative flex items-center gap-4 overflow-hidden rounded-[24px] p-[1.5px] ${className}`}>
      <span className="flex w-full items-center gap-4 rounded-[23px] bg-black/85 p-4">
        <span className="ig-grad flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl">
          <Instagram className="h-7 w-7 text-white" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-zinc-400">Cortes nuevos cada semana</span>
          <span className="block truncate text-[19px] font-bold">@{h}</span>
        </span>
        <span className="ig-grad shrink-0 rounded-full px-4 py-2 text-[15px] font-semibold text-white">Seguir</span>
      </span>
    </a>
  )
}
