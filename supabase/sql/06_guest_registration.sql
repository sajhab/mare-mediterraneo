-- Guest registration through one fixed link per apartment, matched to the synced bookings.
-- Only adds things: the forms that are already saved stay as they are.
-- Safe to run while the previous pages are live. Deploy guest-api and check-registrations next.

alter table public.guest_registrations
  add column if not exists booking_id bigint references public.bookings (id) on delete set null,
  add column if not exists party_size integer check (party_size between 1 and 20),
  add column if not exists travelling_as text check (travelling_as in ('family', 'group')),
  -- Where the guest says they booked. Airbnb doesn't allow asking its guests for ID photos.
  add column if not exists booked_through text check (booked_through in ('airbnb', 'booking', 'direct')),
  -- Which photos lie in the private bucket guest-ids, under <form id>/<name>.jpg
  add column if not exists photos text[] not null default '{}',
  add column if not exists police_sent_at timestamptz;
create index if not exists guest_registrations_booking on public.guest_registrations (booking_id);

-- The arrival date the owner was last told about, so each stay is reported once.
alter table public.bookings add column if not exists forms_alerted_for date;

-- The booking a form belongs to: the same arrival day, or a stay inside a longer booking (someone who joins later).
-- A villa booking also covers forms sent with the link of one apartment.
create or replace function public.match_registration(p_suite text, p_checkin date, p_checkout date)
returns bigint
language sql stable set search_path = ''
as $$
  select b.id from public.bookings b
  where b.suite in (case p_suite when 'Terra Mediterranea' then 'pietra' when 'Mare Mediterraneo' then 'cielo' end, 'villa')
    and not coalesce(b.linked_to_villa, false)
    and coalesce(b.status, 'confirmed') <> 'cancelled'
    and (b.checkin = p_checkin or (b.checkin < p_checkin and b.checkout >= p_checkout))
  order by (b.checkin = p_checkin) desc, (b.checkout = p_checkout) desc, b.checkin desc
  limit 1
$$;
revoke all on function public.match_registration(text, date, date) from public, anon;
grant execute on function public.match_registration(text, date, date) to authenticated, service_role;

-- Every sent form with its booking. A form that came before its booking was synced finds it here later.
create or replace view public.registration_forms with (security_invoker = true) as
select r.id, coalesce(r.booking_id, public.match_registration(r.suite, r.checkin, r.checkout)) as booking_id,
  r.suite, r.guest_name, r.checkin, r.checkout, r.party_size, r.submitted_at, r.guests,
  r.booked_through, r.photos, r.police_sent_at
from public.guest_registrations r
where r.submitted_at is not null;

-- How far each booking is. The same person sent twice counts once. Only direct bookings know how many people were booked.
create or replace view public.registration_status with (security_invoker = true) as
select f.booking_id,
  count(distinct (lower(g ->> 'firstName'), lower(g ->> 'lastName'), g ->> 'dateOfBirth'))::integer as people,
  greatest(max(f.party_size), max(b.guests) filter (where b.source = 'direct')) as party_size
from public.registration_forms f
join public.bookings b on b.id = f.booking_id, jsonb_array_elements(f.guests) g
group by f.booking_id;

revoke all on public.registration_forms, public.registration_status from public, anon, authenticated;
grant select on public.registration_forms, public.registration_status to authenticated, service_role;

-- Stays that begin within two days and still miss someone's details.
create or replace function public.registrations_to_chase()
returns table (id bigint, suite text, source text, guest text, checkin date, checkout date, people integer, party_size integer)
language sql stable set search_path = ''
as $$
  select b.id, b.suite, b.source, b.guest, b.checkin, b.checkout, coalesce(s.people, 0), s.party_size
  from public.bookings b left join public.registration_status s on s.booking_id = b.id
  where not coalesce(b.linked_to_villa, false) and b.status = 'confirmed'
    and b.checkin between (now() at time zone 'Europe/Rome')::date and (now() at time zone 'Europe/Rome')::date + 2
    and b.forms_alerted_for is distinct from b.checkin
    and (s.people is null or s.people < s.party_size)
  order by b.checkin
$$;
revoke all on function public.registrations_to_chase() from public, anon, authenticated;
grant execute on function public.registrations_to_chase() to service_role;

-- ID photos and selfies: a private bucket that only the admin can open. Guests upload through guest-api.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('guest-ids', 'guest-ids', false, 3145728, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "admin sees guest photos" on storage.objects;
create policy "admin sees guest photos" on storage.objects for select to authenticated
  using (bucket_id = 'guest-ids' and (select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');
drop policy if exists "admin deletes guest photos" on storage.objects;
create policy "admin deletes guest photos" on storage.objects for delete to authenticated
  using (bucket_id = 'guest-ids' and (select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

-- The forms whose photos may still be kept. check-registrations deletes all others every morning:
-- report sent, a week after arrival, cancelled, an Airbnb booking, or no booking found for two weeks.
create or replace function public.forms_keeping_photos()
returns table (id bigint)
language sql stable set search_path = ''
as $$
  select f.id from public.registration_forms f left join public.bookings b on b.id = f.booking_id
  where f.police_sent_at is null
    and f.booked_through in ('booking', 'direct')
    and (now() at time zone 'Europe/Rome')::date < least(f.checkin, b.checkin) + 7
    and coalesce(b.source, '') <> 'airbnb' and coalesce(b.status, 'confirmed') <> 'cancelled'
    and (b.id is not null or f.submitted_at > now() - interval '14 days')
$$;
revoke all on function public.forms_keeping_photos() from public, anon, authenticated;
grant execute on function public.forms_keeping_photos() to service_role;
