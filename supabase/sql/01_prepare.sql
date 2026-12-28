-- Step 1 of 2. Safe to run while the old pages are still live: it only adds things.
-- Admin and cleaner sign in with Supabase Auth. Their role is stored in app_metadata,
-- which only the project owner can set (see README).

-- ---------- Admin: full access ----------
do $$
declare t text;
begin
  foreach t in array array[
    'bookings','blocked_dates','settings','reviews','photos','coupon_settings','coupon_signups',
    'booking_events','toki_chats','cleaning_costs','cleaning_sessions','guest_registrations'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "admin full access" on public.%I', t);
    execute format(
      'create policy "admin full access" on public.%I for all to authenticated
         using ((select auth.jwt()) -> ''app_metadata'' ->> ''role'' = ''admin'')
         with check ((select auth.jwt()) -> ''app_metadata'' ->> ''role'' = ''admin'')', t);
  end loop;
end $$;

grant usage, select on all sequences in schema public to authenticated;

drop policy if exists "admin manages photos" on storage.objects;
create policy "admin manages photos" on storage.objects for all to authenticated
  using (bucket_id = 'mare-photos' and (select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin')
  with check (bucket_id = 'mare-photos' and (select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

-- ---------- Cleaner: cleaning sessions, and booking dates without contact details ----------
drop policy if exists "cleaner manages sessions" on public.cleaning_sessions;
create policy "cleaner manages sessions" on public.cleaning_sessions for all to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'cleaner')
  with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'cleaner');

create or replace function public.cleaner_bookings(from_date date, to_date date)
returns table (id bigint, suite text, checkin date, checkout date, guest text, linked_to_villa boolean)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.suite, b.checkin, b.checkout, b.guest, b.linked_to_villa
  from public.bookings b
  where (select auth.jwt()) -> 'app_metadata' ->> 'role' in ('cleaner', 'admin')
    and b.status = 'confirmed'
    and b.checkout >= from_date and b.checkin <= to_date
  order by b.checkin
$$;
revoke all on function public.cleaner_bookings(date, date) from public, anon;
grant execute on function public.cleaner_bookings(date, date) to authenticated;

-- ---------- Public calendar: taken dates only, no guest details ----------
create or replace function public.get_availability()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'bookings', coalesce((
      select jsonb_agg(jsonb_build_object('suite', suite, 'checkin', checkin, 'checkout', checkout,
                                          'linked_to_villa', coalesce(linked_to_villa, false)) order by checkin)
      from public.bookings
      where checkout >= current_date and coalesce(status, 'confirmed') <> 'cancelled'), '[]'::jsonb),
    'blocked', coalesce((
      select jsonb_agg(jsonb_build_object('suite', suite, 'from_date', from_date, 'to_date', to_date) order by from_date)
      from public.blocked_dates where to_date >= current_date), '[]'::jsonb))
$$;
revoke all on function public.get_availability() from public;
grant execute on function public.get_availability() to anon, authenticated, service_role;

-- Used by the server when it takes a payment or changes a booking.
create or replace function public.is_available(p_suite text, p_checkin date, p_checkout date, p_exclude_ref text default null)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not exists (
    select 1 from public.bookings b
    where coalesce(b.status, 'confirmed') <> 'cancelled'
      and (p_exclude_ref is null or b.reference_id is distinct from p_exclude_ref)
      and b.checkin < p_checkout and b.checkout > p_checkin
      and case when p_suite = 'villa'
               then lower(b.suite) in ('villa', 'pietra', 'cielo') and not coalesce(b.linked_to_villa, false)
               else lower(b.suite) in (p_suite, 'villa') end
  ) and not exists (
    select 1 from public.blocked_dates d
    where d.from_date < p_checkout and d.to_date > p_checkin
      and (lower(d.suite) in ('all', 'villa', p_suite)
           or (p_suite = 'villa' and lower(d.suite) in ('pietra', 'cielo')))
  )
$$;
revoke all on function public.is_available(text, date, date, text) from public, anon, authenticated;
grant execute on function public.is_available(text, date, date, text) to service_role;

-- ---------- Request limits for the public guest functions ----------
create table if not exists public.request_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 1
);
alter table public.request_limits enable row level security;
revoke all on public.request_limits from anon, authenticated;

create or replace function public.allow_request(p_key text, p_max integer, p_seconds integer)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  delete from public.request_limits where window_start < now() - interval '1 day';
  insert into public.request_limits as r (key) values (p_key)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_seconds) then now() else r.window_start end
  returning hits into n;
  return n <= p_max;
end $$;
revoke all on function public.allow_request(text, integer, integer) from public, anon, authenticated;
grant execute on function public.allow_request(text, integer, integer) to service_role;
