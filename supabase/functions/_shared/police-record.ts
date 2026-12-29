// Turns guest forms into the lines Alloggiati Web wants: 168 characters per person, always at the same positions.
// Layout: MANUALEALBERGHI.pdf, chapter 12, and MANUALEWS.pdf, chapter 4, on alloggiatiweb.poliziadistato.it.
import { COUNTRY_CODES, TOWN_CODES } from "./police-codes.ts";
import { daysBetween, type Suite, SUITE_NAMES } from "./booking.ts";

/** The two apartments each have their own login on the portal. The villa has none: it is both together. */
export type Account = "pietra" | "cielo";
type Guest = Record<string, string | undefined>;
export interface Form {
  id: number; checkin: string; checkout: string; guests: Guest[]; travelling_as: "family" | "group" | null;
  police_sent_at: string | null; submitted_at: string; suite: string; sleeps_in: Account | null;
}
/** Something the owner has to correct. guest is the position in the form, field the name of the input. */
export interface Problem { guest: number; field: string; message: string }

const regionNames = new Intl.DisplayNames(["en"], { type: "region", fallback: "code" });
const countries = new Map(COUNTRY_CODES.trim().split(/\s+/).map((c) => [c.slice(0, 2), c.slice(2)]));
interface Town { code: string; province: string; name: string; ended: boolean }
const townKey = (name: string) => ascii(name).replace(/[^A-Z]/g, "");
const towns = new Map<string, Town[]>();
for (const line of TOWN_CODES.trim().split("\n")) {
  const ended = line[0] === "-", rest = ended ? line.slice(1) : line;
  const town = { code: rest.slice(0, 9), province: rest.slice(9, 11), name: rest.slice(11), ended };
  const key = townKey(town.name);
  towns.set(key, [...(towns.get(key) ?? []), town]);
}

