// Sends booking emails written by the admin page. Only the signed-in admin can use it.
import { CORS, email, errorResponse, json, PublicError, requireAdmin, serviceClient, text } from "../_shared/http.ts";
import { FROM, REPLY_TO, sendEmails } from "../_shared/emails.ts";

const db = serviceClient();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method !== "POST") throw new PublicError("bad_method", "Method not allowed", 405);
    await requireAdmin(req, db);
    const { emails } = await req.json().catch(() => ({}));
    if (!Array.isArray(emails) || !emails.length || emails.length > 5) {
      throw new PublicError("bad_emails", "No emails in request body");
    }
    // deno-lint-ignore no-explicit-any
    const failed = await sendEmails(emails.map((e: any) => ({
      from: FROM,
      to: email(e.to),
      subject: text(e.subject, 300),
      html: text(e.html, 200_000),
      reply_to: e.reply_to ? email(e.reply_to) : REPLY_TO,
    })));
    if (failed) throw new PublicError("email_failed", `${failed} email(s) could not be sent.`, 502);
    return json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
});
