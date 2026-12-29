// Emails for booking changes and cancellations. The wording comes from the old pages.
import { type Quote, suiteLabel, type Suite } from "./booking.ts";

export const FROM = "Mare Mediterraneo <hello@maremediterraneo.com>";
export const OWNER_EMAIL = "online.mmarts@gmail.com";
export const REPLY_TO = "hello@maremediterraneo.com";
export const SITE_URL = "https://maremediterraneo.com";

type Lang = "en" | "it" | "de" | "fr";
export interface Email { from: string; to: string; subject: string; html: string; reply_to?: string }

export function esc(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Sends the emails and returns how many failed. The caller's change is already saved, so this never throws. */
export async function sendEmails(emails: Email[]): Promise<number> {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) {
    console.error("RESEND_API_KEY is not set");
    return emails.length;
  }
  let failed = 0;
  for (const e of emails) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ...e, to: [e.to], subject: e.subject.replace(/[\r\n]+/g, " ") }),
      });
      if (!res.ok) {
        failed++;
        console.error("Resend refused an email:", res.status, await res.text());
      }
    } catch (err) {
      failed++;
      console.error("Email failed:", err);
    }
  }
  return failed;
}

const eRow = (k: string, v: unknown) => '<tr><td style="padding:7px 0;border-bottom:1px solid #1a1a2e;color:#888;font-size:11px;text-transform:uppercase">' + k + '</td><td style="padding:7px 0;border-bottom:1px solid #1a1a2e;color:#E8DDD0;text-align:right">' + v + '</td></tr>';
const eRowOld = (k: string, v: unknown) => '<tr><td style="padding:7px 0;border-bottom:1px solid #1a1a2e;color:#555;font-size:11px;text-transform:uppercase">' + k + '</td><td style="padding:7px 0;border-bottom:1px solid #1a1a2e;color:#555;text-align:right;text-decoration:line-through">' + v + '</td></tr>';
const eRowNew = (k: string, v: unknown) => '<tr><td style="padding:7px 0;border-bottom:1px solid #1a1a2e;color:#27ae60;font-size:11px;text-transform:uppercase">' + k + '</td><td style="padding:7px 0;border-bottom:1px solid #1a1a2e;color:#27ae60;text-align:right;font-weight:600">' + v + '</td></tr>';

export interface BookingRow {
  id: number; suite: Suite; checkin: string; checkout: string; nights: number; guests: number;
  total_price: number; reference_id: string; guest: string; email: string; phone: string; notes: string; status: string;
}

