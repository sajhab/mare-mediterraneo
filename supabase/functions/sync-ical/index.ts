// Imports bookings from the Airbnb and Booking.com calendars saved in the admin page.
// Only the signed-in admin can start it.
import { CORS, errorResponse, json, PublicError, requireAdmin, serviceClient } from "../_shared/http.ts";
import { daysBetween } from "../_shared/booking.ts";

const db = serviceClient();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method !== "POST") throw new PublicError("bad_method", "Method not allowed", 405);
    await requireAdmin(req, db);

    const { data, error } = await db.from("settings").select("value").eq("key", "ical").maybeSingle();
    if (error) throw error;
    const feeds = ["pietra", "cielo"].flatMap((suite) => [
      { suite, source: "airbnb", url: data?.value?.[suite]?.airbnb },
      { suite, source: "booking", url: data?.value?.[suite]?.bookingCom },
    ]).filter((f) => f.url);
    if (!feeds.length) throw new PublicError("no_feeds", "No iCal links are saved.");

    const results = [];
    let total_inserted = 0;
    for (const { suite, source, url } of feeds) {
      try {
        const res = await fetch(url, { headers: { "User-Agent": "Mare-Mediterraneo-Sync/1.0" } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        let inserted = 0, skipped = 0, failed = 0;
        for (const ev of parseIcal(await res.text())) {
          const summary = ev.summary.toLowerCase();
          if (summary === "not available" || summary === "airbnb (not available)") continue;
          // The same event always gets the same id, so syncing again never duplicates it.
          const id = stableNumericId(suite, ev.checkin, source);
          const { data: existing } = await db.from("bookings").select("id").eq("id", id).maybeSingle();
          if (existing) {
            skipped++;
            continue;
          }
          const { error } = await db.from("bookings").insert({
            id, suite, source, checkin: ev.checkin, checkout: ev.checkout,
            guest: cleanSummary(ev.summary, source) || "Airbnb Guest",
            email: "", phone: "", guests: 2, nights: daysBetween(ev.checkin, ev.checkout), total_price: 0,
            status: "confirmed", notes: ev.uid ? `ical:${ev.uid}` : "", linked_to_villa: false, reference_id: null,
          });
          if (error) {
            failed++;
            console.error(`Could not save ${suite}/${source} ${ev.checkin}:`, error.message);
          } else {
            inserted++;
            total_inserted++;
          }
        }
        results.push({ suite, source, inserted, skipped, ...(failed ? { error: `${failed} booking(s) could not be saved` } : {}) });
      } catch (err) {
        console.error(`Feed error ${suite}/${source}:`, err);
        results.push({ suite, source, error: err instanceof Error ? err.message : String(err) });
      }
    }
    return json({ ok: true, results, total_inserted });
  } catch (err) {
    return errorResponse(err);
  }
});

interface CalendarEvent { uid: string; summary: string; checkin: string; checkout: string }

function parseIcal(source: string): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  let current: Record<string, string> | null = null;
  for (const raw of source.replace(/\r?\n[ \t]/g, "").split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "BEGIN:VEVENT") current = {};
    else if (line === "END:VEVENT") {
      if (current?.DTSTART && current.DTEND) {
        events.push({
          uid: current.UID || "", summary: current.SUMMARY || "",
          checkin: isoDate(current.DTSTART), checkout: isoDate(current.DTEND),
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

function isoDate(value: string): string {
  const d = value.replace(/T.*/, "").trim();
  return d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : d;
}

function stableNumericId(suite: string, date: string, source: string): number {
  let hash = 0;
  for (const c of `${source}:${suite}:${date}`) hash = (Math.imul(31, hash) + c.charCodeAt(0)) | 0;
  return Math.abs(hash) + 1_000_000_000;
}

function cleanSummary(summary: string, source: string): string {
  return summary
    .replace(/^CLOSED\s*[-–]\s*/i, "")
    .replace(/^Reservation$/i, source === "airbnb" ? "Airbnb Guest" : "Guest")
    .trim();
}
