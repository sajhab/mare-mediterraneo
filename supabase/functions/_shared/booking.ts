import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { PublicError } from "./http.ts";
import "../../../prices.js"; // sets globalThis.MarePrices

export type Suite = "pietra" | "cielo" | "villa";
export const SUITE_NAMES: Record<Suite, string> = {
  pietra: "Terra Mediterranea",
  cielo: "Mare Mediterraneo",
  villa: "Villa Completa",
};
const FLOORS = {
  en: { pietra: "ground floor", cielo: "upstairs" },
  it: { pietra: "piano terra", cielo: "primo piano" },
  de: { pietra: "Erdgeschoss", cielo: "1. Stock" },
  fr: { pietra: "rez-de-chaussée", cielo: "1er étage" },
};
/** The name with its floor, because the whole house is called Mare Mediterraneo too. */
export function suiteLabel(suite: Suite, lang: keyof typeof FLOORS = "en"): string {
  return suite === "villa" ? SUITE_NAMES.villa : `${SUITE_NAMES[suite]} (${FLOORS[lang][suite]})`;
}
export const MAX_GUESTS: Record<Suite, number> = { pietra: 4, cielo: 4, villa: 8 };

const DEFAULTS = {
  pietra: 200, cielo: 200, villa: 350,
  cleaningPietra: 150, cleaningCielo: 150, cleaningVilla: 250,
  minStay: 4,
};

export function parseSuite(value: unknown): Suite {
  if (value === "pietra" || value === "cielo" || value === "villa") return value;
  throw new PublicError("bad_suite", "Please choose a suite.");
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}

export function isHighSeason(checkin: string): boolean {
  const month = Number(checkin.slice(5, 7));
  return month >= 6 && month <= 9;
}

/** Checks the dates and returns the number of nights. The arrival day decides the minimum stay. */
export function checkDates(checkin: unknown, checkout: unknown, prices: typeof DEFAULTS): number {
  const valid = (d: unknown): d is string => {
    if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    const t = Date.parse(d + "T00:00:00Z");
    return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
  };
  if (!valid(checkin) || !valid(checkout)) throw new PublicError("bad_dates", "Please choose valid dates.");
  if (checkin < today()) throw new PublicError("past_date", "Check-in cannot be in the past.");
  const nights = daysBetween(checkin, checkout);
  if (nights < 1) throw new PublicError("bad_dates", "Check-out must be after check-in.");
  // deno-lint-ignore no-explicit-any
  const minStay: number = (globalThis as any).MarePrices.minStay(prices, checkin);
  if (nights < minStay) throw new PublicError("min_stay", `The minimum stay for this arrival date is ${minStay} nights.`);
  return nights;
}

export interface Quote {
  nights: number;
  /** The closed season the stay touches, if any. */
  closed: { from: string; to: string } | null;
  /** Nights in a row at the same price. */
  parts: { list: number; price: number; nights: number }[];
  nightsTotal: number;
  cleaning: number;
  total: number;
}

/** The admin's Pricing settings, with a default for anything missing. */
export async function loadPrices(db: SupabaseClient): Promise<typeof DEFAULTS> {
  const { data, error } = await db.from("settings").select("value").eq("key", "prices").maybeSingle();
  if (error) throw error;
  const saved = data?.value ?? {};
  const prices = { ...saved };
  for (const [key, value] of Object.entries(DEFAULTS)) prices[key] = Number(saved[key]) || value;
  return prices;
}

/** What a stay costs, season by season and after the website discount. Refuses nights when the house is closed. */
export function quoteStay(prices: typeof DEFAULTS, suite: Suite, checkin: string, checkout: string): Quote {
  // deno-lint-ignore no-explicit-any
  const quote: Quote = (globalThis as any).MarePrices.quote(prices, suite, checkin, checkout);
  if (quote.closed) {
    const day = (d: string) =>
      new Date(`2028-${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
    throw new PublicError("closed", `We are closed from ${day(quote.closed.from)} to ${day(quote.closed.to)}. Please choose other dates.`, 409);
  }
  return quote;
}

export async function requireAvailable(db: SupabaseClient, suite: Suite, checkin: string, checkout: string, excludeRef?: string) {
  const { data, error } = await db.rpc("is_available", {
    p_suite: suite, p_checkin: checkin, p_checkout: checkout, p_exclude_ref: excludeRef ?? null,
  });
  if (error) throw error;
  if (!data) throw new PublicError("not_available", `${suiteLabel(suite)} is not available for these dates.`, 409);
}

/** Returns the discount for a code, or throws with the reason it can't be used. */
export async function checkCoupon(db: SupabaseClient, code: string): Promise<number> {
  const { data: settings } = await db.from("coupon_settings").select("active").eq("id", 1).maybeSingle();
  const { data, error } = await db.from("coupon_signups").select("verified,used,discount_pct").eq("code", code).maybeSingle();
  if (error) throw error;
  if (!data || !settings?.active) throw new PublicError("coupon_not_found", "Code not found.", 404);
  if (!data.verified) throw new PublicError("coupon_unverified", "Please confirm your email first.");
  if (data.used) throw new PublicError("coupon_used", "This code has already been used.");
  return data.discount_pct;
}
