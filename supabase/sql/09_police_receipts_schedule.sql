-- Fetches the receipts of the day before from the police portal every morning. Run after police-report is deployed.
-- To stop it: select cron.unschedule('police-receipts');
select cron.schedule('police-receipts', '30 7 * * *', $$
  select net.http_post(
    url := 'https://wbosfegdgizkygxjxjiz.supabase.co/functions/v1/police-report',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-calendar-key',
      (select decrypted_secret from vault.decrypted_secrets where name = 'calendar_sync_key')),
    body := '{"action":"receipts"}'::jsonb,
    timeout_milliseconds := 120000)
$$);
