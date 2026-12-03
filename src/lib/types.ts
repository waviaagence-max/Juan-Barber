export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show'
export type BlockKind = 'block' | 'break' | 'holiday' | 'vacation' | 'closed'

export interface Service {
  id: string
  name: string
  description: string | null
  price_cents: number
  duration_minutes: number
  image_url: string | null
  active: boolean
  sort_order: number
}

export interface PublicSettings {
  id: string
  name: string
  tagline: string
  subtitle: string
  phone: string | null
  whatsapp: string | null
  address: string | null
  maps_url: string | null
  instagram: string | null
  hero_image_url: string | null
  timezone: string
  slot_interval_minutes: number
  min_notice_minutes: number
  max_days_ahead: number
}

export interface Settings extends PublicSettings {
  buffer_minutes: number
  auto_confirm: boolean
  notify_email: string | null
  email_notifications: boolean
  reminder_template: string
}

export const PUBLIC_SETTINGS_COLUMNS =
  'id,name,tagline,subtitle,phone,whatsapp,address,maps_url,instagram,hero_image_url,timezone,slot_interval_minutes,min_notice_minutes,max_days_ahead'

export interface BusinessHour {
  id: string
  weekday: number
  is_open: boolean
  open_time: string
  close_time: string
}

export interface BusinessBreak {
  id: string
  weekday: number
  start_time: string
  end_time: string
  label: string | null
}

export interface BlockedSlot {
  id: string
  kind: BlockKind
  starts_at: string
  ends_at: string
  reason: string | null
}

export interface Booking {
  id: string
  service_id: string
  customer_id: string | null
  starts_at: string
  ends_at: string
  status: BookingStatus
  customer_name: string
  customer_phone: string
  customer_comment: string | null
  private_notes: string | null
  service_name: string
  price_cents: number
  duration_minutes: number
  people: number
  source: string
  created_at: string
  reminder_sent_at: string | null
  paid_at: string | null
  paid_cents: number | null
  tip_cents: number
  payment_method: 'efectivo' | 'tarjeta' | 'bizum' | null
}

export interface Customer {
  id: string
  name: string
  phone: string
  email: string | null
  notes: string | null
  created_at: string
}

export interface CustomerStats extends Customer {
  total_bookings: number
  last_visit: string | null
  next_booking: string | null
}

export interface GalleryImage {
  id: string
  image_url: string
  caption: string | null
  sort_order: number
}

export interface CreatedBooking {
  id: string
  status: BookingStatus
  starts_at: string
  ends_at: string
  service_name: string
  price_cents: number
  duration_minutes: number
  customer_name: string
  people?: number
}
