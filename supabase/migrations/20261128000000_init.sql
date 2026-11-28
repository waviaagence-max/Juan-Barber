create extension if not exists btree_gist;
create extension if not exists pgcrypto;

do $$ begin
  create type public.booking_status as enum ('pending','confirmed','completed','cancelled','no_show');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.block_kind as enum ('block','break','holiday','vacation','closed');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'none' check (role in ('none','owner','staff')),
  created_at timestamptz not null default now()
);

create table if not exists public.business_settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  name text not null default 'Juan Barber',
  tagline text not null default 'Tu barbería de confianza',
  subtitle text not null default 'Cortes modernos · Estilo único · Calidad garantizada',
  phone text,
  whatsapp text,
  address text,
  maps_url text,
  instagram text,
  hero_image_url text,
  timezone text not null default 'Europe/Madrid',
  slot_interval_minutes int not null default 30 check (slot_interval_minutes between 5 and 120),
  buffer_minutes int not null default 0 check (buffer_minutes between 0 and 120),
  min_notice_minutes int not null default 60 check (min_notice_minutes between 0 and 10080),
  max_days_ahead int not null default 60 check (max_days_ahead between 1 and 365),
  auto_confirm boolean not null default false,
  notify_email text,
  email_notifications boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  description text check (char_length(description) <= 500),
  price_cents int not null check (price_cents >= 0 and price_cents <= 100000),
  duration_minutes int not null check (duration_minutes between 5 and 480),
  image_url text,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.business_hours (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null unique check (weekday between 0 and 6),
  is_open boolean not null default true,
  open_time time not null default '09:30',
  close_time time not null default '20:00',
  check (close_time > open_time)
);

create table if not exists public.business_breaks (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  label text,
  check (end_time > start_time)
);

