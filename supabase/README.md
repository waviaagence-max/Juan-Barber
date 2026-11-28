# Supabase · Juan Barber

- `migrations/20261128000000_init.sql`: script completo e idempotente. Puede ejecutarse en el SQL Editor o con `supabase db push`.
- `functions/create-booking`: endpoint público de reservas.
- `functions/send-push`: notificación de prueba, email de prueba y reintento de eventos (solo propietario).

Despliegue:

```bash
supabase link --project-ref TU_REF
supabase db push
supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:... APP_URL=... ALLOWED_ORIGINS=...
supabase functions deploy create-booking --no-verify-jwt
supabase functions deploy send-push --no-verify-jwt
```

Dar permisos al propietario (tras crear su usuario en Authentication → Users):

```sql
select public.promote_owner('email@ejemplo.com');
```

Reintentar notificaciones fallidas:

```sql
select id, status, error, created_at from notification_events where status = 'failed' order by created_at desc;
```
