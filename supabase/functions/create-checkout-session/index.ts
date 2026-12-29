// Creates the Stripe payment page. The price, dates and availability are worked out here.
import { CORS, email, errorResponse, json, language, limit, PublicError, serviceClient, text } from "../_shared/http.ts";
import {
  checkCoupon, checkDates, isHighSeason, loadPrices, MAX_GUESTS, parseSuite, quoteStay, requireAvailable, suiteLabel,
} from "../_shared/booking.ts";

const db = serviceClient();
const SITE_URL = "https://maremediterraneo.com";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method !== "POST") throw new PublicError("bad_method", "Method not allowed", 405);
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const { booking } = await req.json().catch(() => ({}));
    if (!booking) throw new PublicError("bad_booking", "Missing booking data");
    await limit(req, db, "checkout", 20, 3600);

    const suite = parseSuite(booking.suite);
    const prices = await loadPrices(db);
    const { checkin, checkout } = booking;
    const nights = checkDates(checkin, checkout, prices);
    const guests = Number(booking.guests);
    if (!Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS[suite]) {
      throw new PublicError("bad_guests", `${suiteLabel(suite)} takes up to ${MAX_GUESTS[suite]} guests.`);
    }
    const guestEmail = email(booking.email);
    const name = text(booking.name, 100);
    if (!name) throw new PublicError("bad_name", "Please enter your full name.");
    await requireAvailable(db, suite, checkin, checkout);

    const coupon = text(booking.coupon, 20).toUpperCase();
    const pct = coupon ? await checkCoupon(db, coupon) : 0;
    const { nightsTotal, cleaning } = quoteStay(prices, suite, checkin, checkout);
    const total = nightsTotal - Math.round(nightsTotal * pct / 100) + cleaning;

    const id = Date.now();
    const ref = "MM-" + crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
    const lang = language(booking.lang);
    const highSeason = isHighSeason(checkin);
    const refundDays = highSeason ? 30 : 14;
    const policy = {
      en: `Full refund if cancelled ${refundDays}+ days before arrival. No refund within ${refundDays} days.`,
      it: `Rimborso completo se cancellato ${refundDays}+ giorni prima. Nessun rimborso entro ${refundDays} giorni.`,
      de: `Volle Rückerstattung bei Stornierung ${refundDays}+ Tage vorher. Keine Rückerstattung innerhalb ${refundDays} Tagen.`,
      fr: `Remboursement complet si annulé ${refundDays}+ jours avant. Aucun remboursement dans les ${refundDays} jours.`,
    }[lang];

    const product = "line_items[0][price_data]";
    const params = new URLSearchParams({
      mode: "payment",
      "payment_method_types[]": "card",
      customer_email: guestEmail,
      [`${product}[currency]`]: "eur",
      [`${product}[unit_amount]`]: String(Math.round(total * 100)),
      [`${product}[product_data][name]`]: `${suiteLabel(suite, lang)} — ${checkin} → ${checkout}`,
      [`${product}[product_data][description]`]: `${nights} nights · ${guests} guests · Mare Mediterraneo`,
      [`${product}[product_data][images][]`]: `${SITE_URL}/hero_new.jpeg`,
      "line_items[0][quantity]": "1",
      "custom_text[submit][message]": policy,
      "payment_intent_data[metadata][booking_ref]": ref,
      success_url: `${SITE_URL}/?payment=success&ref=${ref}&lang=${lang}`,
      cancel_url: `${SITE_URL}/?payment=cancelled&lang=${lang}#booking`,
      expires_at: String(Math.floor(Date.now() / 1000) + 1860),
    });
    // Everything the webhook needs to save the booking once it is paid.
    const metadata = {
      booking_id: id, booking_ref: ref, suite, suite_name: suiteLabel(suite, lang), checkin, checkout, nights, guests,
      total, cleaning, coupon, guest_name: name, guest_email: guestEmail, guest_phone: text(booking.phone, 50),
      guest_message: text(booking.message, 480), lang, source: booking.source === "toki" ? "toki" : "direct",
      refund_days: refundDays, is_high_season: highSeason,
    };
    for (const [key, value] of Object.entries(metadata)) params.append(`metadata[${key}]`, String(value));

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${stripeKey}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    const session = await res.json();
    if (!res.ok) throw new Error(`Stripe refused the session: ${JSON.stringify(session.error)}`);
    return json({ url: session.url, session_id: session.id, ref, total });
  } catch (err) {
    return errorResponse(err);
  }
});
