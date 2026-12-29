-- Checks every morning who has not filled in the guest registration. Run after check-registrations is deployed.
-- To stop it: select cron.unschedule('registration-check');
select cron.schedule('registration-check', '0 7 * * *', $$
  select net.http_post(
    url := 'https://wbosfegdgizkygxjxjiz.supabase.co/functions/v1/check-registrations',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-calendar-key',
      (select decrypted_secret from vault.decrypted_secrets where name = 'calendar_sync_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000)
$$);
