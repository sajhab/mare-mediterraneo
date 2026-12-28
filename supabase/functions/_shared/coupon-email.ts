import { type Email, esc, FROM, SITE_URL } from "./emails.ts";

const L: Record<string, Record<string, string>> = {
  en: {
    verifySubject: "Confirm your email — Mare Mediterraneo",
    verifyTitle: "Confirm your email<br>to get your discount",
    verifyOneStep: "One step away",
    verifyBody: "Click the button below to verify your email address.<br>Your exclusive <strong style=\"color:#C8963E\">{pct}% discount code</strong> will be sent immediately after.",
    verifyBtn: "Verify My Email",
    verifyExpiry: "If you didn't sign up, ignore this email.",
    codeSubject: "Your {pct}% discount code — Mare Mediterraneo",
    codeYour: "Your exclusive discount",
    codeTitle: "Here's your<br>{pct}% off code",
    codeLabel: "Your code",
    codeNote: "{pct}% off · one use per booking",
    codeBody: "Enter this code in the booking form on our website<br>to apply your <strong style=\"color:#C8963E\">{pct}% discount</strong> to the nightly rate.",
    codeBtn: "Book Now",
    codeValidity: "Valid for direct bookings only. Cannot be combined with other offers.",
    tokiTitle: "Questions? Ask Toki",
    tokiBody: "Our AI concierge Toki is available 24/7 on our website for bookings, check-in & check-out, suite changes, cancellations and local tips.",
    tokiBtn: "Chat with Toki →",
  },
  it: {
    verifySubject: "Conferma la tua email — Mare Mediterraneo",
    verifyTitle: "Conferma la tua email<br>per ottenere lo sconto",
    verifyOneStep: "Quasi fatto",
    verifyBody: "Clicca il pulsante qui sotto per verificare il tuo indirizzo email.<br>Il tuo esclusivo <strong style=\"color:#C8963E\">codice sconto del {pct}%</strong> sarà inviato immediatamente dopo.",
    verifyBtn: "Verifica la mia email",
    verifyExpiry: "Se non ti sei iscritto, ignora questa email.",
    codeSubject: "Il tuo codice sconto del {pct}% — Mare Mediterraneo",
    codeYour: "Il tuo sconto esclusivo",
    codeTitle: "Ecco il tuo<br>codice sconto del {pct}%",
    codeLabel: "Il tuo codice",
    codeNote: "{pct}% di sconto · un solo utilizzo per prenotazione",
    codeBody: "Inserisci questo codice nel modulo di prenotazione sul nostro sito<br>per applicare il tuo <strong style=\"color:#C8963E\">{pct}% di sconto</strong> alla tariffa per notte.",
    codeBtn: "Prenota ora",
    codeValidity: "Valido solo per prenotazioni dirette. Non cumulabile con altre offerte.",
    tokiTitle: "Domande? Chiedi a Toki",
    tokiBody: "Il nostro concierge AI Toki è disponibile 24/7 sul nostro sito per prenotazioni, check-in & check-out, cambio suite, cancellazioni e consigli locali.",
    tokiBtn: "Chatta con Toki →",
  },
  de: {
    verifySubject: "E-Mail bestätigen — Mare Mediterraneo",
    verifyTitle: "E-Mail bestätigen<br>für Ihren Rabatt",
    verifyOneStep: "Fast geschafft",
    verifyBody: "Klicken Sie unten auf den Button, um Ihre E-Mail-Adresse zu bestätigen.<br>Ihr exklusiver <strong style=\"color:#C8963E\">{pct}% Rabattcode</strong> wird sofort danach gesendet.",
    verifyBtn: "E-Mail bestätigen",
    verifyExpiry: "Wenn Sie sich nicht angemeldet haben, ignorieren Sie diese E-Mail.",
    codeSubject: "Ihr {pct}% Rabattcode — Mare Mediterraneo",
    codeYour: "Ihr exklusiver Rabatt",
    codeTitle: "Hier ist Ihr<br>{pct}% Rabattcode",
    codeLabel: "Ihr Code",
    codeNote: "{pct}% Rabatt · einmalig pro Buchung",
    codeBody: "Geben Sie diesen Code im Buchungsformular ein,<br>um Ihren <strong style=\"color:#C8963E\">{pct}% Rabatt</strong> auf den Nachtpreis anzuwenden.",
    codeBtn: "Jetzt buchen",
    codeValidity: "Nur für Direktbuchungen gültig. Nicht mit anderen Angeboten kombinierbar.",
    tokiTitle: "Fragen? Fragen Sie Toki",
    tokiBody: "Unser KI-Concierge Toki ist rund um die Uhr auf unserer Website für Buchungen, Check-in & Check-out, Suite-Wechsel, Stornierungen und lokale Empfehlungen verfügbar.",
    tokiBtn: "Mit Toki chatten →",
  },
  fr: {
    verifySubject: "Confirmez votre email — Mare Mediterraneo",
    verifyTitle: "Confirmez votre email<br>pour obtenir votre réduction",
    verifyOneStep: "Presque là",
    verifyBody: "Cliquez sur le bouton ci-dessous pour vérifier votre adresse email.<br>Votre <strong style=\"color:#C8963E\">code de réduction exclusif de {pct}%</strong> vous sera envoyé immédiatement après.",
    verifyBtn: "Vérifier mon email",
    verifyExpiry: "Si vous ne vous êtes pas inscrit, ignorez cet email.",
    codeSubject: "Votre code de réduction {pct}% — Mare Mediterraneo",
    codeYour: "Votre réduction exclusive",
    codeTitle: "Voici votre<br>code {pct}% de réduction",
    codeLabel: "Votre code",
    codeNote: "{pct}% de réduction · utilisation unique par réservation",
    codeBody: "Entrez ce code dans le formulaire de réservation sur notre site<br>pour appliquer votre <strong style=\"color:#C8963E\">{pct}% de réduction</strong> au tarif par nuit.",
    codeBtn: "Réserver maintenant",
    codeValidity: "Valable pour les réservations directes uniquement. Non cumulable avec d'autres offres.",
    tokiTitle: "Questions ? Demandez à Toki",
    tokiBody: "Notre concierge IA Toki est disponible 24h/24 sur notre site pour les réservations, l'arrivée & le départ, les changements de suite, les annulations et les recommandations locales.",
    tokiBtn: "Chatter avec Toki →",
  },
};

