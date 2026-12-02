# Juan Barber

Web de reservas, área de cliente y panel privado (PWA) para Juan Barber, barbero en Arganda del Rey. No hay local: trabaja en casa, así que los textos dicen "barbero", nunca "barbería".

- Producción: https://waviaagence-max.github.io/Juan-Barber/
- Panel: `#/admin` · Área de cliente: `#/cuenta`
- Supabase: proyecto `cxuhypuzoukieokqorxp`

## Comandos

```bash
npm ci
npm run dev          # servidor local (necesita .env, ver .env.example)
npm run typecheck    # tsc --noEmit
npm run build        # typecheck + vite build
```

Publicar = `git push origin main`. El workflow `.github/workflows/deploy.yml` compila y sube a GitHub Pages. No se usa Netlify ni Vercel.

## Arquitectura

- React 18 + TypeScript + Vite + Tailwind + React Router (`HashRouter`, `base: './'`) + lucide-react.
- Supabase: Postgres con RLS, Auth, Realtime y Edge Functions (Deno) en `supabase/functions`.
- `src/pages/public/Home.tsx`: `PublicLayout` (cabecera, cinta, pie) y las páginas Inicio, Servicios, Galería, Horarios y Contacto.
- `src/pages/public/Booking.tsx`: flujo de reserva. Las reservas se crean siempre con la Edge Function `create-booking`, nunca con un insert directo.
- `src/pages/client/Client.tsx`: área de cliente (cuenta opcional con email y contraseña).
- `src/pages/admin/*`: panel. `Dashboard.tsx` es el Resumen, `Payments.tsx` son los Cobros.
- `src/components/ui.tsx`: Logo, Sheet (hoja arrastrable), Seg (selector segmentado), TabBar, CountUp, InstagramCard.
- `src/components/Charts.tsx`: `Bars` y `RankBars`. Un solo eje, un solo color, tooltip al pasar el ratón, tabla oculta para lectores de pantalla.
- `src/lib/format.ts`: fechas siempre en la zona horaria del negocio (`Europe/Madrid`). No usar `new Date().getDay()` ni formatos locales del navegador para lógica de días.
- `src/lib/events.ts` + `hooks/useBookingsRealtime.ts`: cualquier cambio en citas o cobros debe llamar a `emitBookingsChanged()` para que Resumen, Cobros y la ficha de cliente se actualicen.
- `public/sw.js`: al cambiar recursos, sube el número de `CACHE` (`juan-barber-vN`) o los móviles seguirán con la versión antigua.

## Base de datos

Migraciones en `supabase/migrations`. Reglas que no se rompen:

- La disponibilidad y los solapes se validan en Postgres (`create_booking_v2`, restricción `bookings_no_overlap`). No duplicar esa lógica en el cliente.
- El precio y la duración se leen del servicio en el servidor; el cliente no los envía.
- Cobros: `bookings.paid_at`, `paid_cents`, `tip_cents`, `payment_method`. "Cobrado" se calcula por `paid_at`.
- Todo acceso del panel pasa por RLS con `is_staff()`.

## Seguridad

- Nunca poner la `service_role` key ni la clave VAPID privada en el frontend ni en el repositorio. Viven solo como secretos de las Edge Functions.
- En el frontend solo `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y `VITE_VAPID_PUBLIC_KEY` (variables del repositorio en GitHub).
- No pedir permiso de notificaciones al entrar; solo cuando el usuario pulsa el botón.

## Diseño

- Negro (`ink`), naranja (`accent` #FF6A00) y dorado (`gold`) solo para detalles: precios, estrellas, líneas.
- Titulares con `.font-poster` (Big Shoulders Display). Texto con la fuente del sistema.
- Estilo iOS: botones en cápsula (`.btn-primary`, `.btn-outline`), superficies `.glass`, animaciones con `var(--spring)`.
- Primero móvil. En escritorio el panel usa barra lateral y el Resumen y Cobros pasan a varias columnas (`xl:`).
- Español de España, frases cortas. Sin datos inventados: nada de reseñas, cifras o fechas de ejemplo en producción.
- Instagram fijo: `@juan_peluquero` (`INSTAGRAM` en `ui.tsx`).

## Temporal

- Navidad: `src/components/Xmas.tsx` (nieve, gorro y escarcha en el logo). Para quitarlo, eliminar `<Snow />` de `App.tsx` y `<SantaHat />`/`<Frost />` de `ui.tsx` y `Logo3D.tsx`.

## Antes de publicar

1. `npm run build` sin errores.
2. Revisar en móvil (390 px) y en escritorio (1440 px): sin desbordes horizontales.
3. Subir `CACHE` en `public/sw.js`.