export function changeEmails(booking: BookingRow, change: {
  suite: Suite; checkin: string; checkout: string; nights: number; parts: Quote["parts"]; nightsTotal: number; cleaning: number; total: number; diff: number;
}, lang: Lang): Email[] {
  const b = { ...booking, guest: esc(booking.guest), email: esc(booking.email), phone: esc(booking.phone) };
  const ref = esc(booking.reference_id);
  const sr = change;
  const { checkin: newCi, checkout: newCo, nights: newNights, total: newTotal, diff: priceDiff } = change;
  const nightlyRate = change.parts.map((p) => '€' + p.price + ' × ' + p.nights).join('<br>+ ') + ' = €' + change.nightsTotal;
  const suiteChanged = change.suite !== booking.suite;
  const displaySuite = suiteLabel(change.suite, lang);
  const origSuiteName = suiteLabel(booking.suite, lang);
  const origNights = booking.nights;
  const origTotal = booking.total_price;

  const ownerHtml = '<div style="background:#0A0A12;padding:28px;font-family:Arial,sans-serif;color:#E8DDD0;max-width:520px">'
    + '<h2 style="font-family:Georgia,serif;color:#C8963E;margin:0 0 16px">📅 Booking Updated — ' + ref + '</h2>'
    + '<table style="border-collapse:collapse;width:100%">'
    + eRow('Reference', ref) + eRow('Guest', b.guest) + eRow('Email', b.email) + eRow('Phone', b.phone||'—')
    + '<tr><td colspan="2" style="padding:14px 0 6px;color:#888;font-size:9px;letter-spacing:2px;text-transform:uppercase;border-bottom:1px solid #1a1a2e">Original Booking</td></tr>'
    + eRowOld('Suite', origSuiteName)
    + eRowOld('Check-in', b.checkin)
    + eRowOld('Check-out', b.checkout)
    + eRowOld('Nights', origNights)
    + eRowOld('Total', '€' + origTotal)
    + '<tr><td colspan="2" style="padding:14px 0 6px;color:#27ae60;font-size:9px;letter-spacing:2px;text-transform:uppercase;border-bottom:1px solid #1a1a2e">Updated Booking</td></tr>'
    + (suiteChanged ? eRowNew('Suite', displaySuite) : eRow('Suite', displaySuite))
    + eRowNew({en:'Check-in',it:'Check-in',de:'Anreise',fr:'Arrivee'}[lang]||'Check-in', newCi + ' · '+({en:'from 15:00',it:'dalle 15:00',de:'ab 15:00',fr:'a partir de 15h'}[lang]||'from 15:00'))
    + eRowNew({en:'Check-out',it:'Check-out',de:'Abreise',fr:'Depart'}[lang]||'Check-out', newCo + ' · '+({en:'by 10:00',it:'entro le 10:00',de:'bis 10:00',fr:'avant 10h'}[lang]||'by 10:00'))
    + eRowNew('Nights', newNights)
    + eRow('Nightly rate', nightlyRate)
    + eRow('Cleaning fee', '€' + sr.cleaning)
    + '<tr><td style="padding:10px 0;color:#C8963E;font-size:11px;text-transform:uppercase;font-weight:bold">New total</td><td style="padding:10px 0;color:#C8963E;font-size:20px;font-family:Georgia,serif;text-align:right">€' + newTotal + '</td></tr>'
    + '</table></div>';

  // ── GUEST EMAIL ──
  const guestHtml = '<div style="background:#0A0A12;padding:32px;font-family:Arial,sans-serif;color:#E8DDD0;max-width:520px;margin:0 auto">'
    + '<p style="font-family:Georgia,serif;font-style:italic;font-size:26px;color:#C8B99A;margin:0 0 2px">Mare Mediterraneo</p>'
    + '<p style="font-size:9px;letter-spacing:3px;color:#555;margin:0 0 24px">Torre Chianca · Salento · Puglia</p>'
    + '<h2 style="font-family:Georgia,serif;font-weight:300;font-size:22px;color:#C8963E;margin:0 0 4px">'+({en:'Date Change Request Received ✅',it:'Richiesta Modifica Date Ricevuta ✅',de:'Datumsänderungsanfrage Erhalten ✅',fr:'Demande de Modification Recue ✅'}[lang]||'Date Change Request Received ✅')+'</h2>'
    + '<p style="color:#666;margin:0 0 22px;font-size:13px">'+({en:'Reference',it:'Riferimento',de:'Referenz',fr:'Reference'}[lang]||'Reference')+': ' + ref + '</p>'
    + '<p style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#555;margin:0 0 8px;padding-bottom:6px;border-bottom:1px solid #1a1a2e">'+({en:'Original booking',it:'Prenotazione originale',de:'Ursprüngliche Buchung',fr:'Reservation originale'}[lang]||'Original booking')+'</p>'
    + '<table style="border-collapse:collapse;width:100%;margin-bottom:20px">'
    + eRowOld('Suite', origSuiteName)
    + eRowOld('Check-in', b.checkin)
    + eRowOld('Check-out', b.checkout)
    + eRowOld('Nights', origNights)
    + eRowOld('Total', '€' + origTotal)
    + '</table>'
    + '<p style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#27ae60;margin:0 0 8px;padding-bottom:6px;border-bottom:1px solid #1a1a2e">'+({en:'Updated booking',it:'Prenotazione aggiornata',de:'Aktualisierte Buchung',fr:'Reservation mise a jour'}[lang]||'Updated booking')+'</p>'
    + '<table style="border-collapse:collapse;width:100%">'
    + (suiteChanged ? eRowNew('Suite', displaySuite) : eRow('Suite', displaySuite))
    + eRowNew(({en:'Check-in',it:'Check-in',de:'Anreise',fr:'Arrivée'})[lang]||'Check-in', newCi + ' · ' + ({en:'from 15:00',it:'dalle 15:00',de:'ab 15:00',fr:'à partir de 15h'})[lang]||'from 15:00')
    + eRowNew(({en:'Check-out',it:'Check-out',de:'Abreise',fr:'Départ'})[lang]||'Check-out', newCo + ' · ' + ({en:'by 10:00',it:'entro le 10:00',de:'bis 10:00',fr:'avant 10h'})[lang]||'by 10:00')
    + eRowNew(({en:'Nights',it:'Notti',de:'Nächte',fr:'Nuits'})[lang]||'Nights', newNights)
    + eRow(({en:'Nightly rate',it:'Tariffa per notte',de:'Nachtpreis',fr:'Tarif par nuit'})[lang]||'Nightly rate', nightlyRate)
    + eRow(({en:'Cleaning fee',it:'Pulizia',de:'Reinigungsgebühr',fr:'Frais de ménage'})[lang]||'Cleaning fee', '€' + sr.cleaning)
    + '<tr><td style="padding:12px 0 0;color:#C8963E;font-size:11px;text-transform:uppercase;letter-spacing:2px">' + (({en:'New total',it:'Nuovo totale',de:'Neuer Gesamtpreis',fr:'Nouveau total'})[lang]||'New total') + '</td><td style="padding:12px 0 0;color:#C8963E;font-size:22px;font-family:Georgia,serif;text-align:right">€' + newTotal + '</td></tr>'
    + '</table>'
    + '<div style="margin:16px 0;padding:16px;background:rgba(39,174,96,0.06);border:1px solid rgba(39,174,96,0.2);border-radius:4px"><p style="margin:0;font-size:13px;color:#E8DDD0;line-height:1.7">'
    + (priceDiff > 0 ? ({en:'💳 The owner will send you a payment link for <strong>€'+priceDiff+'</strong> shortly. New dates held — first come, first served.',it:'💳 Il proprietario ti invierà un link di pagamento per <strong>€'+priceDiff+'</strong> a breve. Date riservate.',de:'💳 Der Eigentümer sendet Ihnen einen Zahlungslink über <strong>€'+priceDiff+'</strong>. Daten reserviert.',fr:'💳 Lien de paiement de <strong>€'+priceDiff+'</strong> arrive prochainement.'})[lang]||'💳 Payment link for €'+priceDiff+' coming shortly.' : priceDiff < 0 ? '✓ ' + ({en:'No price adjustment — your dates are confirmed.',it:'Nessuna differenza di prezzo — le tue date sono confermate.',de:'Kein Preisunterschied — Ihre Daten sind bestätigt.',fr:'Aucun ajustement de prix — vos dates sont confirmées.'})[lang]||'No price adjustment — your dates are confirmed.' : '✓ No payment difference — your dates are confirmed.')
    + '</p></div>'
    + '<div style="margin:24px 0;padding:20px;background:rgba(200,150,62,0.06);border:1px solid rgba(200,150,62,0.2);border-radius:6px"><p style="margin:0 0 8px;color:#C8963E;font-size:11px;letter-spacing:2px;text-transform:uppercase">'+({en:'Questions? Ask Toki',it:'Domande? Chiedi a Toki',de:'Fragen? Frag Toki',fr:'Questions? Contactez Toki'}[lang]||'Questions? Ask Toki')+'</p><p style="margin:0;color:#aaa;font-size:13px;font-style:italic;line-height:1.7">'+({en:'Our AI concierge',it:'Il nostro concierge AI',de:'Unser KI-Concierge',fr:'Notre concierge IA'}[lang]||'Our AI concierge')+' <strong style="color:#C8B99A">Toki</strong> '+({en:'is available 24/7 for questions or changes.',it:'è disponibile 24/7 per domande o modifiche.',de:'ist 24/7 für Fragen oder Änderungen verfügbar.',fr:'est disponible 24h/24 pour toute question.'}[lang]||'is available 24/7.')+'<br></p><a href="https://maremediterraneo.com/?lang=en#booking" style="display:inline-block;margin-top:12px;background:#C8963E;color:#0A0A12;text-decoration:none;padding:10px 20px;font-family:Arial,sans-serif;font-size:10px;letter-spacing:2px;text-transform:uppercase;font-weight:700;border-radius:3px">Chat with Toki →</a></div>'
    + '<p style="font-size:9px;letter-spacing:1px;color:#444;margin:0">© 2025 Mare Mediterraneo · <a href="https://maremediterraneo.com" style="color:#C8963E">maremediterraneo.com</a></p></div>';

  const subject = {
    en: "Date Change Request Received", it: "Richiesta Modifica Date Ricevuta",
    de: "Datumsänderungsanfrage Erhalten", fr: "Demande de Modification Recue",
  }[lang];
  return [
    {
      from: FROM, to: OWNER_EMAIL, reply_to: booking.email, html: ownerHtml,
      subject: `[Mare Med] Date Change Request — ${booking.reference_id} — ${booking.guest}${priceDiff > 0 ? ` — ACTION: Send payment link €${priceDiff}` : ""}`,
    },
    { from: FROM, to: booking.email, reply_to: REPLY_TO, html: guestHtml, subject: `${subject} — ${booking.reference_id}` },
  ];
}

