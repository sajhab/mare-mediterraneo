// Stripe calls this after a payment. It saves the booking and emails the guest and the owner.
import { language, serviceClient } from "../_shared/http.ts";
import { esc, FROM, OWNER_EMAIL, registrationUrl, REPLY_TO, sendEmails, SITE_URL } from "../_shared/emails.ts";

const db = serviceClient();

async function validSignature(payload: string, header: string, secret: string): Promise<boolean> {
  const parts = header.split(",").map((p) => p.split("="));
  const timestamp = parts.find(([k]) => k === "t")?.[1];
  const signatures = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!timestamp || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  for (const s of signatures) {
    const bytes = new Uint8Array((s?.match(/../g) ?? []).map((h) => parseInt(h, 16)));
    if (await crypto.subtle.verify("HMAC", key, bytes, new TextEncoder().encode(`${timestamp}.${payload}`))) return true;
  }
  return false;
}

Deno.serve(async (req) => {
  try {
    const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET is not set");
    const body = await req.text();
    if (!await validSignature(body, req.headers.get("stripe-signature") || "", secret)) {
      return new Response("Invalid signature", { status: 400 });
    }
    const event = JSON.parse(body);
    if (event.type === "checkout.session.completed") await saveBooking(event.data.object);
    return Response.json({ ok: true });
  } catch (err) {
    // Stripe tries again later when it gets an error.
    console.error("[Webhook]", err);
    return Response.json({ error: "Webhook failed" }, { status: 500 });
  }
});

