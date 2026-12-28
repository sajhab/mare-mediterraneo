-- Calendar sync: imports, changes, cancellations and blocked dates, run every 15 minutes.
-- Safe to run while the previous sync-ical function is still live. Deploy sync-ical next,
-- then run 04_calendar_schedule.sql.

-- Which calendar a row came from ("pietra/airbnb") and the calendar's own id for it.
alter table public.bookings
  add column if not exists ical_feed text,
  add column if not exists ical_uid text,
  add column if not exists ical_missing_since timestamptz;
alter table public.blocked_dates add column if not exists ical_feed text;

update public.bookings set ical_feed = suite || '/' || source, ical_uid = substr(notes, 6)
where notes like 'ical:%' and ical_feed is null;

create index if not exists bookings_ical_feed on public.bookings (ical_feed) where ical_feed is not null;

-- Steps of 10, because the ids just after a villa booking belong to its two suites.
create sequence if not exists public.calendar_ids start 10000000000 increment 10;
revoke all on sequence public.calendar_ids from public, anon, authenticated;

-- One row per calendar: when it last worked, or since when it fails.
create table if not exists public.calendar_sync (
  feed text primary key,
  last_success timestamptz,
  empty_since timestamptz,
  failing_since timestamptz,
  last_error text,
  alerted boolean not null default false
);
alter table public.calendar_sync enable row level security;
revoke all on public.calendar_sync from anon, authenticated;
grant select on public.calendar_sync to authenticated;
drop policy if exists "admin reads sync status" on public.calendar_sync;
create policy "admin reads sync status" on public.calendar_sync for select to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

