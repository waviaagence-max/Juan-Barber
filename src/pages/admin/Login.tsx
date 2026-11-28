import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Loader2, Lock, User } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth'
import { ErrorBox, Logo, Spinner } from '../../components/ui'

export default function Login() {
  const { session, isStaff, loading, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (loading) return <Spinner full />
  const from = (location.state as { from?: string } | null)?.from || '/admin'
  if (session && isStaff) return <Navigate to={from} replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) {
      setError(error.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos' : error.message)
      return
    }
    const { data } = await supabase.rpc('is_staff')
    if (!data) {
      setError('Esta cuenta no tiene permisos de administración.')
      await supabase.auth.signOut()
      return
    }
    navigate(from, { replace: true })
  }

  return (
    <div className="pt-safe pb-safe relative flex min-h-screen flex-col overflow-hidden bg-ink">
      <div className="absolute inset-y-0 right-0 w-2 pole-stripes opacity-70" />
      <div className="absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-gold/10 blur-3xl" />
      <div className="relative mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-10">
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>
        <h1 className="mt-8 text-center text-2xl font-bold">Panel de Administración</h1>
        <p className="text-center text-sm text-zinc-400">Gestiona tus citas y clientes</p>
        {session && !isStaff && (
          <div className="mt-6">
            <ErrorBox>
              Esta cuenta no tiene permisos de administración.{' '}
              <button className="underline" onClick={signOut}>
                Cerrar sesión
              </button>
            </ErrorBox>
          </div>
        )}
        <form onSubmit={submit} className="mt-8 space-y-3">
          <div className="relative">
            <User className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gold" />
            <input className="input pl-12" type="email" autoComplete="username" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gold" />
            <input className="input pl-12" type="password" autoComplete="current-password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          {error && <ErrorBox>{error}</ErrorBox>}
          <button className="btn-gold w-full text-lg" disabled={busy}>
            {busy && <Loader2 className="h-5 w-5 animate-spin" />} Iniciar sesión
          </button>
        </form>
        <div className="mt-10 flex justify-center gap-6 text-sm text-zinc-500">
          <Link to="/instalar" className="hover:text-gold">
            Instalar en iPhone
          </Link>
          <Link to="/" className="hover:text-gold">
            Web pública
          </Link>
        </div>
      </div>
      <p className="pb-4 text-center text-xs text-zinc-600">Juan Barber © {new Date().getFullYear()}</p>
    </div>
  )
}
