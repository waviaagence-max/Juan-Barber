export const BOOKINGS_CHANGED = 'jb:bookings-changed'

export function emitBookingsChanged() {
  window.dispatchEvent(new Event(BOOKINGS_CHANGED))
}
