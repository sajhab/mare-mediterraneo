// Everything a visitor can do with private data goes through here, so the tables stay closed.
// A guest proves a booking is theirs with their email and booking reference.
import { CORS, email, errorResponse, json, language, limit, PublicError, serviceClient, text } from "../_shared/http.ts";
import {
  checkCoupon, checkDates, daysBetween, isHighSeason, loadPrices, parseSuite, quoteStay, requireAvailable, SUITE_NAMES, today,
} from "../_shared/booking.ts";
import { type BookingRow, cancelEmails, changeEmails, OWNER_EMAIL, sendEmails } from "../_shared/emails.ts";
import { parsePhoto, parseRegistration } from "../_shared/registration.ts";
import { couponEmail } from "../_shared/coupon-email.ts";

const db = serviceClient();
// deno-lint-ignore no-explicit-any
type Body = Record<string, any>;

const BOOKING_FIELDS =
  "id,suite,checkin,checkout,nights,guests,total_price,reference_id,guest,email,phone,notes,status";

async function findBooking(req: Request, body: Body): Promise<BookingRow> {
  await limit(req, db, "booking", 20, 600);
  const guestEmail = email(body.email);
  const ref = text(body.ref, 40).toUpperCase();
  const { data, error } = await db.from("bookings").select(BOOKING_FIELDS)
    .eq("reference_id", ref).eq("linked_to_villa", false).limit(5);
  if (error) throw error;
  const booking = data.find((b) => (b.email || "").trim().toLowerCase() === guestEmail);
  if (!ref || !booking) throw new PublicError("not_found", "No booking matches that email and reference.", 404);
  booking.nights ||= daysBetween(booking.checkin, booking.checkout);
  booking.total_price = Number(booking.total_price) || 0;
  return booking as BookingRow;
}

function requireActive(b: BookingRow) {
  if (b.status !== "confirmed" && b.status !== "pending") {
    throw new PublicError("not_active", "This booking is cancelled or its cancellation is being processed.", 409);
  }
}

