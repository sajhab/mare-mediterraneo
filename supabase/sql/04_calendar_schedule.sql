-- Runs the calendar sync every 15 minutes. Run after sync-ical is deployed.
-- To stop it: select cron.unschedule('calendar-sync');
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('calendar-sync', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://wbosfegdgizkygxjxjiz.supabase.co/functions/v1/sync-ical',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-calendar-key',
      (select decrypted_secret from vault.decrypted_secrets where name = 'calendar_sync_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000)
$$);
