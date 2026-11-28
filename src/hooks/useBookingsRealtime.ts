import { useEffect } from 'react'
import { supabase } from '../lib/supabase'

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
    return () => {
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [onChange])
}
