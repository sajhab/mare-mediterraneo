import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { PublicError } from "./http.ts";

export type Suite = "pietra" | "cielo" | "villa";
export const SUITE_NAMES: Record<Suite, string> = {
  pietra: "Suite Pietra",
  cielo: "Suite Cielo",
  villa: "Villa Completa",
};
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

/** Checks the dates and returns the number of nights. */
export function checkDates(checkin: unknown, checkout: unknown, minStay: number): number {
  const valid = (d: unknown): d is string => {
    if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    const t = Date.parse(d + "T00:00:00Z");
    return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
  };
  if (!valid(checkin) || !valid(checkout)) throw new PublicError("bad_dates", "Please choose valid dates.");
  if (checkin < today()) throw new PublicError("past_date", "Check-in cannot be in the past.");
  const nights = daysBetween(checkin, checkout);
  if (nights < 1) throw new PublicError("bad_dates", "Check-out must be after check-in.");
  if (nights < minStay) throw new PublicError("min_stay", `Minimum stay is ${minStay} nights.`);
  return nights;
}

export interface Rates {
  price: number;
  cleaning: number;
  minStay: number;
}

/** Nightly price (after any suite discount) and cleaning fee, from the admin's Pricing settings. */
export async function loadRates(db: SupabaseClient, suite: Suite): Promise<Rates> {
  const { data, error } = await db.from("settings").select("value").eq("key", "prices").maybeSingle();
  if (error) throw error;
  // deno-lint-ignore no-explicit-any
  const saved: any = data?.value ?? {};
  // deno-lint-ignore no-explicit-any
  const defaults: any = DEFAULTS;
  const cap = suite[0].toUpperCase() + suite.slice(1);
  const num = (key: string) => Number(saved[key]) || defaults[key];
  const discount = Math.min(Math.max(Number(saved["discount" + cap]) || 0, 0), 100);
  const base = num(suite);
  return {
    price: discount > 0 ? Math.round(base * (1 - discount / 100)) : base,
    cleaning: num("cleaning" + cap),
    minStay: num("minStay"),
  };
}

export async function requireAvailable(db: SupabaseClient, suite: Suite, checkin: string, checkout: string, excludeRef?: string) {
  const { data, error } = await db.rpc("is_available", {
    p_suite: suite, p_checkin: checkin, p_checkout: checkout, p_exclude_ref: excludeRef ?? null,
  });
  if (error) throw error;
  if (!data) throw new PublicError("not_available", `${SUITE_NAMES[suite]} is not available for these dates.`, 409);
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
