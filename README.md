# Juan Barber — Reservas online + Panel PWA

Web pública de reservas, panel privado instalable en iPhone (PWA) y notificaciones push reales para la barbería **Juan Barber**.

- **Frontend:** React + TypeScript + Vite + Tailwind + React Router + Lucide. Estático, publicado en **GitHub Pages** con GitHub Actions.
- **Backend:** Supabase (PostgreSQL, Auth, Storage, Realtime, Edge Functions).
- **Push:** Web Push estándar (Service Worker + Push API + VAPID) enviado desde una Edge Function. Alternativa por email con Resend.

---

## Estructura

```
.
├── .github/workflows/deploy.yml     # CI: install → typecheck → build → GitHub Pages
├── public/
│   ├── manifest.webmanifest         # PWA (start_url → panel /admin)
│   ├── sw.js                        # Service Worker: caché, push y clic en notificación
│   ├── icons/                       # Iconos Juan Barber (192, 512, maskable, apple-touch)
│   ├── splash/                      # Pantallas de inicio iPhone
│   └── images/                      # Cartel y foto de portada por defecto
├── src/
│   ├── main.tsx, App.tsx            # Rutas (HashRouter) y protección del panel
│   ├── lib/                         # supabase, tipos, fechas/zonas horarias, push
│   ├── hooks/                       # auth, datos, realtime
│   ├── components/ui.tsx            # Logo, stepper, calendario, sheets, etc.
│   └── pages/
│       ├── public/                  # Home, Reservar, Confirmación, Instalar
│       └── admin/                   # Login, Dashboard, Calendario, Cita, Clientes,
│                                    # Servicios, Horarios, Más (notificaciones, negocio, galería)
└── supabase/
    ├── config.toml
    ├── migrations/20261128000000_init.sql   # Esquema completo + RLS + funciones + datos iniciales
    └── functions/
        ├── _shared/                 # CORS y lógica de notificación (push + email)
        ├── create-booking/          # Reserva pública: validación, rate limit, alta, aviso
        └── send-push/               # Prueba de push/email y reintentos (solo propietario)
```

Rutas (con `#` para que nunca den 404 en GitHub Pages):

| Ruta | Descripción |
|---|---|
| `/#/` | Web pública |
| `/#/reservar` | Reserva en 4 pasos |
| `/#/reserva-confirmada` | Confirmación |
| `/#/instalar` | Instrucciones para instalar en iPhone |
| `/#/admin` | Panel (requiere login) |

---

## 1. Crear el proyecto Supabase

1. Entra en <https://supabase.com> → **New project**. Región recomendada: `eu-west` (Europa).
2. **SQL Editor** → pega el contenido completo de `supabase/migrations/20261128000000_init.sql` → **Run**.
   (Alternativa con CLI: `supabase link --project-ref TU_REF` y `supabase db push`.)
3. **Authentication → Sign In / Providers → Email**: desactiva **Allow new users to sign up**. Así nadie puede crearse una cuenta.
4. **Authentication → Users → Add user**: crea el usuario del propietario (email + contraseña) y marca *Auto confirm*.
5. En el **SQL Editor** dale permisos de propietario:
   ```sql
   select public.promote_owner('email-del-propietario@ejemplo.com');
   ```
6. **Project Settings → API**: copia la **Project URL** y la **anon / publishable key**. La `service_role` **no** se usa en el frontend nunca.

La migración crea: tablas, restricciones, políticas RLS, el bucket `media` (imágenes), activa Realtime en `bookings`, horario inicial (L-S 09:30–20:00, descanso L-V 14:00–15:00) y los 4 servicios de ejemplo. Todo editable desde el panel.

## 2. Claves VAPID (push)

```bash
npx web-push generate-vapid-keys
```

Guarda la **Public Key** y la **Private Key**. La pública va al frontend; la privada solo a Supabase.

## 3. Desplegar las Edge Functions

