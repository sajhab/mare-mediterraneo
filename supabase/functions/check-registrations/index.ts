// Emails the owner once about each stay that starts within two days and still misses guest details.
// It also deletes ID photos that may no longer be kept.
// Runs every morning (see sql/07_registration_schedule.sql). Send {"preview": true} to see the list without an email.
import { CORS, errorResponse, json, PublicError, requireTimerOrAdmin, serviceClient } from "../_shared/http.ts";
import { chaseEmail, sendEmails } from "../_shared/emails.ts";

const db = serviceClient();

/** Goes by what is really in the bucket, so a photo without a form is deleted too. */
async function deleteOldPhotos(): Promise<number> {
  const bucket = db.storage.from("guest-ids");
  const { data: folders, error } = await bucket.list("", { limit: 1000 });
  if (error) throw error;
  if (!folders.length) return 0;
  const { data: keep, error: keepError } = await db.rpc("forms_keeping_photos");
  if (keepError) throw keepError;
  const kept = new Set(keep.map((f: { id: number }) => String(f.id)));
  let deleted = 0;
  for (const { name } of folders.filter((f) => !kept.has(f.name))) {
    const { data: files, error } = await bucket.list(name);
    if (error) throw error;
    const { error: removeError } = await bucket.remove(files.map((f) => `${name}/${f.name}`));
    if (removeError) throw removeError;
    deleted += files.length;
    const { error: rowError } = await db.from("guest_registrations").update({ photos: [] }).eq("id", Number(name));
    if (rowError) throw rowError;
  }
  return deleted;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method !== "POST") throw new PublicError("bad_method", "Method not allowed", 405);
    await requireTimerOrAdmin(req, db);
    const { preview = false } = await req.json().catch(() => ({}));
    const { data: stays, error } = await db.rpc("registrations_to_chase");
    if (error) throw error;
    if (preview === true) return json({ ok: true, stays });

    const deletedPhotos = await deleteOldPhotos();
    if (!stays.length) return json({ ok: true, stays, deletedPhotos });

    // Marked only after the email left, so a failed one is tried again the next morning.
    if (await sendEmails([chaseEmail(stays)])) throw new PublicError("email_failed", "The email could not be sent.", 502);
    for (const stay of stays) {
      const { error } = await db.from("bookings").update({ forms_alerted_for: stay.checkin }).eq("id", stay.id);
      if (error) throw error;
    }
    return json({ ok: true, stays, deletedPhotos });
  } catch (err) {
    return errorResponse(err);
  }
});
