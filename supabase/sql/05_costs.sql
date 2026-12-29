-- Finances page: the house costs, and what each stay really paid out.
-- Run before the new admin.html goes live. Adds only; nothing that exists changes.

-- every: 'month' and 'year' come back, 'once' is something bought.
-- starts_on: the day it was bought, or the month a repeating cost starts to count (empty = always).
create table if not exists public.costs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 100),
  amount numeric not null check (amount > 0),
  every text not null check (every in ('month', 'year', 'once')),
  starts_on date,
  created_at timestamptz not null default now(),
  check (every <> 'once' or starts_on is not null)
);
alter table public.costs enable row level security;
revoke all on public.costs from anon, authenticated;
grant select, insert, update, delete on public.costs to authenticated;
drop policy if exists "admin full access" on public.costs;
create policy "admin full access" on public.costs for all to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin')
  with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

-- What reached the owner, cleaning included and after the platform's fee. Empty = not entered yet,
-- 0 = a free stay. The calendars never send an amount, and the sync leaves this column alone.
alter table public.bookings add column if not exists payout numeric check (payout >= 0);

-- A cleaner's invoice whose day is forgotten: only the year of its date counts.
alter table public.cleaning_costs add column if not exists year_only boolean not null default false;
