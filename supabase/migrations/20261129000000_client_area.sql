-- Área de clientes: cuentas, reservas propias, cancelación y valoraciones.
alter table public.bookings add column if not exists user_id uuid references auth.users(id) on delete set null;
create index if not exists bookings_user_idx on public.bookings (user_id);

create table if not exists public.client_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  phone text not null check (char_length(phone) between 6 and 20),
  reminders_opt_in boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.client_profiles enable row level security;
drop policy if exists "client own select" on public.client_profiles;
create policy "client own select" on public.client_profiles for select to authenticated using (user_id = auth.uid() or public.is_staff());
drop policy if exists "client own insert" on public.client_profiles;
create policy "client own insert" on public.client_profiles for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "client own update" on public.client_profiles;
create policy "client own update" on public.client_profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.client_profiles to authenticated;

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 500),
  author_name text,
  created_at timestamptz not null default now()
);
alter table public.reviews enable row level security;
drop policy if exists "reviews staff all" on public.reviews;
create policy "reviews staff all" on public.reviews for all to authenticated using (public.is_staff()) with check (public.is_staff());
grant select, insert, update, delete on public.reviews to authenticated, service_role;

create or replace function public.get_my_bookings()
returns table(id uuid, starts_at timestamptz, ends_at timestamptz, status public.booking_status, service_name text, price_cents int, duration_minutes int, customer_comment text, rating smallint, review_comment text)
language sql stable security definer set search_path = public as $$
  select b.id, b.starts_at, b.ends_at, b.status, b.service_name, b.price_cents, b.duration_minutes, b.customer_comment, r.rating, r.comment
  from public.bookings b left join public.reviews r on r.booking_id = b.id
  where b.user_id = auth.uid() and auth.uid() is not null
  order by b.starts_at desc;
$$;
grant execute on function public.get_my_bookings() to authenticated;

create or replace function public.cancel_my_booking(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = p_id and user_id = auth.uid();
  if not found then raise exception 'NOT_FOUND'; end if;
  if b.status not in ('pending','confirmed') then raise exception 'NOT_CANCELLABLE'; end if;
  if b.starts_at < now() + interval '2 hours' then raise exception 'TOO_LATE'; end if;
  update public.bookings set status = 'cancelled', private_notes = coalesce(private_notes || E'\n', '') || 'Cancelada por el cliente desde su cuenta' where id = p_id;
  insert into public.notification_events (booking_id, type, payload) values (p_id, 'cancelled', jsonb_build_object('customer', b.customer_name));
end $$;
grant execute on function public.cancel_my_booking(uuid) to authenticated;

create or replace function public.rate_booking(p_id uuid, p_rating int, p_comment text default null) returns void
language plpgsql security definer set search_path = public as $$
declare b public.bookings; v_name text;
begin
  select * into b from public.bookings where id = p_id and user_id = auth.uid();
  if not found then raise exception 'NOT_FOUND'; end if;
  if b.status = 'cancelled' or b.status = 'no_show' or b.starts_at > now() then raise exception 'NOT_RATEABLE'; end if;
  if p_rating < 1 or p_rating > 5 then raise exception 'INVALID_RATING'; end if;
  select split_part(full_name, ' ', 1) into v_name from public.client_profiles where user_id = auth.uid();
  insert into public.reviews (booking_id, user_id, rating, comment, author_name)
  values (p_id, auth.uid(), p_rating, nullif(btrim(coalesce(p_comment,'')), ''), coalesce(v_name, split_part(b.customer_name, ' ', 1)))
  on conflict (booking_id) do update set rating = excluded.rating, comment = excluded.comment, created_at = now();
end $$;
grant execute on function public.rate_booking(uuid, int, text) to authenticated;

create or replace function public.get_public_reviews()
returns table(avg_rating numeric, total int, recent jsonb)
language sql stable security definer set search_path = public as $$
  select round(avg(rating)::numeric, 1), count(*)::int,
    coalesce((select jsonb_agg(x) from (select author_name as name, rating, comment, created_at from public.reviews where comment is not null order by created_at desc limit 6) x), '[]'::jsonb)
  from public.reviews;
$$;
grant execute on function public.get_public_reviews() to anon, authenticated;

create or replace function public.create_booking_v2(p_service_id uuid, p_start timestamptz, p_name text, p_phone text, p_comment text default null, p_user_id uuid default null)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare v_row public.bookings;
begin
  v_row := public.create_booking(p_service_id, p_start, p_name, p_phone, p_comment);
  if p_user_id is not null then
    update public.bookings set user_id = p_user_id where id = v_row.id returning * into v_row;
  end if;
  return v_row;
end $$;
revoke all on function public.create_booking_v2(uuid, timestamptz, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.create_booking_v2(uuid, timestamptz, text, text, text, uuid) to service_role;

revoke all on function public.get_my_bookings() from public, anon;
revoke all on function public.cancel_my_booking(uuid) from public, anon;
revoke all on function public.rate_booking(uuid, int, text) from public, anon;
grant execute on function public.get_my_bookings() to authenticated;
grant execute on function public.cancel_my_booking(uuid) to authenticated;
grant execute on function public.rate_booking(uuid, int, text) to authenticated;

-- Cobros
alter table public.bookings add column if not exists paid_at timestamptz;
alter table public.bookings add column if not exists paid_cents int check (paid_cents is null or paid_cents >= 0);
alter table public.bookings add column if not exists tip_cents int not null default 0 check (tip_cents >= 0);
alter table public.bookings add column if not exists payment_method text check (payment_method is null or payment_method in ('efectivo','tarjeta','bizum'));
create index if not exists bookings_paid_idx on public.bookings (paid_at) where paid_at is not null;
