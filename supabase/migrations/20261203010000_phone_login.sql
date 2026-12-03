create or replace function public.find_phone_user(p_phone text)
returns uuid
language sql
stable
security definer
set search_path to 'public'
as $$
  select id from auth.users where raw_app_meta_data->>'login_phone' = public.normalize_phone(p_phone) limit 1;
$$;
revoke all on function public.find_phone_user(text) from public, anon, authenticated;
grant execute on function public.find_phone_user(text) to service_role;

create or replace function public.link_bookings_to_user(p_user uuid, p_phone text)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_count int;
begin
  update public.bookings set user_id = p_user
  where customer_phone = public.normalize_phone(p_phone) and user_id is null;
  get diagnostics v_count = row_count;
  update public.reviews r set user_id = p_user
  from public.bookings b
  where r.booking_id = b.id and b.user_id = p_user and r.user_id is null;
  return v_count;
end $$;
revoke all on function public.link_bookings_to_user(uuid, text) from public, anon, authenticated;
grant execute on function public.link_bookings_to_user(uuid, text) to service_role;

create or replace function public.create_booking_v2(p_service_id uuid, p_start timestamptz, p_name text, p_phone text, p_comment text default null, p_user_id uuid default null, p_service_ids uuid[] default null)
returns public.bookings
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_row public.bookings; v_user uuid;
begin
  v_row := public.create_booking(p_service_id, p_start, p_name, p_phone, p_comment, p_service_ids);
  v_user := coalesce(p_user_id, public.find_phone_user(p_phone));
  if v_user is not null then
    update public.bookings set user_id = v_user where id = v_row.id returning * into v_row;
  end if;
  return v_row;
end $$;
revoke all on function public.create_booking_v2(uuid, timestamptz, text, text, text, uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.create_booking_v2(uuid, timestamptz, text, text, text, uuid, uuid[]) to service_role;
