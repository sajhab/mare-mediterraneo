// Talks to the web service of Alloggiati Web, the police portal for guests (SOAP, described in MANUALEWS.pdf).
// Nothing here logs anything: requests hold the login and guest details.
import { PublicError } from "./http.ts";

// The variable is only set in tests, which run against a made-up portal.
const PORTAL = Deno.env.get("POLICE_PORTAL_URL") ?? "https://alloggiatiweb.poliziadistato.it/service/service.asmx";

export interface Login { username: string; password: string; wskey: string }
export interface Session { username: string; token: string; apartment?: number }
export interface Outcome { ok: boolean; message: string }

/** No usable answer. After a Send this means that nobody knows whether the report arrived. */
export class NoAnswer extends Error {}

const escape = (v: string) => v.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
const unescape = (v: string) =>
  v.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(lt|gt|amp|quot|apos));/gi, (_, hex, dec, name) =>
    name ? { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }[name.toLowerCase() as "lt"]! : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec)));
function parts(xml: string, name: string): string[] {
  return [...xml.matchAll(new RegExp(`<(?:\\w+:)?${name}(?:\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, "g"))].map((m) => m[1] ?? "");
}
const first = (xml: string, name: string) => parts(xml, name)[0];

function outcome(xml: string): Outcome {
  const value = (n: string) => unescape(first(xml, n) ?? "").trim();
  return { ok: value("esito") === "true", message: value("ErroreDettaglio") || value("ErroreDes") || value("ErroreCod") };
}

async function call(method: string, fields: string): Promise<string> {
  let answer: string;
  try {
    const r = await fetch(PORTAL, {
      method: "POST",
      headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: `"AlloggiatiService/${method}"` },
      body: `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>`
        + `<${method} xmlns="AlloggiatiService">${fields}</${method}></soap:Body></soap:Envelope>`,
      signal: AbortSignal.timeout(40_000),
    });
    answer = await r.text();
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
  } catch (err) {
    throw new NoAnswer(err instanceof Error ? err.message : "no answer");
  }
  const body = first(answer, `${method}Response`);
  if (body === undefined) throw new NoAnswer("unexpected answer");
  return body;
}

const field = (name: string, value: string | number) => `<${name}>${escape(String(value))}</${name}>`;
const who = (s: Session) => field("Utente", s.username) + field("token", s.token);

export async function signIn(login: Login): Promise<Session> {
  const body = await call("GenerateToken", field("Utente", login.username) + field("Password", login.password) + field("WsKey", login.wskey));
  const token = unescape(first(first(body, "GenerateTokenResult") ?? "", "token") ?? "");
  if (!token) {
    const { message } = outcome(first(body, "result") ?? "");
    throw new PublicError("login_refused", "The police portal refused the login." + (message ? ` It says: "${message}".` : ""), 409);
  }
  return { username: login.username, token };
}

async function lines(method: "Test" | "Send", s: Session, list: string[]): Promise<Outcome & { rows: Outcome[]; accepted: number }> {
  const name = s.apartment === undefined ? method : `GestioneAppartamenti_${method}`;
  const body = await call(name, who(s) + `<ElencoSchedine>${list.map((l) => field("string", l)).join("")}</ElencoSchedine>`
    + (s.apartment === undefined ? "" : field("IdAppartamento", s.apartment)));
  const main = first(body, `${name}Result`);
  if (main === undefined) throw new NoAnswer("unexpected answer");
  const result = first(body, "result") ?? "";
  const rows = parts(result, "EsitoOperazioneServizio").map(outcome);
  return { ...outcome(main), rows, accepted: Number(first(result, "SchedineValide") ?? 0) || 0 };
}
/** Only checks the lines. The portal keeps nothing. */
export const testLines = (s: Session, list: string[]) => lines("Test", s, list);
/** Sends the lines for real. The portal keeps every line that is right, even if others are wrong. */
export const sendLines = (s: Session, list: string[]) => lines("Send", s, list);

/** The apartments of a login that manages several, or an empty list for any other login. */
export async function listApartments(s: Session): Promise<{ id: number; name: string }[]> {
  const body = await call("Tabella", who(s) + field("tipo", "ListaAppartamenti"));
  if (!outcome(first(body, "TabellaResult") ?? "").ok) return [];
  return unescape(first(body, "CSV") ?? "").split(/\r?\n/).map((l) => l.split(";"))
    .filter((c) => /^\d+$/.test(c[0]?.trim() ?? "") && c.length > 1)
    .map((c) => ({ id: Number(c[0]), name: [c[1], c[4]].map((x) => x?.trim()).filter(Boolean).join(", ") }));
}

/** The receipt of one day. The portal offers it from the next day on, for 30 days. */
export async function receipt(s: Session, day: string): Promise<Uint8Array> {
  const body = await call("Ricevuta", who(s) + field("Data", `${day}T00:00:00`));
  const result = outcome(first(body, "RicevutaResult") ?? "");
  const pdf = (first(body, "PDF") ?? "").replace(/\s/g, "");
  if (!result.ok || !pdf) throw new PublicError("no_receipt", result.message || "The portal has no receipt for this day yet.", 409);
  const bytes = Uint8Array.from(atob(pdf), (c) => c.charCodeAt(0));
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new NoAnswer("the receipt is not a PDF");
  return bytes;
}