const button = (url: string, label: string, big = true) =>
  `<a href="${url}" style="display:inline-block;background:#C8963E;color:#0A0A12;text-decoration:none;padding:${big ? "14px 36px" : "10px 20px"};font-family:Arial,sans-serif;font-size:${big ? 11 : 10}px;letter-spacing:${big ? 3 : 2}px;text-transform:uppercase;font-weight:700;border-radius:3px">${label}</a>`;

const shell = (content: string) =>
  `<div style="background:#0A0A12;padding:40px 28px;font-family:Arial,sans-serif;color:#E8DDD0;max-width:520px;margin:0 auto">
  <div style="text-align:center;margin-bottom:32px">
    <div style="font-family:Georgia,serif;font-style:italic;font-size:26px;color:#C8B99A;letter-spacing:1px">Mare Mediterraneo</div>
    <div style="font-size:9px;letter-spacing:4px;text-transform:uppercase;color:rgba(200,185,154,0.5);margin-top:4px">Torre Chianca · Salento</div>
  </div>
  <div style="border-top:1px solid rgba(200,185,154,0.15);padding-top:28px;text-align:center">${content}</div>
  <div style="border-top:1px solid rgba(200,185,154,0.1);margin-top:36px;padding-top:20px;text-align:center">
    <p style="font-size:10px;color:rgba(200,185,154,0.3)">Mare Mediterraneo · Torre Chianca, Lecce, Puglia</p>
  </div>
</div>`;

export function couponEmail(type: "verify" | "code", to: string, value: string, pct: number, lang: string): Email {
  const t = (key: string) => L[lang][key].replaceAll("{pct}", String(pct));
  const heading = (small: string, big: string) =>
    `<div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#C8963E;margin-bottom:12px">${small}</div>
     <div style="font-family:Georgia,serif;font-size:26px;color:#F5EFE6;margin-bottom:20px;line-height:1.3">${big}</div>`;
  const body = (s: string) => `<p style="font-size:14px;color:rgba(232,221,208,0.7);line-height:1.7;margin-bottom:28px">${s}</p>`;
  const small = (s: string) => `<p style="margin-top:20px;font-size:11px;color:rgba(200,185,154,0.4)">${s}</p>`;

  if (type === "verify") {
    const url = `${SITE_URL}/verify-coupon.html?token=${encodeURIComponent(value)}&email=${encodeURIComponent(to)}&lang=${lang}`;
    return {
      from: FROM, to, subject: t("verifySubject"),
      html: shell(heading(t("verifyOneStep"), t("verifyTitle")) + body(t("verifyBody")) + button(esc(url), t("verifyBtn")) + small(t("verifyExpiry"))),
    };
  }
  const book = `${SITE_URL}/?lang=${lang}#booking`;
  return {
    from: FROM, to, subject: t("codeSubject"),
    html: shell(
      heading(t("codeYour"), t("codeTitle")) +
        `<div style="background:rgba(200,150,62,0.08);border:2px dashed rgba(200,150,62,0.4);border-radius:6px;padding:24px;margin-bottom:28px;display:inline-block;min-width:200px">
          <div style="font-size:10px;letter-spacing:3px;text-transform:uppercase;color:rgba(200,185,154,0.5);margin-bottom:8px">${t("codeLabel")}</div>
          <div style="font-family:Georgia,serif;font-size:32px;color:#C8963E;letter-spacing:4px;font-weight:bold">${esc(value)}</div>
          <div style="font-size:10px;color:rgba(200,185,154,0.4);margin-top:8px">${t("codeNote")}</div>
        </div>` +
        body(t("codeBody")) + button(book, t("codeBtn")) + small(t("codeValidity")) +
        `<div style="margin:28px 0 0;padding:20px;background:rgba(200,150,62,0.06);border:1px solid rgba(200,150,62,0.2);border-radius:6px;text-align:left">
          <p style="margin:0 0 8px;color:#C8963E;font-size:11px;letter-spacing:2px;text-transform:uppercase">${t("tokiTitle")}</p>
          <p style="margin:0 0 12px;color:#aaa;font-size:13px;font-style:italic;line-height:1.7">${t("tokiBody")}</p>
          ${button(book, t("tokiBtn"), false)}
        </div>`,
    ),
  };
}
