# Supabase: database rules and server functions

- `sql/01_prepare.sql` adds the admin and cleaner rules. Safe to run while the old pages are live.
- `sql/02_lock.sql` sets the final visitor rules. Run it last.
- `sql/03_calendar_sync.sql` and `sql/04_calendar_schedule.sql` set up the calendar sync (see below).
- `sql/05_costs.sql` adds the house costs and the paid-out amount of each stay for the Finances page. Run it before the page that uses it goes live.
- `sql/06_guest_registration.sql` and `sql/07_registration_schedule.sql` set up the guest registration (see below).
- `functions/` holds the server functions the website uses.

| Function | Who calls it | JWT check |
| --- | --- | --- |
| `guest-api` | Website visitors: booking lookup, change and cancel, coupons, guest registration, chat | off |
| `create-checkout-session` | Website visitors: starts a payment | off |
| `stripe-webhook` | Stripe (checked by signature) | off |
| `send-booking-email` | Admin page (checked inside the function) | off |
| `sync-ical` | A timer every 15 minutes, and the admin page (checked inside the function) | off |
| `check-registrations` | A timer every morning, and the signed-in admin (checked inside the function) | off |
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
5. Test: sign in to `admin.html` and `clean.html`, send a guest registration, start a payment.
6. Run `sql/02_lock.sql`.

To go back before step 6, revert the pages and deploy the previous functions.

## Calendar sync

`sync-ical` reads the Airbnb and Booking.com links saved in the admin page and makes the website match them:

- New stays are added, and moved stays get their new dates.
- A stay that has not started and has been missing from its calendar for an hour is marked cancelled.
- Dates blocked on Airbnb are closed on the website too. This can be turned off in the admin page.
- A calendar that can't be read changes nothing. After a day of failures the owner gets one email.
- A new or moved stay that overlaps another booking triggers an email to the owner.

Bookings made on the website or added by hand are never changed.

To put it live: run `sql/03_calendar_sync.sql`, deploy `sync-ical`, merge the pages, and run `sql/04_calendar_schedule.sql`.
To see what a sync would do without saving anything, send it `{"preview": true}`.

## Prices and seasons

The admin page saves prices and seasons in the `settings` row with the key `prices`. `prices.js` in the root of the
repository turns them into the cost of a stay. The home page, the admin page and the functions all load that one file,
so the guest is charged what the page shows. Without seasons the standard prices apply all year.

The saved prices are the Airbnb prices. `websiteDiscount` is the percentage taken off every night on the website; cleaning
fees are not discounted. A season with `closed: true` can't be booked: the page says so and the functions refuse it.
`minStay` is the fewest nights a guest can book. A season can have its own `minStay`; the season of the arrival day decides.

After changing `prices.js`, redeploy `create-checkout-session` and `guest-api` too: the live functions are pinned to a
commit. Deploy them before merging the pages.

## Guest registration

Each apartment has one fixed link: `register.html?a=terra`, `?a=mare` and `?a=villa`. `&in=` and `&out=` fill in the dates,
and `&from=airbnb`, `booking` or `site` says where the guest booked.
`guest-api` checks the form and always adds a new row to `guest_registrations`. Its answer is the same whether or not a
booking fits, so the link never tells who is staying. Only the admin can read the rows.

`match_registration` finds the booking: the same arrival day, or a stay inside a longer booking. A form that comes before
its booking is synced finds it later, in the view `registration_forms`. `registration_status` counts the people per booking.
`check-registrations` emails the owner once about stays that begin within two days and are missing or partly filled in.

The form asks only for what Alloggiati Web needs: the document only for the first person of each form.
Countries are saved as ISO codes (`DE`), which still have to be turned into the police codes.

Booking.com and website guests are also asked for photos of the document and a selfie, for the first person only,
and can't finish the form without them. Airbnb
guests never are: Airbnb doesn't allow it. If the booking turns out to be from Airbnb, `guest-api` drops the photo without
saying so. Photos lie in the private bucket `guest-ids`, which only the admin can open. They are deleted when the admin
presses "Police report sent", and by `check-registrations` a week after arrival at the latest (see `forms_keeping_photos`).

To put it live: run `sql/06_guest_registration.sql`, deploy `guest-api` and `check-registrations`, merge the pages, and run
`sql/07_registration_schedule.sql`.
