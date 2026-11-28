import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { DEFAULT_TZ } from '../lib/format'
import { PUBLIC_SETTINGS_COLUMNS, type PublicSettings, type Settings } from '../lib/types'

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps)
  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setData(await run())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado')
    } finally {
      setLoading(false)
    }
  }, [run])
  useEffect(() => {
    reload()
  }, [reload])
  return { data, error, loading, reload, setData }
}

export function usePublicSettings() {
  return useAsync(async () => {
    const { data, error } = await supabase.from('business_settings').select(PUBLIC_SETTINGS_COLUMNS).limit(1).single()
    if (error) throw error
    return data as unknown as PublicSettings
  }, [])
}

export function useSettings() {
  const r = useAsync(async () => {
    const { data, error } = await supabase.from('business_settings').select('*').limit(1).single()
    if (error) throw error
    return data as Settings
  }, [])
  return { ...r, tz: r.data?.timezone ?? DEFAULT_TZ }
}

export function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}