export function cancelEmails(booking: BookingRow, refundAmount: number, eligible: boolean): Email[] {
  const b = { ...booking, guest: esc(booking.guest), email: esc(booking.email), phone: esc(booking.phone) };
  const ref = esc(booking.reference_id);
  const suiteName = suiteLabel(booking.suite);

  const ownerHtml = '<div style="background:#0A0A12;padding:28px;font-family:Arial,sans-serif;color:#E8DDD0;max-width:520px">'
    + '<h2 style="font-family:Georgia,serif;color:#e74c3c;margin:0 0 16px">❌ Booking Cancelled — ' + ref + '</h2>'
    + '<table style="border-collapse:collapse;width:100%">'
    + eRow('Reference', ref) + eRow('Guest', b.guest) + eRow('Email', b.email) + eRow('Phone', b.phone||'—')
    + eRow('Suite', suiteName) + eRow('Check-in', b.checkin) + eRow('Check-out', b.checkout)
    + eRow('Total Paid', '€' + b.total_price)
    + '</table>'
    + '<div style="margin:20px 0;padding:16px;background:' + (eligible?'rgba(39,174,96,0.08)':'rgba(231,76,60,0.08)') + ';border:1px solid ' + (eligible?'rgba(39,174,96,0.3)':'rgba(231,76,60,0.3)') + ';border-radius:4px">'
    + '<p style="margin:0;font-size:13px;color:' + (eligible?'#27ae60':'#e74c3c') + ';font-weight:600">'
    + (eligible ? '✓ Refund due: €' + refundAmount + ' — please process in Stripe' : '✗ No refund — within cancellation window')
    + '</p></div>'
    + (eligible ? '<p style="font-size:11px;color:#888;margin:0">Go to <a href="https://dashboard.stripe.com/payments" style="color:#C8963E">Stripe dashboard</a> to process the refund.</p>' : '')
    + '</div>';

  const guestHtml = '<div style="background:#0A0A12;padding:32px;font-family:Arial,sans-serif;color:#E8DDD0;max-width:520px;margin:0 auto">'
    + '<p style="font-family:Georgia,serif;font-style:italic;font-size:26px;color:#C8B99A;margin:0 0 2px">Mare Mediterraneo</p>'
    + '<p style="font-size:9px;letter-spacing:3px;color:#555;margin:0 0 24px">Torre Chianca · Salento · Puglia</p>'
    + '<h2 style="font-family:Georgia,serif;font-weight:300;font-size:22px;color:#C8963E;margin:0 0 4px">Cancellation Request Received</h2>'
    + '<p style="color:#666;margin:0 0 22px;font-size:13px">Reference: <strong style="color:#C8B99A">' + ref + '</strong></p>'
    + '<table style="border-collapse:collapse;width:100%">'
    + eRow('Suite', suiteName) + eRow('Check-in', b.checkin) + eRow('Check-out', b.checkout)
    + eRow('Total Paid', '€' + b.total_price)
    + '</table>'
    + '<div style="margin:20px 0;padding:16px;background:' + (eligible?'rgba(39,174,96,0.08)':'rgba(231,76,60,0.08)') + ';border:1px solid ' + (eligible?'rgba(39,174,96,0.3)':'rgba(231,76,60,0.3)') + ';border-radius:4px">'
    + '<p style="margin:0;font-size:13px;color:' + (eligible?'#27ae60':'#e74c3c') + ';line-height:1.7">'
    + (eligible
        ? '✓ You are eligible for a full refund of <strong>€' + refundAmount + '</strong>.<br>We will process this to your original payment method and confirm via email.'
        : '✗ As per our cancellation policy, no refund applies for this cancellation.')
    + '</p></div>'
    + '<p style="font-size:9px;letter-spacing:1px;color:#444;margin:0">© 2025 Mare Mediterraneo · <a href="https://maremediterraneo.com" style="color:#C8963E">maremediterraneo.com</a></p>'
    + '</div>';

  return [
    {
      from: FROM, to: OWNER_EMAIL, reply_to: booking.email, html: ownerHtml,
      subject: `[Mare Med] Cancellation Request — ${booking.reference_id} — ${booking.guest}${eligible ? ` — ACTION: Refund €${refundAmount}` : " — No refund due"}`,
    },
    { from: FROM, to: booking.email, reply_to: REPLY_TO, html: guestHtml, subject: `Cancellation Request Received — ${booking.reference_id}` },
  ];
}