create table if not exists public.blocked_slots (
  id uuid primary key default gen_random_uuid(),
  kind public.block_kind not null default 'block',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists blocked_slots_range_idx on public.blocked_slots using gist (tstzrange(starts_at, ends_at));

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete restrict,
  customer_id uuid references public.customers(id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  occupied_until timestamptz not null,
  status public.booking_status not null default 'pending',
  customer_name text not null check (char_length(customer_name) between 2 and 80),
  customer_phone text not null check (char_length(customer_phone) between 6 and 20),
  customer_comment text check (char_length(customer_comment) <= 500),
  private_notes text,
  service_name text not null,
  price_cents int not null,
  duration_minutes int not null,
  source text not null default 'web' check (source in ('web','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (occupied_until >= ends_at),
  constraint bookings_no_overlap exclude using gist (
    tstzrange(starts_at, occupied_until, '[)') with &&
  ) where (status in ('pending','confirmed'))
);
create index if not exists bookings_starts_idx on public.bookings (starts_at);
create index if not exists bookings_customer_idx on public.bookings (customer_id);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create table if not exists public.notification_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings(id) on delete cascade,
  type text not null default 'new_booking',
  status text not null default 'pending' check (status in ('pending','sent','partial','failed','email')),
  payload jsonb not null default '{}'::jsonb,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create table if not exists public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 0
);

create table if not exists public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  caption text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists t_services_touch on public.services;
create trigger t_services_touch before update on public.services for each row execute function public.touch_updated_at();
drop trigger if exists t_customers_touch on public.customers;
create trigger t_customers_touch before update on public.customers for each row execute function public.touch_updated_at();
drop trigger if exists t_settings_touch on public.business_settings;
create trigger t_settings_touch before update on public.business_settings for each row execute function public.touch_updated_at();

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('owner','staff'));
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.promote_owner(p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if v_id is null then raise exception 'Usuario % no encontrado', p_email; end if;
  insert into public.profiles (id, full_name, role) values (v_id, p_email, 'owner')
  on conflict (id) do update set role = 'owner';
end $$;
revoke all on function public.promote_owner(text) from public, anon, authenticated;

create or replace function public.bookings_compute_times() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_buffer int; v_service public.services;
begin
  select buffer_minutes into v_buffer from public.business_settings limit 1;
  if tg_op = 'INSERT' or new.service_id is distinct from old.service_id then
    select * into v_service from public.services where id = new.service_id;
    if not found then raise exception 'SERVICE_NOT_FOUND'; end if;
    new.duration_minutes := v_service.duration_minutes;
    new.service_name := v_service.name;
    new.price_cents := v_service.price_cents;
  end if;
  new.ends_at := new.starts_at + make_interval(mins => new.duration_minutes);
  new.occupied_until := new.ends_at + make_interval(mins => coalesce(v_buffer, 0));
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists t_bookings_times on public.bookings;
create trigger t_bookings_times before insert or update of starts_at, service_id, duration_minutes on public.bookings
for each row execute function public.bookings_compute_times();

create or replace function public.bookings_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists t_bookings_touch on public.bookings;
create trigger t_bookings_touch before update on public.bookings for each row execute function public.bookings_touch();

create or replace function public.is_slot_available(
  p_service_id uuid,
  p_start timestamptz,
  p_ignore_booking uuid default null,
  p_enforce_notice boolean default true
) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  s public.services;
  st public.business_settings;
  h public.business_hours;
  v_local timestamp;
  v_date date;
  v_open timestamptz;
  v_close timestamptz;
  v_end timestamptz;
  v_occ timestamptz;
begin
  select * into s from public.services where id = p_service_id;
  if not found then return false; end if;
  select * into st from public.business_settings limit 1;
  if not found then return false; end if;

  v_local := p_start at time zone st.timezone;
  v_date := v_local::date;
  select * into h from public.business_hours where weekday = extract(dow from v_date)::int;
  if not found or not h.is_open then return false; end if;

  v_open := (v_date + h.open_time) at time zone st.timezone;
  v_close := (v_date + h.close_time) at time zone st.timezone;
  v_end := p_start + make_interval(mins => s.duration_minutes);
  v_occ := v_end + make_interval(mins => st.buffer_minutes);

  if p_start < v_open or v_end > v_close then return false; end if;

  if p_enforce_notice then
    if p_start < now() + make_interval(mins => st.min_notice_minutes) then return false; end if;
    if v_date > (now() at time zone st.timezone)::date + st.max_days_ahead then return false; end if;
    if mod((extract(epoch from (p_start - v_open)) / 60)::int, st.slot_interval_minutes) <> 0 then return false; end if;
  end if;

  if exists (
    select 1 from public.business_breaks b
    where b.weekday = extract(dow from v_date)::int
      and tstzrange((v_date + b.start_time) at time zone st.timezone, (v_date + b.end_time) at time zone st.timezone, '[)')
          && tstzrange(p_start, v_end, '[)')
  ) then return false; end if;

  if exists (
    select 1 from public.blocked_slots bs
    where tstzrange(bs.starts_at, bs.ends_at, '[)') && tstzrange(p_start, v_end, '[)')
  ) then return false; end if;

  if exists (
    select 1 from public.bookings bk
    where bk.status in ('pending','confirmed')
      and (p_ignore_booking is null or bk.id <> p_ignore_booking)
      and tstzrange(bk.starts_at, bk.occupied_until, '[)') && tstzrange(p_start, v_occ, '[)')
  ) then return false; end if;

  return true;
end $$;

create or replace function public.get_available_slots(
  p_service_id uuid,
  p_date date,
  p_ignore_booking uuid default null
) returns setof timestamptz
language plpgsql stable security definer set search_path = public as $$
declare
  s public.services;
  st public.business_settings;
  h public.business_hours;
  v_open timestamptz;
  v_close timestamptz;
  v_t timestamptz;
  v_staff boolean := public.is_staff();
begin
  select * into s from public.services where id = p_service_id and (active or v_staff);
  if not found then return; end if;
  select * into st from public.business_settings limit 1;
  select * into h from public.business_hours where weekday = extract(dow from p_date)::int;
  if not found or not h.is_open then return; end if;
  if p_ignore_booking is not null and not v_staff then p_ignore_booking := null; end if;

  v_open := (p_date + h.open_time) at time zone st.timezone;
  v_close := (p_date + h.close_time) at time zone st.timezone;
  v_t := v_open;
  while v_t + make_interval(mins => s.duration_minutes) <= v_close loop
    if (not v_staff or v_t >= now()) and public.is_slot_available(p_service_id, v_t, p_ignore_booking, not v_staff) then
      return next v_t;
    end if;
    v_t := v_t + make_interval(mins => st.slot_interval_minutes);
  end loop;
end $$;

create or replace function public.get_open_days(p_from date, p_to date)
returns table(day date, is_open boolean)
language sql stable security definer set search_path = public as $$
  with st as (select timezone from public.business_settings limit 1)
  select d::date,
    coalesce((select bh.is_open from public.business_hours bh where bh.weekday = extract(dow from d)::int), false)
    and not exists (
      select 1 from public.blocked_slots bs, st
      where bs.kind in ('holiday','vacation','closed')
        and bs.starts_at <= ((d::date + time '00:00') at time zone st.timezone)
        and bs.ends_at >= ((d::date + 1 + time '00:00') at time zone st.timezone)
    )
  from generate_series(p_from, least(p_to, p_from + 62), interval '1 day') d;
$$;

create or replace function public.check_rate_limit(p_key text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_hits int;
begin
  insert into public.rate_limits as r (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;

create or replace function public.normalize_phone(p text) returns text
language sql immutable as $$
  select case
    when d ~ '^34[6789][0-9]{8}$' then substr(d, 3)
    else d
  end
  from (select regexp_replace(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '^00', '') as d) x;
$$;

create or replace function public.create_booking(
  p_service_id uuid,
  p_start timestamptz,
  p_name text,
  p_phone text,
  p_comment text default null
) returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  st public.business_settings;
  v_customer uuid;
  v_row public.bookings;
  v_name text := btrim(p_name);
  v_phone text := public.normalize_phone(p_phone);
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
begin
  if v_name is null or char_length(v_name) < 2 or char_length(v_name) > 80 then raise exception 'INVALID_NAME'; end if;
  if v_phone !~ '^[0-9]{6,15}$' then raise exception 'INVALID_PHONE'; end if;
  if v_comment is not null and char_length(v_comment) > 500 then raise exception 'INVALID_COMMENT'; end if;
  if not exists (select 1 from public.services where id = p_service_id and active) then raise exception 'SERVICE_NOT_FOUND'; end if;

  perform pg_advisory_xact_lock(hashtext('juan-barber-bookings'));

  if not public.is_slot_available(p_service_id, p_start, null, true) then
    raise exception 'SLOT_UNAVAILABLE';
  end if;

  select * into st from public.business_settings limit 1;

  if exists (
    select 1 from public.bookings
    where customer_phone = v_phone
      and status in ('pending','confirmed')
      and (starts_at at time zone st.timezone)::date = (p_start at time zone st.timezone)::date
  ) then raise exception 'DUPLICATE_BOOKING'; end if;

  if (select count(*) from public.bookings where customer_phone = v_phone and status in ('pending','confirmed') and starts_at > now()) >= 3 then
    raise exception 'TOO_MANY_BOOKINGS';
  end if;

  insert into public.customers (name, phone) values (v_name, v_phone)
  on conflict (phone) do update set name = excluded.name
  returning id into v_customer;

  begin
    insert into public.bookings (service_id, customer_id, starts_at, ends_at, occupied_until, status,
      customer_name, customer_phone, customer_comment, service_name, price_cents, duration_minutes, source)
    values (p_service_id, v_customer, p_start, p_start, p_start,
      case when st.auto_confirm then 'confirmed'::public.booking_status else 'pending'::public.booking_status end,
      v_name, v_phone, v_comment, '', 0, 0, 'web')
    returning * into v_row;
  exception when exclusion_violation then
    raise exception 'SLOT_UNAVAILABLE';
  end;

  insert into public.notification_events (booking_id, type, payload)
  values (v_row.id, 'new_booking', jsonb_build_object('customer', v_name, 'service', v_row.service_name, 'starts_at', v_row.starts_at));

  return v_row;
end $$;

revoke all on function public.create_booking(uuid, timestamptz, text, text, text) from public, anon, authenticated;
grant execute on function public.create_booking(uuid, timestamptz, text, text, text) to service_role;
revoke all on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, int, int) to service_role;
revoke all on function public.is_slot_available(uuid, timestamptz, uuid, boolean) from public, anon;
grant execute on function public.is_slot_available(uuid, timestamptz, uuid, boolean) to authenticated, service_role;
grant execute on function public.get_available_slots(uuid, date, uuid) to anon, authenticated;
grant execute on function public.get_open_days(date, date) to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;

create or replace view public.customer_stats with (security_invoker = true) as
select c.id, c.name, c.phone, c.email, c.notes, c.created_at,
  count(b.id) filter (where b.status <> 'cancelled') as total_bookings,
  max(b.starts_at) filter (where b.status = 'completed') as last_visit,
  min(b.starts_at) filter (where b.status in ('pending','confirmed') and b.starts_at > now()) as next_booking
from public.customers c
left join public.bookings b on b.customer_id = c.id
group by c.id;

grant usage on schema public to anon, authenticated, service_role;
grant select on public.services, public.business_hours, public.business_breaks, public.gallery_images, public.business_settings to anon;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on public.customer_stats to authenticated;

alter table public.profiles enable row level security;
alter table public.business_settings enable row level security;
alter table public.services enable row level security;
alter table public.customers enable row level security;
alter table public.business_hours enable row level security;
alter table public.business_breaks enable row level security;
alter table public.blocked_slots enable row level security;
alter table public.bookings enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notification_events enable row level security;
alter table public.rate_limits enable row level security;
alter table public.gallery_images enable row level security;

drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read" on public.profiles for select to authenticated using (id = auth.uid());

drop policy if exists "settings public read" on public.business_settings;
create policy "settings public read" on public.business_settings for select to anon, authenticated using (true);
drop policy if exists "settings staff write" on public.business_settings;
create policy "settings staff write" on public.business_settings for update to authenticated using (public.is_staff()) with check (public.is_staff());
revoke select on public.business_settings from anon;
grant select (id, name, tagline, subtitle, phone, whatsapp, address, maps_url, instagram, hero_image_url, timezone,
  slot_interval_minutes, min_notice_minutes, max_days_ahead) on public.business_settings to anon;

drop policy if exists "services public read" on public.services;
create policy "services public read" on public.services for select to anon, authenticated using (active or public.is_staff());
drop policy if exists "services staff all" on public.services;
create policy "services staff all" on public.services for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "hours public read" on public.business_hours;
create policy "hours public read" on public.business_hours for select to anon, authenticated using (true);
drop policy if exists "hours staff all" on public.business_hours;
create policy "hours staff all" on public.business_hours for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "breaks public read" on public.business_breaks;
create policy "breaks public read" on public.business_breaks for select to anon, authenticated using (true);
drop policy if exists "breaks staff all" on public.business_breaks;
create policy "breaks staff all" on public.business_breaks for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "gallery public read" on public.gallery_images;
create policy "gallery public read" on public.gallery_images for select to anon, authenticated using (true);
drop policy if exists "gallery staff all" on public.gallery_images;
create policy "gallery staff all" on public.gallery_images for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "blocked staff all" on public.blocked_slots;
create policy "blocked staff all" on public.blocked_slots for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "customers staff all" on public.customers;
create policy "customers staff all" on public.customers for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "bookings staff all" on public.bookings;
create policy "bookings staff all" on public.bookings for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "push own" on public.push_subscriptions;
create policy "push own" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid() and public.is_staff()) with check (user_id = auth.uid() and public.is_staff());

drop policy if exists "events staff read" on public.notification_events;
create policy "events staff read" on public.notification_events for select to authenticated using (public.is_staff());

do $$ begin
  alter publication supabase_realtime add table public.bookings;
exception when others then null; end $$;

insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;

drop policy if exists "media public read" on storage.objects;
create policy "media public read" on storage.objects for select to anon, authenticated using (bucket_id = 'media');
drop policy if exists "media staff insert" on storage.objects;
create policy "media staff insert" on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.is_staff());
drop policy if exists "media staff update" on storage.objects;
create policy "media staff update" on storage.objects for update to authenticated using (bucket_id = 'media' and public.is_staff());
drop policy if exists "media staff delete" on storage.objects;
create policy "media staff delete" on storage.objects for delete to authenticated using (bucket_id = 'media' and public.is_staff());

insert into public.business_settings (singleton) values (true) on conflict (singleton) do nothing;

insert into public.business_hours (weekday, is_open, open_time, close_time) values
  (0, false, '10:00', '14:00'),
  (1, true,  '09:30', '20:00'),
  (2, true,  '09:30', '20:00'),
  (3, true,  '09:30', '20:00'),
  (4, true,  '09:30', '20:00'),
  (5, true,  '09:30', '20:00'),
  (6, true,  '09:30', '20:00')
on conflict (weekday) do nothing;

insert into public.business_breaks (weekday, start_time, end_time, label)
select d, '14:00', '15:00', 'Comida' from generate_series(1, 5) d
where not exists (select 1 from public.business_breaks);

insert into public.services (name, description, price_cents, duration_minutes, sort_order)
select * from (values
  ('Corte de pelo', 'Corte a tijera o máquina, lavado y peinado.', 1500, 30, 1),
  ('Arreglo de barba', 'Perfilado, rebajado y toalla caliente.', 1000, 20, 2),
  ('Corte + barba', 'Corte completo y arreglo de barba.', 2000, 45, 3),
  ('Degradado premium', 'Fade a navaja, diseño opcional y acabado premium.', 1800, 45, 4)
) v(name, description, price_cents, duration_minutes, sort_order)
where not exists (select 1 from public.services);

alter table public.bookings add column if not exists reminder_sent_at timestamptz;
alter table public.business_settings add column if not exists reminder_template text not null default 'Hola {nombre} 👋 Te recordamos tu cita en Juan Barber el {fecha} a las {hora} para {servicio}. Si no puedes venir, avísanos respondiendo a este mensaje. ¡Te esperamos! 💈';