-- Makes the saved rows of one calendar match what the calendar says now.
-- p_events: [{uid, checkin, checkout, kind: "booking" | "block", guest}]
-- p_preview: report what would change without saving it.
create or replace function public.apply_calendar(
  p_suite text, p_source text, p_events jsonb, p_blocks boolean, p_preview boolean default false
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_feed text := p_suite || '/' || p_source;
  -- A calendar can briefly come back incomplete, so an entry must be gone this long before it counts.
  v_grace constant interval := interval '1 hour';
  v_empty boolean := jsonb_array_length(p_events) = 0;
  v_empty_since timestamptz;
  v_uids text[];
  ev record;
  b public.bookings;
  v_id bigint;
  v_added jsonb := '[]';
  v_changed jsonb := '[]';
  v_cancelled jsonb := '[]';
  v_missing integer := 0;
  v_blocks jsonb := '[]';
  v_conflicts jsonb := '[]';
  v_touched bigint[] := '{}';
begin
  perform pg_advisory_xact_lock(hashtext('calendar:' || v_feed));
  select coalesce(array_agg(e ->> 'uid'), '{}') into v_uids
  from jsonb_array_elements(p_events) e where e ->> 'kind' = 'booking';

  begin
    for ev in
      select * from jsonb_to_recordset(p_events) as x(uid text, checkin date, checkout date, kind text, guest text)
      where kind = 'booking' and checkout > checkin and checkout > current_date
    loop
      -- Same id, or the same dates when the calendar gave the stay a new id.
      select * into b from public.bookings
      where ical_feed = v_feed
        and (ical_uid = ev.uid or (checkin = ev.checkin and checkout = ev.checkout and ical_uid <> all (v_uids)))
      order by (ical_uid = ev.uid) desc limit 1;

      if not found then
        v_id := nextval('public.calendar_ids');
        insert into public.bookings (id, suite, source, checkin, checkout, guest, nights, status, notes, ical_feed, ical_uid)
        values (v_id, p_suite, p_source, ev.checkin, ev.checkout, ev.guest, ev.checkout - ev.checkin, 'confirmed', '', v_feed, ev.uid);
        v_added := v_added || jsonb_build_object('checkin', ev.checkin, 'checkout', ev.checkout);
        v_touched := v_touched || v_id;
      else
        if b.checkin <> ev.checkin or b.checkout <> ev.checkout or b.status = 'cancelled' then
          v_changed := v_changed || jsonb_build_object(
            'from', b.checkin, 'to', b.checkout, 'checkin', ev.checkin, 'checkout', ev.checkout);
          v_touched := v_touched || b.id;
        end if;
        update public.bookings
        set checkin = ev.checkin, checkout = ev.checkout, nights = ev.checkout - ev.checkin,
            status = 'confirmed', ical_uid = ev.uid, ical_missing_since = null
        where id = b.id;
      end if;
    end loop;

    -- Stays that have not started and are no longer in the calendar.
    for b in
      select * from public.bookings
      where ical_feed = v_feed and status <> 'cancelled' and checkin > current_date and ical_uid <> all (v_uids)
    loop
      if b.ical_missing_since < now() - v_grace then
        update public.bookings set status = 'cancelled', ical_missing_since = null where id = b.id;
        v_cancelled := v_cancelled || jsonb_build_object('checkin', b.checkin, 'checkout', b.checkout);
      else
        update public.bookings set ical_missing_since = coalesce(ical_missing_since, now()) where id = b.id;
        v_missing := v_missing + 1;
      end if;
    end loop;

    insert into public.calendar_sync as c (feed, last_success, empty_since)
    values (v_feed, now(), case when v_empty then now() end)
    on conflict (feed) do update set
      last_success = now(), failing_since = null, last_error = null, alerted = false,
      empty_since = case when v_empty then coalesce(c.empty_since, now()) end
    returning empty_since into v_empty_since;

    -- Blocked dates are simply replaced, unless the whole calendar has only just turned empty.
    if not p_blocks or not v_empty or v_empty_since < now() - v_grace then
      delete from public.blocked_dates where ical_feed = v_feed;
      if p_blocks then
        insert into public.blocked_dates (id, suite, from_date, to_date, reason, ical_feed)
        select nextval('public.calendar_ids'), p_suite, x.checkin, x.checkout,
               case p_source when 'airbnb' then 'Airbnb' else 'Booking.com' end || ' - not available', v_feed
        from jsonb_to_recordset(p_events) as x(checkin date, checkout date, kind text)
        where kind = 'block' and checkout > checkin and checkout > current_date;
      end if;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('from', from_date, 'to', to_date) order by from_date), '[]')
    into v_blocks from public.blocked_dates where ical_feed = v_feed;

    -- New or moved stays that overlap another active booking.
    select coalesce(jsonb_agg(jsonb_build_object(
      'checkin', n.checkin, 'checkout', n.checkout,
      'other_suite', o.suite, 'other_source', o.source, 'other_guest', o.guest,
      'other_checkin', o.checkin, 'other_checkout', o.checkout)), '[]')
    into v_conflicts
    from public.bookings n
    join public.bookings o on o.id <> n.id and coalesce(o.status, 'confirmed') <> 'cancelled'
      and not coalesce(o.linked_to_villa, false) and o.suite in (n.suite, 'villa')
      and o.checkin < n.checkout and o.checkout > n.checkin
    where n.id = any (v_touched);

    if p_preview then
      raise exception using errcode = 'PV001', message = 'preview';
    end if;
  exception when sqlstate 'PV001' then
    null; -- everything saved in this block is undone; the report below stays
  end;

  return jsonb_build_object('added', v_added, 'changed', v_changed, 'cancelled', v_cancelled,
    'missing', v_missing, 'blocks', v_blocks, 'conflicts', v_conflicts);
end $$;
revoke all on function public.apply_calendar(text, text, jsonb, boolean, boolean) from public, anon, authenticated;
grant execute on function public.apply_calendar(text, text, jsonb, boolean, boolean) to service_role;

-- Records a failed calendar. Returns true once, when it has failed for a day, so the owner gets one email.
create or replace function public.calendar_failed(p_feed text, p_error text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare c public.calendar_sync;
begin
  insert into public.calendar_sync as s (feed, failing_since, last_error) values (p_feed, now(), p_error)
  on conflict (feed) do update set failing_since = coalesce(s.failing_since, now()), last_error = p_error
  returning * into c;
  if c.alerted or c.failing_since > now() - interval '1 day' then return false; end if;
  update public.calendar_sync set alerted = true where feed = p_feed;
  return true;
end $$;
revoke all on function public.calendar_failed(text, text) from public, anon, authenticated;
grant execute on function public.calendar_failed(text, text) to service_role;

-- The timer proves itself with a random key that only the database knows.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'calendar_sync_key') then
    perform vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'calendar_sync_key');
  end if;
end $$;

create or replace function public.is_calendar_key(p_key text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'calendar_sync_key' and decrypted_secret = p_key)
$$;
revoke all on function public.is_calendar_key(text) from public, anon, authenticated;
grant execute on function public.is_calendar_key(text) to service_role;
