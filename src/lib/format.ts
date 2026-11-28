import type { BookingStatus } from './types'

export const DEFAULT_TZ = 'Europe/Madrid'
export const WEEKDAYS_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
export const WEEKDAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
export const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

export function euros(cents: number) {
  const v = cents / 100
  return `${Number.isInteger(v) ? v : v.toFixed(2).replace('.', ',')}€`
}

export function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function parts(d: Date, tz: string) {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).formatToParts(d)
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value)
  return { y: get('year'), m: get('month'), d: get('day'), h: get('hour') % 24, mi: get('minute'), s: get('second') }
}

function offsetMinutes(d: Date, tz: string) {
  const p = parts(d, tz)
  return (Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(d.getTime() / 1000) * 1000) / 60000
}

export function zonedToUtc(day: string, time: string, tz: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const guess = Date.UTC(y, m - 1, d, hh, mm)
  const off = offsetMinutes(new Date(guess), tz)
  let t = guess - off * 60000
  const off2 = offsetMinutes(new Date(t), tz)
  if (off2 !== off) t = guess - off2 * 60000
  return new Date(t)
}

export function dayKey(d: Date | string, tz: string) {
  const p = parts(typeof d === 'string' ? new Date(d) : d, tz)
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`
}

export function todayKey(tz: string) {
  return dayKey(new Date(), tz)
}

export function addDays(day: string, n: number) {
  const [y, m, d] = day.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return dt.toISOString().slice(0, 10)
}

export function weekdayOf(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export function startOfWeek(day: string) {
  const wd = weekdayOf(day)
  return addDays(day, wd === 0 ? -6 : 1 - wd)
}

export function dayRangeUtc(from: string, toExclusive: string, tz: string) {
  return { from: zonedToUtc(from, '00:00', tz).toISOString(), to: zonedToUtc(toExclusive, '00:00', tz).toISOString() }
}

export function fmtTime(d: Date | string, tz: string) {
  return new Intl.DateTimeFormat('es-ES', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date(d))
}

export function fmtLongDate(d: Date | string, tz: string) {
  return cap(
    new Intl.DateTimeFormat('es-ES', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d))
  )
}

export function fmtShortDate(d: Date | string, tz: string) {
  return new Intl.DateTimeFormat('es-ES', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(d))
}

export function fmtDayLabel(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return cap(
    new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(Date.UTC(y, m - 1, d)))
  )
}

export function hhmm(t: string) {
  return t.slice(0, 5)
}

export function phoneDigits(p: string) {
  return p.replace(/[^0-9]/g, '')
}

export function waLink(phone: string, text?: string) {
  let digits = phoneDigits(phone)
  if (digits.length === 9) digits = `34${digits}`
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

export const STATUS_LABEL: Record<BookingStatus, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmada',
  completed: 'Completada',
  cancelled: 'Cancelada',
  no_show: 'No presentada'
}

export const STATUS_STYLE: Record<BookingStatus, string> = {
  pending: 'bg-accent/15 text-accent border-accent/40',
  confirmed: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40',
  completed: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  cancelled: 'bg-barber-red/15 text-red-300 border-barber-red/40',
  no_show: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/40'
}

export const STATUS_DOT: Record<BookingStatus, string> = {
  pending: 'bg-accent',
  confirmed: 'bg-emerald-400',
  completed: 'bg-sky-400',
  cancelled: 'bg-barber-red',
  no_show: 'bg-zinc-500'
}