export function registrationEmail(
  stay: { suite: string; checkin: string; checkout: string },
  guests: Record<string, string>[],
): Email {
  const long = (d: string) =>
    new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const row = (label: string, value: string) =>
    `<tr><td style="font-weight:bold;color:#666;width:40%">${label}:</td><td>${esc(value)}</td></tr>`;
  const guestHtml = guests.map((g, i) => `
    <div style="margin-bottom:20px;padding-bottom:15px;border-bottom:1px solid #eee">
      <h4 style="color:#C8963E;margin:0 0 12px;font-size:14px">Guest ${i + 1}: ${esc(g.firstName)} ${esc(g.lastName)}</h4>
      <table style="width:100%;font-size:12px;line-height:1.8">
        ${row("Date of Birth", g.dateOfBirth)}${row("Place of Birth", g.placeOfBirth)}
        ${row("Gender", g.gender === "M" ? "Male" : g.gender === "F" ? "Female" : "Other")}${row("Nationality", g.nationality)}
        ${row("Document Type", g.documentType)}${row("Document Number", g.documentNumber)}
        ${row("Issuing Authority", g.issuingAuthority)}${row("Place of Issue", g.placeOfIssue)}
      </table>
    </div>`).join("");
  return {
    from: FROM, to: OWNER_EMAIL,
    subject: `✓ Guest Registration: ${guests.length} guest(s) for ${stay.suite}`,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#333;max-width:600px;margin:0 auto">
      <h2 style="background:#0A0A12;color:#C8B99A;padding:20px;text-align:center;font-style:italic;font-size:20px;margin:0">✓ Guest Registration Received</h2>
      <p><strong>Suite:</strong> ${esc(stay.suite)}<br><strong>Check-in:</strong> ${long(stay.checkin)}<br>
      <strong>Check-out:</strong> ${long(stay.checkout)}<br><strong>Number of Guests:</strong> ${guests.length}</p>
      ${guestHtml}
      <p><strong>Next steps</strong><br>1. Verify the original documents at check-in<br>
      2. Submit guest information to AlloggiatiWeb for police registration</p>
    </div>`,
  };
}
