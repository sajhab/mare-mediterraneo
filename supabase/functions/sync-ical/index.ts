// Makes the bookings and blocked dates match the Airbnb and Booking.com calendars saved in the admin page.
// Runs on a timer (see sql/04_calendar_schedule.sql) or when the signed-in admin clicks Sync Now.
// Send {"preview": true} to see what would change without saving it.
import { CORS, errorResponse, json, PublicError, requireAdmin, serviceClient } from "../_shared/http.ts";
import { SUITE_NAMES, type Suite } from "../_shared/booking.ts";
import { esc, FROM, OWNER_EMAIL, sendEmails } from "../_shared/emails.ts";

const db = serviceClient();
const SOURCES = { airbnb: "Airbnb", booking: "Booking.com" };
type Source = keyof typeof SOURCES;

interface CalendarEvent { uid: string; checkin: string; checkout: string; kind: "booking" | "block"; guest: string }
interface Conflict {
  checkin: string; checkout: string; other_suite: Suite; other_source: string; other_guest: string;
  other_checkin: string; other_checkout: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method !== "POST") throw new PublicError("bad_method", "Method not allowed", 405);
    await requireTimerOrAdmin(req);
    const { preview = false } = await req.json().catch(() => ({}));

    const { data, error } = await db.from("settings").select("value").eq("key", "ical").maybeSingle();
    if (error) throw error;
    const saved = data?.value ?? {};
    const feeds = (["pietra", "cielo"] as const).flatMap((suite) => [
      { suite, source: "airbnb" as const, url: saved[suite]?.airbnb },
      { suite, source: "booking" as const, url: saved[suite]?.bookingCom },
    ]);

    const results = [];
    for (const { suite, source, url } of feeds) {
      if (!url) {
        if (!preview) await forget(`${suite}/${source}`);
        continue;
      }
      try {
        const { data: changes, error } = await db.rpc("apply_calendar", {
          p_suite: suite, p_source: source, p_events: await readCalendar(url, source),
          p_blocks: saved.blockedDates !== false, p_preview: preview === true,
        });
        if (error) throw error;
        if (changes.conflicts.length && !preview) await sendEmails([conflictEmail(suite, source, changes.conflicts)]);
        results.push({ suite, source, ...changes });
      } catch (err) {
        console.error(`Calendar ${suite}/${source}:`, err);
        const message = err instanceof PublicError ? err.message : "The calendar could not be saved.";
        results.push({ suite, source, error: message });
        if (preview) continue;
        const { data: alertOwner } = await db.rpc("calendar_failed", { p_feed: `${suite}/${source}`, p_error: message });
        if (alertOwner) await sendEmails([failureEmail(suite, source, message)]);
      }
    }
    if (!results.length) throw new PublicError("no_feeds", "No iCal links are saved.");
    return json({ ok: true, preview: preview === true, results });
  } catch (err) {
    return errorResponse(err);
  }
});

async function requireTimerOrAdmin(req: Request) {
  const key = req.headers.get("x-calendar-key");
  if (!key) return await requireAdmin(req, db);
  const { data, error } = await db.rpc("is_calendar_key", { p_key: key });
  if (error) throw error;
  if (!data) throw new PublicError("bad_key", "Not allowed.", 401);
}

/** The link was removed: its blocked dates go, its bookings stay. */
async function forget(feed: string) {
  for (const { error } of [
    await db.from("blocked_dates").delete().eq("ical_feed", feed),
    await db.from("calendar_sync").delete().eq("feed", feed),
  ]) if (error) console.error(`Could not clean up ${feed}:`, error.message);
}

async function readCalendar(url: string, source: Source): Promise<CalendarEvent[]> {
  let text: string;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mare-Mediterraneo-Sync/1.0" }, signal: AbortSignal.timeout(20_000),
    });
    text = await res.text();
    if (!res.ok) throw new PublicError("feed_error", `${SOURCES[source]} answered with error ${res.status}. Check the link.`);
  } catch (err) {
    if (err instanceof PublicError) throw err;
    throw new PublicError("feed_error", `${SOURCES[source]} could not be reached.`);
  }
  // A cut-off or wrong page must not look like "everything was cancelled".
  if (!text.includes("BEGIN:VCALENDAR") || !text.trimEnd().endsWith("END:VCALENDAR")) {
    throw new PublicError("feed_error", `The ${SOURCES[source]} link did not return a complete calendar.`);
  }
  return parseIcal(text, source);
}

function parseIcal(text: string, source: Source): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  let current: Record<string, string> | null = null;
  for (const raw of text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "BEGIN:VEVENT") current = {};
    else if (line === "END:VEVENT") {
      const checkin = isoDate(current?.DTSTART), checkout = isoDate(current?.DTEND);
      if (!current || !checkin || !checkout) {
        throw new PublicError("feed_error", `The ${SOURCES[source]} calendar has an entry without valid dates.`);
      }
      const summary = current.SUMMARY || "";
      if (current.STATUS?.toUpperCase() !== "CANCELLED") {
        events.push({
          uid: current.UID || `${checkin}/${checkout}`,
          checkin, checkout,
          // Booking.com calls every entry "CLOSED - Not available", so there each one counts as a stay.
          kind: source === "airbnb" && /not available/i.test(summary) ? "block" : "booking",
          guest: guestName(summary, source),
        });
      }
      current = null;
    } else if (current) {
      const colon = line.indexOf(":");
      if (colon > 0) current[line.slice(0, colon).split(";")[0].toUpperCase()] = line.slice(colon + 1);
    }
  }
  return events;
}

function isoDate(value = ""): string | null {
  const m = value.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  return m && !Number.isNaN(Date.parse(`${m[1]}-${m[2]}-${m[3]}`)) ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

function guestName(summary: string, source: Source): string {
  const name = summary.replace(/^CLOSED\s*[-–]\s*/i, "").replace(/^(reserved|reservation|not available)$/i, "").trim();
  return name.slice(0, 200) || `${SOURCES[source]} guest`;
}

function conflictEmail(suite: Suite, source: Source, conflicts: Conflict[]) {
  const rows = conflicts.map((c) => `<li style="margin-bottom:10px"><strong>${c.checkin} → ${c.checkout}</strong> from ${SOURCES[source]}
    overlaps <strong>${c.other_checkin} → ${c.other_checkout}</strong> (${esc(c.other_guest)}, ${esc(c.other_source)}, ${SUITE_NAMES[c.other_suite]})</li>`);
  return {
    from: FROM, to: OWNER_EMAIL, subject: `[Mare Med] Possible double booking — ${SUITE_NAMES[suite]}`,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#333;max-width:560px">
      <h2 style="color:#c0392b">Possible double booking in ${SUITE_NAMES[suite]}</h2><ul>${rows.join("")}</ul>
      <p>If both entries are the same stay, you can ignore this. Otherwise please contact one of the guests.</p></div>`,
  };
}

function failureEmail(suite: Suite, source: Source, message: string) {
  return {
    from: FROM, to: OWNER_EMAIL, subject: `[Mare Med] Calendar sync has stopped — ${SUITE_NAMES[suite]}, ${SOURCES[source]}`,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#333;max-width:560px">
      <h2 style="color:#c0392b">The ${SOURCES[source]} calendar for ${SUITE_NAMES[suite]} has failed for a day</h2>
      <p>${esc(message)}</p><p>New stays from there are not being added to your website. Check the link under Settings in the admin page.</p></div>`,
  };
}
