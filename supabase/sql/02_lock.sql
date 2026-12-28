-- Step 2 of 2. Run only when the new pages are live and both logins work:
-- the old pages stop working after this.

-- Replace the old visitor policies on these tables and on the photo bucket.
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname from pg_policies
    where (roles && array['public', 'anon']::name[])
      and ((schemaname = 'public' and tablename in (
              'bookings','blocked_dates','settings','reviews','photos','coupon_settings','coupon_signups',
              'booking_events','toki_chats','cleaning_costs','cleaning_sessions','guest_registrations'))
        or (schemaname = 'storage' and tablename = 'objects'
            and coalesce(qual, '') || coalesce(with_check, '') like '%mare-photos%'))
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

revoke all on public.bookings, public.blocked_dates, public.settings, public.reviews, public.photos,
  public.coupon_settings, public.coupon_signups, public.booking_events, public.toki_chats,
  public.cleaning_costs, public.cleaning_sessions, public.guest_registrations from anon;

-- What visitors still need.
grant select on public.photos, public.coupon_settings, public.settings, public.reviews to anon;
grant insert (suite, guest_name, stay_month, text, status) on public.reviews to anon;

create policy "visitors see photos" on public.photos for select to anon using (true);
create policy "visitors see coupon banner" on public.coupon_settings for select to anon using (true);
create policy "visitors see prices" on public.settings for select to anon using (key = 'prices');
create policy "visitors see approved reviews" on public.reviews for select to anon using (status = 'approved');
create policy "visitors send reviews" on public.reviews for insert to anon
  with check (status = 'pending' and suite in ('pietra', 'cielo', 'villa')
              and length(guest_name) between 1 and 100 and length(text) between 1 and 3000
              and coalesce(length(stay_month), 0) <= 50);
