import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CalendarDays, Clock, Loader2, Scissors } from 'lucide-react'
import { FUNCTIONS_URL, supabase } from '../../lib/supabase'
import { useAsync, usePublicSettings, unwrap } from '../../hooks/useData'
import { ErrorBox, Logo, MonthCalendar, Spinner, Stepper } from '../../components/ui'
import { DEFAULT_TZ, addDays, euros, fmtDayLabel, fmtTime, todayKey } from '../../lib/format'
import type { CreatedBooking, Service } from '../../lib/types'
import { useAuth } from '../../hooks/useAuth'
import { getMyProfile } from '../../lib/client'

type Step = 'service' | 'datetime' | 'details'

export default function Booking() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const settings = usePublicSettings()
  const tz = settings.data?.timezone ?? DEFAULT_TZ
  const today = todayKey(tz)
  const maxDay = addDays(today, settings.data?.max_days_ahead ?? 60)

  const services = useAsync(
    async () => unwrap(await supabase.from('services').select('*').eq('active', true).order('sort_order')) as Service[],
    []
  )

  const [step, setStep] = useState<Step>('service')
  const [serviceId, setServiceId] = useState<string | null>(params.get('servicio'))
  const [day, setDay] = useState<string | null>(params.get('fecha'))
  const [month, setMonth] = useState((params.get('fecha') ?? today).slice(0, 7))
  const [slot, setSlot] = useState<string | null>(params.get('hora'))
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [comment, setComment] = useState('')
  const [website, setWebsite] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { session } = useAuth()
  useEffect(() => {
    if (!session) return
    getMyProfile().then((p) => {
      if (!p) return
      setName((n) => n || p.full_name)
      setPhone((x) => x || p.phone)
    })
  }, [session])

  const service = services.data?.find((s) => s.id === serviceId) ?? null

  useEffect(() => {
    if (params.get('servicio') && services.data?.some((s) => s.id === params.get('servicio'))) setStep(params.get('hora') && params.get('fecha') ? 'details' : 'datetime')
  }, [services.data, params])

  const openDays = useAsync(async () => {
    const from = `${month}-01`
    const to = addDays(addDays(from, 31).slice(0, 7) + '-01', -1)
    const { data, error } = await supabase.rpc('get_open_days', { p_from: from, p_to: to })
    if (error) throw error
    const map: Record<string, boolean> = {}
    for (const r of data as { day: string; is_open: boolean }[]) map[r.day] = r.is_open
    return map
  }, [month])

  const slots = useAsync(async () => {
    if (!serviceId || !day) return [] as string[]
    const { data, error } = await supabase.rpc('get_available_slots', { p_service_id: serviceId, p_date: day })
    if (error) throw error
    return (data as string[]) ?? []
  }, [serviceId, day])

  const isDisabled = useMemo(
    () => (d: string) => d < today || d > maxDay || (openDays.data ? openDays.data[d] === false : false),
    [today, maxDay, openDays.data]
  )

  const current = step === 'service' ? 0 : step === 'details' ? 3 : slot ? 2 : 1

  const validPhone = /^\+?[0-9\s().-]{6,20}$/.test(phone.trim()) && phone.replace(/[^0-9]/g, '').length >= 6
  const validName = name.trim().length >= 2

  const submit = async () => {
    if (!service || !slot || !validName || !validPhone) return
    setSubmitting(true)
    setError(null)
    try {
      const { data: anon } = await supabase.auth.getSession()
      const res = await fetch(`${FUNCTIONS_URL}/create-booking`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${anon.session?.access_token ?? import.meta.env.VITE_SUPABASE_ANON_KEY}`
        },
        body: JSON.stringify({
          service_id: service.id,
          starts_at: slot,
          name: name.trim(),
          phone: phone.trim(),
          comment: comment.trim() || null,
          website
        })
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (body.code === 'SLOT_UNAVAILABLE') {
          setSlot(null)
          setStep('datetime')
          slots.reload()
        }
        throw new Error(body.error || 'No se pudo completar la reserva')
      }
      const booking = body.booking as CreatedBooking
      sessionStorage.setItem('jb-last-booking', JSON.stringify({ booking, tz }))
      navigate('/reserva-confirmada', { replace: true, state: { booking, tz } })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="pt-safe min-h-screen bg-ink">
      <div className="relative overflow-hidden border-b border-white/5">
        
        <div className="mx-auto max-w-xl px-5 pb-6 pt-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => (step === 'service' ? navigate('/') : setStep(step === 'details' ? 'datetime' : 'service'))}
              className="rounded-full p-2 hover:bg-ink-700"
              aria-label="Atrás"
            >
              <ArrowLeft className="h-6 w-6" />
            </button>
            <Link to="/">
              <Logo size="sm" />
            </Link>
            <span className="w-10" />
          </div>
          <h1 className="mt-4 text-center text-3xl font-bold tracking-tight">Reservar cita</h1>
          <p className="text-center text-sm text-zinc-400">Elige el servicio, la fecha y la hora</p>
          <div className="mt-6">
            <Stepper steps={['Servicio', 'Fecha', 'Hora', 'Datos']} current={current} />
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-xl px-5 pb-36 pt-6">
        {error && (
          <div className="mb-4">
            <ErrorBox>{error}</ErrorBox>
          </div>
        )}

        {step === 'service' && (
          <section>
            <h2 className="mb-3 text-lg font-bold">Selecciona un servicio</h2>
            {services.loading && <Spinner />}
            {services.error && <ErrorBox>{services.error}</ErrorBox>}
            <div className="space-y-3">
              {services.data?.map((s) => {
                const sel = s.id === serviceId
                return (
                  <button
                    key={s.id}
                    onClick={() => setServiceId(s.id)}
                    className={`card flex w-full items-center gap-4 p-3 text-left transition ${sel ? 'border-accent bg-accent/10' : 'hover:border-white/20'}`}
                  >
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-ink-700" style={{ viewTransitionName: `svc-${s.id}` }}>
                      {s.image_url ? <img src={s.image_url} alt="" className="h-full w-full object-cover" /> : <Scissors className="h-6 w-6 text-accent" />}
                    </div>
                    <div className="flex-1">
                      <p className="font-bold">{s.name}</p>
                      <p className="text-sm text-zinc-400">
                        {euros(s.price_cents)} · {s.duration_minutes} min
                      </p>
                    </div>
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${sel ? 'border-accent' : 'border-zinc-600'}`}>
                      {sel && <span className="h-3 w-3 rounded-full bg-accent" />}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {step === 'datetime' && service && (
          <section>
            <div className="mb-4 flex items-center justify-between rounded-xl bg-ink-800 px-4 py-3 text-sm">
              <span className="font-semibold">{service.name}</span>
              <span className="text-accent">{euros(service.price_cents)}</span>
            </div>
            <h2 className="mb-3 text-lg font-bold">Elige una fecha</h2>
            <MonthCalendar
              month={month}
              onMonthChange={setMonth}
              selected={day}
              onSelect={(d) => {
                setDay(d)
                setSlot(null)
              }}
              isDisabled={isDisabled}
              minMonth={today.slice(0, 7)}
              maxMonth={maxDay.slice(0, 7)}
              today={today}
            />
            {day && (
              <div className="mt-6">
                <h2 className="mb-3 text-lg font-bold">Horas disponibles · {fmtDayLabel(day)}</h2>
                {slots.loading ? (
                  <Spinner />
                ) : slots.error ? (
                  <ErrorBox>{slots.error}</ErrorBox>
                ) : slots.data && slots.data.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {slots.data.map((t) => (
                      <button key={t} onClick={() => setSlot(t)} className={`chip ${slot === t ? 'chip-active' : 'hover:border-white/30'}`}>
                        {fmtTime(t, tz)}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl bg-ink-800 p-4 text-center text-zinc-400">No quedan horas libres este día. Prueba otra fecha.</p>
                )}
              </div>
            )}
          </section>
        )}

        {step === 'details' && service && slot && (
          <section>
            <div className="card mb-6 space-y-2 p-4">
              <p className="flex items-center gap-3">
                <CalendarDays className="h-5 w-5 text-accent" /> {fmtDayLabel(day!)}
              </p>
              <p className="flex items-center gap-3">
                <Clock className="h-5 w-5 text-accent" /> {fmtTime(slot, tz)} · {service.duration_minutes} min
              </p>
              <p className="flex items-center gap-3">
                <Scissors className="h-5 w-5 text-accent" /> {service.name} · <span className="text-accent">{euros(service.price_cents)}</span>
              </p>
            </div>
            <h2 className="mb-3 text-lg font-bold">Tus datos</h2>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault()
                submit()
              }}
            >
              <div>
                <label className="label" htmlFor="name">
                  Nombre
                </label>
                <input id="name" className="input" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" required />
              </div>
              <div>
                <label className="label" htmlFor="phone">
                  Teléfono
                </label>
                <input id="phone" className="input" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="600 000 000" required />
                {phone && !validPhone && <p className="mt-1 text-sm text-red-300">Introduce un teléfono válido</p>}
              </div>
              <div>
                <label className="label" htmlFor="comment">
                  Comentarios <span className="font-normal text-zinc-500">(opcional)</span>
                </label>
                <textarea id="comment" className="input min-h-[90px]" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Algo que Juan deba saber" />
              </div>
              <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} className="absolute -left-[9999px] h-0 w-0 opacity-0" aria-hidden name="website" />
              <p className="text-xs text-zinc-500">Usaremos tu teléfono solo para gestionar tu cita.</p>
            </form>
          </section>
        )}
      </main>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-white/5 bg-ink/95 backdrop-blur">
        <div className="mx-auto max-w-xl px-5 py-3">
          {step === 'service' && (
            <button className="btn-primary w-full text-lg" disabled={!service} onClick={() => setStep('datetime')}>
              Siguiente <ArrowRight className="h-5 w-5" />
            </button>
          )}
          {step === 'datetime' && (
            <button className="btn-primary w-full text-lg" disabled={!slot} onClick={() => setStep('details')}>
              Siguiente <ArrowRight className="h-5 w-5" />
            </button>
          )}
          {step === 'details' && (
            <button className="btn-primary w-full text-lg" disabled={!validName || !validPhone || submitting} onClick={submit}>
              {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
              Confirmar cita <ArrowRight className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