/** Capital letters without accents. German and Nordic letters as in the machine-readable line of a passport. */
export function ascii(value: string): string {
  const special: Record<string, string> = { "Ä": "AE", "Ö": "OE", "Ü": "UE", "ß": "SS", "ẞ": "SS", "Å": "AA", "Æ": "AE", "Ø": "OE", "Œ": "OE", "Þ": "TH", "Ð": "D", "Đ": "D", "Ł": "L", "İ": "I", "ı": "I", "Ə": "E", "Ħ": "H", "Ŋ": "N", "Ŧ": "T", "Ĳ": "IJ" };
  return value.normalize("NFC").replace(/ß/g, "ẞ").toUpperCase().replace(/[ÄÖÜẞÅÆØŒÞÐĐŁİıƏĦŊŦĲ]/g, (c) => special[c])
    .normalize("NFD").replace(/\p{M}/gu, "").replace(/[’‘`´]/g, "'").replace(/[^A-Z0-9 '.\/-]/g, " ").replace(/\s+/g, " ").trim();
}

function suggestions(name: string): string {
  const words = ascii(name).split(/[^A-Z]+/).filter((w) => w.length > 2 && !/^(NELL?|DELL?|DELLA|SULL?|SULLA)$/.test(w));
  if (!words.length) return "";
  const close = [...towns.values()].flat()
    .filter((t) => !t.ended && words.every((w) => t.name.includes(w)) || !t.ended && t.name.length > 3 && ascii(name).startsWith(t.name + " "))
    .sort((a, b) => a.name.length - b.name.length).slice(0, 3);
  return close.length ? ` Did they mean ${close.map((t) => `${t.name} (${t.province})`).join(" or ")}?` : "";
}

// Official or foreign names of towns that the police list writes differently
const OTHER_NAMES: Record<string, string> = {
  REGGIONELLEMILIA: "REGGIOEMILIA", REGGIODICALABRIA: "REGGIOCALABRIA", ROME: "ROMA", ROM: "ROMA", MILAN: "MILANO", MAILAND: "MILANO",
  TURIN: "TORINO", NAPLES: "NAPOLI", NEAPEL: "NAPOLI", FLORENCE: "FIRENZE", FLORENZ: "FIRENZE", VENICE: "VENEZIA", VENEDIG: "VENEZIA", VENISE: "VENEZIA",
  GENOA: "GENOVA", GENUA: "GENOVA", GENES: "GENOVA", PADUA: "PADOVA", PADOUE: "PADOVA", MANTUA: "MANTOVA", SYRACUSE: "SIRACUSA", SYRAKUS: "SIRACUSA",
  BOZEN: "BOLZANO", MERAN: "MERANO", BRIXEN: "BRESSANONE", BRUNECK: "BRUNICO", TRIENT: "TRENTO", TRIEST: "TRIESTE",
};
function townsNamed(name: string): Town[] {
  // "Bolzano/Bozen" counts as well
  for (const part of [name, ...name.split("/")].map(townKey)) {
    const found = towns.get(part) ?? towns.get(OTHER_NAMES[part]);
    if (found) return found;
  }
  return [];
}

/** Finds the police code of an Italian town, or says what is wrong. */
export function findTown(name: string, province: string): Town | string {
  const all = townsNamed(name);
  if (!all.length) return `The police list has no Italian town "${name}".${suggestions(name)}`;
  const wanted = province.toUpperCase();
  let found = wanted ? all.filter((t) => t.province === wanted) : all;
  if (!found.length) {
    const others = [...new Set(all.map((t) => t.province))].join(" or ");
    return `${name} is in the province ${others}, not ${wanted}.`;
  }
  // Someone can be born in a town that no longer exists, so an ended one counts only if nothing else fits.
  if (found.some((t) => !t.ended)) found = found.filter((t) => !t.ended);
  if (found.length > 1) return `There is more than one ${name}. Add the province: ${[...new Set(found.map((t) => t.province))].join(" or ")}.`;
  return found[0];
}

export const onPoliceList = (country: string) => countries.has(country);
/** For the guest form: the town, or which of the two fields is wrong. A name that exists only once needs no right province. */
export function matchTown(name: string, province: string): Town | "town" | "province" {
  for (const p of [province, ""]) {
    const found = findTown(name, p);
    if (typeof found !== "string") return found;
  }
  return townsNamed(name).length ? "province" : "town";
}

const isDate = (d: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const italian = (d: string) => d.split("-").reverse().join("/");

/** The lines of one form, or everything that has to be corrected first. The first person holds the document. */
export function buildLines(form: Form): { lines: string[]; problems: Problem[]; notes: string[] } {
  const problems: Problem[] = [], notes: string[] = [];
  const nights = daysBetween(form.checkin, form.checkout);
  if (!(nights >= 1)) problems.push({ guest: -1, field: "checkout", message: "Departure must be after arrival." });
  if (nights > 30) notes.push("The portal takes 30 nights at most, so the report says 30.");
  if (!form.guests.length) problems.push({ guest: -1, field: "guests", message: "This form has no people in it." });
  const alone = form.guests.length === 1, family = form.travelling_as === "family";

  const lines = form.guests.map((g, i) => {
    const bad = (field: string, message: string) => (problems.push({ guest: i, field, message }), "");
    const read = (field: string) => (g[field] ?? "").trim();
    const name = (field: string, label: string, max: number) => {
      const value = ascii(read(field));
      if (!/[A-Z]/.test(value)) return bad(field, `The ${label} is missing.`);
      if (value.length > max) notes.push(`${value} is longer than the portal allows and is cut after ${max} letters.`);
      return value.slice(0, max);
    };
    const country = (field: string, label: string) => {
      const iso = read(field);
      return countries.get(iso) ??
        bad(field, iso ? `The ${label}, ${regionNames.of(iso)}, is not on the police list. Choose the country it belongs to.` : `The ${label} is missing.`);
    };
    const town = (field: string, provinceField: string, label: string): Partial<Town> => {
      if (!read(field)) return bad(field, `The ${label} is missing.`), {};
      const found = findTown(read(field), read(provinceField));
      return typeof found === "string" ? (bad(field, found), {}) : found;
    };

    const born = read("dateOfBirth");
    if (!isDate(born) || born < "1900-01-01" || born > form.checkin) bad("dateOfBirth", "The date of birth is not right.");
    if (!/^[MF]$/.test(read("gender"))) bad("gender", "The portal needs male or female, as in the document.");
    const birthTown = read("birthCountry") === "IT" ? town("birthTown", "birthProvince", "town of birth") : {};

    let doc = ["", "", ""];
    if (i === 0) {
      const type = { passport: "PASOR", idCard: "IDENT" }[read("documentType")] ?? bad("documentType", "The kind of document is missing.");
      const number = ascii(read("documentNumber")).replace(/ /g, "");
      if (!/^(?=.*\d)[A-Z0-9.\/-]{4,20}$/.test(number)) bad("documentNumber", "The document number is not right.");
      const place = read("issueCountry") === "IT"
        ? town("issueTown", "issueProvince", "town that issued the document").code ?? ""
        : country("issueCountry", "country that issued the document");
      doc = [type, number, place];
    }
    const kind = i ? (family ? "19" : "20") : alone ? "16" : family ? "17" : "18";
    return kind + italian(form.checkin) + String(Math.min(nights, 30)).padStart(2, "0")
      + name("lastName", "last name", 50).padEnd(50) + name("firstName", "first name", 30).padEnd(30)
      + (read("gender") === "M" ? "1" : "2") + italian(born)
      + (birthTown.code ?? "").padEnd(9) + (birthTown.province ?? "").padEnd(2)
      + country("birthCountry", "country of birth").padEnd(9) + country("citizenship", "citizenship").padEnd(9)
      + doc[0].padEnd(5) + doc[1].padEnd(20) + doc[2].padEnd(9);
  });
  if (!problems.length && lines.some((l) => l.length !== 168)) throw new Error("A police line has the wrong length");
  return { lines: problems.length ? [] : lines, problems, notes };
}

/** Reads a line back, so the owner sees what the portal gets and not what the form says. */
export function readLine(line: string) {
  const at = (from: number, to: number) => line.slice(from, to).trim();
  const iso = (code: string) => [...countries].find(([, c]) => c === code)?.[0] ?? "";
  const town = (code: string) => [...towns.values()].flat().find((t) => t.code === code);
  const day = (d: string) => d.split("/").reverse().join("-");
  const issued = at(159, 168), issueTown = town(issued);
  return {
    kind: at(0, 2), arrival: day(at(2, 12)), nights: Number(at(12, 14)), lastName: at(14, 64), firstName: at(64, 94),
    sex: at(94, 95) === "1" ? "M" : "F", born: day(at(95, 105)), birthTown: town(at(105, 114))?.name ?? "", birthProvince: at(114, 116),
    birthCountry: iso(at(116, 125)), citizenship: iso(at(125, 134)), document: at(134, 139), documentNumber: at(139, 159),
    issueTown: issueTown?.name ?? "", issueProvince: issueTown?.province ?? "", issueCountry: issueTown ? "IT" : iso(issued),
  };
}
/** The same line with another day of arrival. */
export const arriving = (line: string, day: string) => line.slice(0, 2) + italian(day) + line.slice(12);

export const romeDay = (now = new Date()) => now.toLocaleDateString("sv", { timeZone: "Europe/Rome" });

const person = (g: Guest) => [g.firstName, g.lastName, g.dateOfBirth].join("|").toLowerCase();

export interface PlannedForm {
  id: number; account: Account | null;
  // offline: right, but the login of its apartment is missing or doesn't work.
  state: "sent" | "waiting" | "duplicate" | "early" | "late" | "fix" | "offline" | "ready";
  lines: string[]; problems: Problem[]; notes: string[];
}

/** The apartment whose login reports a form. In a villa stay every guest counts where they sleep. */
export function accountOf(form: Form, booked: Suite): Account | null {
  if (booked !== "villa") return booked;
  return form.sleeps_in ?? (["pietra", "cielo"] as const).find((a) => SUITE_NAMES[a] === form.suite) ?? null;
}

/** What can be done with each form of a stay today. The portal only takes guests who arrived today or yesterday.
 *  unclear: forms being sent, or where nobody knows yet whether they arrived. */
export function planForms(forms: Form[], booked: Suite, unclear = new Set<number | null>(), today = romeDay()): PlannedForm[] {
  const yesterday = new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10);
  // Forms already sent come first, then the newest: a guest who sends the form again corrects the older one.
  const gone = (f: Form) => Number(!!f.police_sent_at || unclear.has(f.id));
  const order = [...forms].sort((a, b) => gone(b) - gone(a) || b.submitted_at.localeCompare(a.submitted_at));
  const seen = new Set<string>();
  return order.map((form) => {
    const people = form.guests.map(person);
    const known = people.filter((p) => seen.has(p));
    people.forEach((p) => seen.add(p));
    const { lines, problems, notes } = buildLines(form);
    const account = accountOf(form, booked);
    if (!account) problems.push({ guest: -1, field: "sleeps_in", message: "Choose in which apartment these people sleep." });
    const planned = (state: PlannedForm["state"]) => ({ id: form.id, account, state, lines, problems, notes });
    if (form.police_sent_at) return planned("sent");
    if (unclear.has(form.id)) return planned("waiting");
    if (people.length && known.length === people.length) return planned("duplicate");
    if (known.length) {
      const g = form.guests[people.indexOf(known[0])];
      problems.push({ guest: -1, field: "guests", message: `${g.firstName} ${g.lastName} is also in another form of this stay. Delete the form that is wrong.` });
    }
    if (form.checkin > today) return planned("early");
    if (form.checkin < yesterday) return planned("late");
    return planned(problems.length ? "fix" : "ready");
  });
}
