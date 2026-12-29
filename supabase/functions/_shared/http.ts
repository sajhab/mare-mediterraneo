import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

/** An error whose message and code are safe to show to the visitor. */
export class PublicError extends Error {
  constructor(public code: string, message: string, public status = 400, public details: Record<string, unknown> = {}) {
    super(message);
  }
}

export function errorResponse(err: unknown): Response {
  if (err instanceof PublicError) {
    return json({ error: err.message, code: err.code, ...err.details }, err.status);
  }
  console.error(err);
  return json({ error: "Something went wrong. Please try again.", code: "server_error" }, 500);
}

export function serviceClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
}

/** Throws unless the caller is signed in as the admin. */
export async function requireAdmin(req: Request, db: SupabaseClient): Promise<void> {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data, error } = await db.auth.getUser(token || "none");
  if (error || data.user?.app_metadata?.role !== "admin") {
    throw new PublicError("not_admin", "Please sign in as the admin.", 401);
  }
}

/** Throws unless the call comes from a database timer or the signed-in admin. */
export async function requireTimerOrAdmin(req: Request, db: SupabaseClient): Promise<void> {
  const key = req.headers.get("x-calendar-key");
  if (!key) return await requireAdmin(req, db);
  const { data, error } = await db.rpc("is_calendar_key", { p_key: key });
  if (error) throw error;
  if (!data) throw new PublicError("bad_key", "Not allowed.", 401);
}

export async function limit(req: Request, db: SupabaseClient, action: string, max: number, seconds: number) {
  const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  const { data, error } = await db.rpc("allow_request", { p_key: `${action}:${ip}`, p_max: max, p_seconds: seconds });
  if (error) throw error;
  if (!data) throw new PublicError("too_many", "Too many attempts. Please wait a few minutes and try again.", 429);
}

export function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function email(value: unknown): string {
  const v = text(value, 254).toLowerCase();
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(v)) throw new PublicError("bad_email", "Please enter a valid email.");
  return v;
}

export function language(value: unknown): "en" | "it" | "de" | "fr" {
  return value === "it" || value === "de" || value === "fr" ? value : "en";
}
