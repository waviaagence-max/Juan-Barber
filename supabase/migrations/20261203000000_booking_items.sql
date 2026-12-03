alter table public.bookings add column if not exists people smallint not null default 1;
alter table public.bookings add column if not exists service_ids uuid[];
alter table public.bookings drop constraint if exists bookings_people_check;
alter table public.bookings add constraint bookings_people_check check (people between 1 and 4);
alter table public.bookings drop constraint if exists bookings_service_ids_check;
alter table public.bookings add constraint bookings_service_ids_check check (service_ids is null or cardinality(service_ids) between 2 and 4);

create or replace function public.bookings_compute_times()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_buffer int; v_service public.services; v_found int; v_minutes int; v_price int; v_name text;
begin
  select buffer_minutes into v_buffer from public.business_settings limit 1;
  if tg_op = 'UPDATE' and new.service_id is distinct from old.service_id and new.service_ids is not distinct from old.service_ids then
    new.service_ids := null;
  end if;
  if new.service_ids is not null and cardinality(new.service_ids) < 2 then
    new.service_id := coalesce(new.service_ids[1], new.service_id);
    new.service_ids := null;
  end if;
  if tg_op = 'INSERT' or new.service_id is distinct from old.service_id or new.service_ids is distinct from old.service_ids then
    if new.service_ids is not null then
      select count(*), sum(s.duration_minutes), sum(s.price_cents) into v_found, v_minutes, v_price
      from unnest(new.service_ids) u(id) join public.services s on s.id = u.id;
      if v_found <> cardinality(new.service_ids) then raise exception 'SERVICE_NOT_FOUND'; end if;
      select string_agg(case when g.c > 1 then g.c || ' × ' else '' end || g.name, ' + ' order by g.o) into v_name
      from (
        select s.name, count(*) c, min(u.o) o
        from unnest(new.service_ids) with ordinality u(id, o) join public.services s on s.id = u.id
        group by s.id, s.name
      ) g;
      new.service_id := new.service_ids[1];
      new.people := cardinality(new.service_ids);
      new.duration_minutes := v_minutes;
      new.price_cents := v_price;
      new.service_name := v_name;
    else
      select * into v_service from public.services where id = new.service_id;
      if not found then raise exception 'SERVICE_NOT_FOUND'; end if;
      new.people := 1;
      new.duration_minutes := v_service.duration_minutes;
      new.service_name := v_service.name;
      new.price_cents := v_service.price_cents;
    end if;
  end if;
  new.ends_at := new.starts_at + make_interval(mins => new.duration_minutes);
  new.occupied_until := new.ends_at + make_interval(mins => coalesce(v_buffer, 0));
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists t_bookings_times on public.bookings;
create trigger t_bookings_times before insert or update of starts_at, service_id, duration_minutes, service_ids
on public.bookings for each row execute function public.bookings_compute_times();

create or replace function public.services_minutes(p_ids uuid[])
returns integer
language sql
stable
security definer
set search_path to 'public'
as $$
  select case when cardinality(p_ids) between 1 and 4 and count(*) = cardinality(p_ids) then sum(s.duration_minutes)::int end
  from unnest(p_ids) u(id) join public.services s on s.id = u.id and s.active;
$$;
revoke all on function public.services_minutes(uuid[]) from public, anon, authenticated;
grant execute on function public.services_minutes(uuid[]) to service_role;

drop function if exists public.is_slot_available(uuid, timestamptz, uuid, boolean);
create function public.is_slot_available(p_service_id uuid, p_start timestamptz, p_ignore_booking uuid default null, p_enforce_notice boolean default true, p_minutes int default null)
returns boolean
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  s public.services; st public.business_settings; h public.business_hours;
  v_local timestamp; v_date date; v_open timestamptz; v_close timestamptz; v_end timestamptz; v_occ timestamptz;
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
  v_end := p_start + make_interval(mins => coalesce(p_minutes, s.duration_minutes));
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
      and tstzrange((v_date + b.start_time) at time zone st.timezone, (v_date + b.end_time) at time zone st.timezone, '[)') && tstzrange(p_start, v_end, '[)')
  ) then return false; end if;
  if exists (select 1 from public.blocked_slots bs where tstzrange(bs.starts_at, bs.ends_at, '[)') && tstzrange(p_start, v_end, '[)')) then return false; end if;
  if exists (
    select 1 from public.bookings bk
    where bk.status in ('pending','confirmed')
      and (p_ignore_booking is null or bk.id <> p_ignore_booking)
      and tstzrange(bk.starts_at, bk.occupied_until, '[)') && tstzrange(p_start, v_occ, '[)')
  ) then return false; end if;
  return true;
end $$;
revoke all on function public.is_slot_available(uuid, timestamptz, uuid, boolean, int) from public, anon;
grant execute on function public.is_slot_available(uuid, timestamptz, uuid, boolean, int) to authenticated, service_role;

drop function if exists public.get_available_slots(uuid, date, uuid);
create function public.get_available_slots(p_service_id uuid, p_date date, p_ignore_booking uuid default null, p_service_ids uuid[] default null)
returns setof timestamptz
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  s public.services; st public.business_settings; h public.business_hours; b public.bookings;
  v_open timestamptz; v_close timestamptz; v_t timestamptz; v_staff boolean := public.is_staff();
  v_minutes int;