Instala la CLI (<https://supabase.com/docs/guides/cli>) y:

```bash
supabase login
supabase link --project-ref TU_REF

supabase secrets set \
  VAPID_PUBLIC_KEY="..." \
  VAPID_PRIVATE_KEY="..." \
  VAPID_SUBJECT="mailto:tu-email@dominio.com" \
  APP_URL="https://TU_USUARIO.github.io/TU_REPO/" \
  ALLOWED_ORIGINS="https://TU_USUARIO.github.io,http://localhost:5173"

# Opcional: avisos por email (https://resend.com)
supabase secrets set RESEND_API_KEY="re_..." EMAIL_FROM="Juan Barber <avisos@tudominio.com>"

supabase functions deploy create-booking --no-verify-jwt
supabase functions deploy send-push --no-verify-jwt
supabase functions deploy cancel-booking --no-verify-jwt
```

`--no-verify-jwt` es correcto: `create-booking` es público (protegido con validación, honeypot, rate limit y RLS) y `send-push` valida él mismo la sesión y que el usuario sea propietario. `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` los inyecta Supabase automáticamente.

Si usas dominio propio, añádelo a `ALLOWED_ORIGINS` y `APP_URL`.

## 4. Publicar en GitHub Pages

1. Crea el repositorio y sube el proyecto:
   ```bash
   git init && git add . && git commit -m "Juan Barber"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/TU_REPO.git
   git push -u origin main
   ```
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions → pestaña Variables → New repository variable**:

   | Variable | Valor |
   |---|---|
   | `VITE_SUPABASE_URL` | `https://TU_REF.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | anon / publishable key |
   | `VITE_VAPID_PUBLIC_KEY` | clave pública VAPID |
   | `CUSTOM_DOMAIN` | *(opcional)* p. ej. `juanbarber.es` |

   Son valores públicos por diseño (la seguridad la da RLS), por eso van como *Variables* y no como *Secrets*.
4. **Actions → Deploy a GitHub Pages → Run workflow** (o haz cualquier push a `main`).
5. La web queda en `https://TU_USUARIO.github.io/TU_REPO/`.

**Dominio propio:** define `CUSTOM_DOMAIN`, crea en tu DNS un `CNAME` → `TU_USUARIO.github.io` (o los registros A de GitHub para dominio raíz) y en **Settings → Pages** escribe el dominio y activa **Enforce HTTPS**.

La ruta base de Vite es relativa (`./`) y el router usa `#`, así que funciona igual en `usuario.github.io/repo/` y en un dominio propio, sin 404 al recargar.

## 5. Instalar el panel en el iPhone y activar avisos

Requiere **iOS 16.4 o superior** (limitación de Apple para push web).

1. Abre la web en **Safari** → `/#/admin` → inicia sesión.
2. **Compartir → Añadir a pantalla de inicio**.
3. Abre la app desde el icono de Juan Barber (entra directa al panel).
4. **Más → Notificaciones push → Activar notificaciones** y acepta. Llegará un aviso de prueba.

Cada nueva reserva envía: *«Juan Barber: Nueva cita de Carlos. Corte de pelo. Sábado a las 10:30.»* Al pulsarla se abre el detalle de la cita.

Si no hay dispositivo con push activo (o activas «Enviar email en todas las reservas»), se manda email al correo configurado en **Más → Avisos por email** (requiere `RESEND_API_KEY`).

## 6. Desarrollo local

```bash
cp .env.example .env     # rellena las 3 variables VITE_
npm install
npm run dev              # http://localhost:5173
npm run build            # typecheck + build a dist/
```

El Service Worker solo se registra en el build de producción (`npm run build && npm run preview`).

---

## Cómo funciona la reserva

1. El cliente elige servicio → la web pide días abiertos (`get_open_days`) y horas libres (`get_available_slots`) a PostgreSQL.
2. Al confirmar, llama a la Edge Function `create-booking`, que valida datos, aplica rate limit (6 intentos/h por IP, 4/h por teléfono) y ejecuta `create_booking` en la base de datos.
3. `create_booking` (transacción con bloqueo) vuelve a comprobar horario, descansos, festivos/vacaciones/bloqueos, antelación, alineación al intervalo y solapes; impide dos citas activas del mismo teléfono el mismo día y más de 3 pendientes.
4. Además, una restricción `EXCLUDE USING gist` hace **imposible** guardar dos citas activas que se solapen (incluido el tiempo extra entre citas), aunque lleguen a la vez.
5. El precio y la duración se copian del servicio en la base de datos: el cliente no puede manipularlos.
6. Se crea un `notification_event` y se envía el push/email en segundo plano.
7. El panel se actualiza en tiempo real (Supabase Realtime).

## Seguridad

- RLS activo en todas las tablas. El público solo puede leer servicios activos, horarios, galería y datos públicos del negocio (permisos por columna: el email de avisos no es visible).
- El público **no** puede leer ni escribir `bookings`/`customers`: solo reservar a través de la Edge Function.
- El panel exige sesión de Supabase Auth **y** rol `owner/staff` en `profiles` (comprobado en la base de datos con `is_staff()`).
- Registro de usuarios desactivado; contraseñas gestionadas por Supabase Auth (hash bcrypt).
- `service_role` y clave privada VAPID solo existen como secretos de Supabase. `.env` está en `.gitignore`.
- Sesión persistente con refresco automático de token; se puede cerrar sesión y cambiar contraseña desde **Más**.

## Verificación realizada

- `npm run build` (typecheck + Vite) sin errores.
- Migración ejecutada en PostgreSQL 16 dos veces (idempotente) con pruebas: horas libres correctas, descansos y domingos excluidos, festivos, reservas fuera de horario/pasadas/desalineadas rechazadas, duplicado por teléfono rechazado, solape rechazado, **6 reservas simultáneas a la misma hora → solo 1 guardada**, RLS (anónimo y usuario sin rol no ven nada).
- Edge Functions comprobadas con `deno check` y `web-push` probado en Deno (cifrado aes128gcm + firma VAPID).
- Pantallas revisadas en viewport iPhone.

Pendiente de tu lado (requiere tus cuentas): crear el proyecto Supabase, desplegar funciones y la prueba de push real en tu iPhone.

## Área de clientes (`/#/cuenta`)

Los clientes pueden crear su cuenta (email + contraseña) para ver sus citas, cancelarlas (hasta 2 h antes), añadirlas al calendario, valorarlas y elegir si quieren recordatorios por WhatsApp. Las reservas hechas con la sesión iniciada quedan vinculadas a su cuenta. Las valoraciones aparecen en la web pública («Opiniones») y en el Dashboard.

Configuración necesaria en Supabase → Authentication:

1. **Sign In / Providers → Email**: activar «Allow new users to sign up» (las cuentas nuevas nunca tienen acceso al panel: solo quien tenga rol `owner`).
2. Recomendado: desactivar «Confirm email» (el email gratuito de Supabase tiene un límite muy bajo de envíos por hora). Si se deja activado, configurar un SMTP propio (por ejemplo Resend) en Authentication → Emails → SMTP.
3. **URL Configuration**: Site URL = `https://TU_USUARIO.github.io/TU_REPO/` y añadirla también en «Redirect URLs» (necesario para confirmar email y recuperar contraseña).

SQL del área de clientes: `supabase/migrations/20261129000000_client_area.sql`.
