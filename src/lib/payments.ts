import { supabase } from './supabase'
import { emitBookingsChanged } from './events'

export type PayMethod = 'efectivo' | 'tarjeta' | 'bizum'
export const METHOD_LABEL: Record<PayMethod, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', bizum: 'Bizum' }

export async function finishBooking(b: { id: string; price_cents: number }, method: PayMethod = 'efectivo', tipCents = 0) {
  const { error } = await supabase
    .from('bookings')
    .update({ status: 'completed', paid_at: new Date().toISOString(), paid_cents: b.price_cents, payment_method: method, tip_cents: Math.max(0, Math.round(tipCents)) })
    .eq('id', b.id)
  if (error) throw new Error(error.message)
  emitBookingsChanged()
}

export async function undoPayment(id: string) {
  const { error } = await supabase.from('bookings').update({ status: 'confirmed', paid_at: null, paid_cents: null, payment_method: null, tip_cents: 0 }).eq('id', id)
  if (error) throw new Error(error.message)
  emitBookingsChanged()
}