begin
  select * into s from public.services where id = p_service_id and (active or v_staff);
  if not found then return; end if;
  v_minutes := s.duration_minutes;
  if p_service_ids is not null then
    v_minutes := public.services_minutes(p_service_ids);
    if v_minutes is null then return; end if;
  end if;
  select * into st from public.business_settings limit 1;
  select * into h from public.business_hours where weekday = extract(dow from p_date)::int;
  if not found or not h.is_open then return; end if;
  if p_ignore_booking is not null and not v_staff then p_ignore_booking := null; end if;
  if p_ignore_booking is not null then
    select * into b from public.bookings where id = p_ignore_booking;
    if found and b.service_ids is not null then v_minutes := b.duration_minutes; end if;
  end if;
  v_open := (p_date + h.open_time) at time zone st.timezone;
  v_close := (p_date + h.close_time) at time zone st.timezone;
  v_t := v_open;
  while v_t + make_interval(mins => v_minutes) <= v_close loop
    if (not v_staff or v_t >= now()) and public.is_slot_available(p_service_id, v_t, p_ignore_booking, not v_staff, v_minutes) then
      return next v_t;
    end if;
    v_t := v_t + make_interval(mins => st.slot_interval_minutes);
  end loop;
end $$;
grant execute on function public.get_available_slots(uuid, date, uuid, uuid[]) to anon, authenticated, service_role;

drop function if exists public.create_booking_v2(uuid, timestamptz, text, text, text, uuid);
drop function if exists public.create_booking(uuid, timestamptz, text, text, text);

create function public.create_booking(p_service_id uuid, p_start timestamptz, p_name text, p_phone text, p_comment text default null, p_service_ids uuid[] default null)
returns public.bookings
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  st public.business_settings; v_customer uuid; v_row public.bookings; v_minutes int; v_ids uuid[];
  v_name text := btrim(p_name);
  v_phone text := public.normalize_phone(p_phone);
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
begin
  if v_name is null or char_length(v_name) < 2 or char_length(v_name) > 80 then raise exception 'INVALID_NAME'; end if;
  if v_phone !~ '^[0-9]{6,15}$' then raise exception 'INVALID_PHONE'; end if;
  if v_comment is not null and char_length(v_comment) > 500 then raise exception 'INVALID_COMMENT'; end if;
  if p_service_ids is not null then
    if cardinality(p_service_ids) < 1 or cardinality(p_service_ids) > 4 then raise exception 'INVALID_PEOPLE'; end if;
    v_minutes := public.services_minutes(p_service_ids);
    if v_minutes is null then raise exception 'SERVICE_NOT_FOUND'; end if;
    p_service_id := p_service_ids[1];
    if cardinality(p_service_ids) > 1 then v_ids := p_service_ids; end if;
  end if;
  if not exists (select 1 from public.services where id = p_service_id and active) then raise exception 'SERVICE_NOT_FOUND'; end if;
  perform pg_advisory_xact_lock(hashtext('juan-barber-bookings'));
  if not public.is_slot_available(p_service_id, p_start, null, true, v_minutes) then raise exception 'SLOT_UNAVAILABLE'; end if;
  select * into st from public.business_settings limit 1;
  if exists (
    select 1 from public.bookings
    where customer_phone = v_phone and status in ('pending','confirmed')
      and (starts_at at time zone st.timezone)::date = (p_start at time zone st.timezone)::date
  ) then raise exception 'DUPLICATE_BOOKING'; end if;
  if (select count(*) from public.bookings where customer_phone = v_phone and status in ('pending','confirmed') and starts_at > now()) >= 3 then
    raise exception 'TOO_MANY_BOOKINGS';
  end if;
  insert into public.customers (name, phone) values (v_name, v_phone)
  on conflict (phone) do update set name = excluded.name
  returning id into v_customer;
  begin
    insert into public.bookings (service_id, service_ids, customer_id, starts_at, ends_at, occupied_until, status,
      customer_name, customer_phone, customer_comment, service_name, price_cents, duration_minutes, source)
    values (p_service_id, v_ids, v_customer, p_start, p_start, p_start,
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
revoke all on function public.create_booking(uuid, timestamptz, text, text, text, uuid[]) from public, anon, authenticated;
grant execute on function public.create_booking(uuid, timestamptz, text, text, text, uuid[]) to service_role;

create function public.create_booking_v2(p_service_id uuid, p_start timestamptz, p_name text, p_phone text, p_comment text default null, p_user_id uuid default null, p_service_ids uuid[] default null)
returns public.bookings
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_row public.bookings;
begin
  v_row := public.create_booking(p_service_id, p_start, p_name, p_phone, p_comment, p_service_ids);
  if p_user_id is not null then
    update public.bookings set user_id = p_user_id where id = v_row.id returning * into v_row;
  end if;
  return v_row;
end $$;
revoke all on function public.create_booking_v2(uuid, timestamptz, text, text, text, uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.create_booking_v2(uuid, timestamptz, text, text, text, uuid, uuid[]) to service_role;
