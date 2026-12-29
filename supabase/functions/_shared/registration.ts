// Checks the guest registration form. It asks only for what the Italian police report (Alloggiati Web) needs:
// the document only for the first person of each form. Photos are extra, and never for Airbnb guests.
import { PublicError, text } from "./http.ts";
import { matchTown, onPoliceList } from "./police-record.ts";
import { daysBetween, MAX_GUESTS, parseSuite, type Suite, today } from "./booking.ts";

// deno-lint-ignore no-explicit-any
type Body = Record<string, any>;
export interface Registration {
  suite: Suite; checkin: string; checkout: string; partySize: number;
  travellingAs: "family" | "group" | null; bookedThrough: "airbnb" | "booking" | "direct"; guests: Record<string, string>[];
}

// Babies are registered too, but they are often not counted in the booking.
export const maxPeople = (suite: Suite) => MAX_GUESTS[suite] + 2;

function isDate(d: unknown): d is string {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = Date.parse(d + "T00:00:00Z");
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
}

export function parseRegistration(body: Body): Registration {
  const suite = parseSuite(body.suite);
  const { checkin, checkout } = body;
  if (!isDate(checkin) || !isDate(checkout) || checkout <= checkin) throw new PublicError("bad_dates", "Please choose valid dates.");
  const ahead = daysBetween(today(), checkin);
  if (ahead < -7 || ahead > 730 || daysBetween(checkin, checkout) > 90) {
    throw new PublicError("bad_dates", "Please check your arrival and departure dates.");
  }
  const partySize = Number(body.partySize);
  const list = Array.isArray(body.guests) ? body.guests : [];
  if (!Number.isInteger(partySize) || partySize < 1 || partySize > maxPeople(suite) || !list.length || list.length > partySize) {
    throw new PublicError("bad_guests", "Please check the number of people.");
  }
  const guests = list.map((g: Body, i: number) => parseGuest(g ?? {}, i, checkin));
  const travellingAs = list.length === 1 ? null : body.travellingAs === "family" ? "family" : "group";
  const bookedThrough = body.bookedThrough;
  if (bookedThrough !== "airbnb" && bookedThrough !== "booking" && bookedThrough !== "direct") {
    throw new PublicError("bad_source", "Please choose where you booked.");
  }
  return { suite, checkin, checkout, partySize, travellingAs, bookedThrough, guests };
}

function parseGuest(g: Body, index: number, checkin: string): Record<string, string> {
  const wrong = (field: string) => {
    throw new PublicError("bad_guest", "Please check the details of person " + (index + 1) + ".", 400, { guest: index, field });
  };
  const out: Record<string, string> = {};
  const read = (field: string, max: number, valid: RegExp) => {
    out[field] = text(g[field], max);
    if (!valid.test(out[field])) wrong(field);
  };
  // The police system takes Latin letters only.
  const name = /^\p{Script=Latin}[\p{Script=Latin}\p{M}\s.,'’‘`()\/-]*$/u;
  // Only what the police report takes later, so nobody has to ask the guest again.
  const country = (field: string) => {
    read(field, 2, /^[A-Z]{2}$/);
    if (!onPoliceList(out[field])) wrong(field);
  };
  const town = (field: string, provinceField: string) => {
    read(field, 80, name);
    const province = text(g[provinceField], 2).toUpperCase();
    const found = matchTown(out[field], province);
    if (found === "town") wrong(field);
    // A page opened before the form asked for it sends no province. The admin adds it then.
    else if (found === "province" && (province || field === "birthTown")) wrong(provinceField);
    else if (typeof found !== "string") out[provinceField] = found.province;
  };
  read("firstName", 60, name);
  read("lastName", 60, name);
  read("gender", 1, /^[MF]$/);
  out.dateOfBirth = text(g.dateOfBirth, 10);
  if (!isDate(out.dateOfBirth) || out.dateOfBirth < "1900-01-01" || out.dateOfBirth > checkin) wrong("dateOfBirth");
  country("birthCountry");
  if (out.birthCountry === "IT") {
    town("birthTown", "birthProvince");
  }
  country("citizenship");
  if (index === 0) {
    const adult = `${Number(checkin.slice(0, 4)) - 18}${checkin.slice(4)}`;
    if (out.dateOfBirth > adult) wrong("dateOfBirth");
    read("documentType", 10, /^(passport|idCard)$/);
    read("documentNumber", 20, /^(?=.*\d)(?=(?: *[^ ]){4})[A-Za-z0-9 .\/-]{4,20}$/);
    country("issueCountry");
    if (out.issueCountry === "IT") town("issueTown", "issueProvince");
  }
  return out;
}

const PHOTOS = ["front", "back", "selfie"];

/** A JPEG sent as base64. The page makes every photo a small JPEG, which also removes the place it was taken. */
export function parsePhoto(body: Body): { name: string; bytes: Uint8Array } {
  const bad = new PublicError("bad_photo", "This photo could not be used. Please try another one.");
  if (!PHOTOS.includes(body.name) || typeof body.image !== "string" || body.image.length > 4_000_000) throw bad;
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(body.image), (c) => c.charCodeAt(0));
  } catch {
    throw bad;
  }
  if (bytes.length < 1000 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw bad;
  return { name: body.name, bytes };
}