// deno-lint-ignore no-explicit-any
async function saveBooking(session: any) {
  const meta = session.metadata ?? {};
  const ref = meta.booking_ref;
  if (!ref) {
    console.log("[Webhook] Payment without a booking, ignored:", session.id);
    return;
  }

  // Stripe can send the same event twice.
  const { data: existing, error: findError } = await db.from("bookings").select("id").eq("reference_id", ref).limit(1);
  if (findError) throw findError;
  if (existing.length) {
    console.log(`[Webhook] ${ref} is already saved`);
    return;
  }

  // The guest has paid, so the booking is saved even if the dates were taken meanwhile. The owner is told.
  const { data: free } = await db.rpc("is_available", {
    p_suite: meta.suite, p_checkin: meta.checkin, p_checkout: meta.checkout,
  });
  const clash = free === false;

  const id = parseInt(meta.booking_id);
  const paid = session.amount_total / 100;
  const base = {
    id, suite: meta.suite, source: meta.source || "direct", checkin: meta.checkin, checkout: meta.checkout,
    guest: meta.guest_name, email: meta.guest_email, phone: meta.guest_phone, notes: meta.guest_message || "",
    status: "confirmed", guests: parseInt(meta.guests), nights: parseInt(meta.nights), total_price: paid,
    reference_id: ref, linked_to_villa: false,
    stripe_session_id: session.id, stripe_payment_intent: session.payment_intent || "",
  };
  const rows = [base];
  if (meta.suite === "villa") {
    rows.push({ ...base, id: id + 1, suite: "pietra", linked_to_villa: true });
    rows.push({ ...base, id: id + 2, suite: "cielo", linked_to_villa: true });
  }
  const { error } = await db.from("bookings").insert(rows);
  if (error) throw error;

  if (meta.coupon) {
    const { error } = await db.from("coupon_signups")
      .update({ used: true, used_at: new Date().toISOString(), booking_ref: ref }).eq("code", meta.coupon);
    if (error) console.error("[Webhook] Coupon not marked as used:", error.message);
  }
  const { error: eventError } = await db.from("booking_events").insert({
    booking_ref: ref,
    event_type: "payment_completed",
    new_data: { stripe_session: session.id, amount: session.amount_total },
    notes: clash ? "Payment confirmed via Stripe — DATES OVERLAP ANOTHER BOOKING" : "Payment confirmed via Stripe",
  });
  if (eventError) console.error("[Webhook] Event not logged:", eventError.message);

  const lang = language(meta.lang);
  const refundDays = parseInt(meta.refund_days) || (meta.is_high_season === "true" ? 30 : 14);
  const T = {
    en: {
      subject: "Booking Confirmed", headline: "Your booking is confirmed", reference: "Reference", policy: "Cancellation Policy",
      note: `Full refund if cancelled ${refundDays}+ days before arrival. No refund within ${refundDays} days.`,
      form: "Please register before you arrive",
      formText: "Italian law requires us to register all guests with the police. Please fill in this short form before you arrive, and have your ID ready. The form also asks for photos of your ID and a selfie. We delete them after the police report is sent.",
      formButton: "Fill in the form", regards: "Kind regards",
    },
    it: {
      subject: "Prenotazione Confermata", headline: "La tua prenotazione è confermata", reference: "Riferimento", policy: "Politica di Cancellazione",
      note: `Rimborso completo se cancellato ${refundDays}+ giorni prima. Nessun rimborso entro ${refundDays} giorni.`,
      form: "Registratevi prima dell’arrivo",
      formText: "La legge italiana ci obbliga a registrare tutti gli ospiti presso la polizia. Vi preghiamo di compilare questo breve modulo prima dell’arrivo e di tenere pronto il documento. Il modulo chiede anche le foto del documento e un selfie. Li cancelliamo dopo l’invio della segnalazione alla polizia.",
      formButton: "Compila il modulo", regards: "Cordiali saluti",
    },
    de: {
      subject: "Buchung Bestätigt", headline: "Ihre Buchung ist bestätigt", reference: "Referenz", policy: "Stornierungsbedingungen",
      note: `Volle Rückerstattung bei Stornierung ${refundDays}+ Tage vorher. Keine Rückerstattung innerhalb ${refundDays} Tagen.`,
      form: "Bitte melden Sie sich vor der Anreise an",
      formText: "Das italienische Gesetz verlangt, dass wir alle Gäste bei der Polizei anmelden. Bitte füllen Sie dieses kurze Formular vor der Anreise aus und halten Sie Ihren Ausweis bereit. Das Formular fragt auch nach Fotos Ihres Ausweises und einem Selfie. Wir löschen sie, sobald die Meldung an die Polizei gesendet ist.",
      formButton: "Formular ausfüllen", regards: "Mit freundlichen Grüßen",
    },
    fr: {
      subject: "Réservation Confirmée", headline: "Votre réservation est confirmée", reference: "Référence", policy: "Politique d'annulation",
      note: `Remboursement complet si annulé ${refundDays}+ jours avant. Aucun remboursement dans les ${refundDays} jours.`,
      form: "Merci de vous enregistrer avant votre arrivée",
      formText: "La loi italienne nous oblige à enregistrer tous les voyageurs auprès de la police. Merci de remplir ce court formulaire avant votre arrivée et de préparer votre pièce d’identité. Le formulaire demande aussi des photos de votre pièce d’identité et un selfie. Nous les supprimons après l’envoi de la déclaration à la police.",
      formButton: "Remplir le formulaire", regards: "Cordialement",
    },
  };
  const t = T[lang];
  const row = (k: string, v: unknown) =>
    `<tr><td style="padding:8px 0;border-bottom:1px solid #1a1a2e;color:#888;font-size:11px;text-transform:uppercase;letter-spacing:1px">${k}</td><td style="padding:8px 0;border-bottom:1px solid #1a1a2e;color:#E8DDD0;text-align:right">${esc(v)}</td></tr>`;

  const ownerHtml = `<div style="background:#0A0A12;padding:28px;font-family:Arial,sans-serif;color:#E8DDD0;max-width:500px">
    <h2 style="font-family:Georgia,serif;color:#27ae60;margin:0 0 4px">&#10003; Payment Confirmed — ${esc(ref)}</h2>
    <p style="color:#666;font-size:12px;margin:0 0 20px">Stripe: ${esc(session.id)}</p>
    ${clash ? `<p style="color:#e74c3c;font-weight:700">These dates overlap another booking. Please contact the guest.</p>` : ""}
    <table style="border-collapse:collapse;width:100%">
      ${row("Suite", meta.suite_name)}${row("Check-in", meta.checkin)}${row("Check-out", meta.checkout)}
      ${row("Nights", meta.nights)}${row("Guests", meta.guests)}${row("Total Paid", "€" + paid)}
      ${meta.coupon ? row("Coupon", meta.coupon) : ""}
      ${row("Name", meta.guest_name)}${row("Email", meta.guest_email)}${row("Phone", meta.guest_phone)}
      ${meta.guest_message ? row("Message", meta.guest_message) : ""}
    </table>
    <p style="margin:16px 0 0;font-size:11px;color:#555">${T.en.note}</p>
  </div>`;

  const formUrl = esc(registrationUrl(meta.suite, base.source, meta.checkin, meta.checkout, lang));
  const guestHtml = `<div style="background:#0A0A12;padding:32px;font-family:Arial,sans-serif;color:#E8DDD0;max-width:520px;margin:0 auto">
    <p style="font-family:Georgia,serif;font-style:italic;font-size:26px;color:#C8B99A;margin:0 0 2px">Mare Mediterraneo</p>
    <p style="font-size:9px;letter-spacing:3px;text-transform:uppercase;color:#555;margin:0 0 24px">Torre Chianca · Salento · Puglia</p>
    <h2 style="font-family:Georgia,serif;font-weight:300;font-size:22px;color:#27ae60;margin:0 0 4px">&#10003; ${t.headline}</h2>
    <p style="color:#666;margin:0 0 22px;font-size:13px">${t.reference}: <strong style="color:#C8B99A">${esc(ref)}</strong></p>
    <table style="border-collapse:collapse;width:100%">
      ${row("Suite", meta.suite_name)}${row("Check-in", meta.checkin + " · 15:00")}${row("Check-out", meta.checkout + " · 10:00")}
      ${row("Nights", meta.nights)}${row("Guests", meta.guests)}
      <tr><td style="padding:12px 0 0;color:#C8963E;font-size:11px;text-transform:uppercase;letter-spacing:2px">Total</td>
      <td style="padding:12px 0 0;color:#C8963E;font-size:26px;font-family:Georgia,serif;text-align:right">€${paid}</td></tr>
    </table>
    <div style="margin:24px 0;padding:20px;border:1px solid #C8963E;border-radius:6px">
      <p style="margin:0 0 8px;color:#E8DDD0;font-size:17px;font-weight:700">${t.form}</p>
      <p style="margin:0;color:#C8B99A;font-size:15px;line-height:1.6">${t.formText}</p>
      <a href="${formUrl}" style="display:inline-block;margin-top:16px;background:#C8963E;color:#0A0A12;text-decoration:none;padding:14px 24px;font-size:16px;font-weight:700;border-radius:4px">${t.formButton}</a>
    </div>
    <div style="margin:20px 0;padding:16px;background:rgba(200,150,62,0.06);border:1px solid rgba(200,150,62,0.15);border-radius:4px">
      <p style="margin:0 0 6px;font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#C8963E">${t.policy}</p>
      <p style="margin:0;font-size:12px;color:#888;line-height:1.6">${t.note}</p>
    </div>
    <div style="margin:20px 0;padding:20px;background:rgba(200,150,62,0.06);border:1px solid rgba(200,150,62,0.2);border-radius:6px">
      <p style="margin:0 0 8px;color:#C8963E;font-size:11px;letter-spacing:2px;text-transform:uppercase">Questions? Ask Toki</p>
      <p style="margin:0;color:#aaa;font-size:13px;font-style:italic;line-height:1.7">Our AI concierge <strong style="color:#C8B99A">Toki</strong> is available 24/7 and can help with check-in, local tips, and more.</p>
      <a href="${SITE_URL}/?lang=${lang}#booking" style="display:inline-block;margin-top:12px;background:#C8963E;color:#0A0A12;text-decoration:none;padding:10px 20px;font-size:10px;letter-spacing:2px;text-transform:uppercase;font-weight:700;border-radius:3px">Chat with Toki →</a>
    </div>
    <p style="margin:0 0 24px;color:#E8DDD0;font-size:15px;line-height:1.6">${t.regards}<br>Mare Mediterraneo 🌴</p>
    <p style="font-size:9px;letter-spacing:1px;color:#444;margin:0">© 2025 Mare Mediterraneo · <a href="${SITE_URL}" style="color:#C8963E">maremediterraneo.com</a></p>
  </div>`;

  await sendEmails([
    {
      from: FROM, to: OWNER_EMAIL, reply_to: meta.guest_email, html: ownerHtml,
      subject: `[Mare Med] ${clash ? "DOUBLE BOOKING — " : ""}Paid — ${ref} — ${meta.guest_name}`,
    },
    { from: FROM, to: meta.guest_email, reply_to: REPLY_TO, html: guestHtml, subject: `${t.subject} — ${meta.suite_name} · ${ref}` },
  ]);
}
