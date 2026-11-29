import { useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { BOOKINGS_CHANGED } from '../lib/events'

export function useBookingsRealtime(onChange: () => void) {
  useEffect(() => {
    const channel = supabase
      .channel(`bookings-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => onChange())
      .subscribe()
    const onVisible = () => {
      if (document.visibilityState === 'visible') onChange()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener(BOOKINGS_CHANGED, onChange)
    window.addEventListener('focus', onChange)
    return () => {
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener(BOOKINGS_CHANGED, onChange)
      window.removeEventListener('focus', onChange)
    }
  }, [onChange])
}
