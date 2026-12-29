// Emails the owner once about each stay that starts within two days and still misses guest details.
// Runs every morning (see sql/07_registration_schedule.sql). Send {"preview": true} to see the list without an email.
import { CORS, errorResponse, json, PublicError, requireTimerOrAdmin, serviceClient } from "../_shared/http.ts";
import { chaseEmail, sendEmails } from "../_shared/emails.ts";

const db = serviceClient();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method !== "POST") throw new PublicError("bad_method", "Method not allowed", 405);
    await requireTimerOrAdmin(req, db);
    const { preview = false } = await req.json().catch(() => ({}));
    const { data: stays, error } = await db.rpc("registrations_to_chase");
    if (error) throw error;
    if (preview === true || !stays.length) return json({ ok: true, stays });

    // Marked only after the email left, so a failed one is tried again the next morning.
    if (await sendEmails([chaseEmail(stays)])) throw new PublicError("email_failed", "The email could not be sent.", 502);
    for (const stay of stays) {
      const { error } = await db.from("bookings").update({ forms_alerted_for: stay.checkin }).eq("id", stay.id);
      if (error) throw error;
    }
    return json({ ok: true, stays });
  } catch (err) {
    return errorResponse(err);
  }
});
