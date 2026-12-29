-- Guest reports to the police portal Alloggiati Web, sent by the function police-report.
-- Only adds things. Run after 06_guest_registration.sql, then deploy police-report.

-- The portal login. The password and the web service key lie encrypted in the vault, under the name police_login.
-- No page can read this table: the admin only gets what the function police-report tells.
create table if not exists public.police_login (
  only_row boolean primary key default true check (only_row),
  username text not null,
  -- For a login that manages several apartments: the portal's list, and which one belongs to each suite.
  apartments jsonb not null default '[]',
  apartment_ids jsonb not null default '{}',
  -- Set when the portal refuses the login, so that no timer keeps trying a wrong password.
  problem text,
  saved_at timestamptz not null default now()
);
alter table public.police_login enable row level security;
revoke all on public.police_login from public, anon, authenticated;
grant select, insert, update, delete on public.police_login to service_role;

create or replace function public.save_police_secret(p_secret text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  select id into v_id from vault.secrets where name = 'police_login';
  if p_secret is null then
    delete from vault.secrets where id = v_id;
  elsif v_id is null then
    perform vault.create_secret(p_secret, 'police_login', 'Login for the police portal Alloggiati Web');
  else
    perform vault.update_secret(v_id, p_secret);
  end if;
end $$;
create or replace function public.police_secret() returns text
language sql stable security definer set search_path = ''
as $$ select decrypted_secret from vault.decrypted_secrets where name = 'police_login' $$;
revoke all on function public.save_police_secret(text), public.police_secret() from public, anon, authenticated;
grant execute on function public.save_police_secret(text), public.police_secret() to service_role;

-- One row per try to send a form. It holds no guest details, so it can stay when the form is deleted.
create table if not exists public.police_reports (
  id bigint generated always as identity primary key,
  form_id bigint references public.guest_registrations (id) on delete set null,
  booking_id bigint references public.bookings (id) on delete set null,
  -- unknown: the portal didn't answer. partial: it took only some of the people. Both wait for the owner.
  status text not null default 'sending' check (status in ('sending', 'sent', 'partial', 'unknown', 'failed')),
  people integer not null,
  accepted integer,
  message text,
  sent_on date not null,
  created_at timestamptz not null default now(),
  -- The PDF in the private bucket police-receipts. The portal has one receipt per day, from the next day on.
  receipt text
);
-- A form can't be sent twice, not even by two presses at the same moment. Only a refused one can be tried again.
create unique index if not exists police_reports_once on public.police_reports (form_id) where status <> 'failed';
create index if not exists police_reports_booking on public.police_reports (booking_id);
alter table public.police_reports enable row level security;
revoke all on public.police_reports from public, anon, authenticated;
grant select on public.police_reports to authenticated;
grant select, insert, update on public.police_reports to service_role;
drop policy if exists "admin reads police reports" on public.police_reports;
create policy "admin reads police reports" on public.police_reports for select to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

-- The same view as before, plus whether the people of a form are a family or a group.
create or replace view public.registration_forms with (security_invoker = true) as
select r.id, coalesce(r.booking_id, public.match_registration(r.suite, r.checkin, r.checkout)) as booking_id,
  r.suite, r.guest_name, r.checkin, r.checkout, r.party_size, r.submitted_at, r.guests,
  r.booked_through, r.photos, r.police_sent_at, r.travelling_as
from public.guest_registrations r
where r.submitted_at is not null;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('police-receipts', 'police-receipts', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "admin sees police receipts" on storage.objects;
create policy "admin sees police receipts" on storage.objects for select to authenticated
  using (bucket_id = 'police-receipts' and (select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');
