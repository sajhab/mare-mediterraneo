# Supabase: database rules and server functions

- `sql/01_prepare.sql` adds the admin and cleaner rules. Safe to run while the old pages are live.
- `sql/02_lock.sql` sets the final visitor rules. Run it last.
- `functions/` holds the server functions the website uses.

| Function | Who calls it | JWT check |
| --- | --- | --- |
| `guest-api` | Website visitors: booking lookup, change and cancel, coupons, registration form, chat | off |
| `create-checkout-session` | Website visitors: starts a payment | off |
| `stripe-webhook` | Stripe (checked by signature) | off |
| `send-booking-email`, `sync-ical` | Admin page (checked inside the function) | off |
| `send-coupon-email`, `send-guest-registration-email` | Nobody: retired, answer 410 | off |

They use the secrets that are already set: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `RESEND_API_KEY`.

## Going live

Do steps 2 to 5 in one sitting: between 3 and 5 the old pages can't send booking emails or sync calendars.

1. Run `sql/01_prepare.sql`.
2. In Supabase, under Authentication > Users, add two users with "Auto Confirm": the admin's email, and
   `cleaner@maremediterraneo.com` (set in `clean.html`). Choose new passwords. Under Authentication > Sign In,
   turn off new sign-ups. Then give each user its role:

   ```sql
   update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}' where email = 'ADMIN EMAIL';
   update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"cleaner"}' where email = 'cleaner@maremediterraneo.com';
   ```

3. Deploy the functions with the JWT check off.
4. Merge the pages, and wait until the site shows the new admin login.
5. Test: sign in to `admin.html` and `clean.html`, create a registration link and submit it, start a payment.
6. Run `sql/02_lock.sql`.

To go back before step 6, revert the pages and deploy the previous functions.
