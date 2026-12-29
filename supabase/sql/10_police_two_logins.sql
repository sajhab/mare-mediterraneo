-- Each apartment has its own login on the police portal. This only adds: police_logins takes the place of police_login,
-- whose login and secret belong to Terra Mediterranea. Run after 08_police_report.sql, then deploy police-report.

create table if not exists public.police_logins (
  suite text primary key check (suite in ('pietra', 'cielo')),
  username text not null,
  apartments jsonb not null default '[]',
  apartment_id integer,
  problem text,
  saved_at timestamptz not null default now(),
  -- The last test with a made-up guest. The message is empty if the portal accepted it.
  tested_at timestamptz,
  test_message text
);
alter table public.police_logins enable row level security;
revoke all on public.police_logins from public, anon, authenticated;
grant all on public.police_logins to service_role;
insert into public.police_logins (suite, username, apartments, problem, saved_at)
select 'pietra', username, apartments, problem, saved_at from public.police_login
on conflict (suite) do nothing;

-- The secret of Terra Mediterranea keeps its first name, police_login.
create or replace function public.save_police_secret(p_suite text, p_secret text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_name text := case p_suite when 'pietra' then 'police_login' when 'cielo' then 'police_login_cielo' end;
begin
  if v_name is null then raise exception 'unknown suite'; end if;
  select id into v_id from vault.secrets where name = v_name;
  if p_secret is null then
    delete from vault.secrets where id = v_id;
  elsif v_id is null then
    perform vault.create_secret(p_secret, v_name, 'Login for the police portal Alloggiati Web');
  else
    perform vault.update_secret(v_id, p_secret);
  end if;
end $$;
create or replace function public.police_secret(p_suite text) returns text
language sql stable security definer set search_path = ''
as $$ select decrypted_secret from vault.decrypted_secrets where name = case p_suite when 'pietra' then 'police_login' when 'cielo' then 'police_login_cielo' end $$;
revoke all on function public.save_police_secret(text, text), public.police_secret(text) from public, anon, authenticated;
grant execute on function public.save_police_secret(text, text), public.police_secret(text) to service_role;

-- With which login a report went out. Receipts are per login and day.
alter table public.police_reports add column if not exists suite text not null check (suite in ('pietra', 'cielo'));

-- For a villa stay: the apartment where the people of this form sleep.
alter table public.guest_registrations add column if not exists sleeps_in text check (sleeps_in in ('pietra', 'cielo'));
create or replace view public.registration_forms with (security_invoker = true) as
select r.id, coalesce(r.booking_id, public.match_registration(r.suite, r.checkin, r.checkout)) as booking_id,
  r.suite, r.guest_name, r.checkin, r.checkout, r.party_size, r.submitted_at, r.guests,
  r.booked_through, r.photos, r.police_sent_at, r.travelling_as, r.sleeps_in
from public.guest_registrations r
where r.submitted_at is not null;
