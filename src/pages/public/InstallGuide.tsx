import { Link } from 'react-router-dom'
import { ArrowLeft, Bell, Compass, Home, LogIn, PlusSquare, Share } from 'lucide-react'
import { Logo } from '../../components/ui'
import { isIOS, isStandalone } from '../../lib/push'

const steps = [
  { icon: Compass, title: 'Abre la web en Safari', text: 'En tu iPhone, abre esta misma dirección en Safari (no en Chrome ni dentro de Instagram/WhatsApp). Requiere iOS 16.4 o superior.' },
  { icon: LogIn, title: 'Entra en el panel', text: 'Ve a la sección /admin e inicia sesión con tu cuenta de propietario.' },
  { icon: Share, title: 'Pulsa Compartir', text: 'Toca el botón Compartir (el cuadrado con la flecha hacia arriba) en la barra inferior de Safari.' },
  { icon: PlusSquare, title: '«Añadir a pantalla de inicio»', text: 'Desliza hacia abajo en el menú y elige «Añadir a pantalla de inicio». Comprueba que «Abrir como app web» está activado y pulsa «Añadir».' },
  { icon: Home, title: 'Abre la app desde el icono', text: 'Aparecerá el icono de Juan Barber. Ábrelo desde ahí: entrará directamente en el panel, a pantalla completa.' },
  { icon: Bell, title: 'Activa las notificaciones', text: 'Dentro de la app, ve a «Más» → «Notificaciones» y pulsa «Activar notificaciones». Acepta el permiso. Recibirás un aviso de prueba.' }
]

export default function InstallGuide() {
  const installed = isStandalone()
  return (
    <div className="pt-safe pb-safe min-h-screen bg-ink">
      <div className="mx-auto max-w-xl px-5 py-6">
        <div className="flex items-center justify-between">
          <Link to={installed ? '/admin/mas' : '/admin'} className="rounded-full p-2 hover:bg-ink-700" aria-label="Volver">
            <ArrowLeft className="h-6 w-6" />
          </Link>
          <Logo size="sm" />
          <span className="w-10" />
        </div>
        <h1 className="mt-6 text-3xl font-bold tracking-tight">Instalar en iPhone</h1>
        <p className="mt-2 text-zinc-400">Instala el panel de Juan Barber como app para recibir avisos de nuevas citas.</p>
        {installed && <p className="mt-4 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-300">Ya estás usando la app instalada.</p>}
        {!installed && !isIOS() && (
          <p className="mt-4 rounded-xl bg-accent/10 p-3 text-sm text-accent">
            En Android (Chrome) usa el menú ⋮ → «Instalar aplicación». En escritorio, el icono de instalar de la barra de direcciones.
          </p>
        )}
        <ol className="mt-6 space-y-3">
          {steps.map((s, i) => (
            <li key={s.title} className="card flex gap-4 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent font-bold text-white">{i + 1}</span>
              <div>
                <p className="flex items-center gap-2 font-bold">
                  <s.icon className="h-4 w-4 text-accent" /> {s.title}
                </p>
                <p className="mt-1 text-sm text-zinc-400">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-xs text-zinc-500">
          Apple solo permite notificaciones web en apps añadidas a la pantalla de inicio. Si no te llegan, revisa Ajustes → Notificaciones → Juan Barber.
        </p>
      </div>
    </div>
  )
}