const actions: Record<string, (req: Request, body: Body) => Promise<unknown>> = {
  async find_booking(req, body) {
    return { bookings: [await findBooking(req, body)] };
  },

  async change_booking(req, body) {
    const b = await findBooking(req, body);
    requireActive(b);
    const suite = body.suite ? parseSuite(body.suite) : b.suite;
    const prices = await loadPrices(db);
    const nights = checkDates(body.checkin, body.checkout, prices);

    const daysLeft = daysBetween(today(), b.checkin);
    const highSeason = isHighSeason(b.checkin);
    const deadline = highSeason ? 21 : 7;
    if (daysLeft < deadline) {
      throw new PublicError("too_late", "It is too late to change this booking.", 409, { daysLeft, deadline, highSeason });
    }
    const { count, error: countError } = await db.from("booking_events").select("id", { count: "exact", head: true })
      .eq("booking_ref", b.reference_id).eq("event_type", "changed");
    if (countError) throw countError;
    if (count) throw new PublicError("already_changed", "The one free change has already been used.", 409);

    await requireAvailable(db, suite, body.checkin, body.checkout, b.reference_id);

    const { parts, nightsTotal, cleaning, total } = quoteStay(prices, suite, body.checkin, body.checkout);
    const diff = total - b.total_price;
    const dates = { checkin: body.checkin, checkout: body.checkout, nights };
    const { error } = await db.from("bookings").update({ ...dates, suite, total_price: total }).eq("id", b.id);
    if (error) throw error;

    // The full villa also holds one row for each suite.
    if (b.suite === "villa" && suite === "villa") {
      const { error } = await db.from("bookings").update(dates).eq("reference_id", b.reference_id).eq("linked_to_villa", true);
      if (error) throw error;
    } else if (b.suite === "villa") {
      const { error } = await db.from("bookings").delete().eq("reference_id", b.reference_id).eq("linked_to_villa", true);
      if (error) throw error;
    } else if (suite === "villa") {
      const row = { ...b, ...dates, total_price: total, source: "direct", linked_to_villa: true };
      const { error } = await db.from("bookings").insert([
        { ...row, id: Date.now(), suite: "pietra" },
        { ...row, id: Date.now() + 1, suite: "cielo" },
      ]);
      if (error) throw error;
    }

    const { error: eventError } = await db.from("booking_events").insert({
      booking_ref: b.reference_id,
      event_type: "changed",
      old_data: { suite: b.suite, checkin: b.checkin, checkout: b.checkout, nights: b.nights, total: b.total_price },
      new_data: { suite, ...dates, total },
      notes: suite === b.suite ? "changed_dates" : "changed_suite_and_dates",
    });
    if (eventError) throw eventError;

    const change = { suite, ...dates, parts, nightsTotal, cleaning, total, diff };
    await sendEmails(changeEmails(b, change, language(body.lang)));
    return { change, booking: { ...b, suite, ...dates, total_price: total } };
  },

  async cancel_booking(req, body) {
    const b = await findBooking(req, body);
    requireActive(b);
    const eligible = daysBetween(today(), b.checkin) >= (isHighSeason(b.checkin) ? 30 : 14);
    const refund = eligible ? b.total_price : 0;
    const { error } = await db.from("bookings").update({ status: "cancellation_requested" }).eq("reference_id", b.reference_id);
    if (error) throw error;
    const { error: eventError } = await db.from("booking_events").insert({
      booking_ref: b.reference_id,
      event_type: "cancelled",
      old_data: { status: b.status, checkin: b.checkin, checkout: b.checkout, total: b.total_price },
      new_data: { status: "cancellation_requested", refund_amount: refund, refund_eligible: eligible },
      notes: eligible ? `Full refund due: €${refund}` : "No refund — within cancellation window",
    });
    if (eventError) throw eventError;
    await sendEmails(cancelEmails(b, refund, eligible));
    return { eligible, refund };
  },

  async coupon_signup(req, body) {
    await limit(req, db, "coupon_signup", 5, 3600);
    const to = email(body.email);
    const { data: settings } = await db.from("coupon_settings").select("active,discount_pct").eq("id", 1).maybeSingle();
    if (!settings?.active) throw new PublicError("coupon_off", "There is no active offer.", 409);
    const { data: existing } = await db.from("coupon_signups").select("verified").eq("email", to).maybeSingle();
    if (existing) return { status: existing.verified ? "exists" : "verify" };

    const token = crypto.randomUUID();
    const code = "MM-" + crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();
    const { error } = await db.from("coupon_signups").insert({
      email: to, code, verify_token: token, discount_pct: settings.discount_pct,
    });
    if (error) throw error;
    const failed = await sendEmails([couponEmail("verify", to, token, settings.discount_pct, language(body.lang))]);
    if (failed) {
      await db.from("coupon_signups").delete().eq("email", to);
      throw new PublicError("email_failed", "The email could not be sent. Please try again.", 502);
    }
    return { status: "sent" };
  },

  async coupon_verify(req, body) {
    await limit(req, db, "coupon_verify", 20, 3600);
    const to = email(body.email);
    const token = text(body.token, 60);
    if (!/^[0-9a-f-]{36}$/i.test(token)) throw new PublicError("bad_link", "Invalid verification link.");
    const { data, error } = await db.from("coupon_signups").select("id,email,code,verified,discount_pct")
      .eq("verify_token", token).eq("email", to).maybeSingle();
    if (error) throw error;
    if (!data) throw new PublicError("bad_link", "This link may have expired or already been used.", 404);
    if (!data.verified) {
      const { error } = await db.from("coupon_signups").update({ verified: true }).eq("id", data.id);
      if (error) throw error;
      await sendEmails([couponEmail("code", data.email, data.code, data.discount_pct, language(body.lang))]);
    }
    return { code: data.code, pct: data.discount_pct };
  },

  async coupon_check(req, body) {
    await limit(req, db, "coupon_check", 20, 600);
    return { pct: await checkCoupon(db, text(body.code, 20).toUpperCase()) };
  },

  // Answers the same whether or not a booking fits: the link is public and must not tell who is staying.
  async register_guests(req, body) {
    await limit(req, db, "registration", 20, 3600);
    const r = parseRegistration(body);
    const stay = { suite: SUITE_NAMES[r.suite], checkin: r.checkin, checkout: r.checkout };
    const { data: booking_id, error: matchError } = await db.rpc("match_registration", {
      p_suite: stay.suite, p_checkin: r.checkin, p_checkout: r.checkout,
    });
    if (matchError) throw matchError;
    // Always a new row, so nobody can overwrite what a guest has sent.
    const token = `reg_${crypto.randomUUID()}`;
    const { error } = await db.from("guest_registrations").insert({
      ...stay, booking_id, booked_through: r.bookedThrough, guests: r.guests, party_size: r.partySize, travelling_as: r.travellingAs,
      guest_name: `${r.guests[0].firstName} ${r.guests[0].lastName}`,
      registration_token: token, owner_email: OWNER_EMAIL, submitted_at: new Date().toISOString(),
    });
    if (error) throw error;
    return { ok: true, token };
  },

  // One photo at a time, only for the form that was just sent.
  async registration_photo(req, body) {
    await limit(req, db, "registration_photo", 60, 3600);
    const { name, bytes } = parsePhoto(body);
    const { data: form, error } = await db.from("guest_registrations").select("id,booking_id,booked_through,photos")
      .eq("registration_token", text(body.token, 100)).is("police_sent_at", null)
      .gte("submitted_at", new Date(Date.now() - 2 * 3600_000).toISOString()).maybeSingle();
    if (error) throw error;
    if (!form) throw new PublicError("expired", "Please send the form again to add photos.", 410);
    let airbnb = form.booked_through === "airbnb";
    if (form.booking_id) {
      const { data: booking, error } = await db.from("bookings").select("source").eq("id", form.booking_id).maybeSingle();
      if (error) throw error;
      airbnb ||= booking?.source === "airbnb";
    }
    // Not kept, and not told either: the answer must not show where someone else booked.
    if (airbnb) return { ok: true };
    const { error: uploadError } = await db.storage.from("guest-ids")
      .upload(`${form.id}/${name}.jpg`, bytes, { contentType: "image/jpeg", upsert: true });
    if (uploadError) throw uploadError;
    const photos = [...new Set([...form.photos, name])];
    const { error: rowError } = await db.from("guest_registrations").update({ photos }).eq("id", form.id);
    if (rowError) throw rowError;
    return { ok: true };
  },

  async save_chat(req, body) {
    await limit(req, db, "chat", 120, 3600);
    const session_id = text(body.session_id, 80);
    const messages = Array.isArray(body.messages) ? body.messages.slice(-200) : [];
    if (!session_id || JSON.stringify(messages).length > 200_000) throw new PublicError("bad_chat", "Chat could not be saved.");
    const row = {
      session_id,
      messages,
      email: body.email ? email(body.email) : null,
      lang: language(body.lang),
      booked: body.booked === true,
      updated_at: new Date().toISOString(),
    };
    if (body.id) {
      const { error } = await db.from("toki_chats").update(row).eq("id", text(body.id, 40)).eq("session_id", session_id);
      if (error) throw error;
      return { id: body.id };
    }
    const { data, error } = await db.from("toki_chats").insert(row).select("id").single();
    if (error) throw error;
    return { id: data.id };
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method !== "POST") throw new PublicError("bad_method", "Method not allowed", 405);
    const body: Body = await req.json().catch(() => ({}));
    if (!Object.hasOwn(actions, body?.action)) throw new PublicError("bad_action", "Unknown action.");
    return json(await actions[body.action](req, body));
  } catch (err) {
    return errorResponse(err);
  }
});
