// Reports guests to the police portal Alloggiati Web. Only the signed-in admin can use it; a timer fetches the receipts.
// The portal login goes in once and never comes out again: no answer and no log holds it.
import { CORS, errorResponse, json, PublicError, requireAdmin, requireTimerOrAdmin, serviceClient, text } from "../_shared/http.ts";
import { type Suite, SUITE_NAMES } from "../_shared/booking.ts";
import { type Account, arriving, type Form, type PlannedForm, planForms, readLine, romeDay } from "../_shared/police-record.ts";
import { type Login, listApartments, NoAnswer, receipt, sendLines, type Session, signIn, testLines } from "../_shared/police-portal.ts";

const db = serviceClient();
// deno-lint-ignore no-explicit-any
type Body = Record<string, any>;
interface LoginRow {
  suite: Account; username: string; problem: string | null; saved_at: string; tested_at: string | null; test_message: string | null;
  // Only for a login that manages several apartments
  apartments: { id: number; name: string }[]; apartment_id: number | null;
}
interface Report { id: number; form_id: number | null; booking_id: number; suite: Account; status: string; people: number; accepted: number | null; message: string | null; sent_on: string; created_at: string; receipt: string | null }

const NOT_REACHED = "The police portal doesn't answer right now. Try again in a few minutes.";

async function must<T>(query: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw error;
  return data as T;
}

const ACCOUNTS: Account[] = ["pietra", "cielo"];
function parseAccount(value: unknown): Account {
  if (value === "pietra" || value === "cielo") return value;
  throw new PublicError("bad_suite", "Choose the apartment first.");
}
const loginRow = (suite: Account) => must<LoginRow | null>(db.from("police_logins").select("*").eq("suite", suite).maybeSingle());
const saveRow = (suite: Account, values: Partial<LoginRow>) => must(db.from("police_logins").update(values).eq("suite", suite));

/** What the settings page may know: never the password or the key, and only the start of the user name. */
function describe(row: LoginRow | null) {
  if (!row) return { connected: false };
  return {
    connected: true, username: row.username.slice(0, 2) + "•".repeat(Math.max(row.username.length - 2, 3)), savedAt: row.saved_at,
    problem: row.problem, testedAt: row.tested_at, testMessage: row.test_message, apartments: row.apartments, apartmentId: row.apartment_id,
  };
}
async function describeAll() {
  const rows = await Promise.all(ACCOUNTS.map(loginRow));
  return Object.fromEntries(ACCOUNTS.map((a, i) => [a, describe(rows[i])]));
}

/** Signs in with the login of this apartment, never with the other one. */
async function openSession(suite: Account, again = false): Promise<Session> {
  const name = SUITE_NAMES[suite];
  const row = await loginRow(suite);
  const login: Login | null = row && JSON.parse(await must<string | null>(db.rpc("police_secret", { p_suite: suite })) || "null");
  if (!row || !login) throw new PublicError("not_connected", `${name} has no police portal login yet. Enter it in Settings.`, 409);
  if (row.problem && !again) throw new PublicError("login_refused", `${name}: ${row.problem}`, 409);
  let session: Session;
  try {
    session = await signIn(login);
  } catch (err) {
    // Remembered, so nothing keeps trying a wrong password: that could block the account.
    if (err instanceof PublicError) await saveRow(suite, { problem: err.message });
    throw err;
  }
  if (row.problem) await saveRow(suite, { problem: null });
  if (row.apartments.length) {
    if (row.apartment_id === null) throw new PublicError("no_apartment", `Choose in Settings which apartment on the portal is ${name}.`, 409);
    session.apartment = row.apartment_id;
  }
  return session;
}

async function loadStay(bookingId: unknown) {
  const id = Number(bookingId);
  if (!Number.isSafeInteger(id)) throw new PublicError("bad_booking", "This stay was not found.", 404);
  const booking = await must<{ id: number; suite: Suite } | null>(db.from("bookings").select("id,suite").eq("id", id).maybeSingle());
  if (!booking) throw new PublicError("bad_booking", "This stay was not found.", 404);
  const forms = await must<Form[]>(db.from("registration_forms")
    .select("id,suite,sleeps_in,checkin,checkout,guests,travelling_as,police_sent_at,submitted_at").eq("booking_id", id));
  const ids = forms.map((f) => f.id);
  // Read by form, because a form can have moved to another booking since.
  const reports = ids.length
    ? await must<Report[]>(db.from("police_reports").select("*").in("form_id", ids).neq("status", "failed").order("id"))
    : [];
  for (const r of reports) {
    // The function was stopped in the middle of sending, so nobody knows how it ended.
    if (r.status === "sending" && Date.now() - Date.parse(r.created_at) > 3 * 60_000) {
      r.status = "unknown";
      await must(db.from("police_reports").update({ status: "unknown" }).eq("id", r.id).eq("status", "sending"));
    }
  }
  const plan = planForms(forms, booking.suite, new Set(reports.filter((r) => r.status !== "sent").map((r) => r.form_id)));
  return { booking, reports, plan, ready: plan.filter((p) => p.state === "ready") };
}

/** Changes whenever a line changes, so what is sent is exactly what the owner has looked at. */
async function fingerprint(ready: PlannedForm[]): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(ready.map((p) => [p.id, p.account, p.lines])));
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Has the portal check the forms without keeping them. Refused forms go back to "fix" with the portal's own words. */
async function checkAtPortal(session: Session, ready: PlannedForm[]): Promise<void> {
  await Promise.all(ready.map(async (p) => {
    const { ok, message, rows, accepted } = await testLines(session, p.lines);
    rows.forEach((r, i) => {
      if (!r.ok) p.problems.push({ guest: i, field: "", message: explain(r.message) });
    });
    if (!p.problems.length && (!ok || accepted !== p.lines.length)) p.problems.push({ guest: -1, field: "", message: explain(message) });
    if (p.problems.length) p.state = "fix";
  }));
}

/** Checks every form with the login of its apartment. Returns the sessions of the logins that work. */
async function checkAll(ready: PlannedForm[]): Promise<{ sessions: Map<Account, Session>; sendable: PlannedForm[]; version: string; offline: string }> {
  const sessions = new Map<Account, Session>();
  const messages: string[] = [];
  await Promise.all(ACCOUNTS.map(async (account) => {
    const mine = ready.filter((p) => p.account === account);
    if (!mine.length) return;
    try {
      const session = await openSession(account);
      await checkAtPortal(session, mine);
      sessions.set(account, session);
    } catch (err) {
      if (!(err instanceof NoAnswer) && !(err instanceof PublicError)) throw err;
      messages.push(err instanceof PublicError ? err.message : NOT_REACHED);
      mine.forEach((p) => p.state = "offline");
    }
  }));
  const sendable = ready.filter((p) => p.state === "ready");
  return { sessions, sendable, version: await fingerprint(sendable), offline: messages.join(" ") };
}

function explain(message: string): string {
  const known: [RegExp, string][] = [
    [/data di arrivo/i, "The portal refuses the arrival date. It only takes today and yesterday."],
    [/permanenza/i, "The portal refuses the number of nights."],
    [/data di nascita/i, "The portal refuses the date of birth."],
    [/duplicat|gi[aà] (inserit|present|inviat)/i, "The portal already has this person."],
  ];
  const plain = known.find(([re]) => re.test(message))?.[1] ?? "The portal refuses this.";
  return message ? `${plain} Its words: "${message}".` : plain;
}

async function deletePhotos(formId: number): Promise<void> {
  const bucket = db.storage.from("guest-ids");
  const files = await must(bucket.list(String(formId)));
  if (files?.length) await must(bucket.remove(files.map((f) => `${formId}/${f.name}`)));
  await must(db.from("guest_registrations").update({ photos: [] }).eq("id", formId));
}

/** Marks forms as reported and deletes their photos. Returns false if a photo is left; the morning check deletes it then. */
async function finishForms(formIds: number[]): Promise<boolean> {
  await must(db.from("guest_registrations").update({ police_sent_at: new Date().toISOString() }).in("id", formIds));
  const results = await Promise.allSettled(formIds.map(deletePhotos));
  return results.every((r) => r.status === "fulfilled");
}

const actions: Record<string, (body: Body) => Promise<unknown>> = {
  async status() {
    return await describeAll();
  },

  /** Tries the login first and saves it only if the portal takes it. */
  async save_login(body) {
    const suite = parseAccount(body.suite);
    // Only the spaces that copying adds are removed, and never from the password.
    const login: Login = { username: text(body.username, 100), password: String(body.password ?? "").slice(0, 200), wskey: text(body.wskey, 500) };
    if (!login.username || !login.password || !login.wskey) throw new PublicError("missing", "Fill in the user name, the password and the key.");
    const other = ACCOUNTS.find((a) => a !== suite)!;
    if ((await loginRow(other))?.username.toLowerCase() === login.username.toLowerCase()) {
      throw new PublicError("same_login", `This is the login of ${SUITE_NAMES[other]}. Enter the one of ${SUITE_NAMES[suite]}.`, 409);
    }
    const session = await signIn(login);
    const apartments = await listApartments(session);
    const old = await loginRow(suite);
    const kept = apartments.some((a) => a.id === old?.apartment_id) ? old!.apartment_id : null;
    await must(db.rpc("save_police_secret", { p_suite: suite, p_secret: JSON.stringify(login) }));
    await must(db.from("police_logins").upsert({
      suite, username: login.username, apartments, apartment_id: apartments.length === 1 ? apartments[0].id : kept,
      problem: null, saved_at: new Date().toISOString(), tested_at: null, test_message: null,
    }));
    return await describeAll();
  },

  async forget_login(body) {
    const suite = parseAccount(body.suite);
    await must(db.rpc("save_police_secret", { p_suite: suite, p_secret: null }));
    await must(db.from("police_logins").delete().eq("suite", suite));
    return await describeAll();
  },

  async set_apartment(body) {
    const suite = parseAccount(body.suite);
    const id = Number(body.id || NaN);
    const known = (await loginRow(suite))?.apartments.some((a) => a.id === id);
    await saveRow(suite, { apartment_id: known ? id : null });
    return await describeAll();
  },

  /** A made-up guest, only checked by the portal and never sent. Shows that the login and the lines work. */
  async try_out(body) {
    const suite = parseAccount(body.suite);
    const session = await openSession(suite, true);
    const today = romeDay();
    const [sample] = planForms([{
      id: 0, suite: SUITE_NAMES[suite], sleeps_in: null, checkin: today, checkout: new Date(Date.parse(today) + 3 * 86400000).toISOString().slice(0, 10),
      travelling_as: null, police_sent_at: null, submitted_at: today,
      guests: [{ firstName: "Prova", lastName: "Esempio", gender: "M", dateOfBirth: "1980-01-01", birthCountry: "DE", citizenship: "DE", documentType: "passport", documentNumber: "TEST12345", issueCountry: "DE" }],
    }], suite);
    await checkAtPortal(session, [sample]);
    const message = sample.problems.map((p) => p.message).join(" ");
    await saveRow(suite, { tested_at: new Date().toISOString(), test_message: message || null });
    return { ok: sample.state === "ready", message };
  },

  /** Everything the owner needs to see before pressing "Approve and send". Sends nothing. */
  async preview(body) {
    const { booking, reports, plan, ready } = await loadStay(body.bookingId);
    const { version, offline } = await checkAll(ready);
    return {
      today: romeDay(), version, offline, villa: booking.suite === "villa", reports,
      forms: plan.map(({ id, account, state, problems, notes, lines }) => ({ id, account, state, problems, notes, people: lines.length })),
    };
  },

  /** The exact report, checked by the portal and never sent. Before the day of arrival the portal gets today's date
   *  instead, because it refuses later ones. */
  async check(body) {
    const { plan } = await loadStay(body.bookingId);
    const today = romeDay();
    const reports = plan.filter((p) => p.lines.length && !p.problems.length && (p.state === "ready" || p.state === "early"));
    if (!reports.length) throw new PublicError("nothing", "There is no report to check for this stay right now.", 409);
    const trials = reports.map((p): PlannedForm => ({
      ...p, state: "ready", problems: [], lines: p.state === "early" ? p.lines.map((l) => arriving(l, today)) : p.lines,
    }));
    const { offline } = await checkAll(trials);
    return {
      offline,
      forms: reports.map((p, i) => ({
        id: p.id, account: p.account, early: p.state === "early", state: trials[i].state, problems: trials[i].problems, people: p.lines.map(readLine),
      })),
    };
  },

  /** The same lines as a file, to upload on the portal by hand. */
  async file(body) {
    // One file per login, because it is uploaded there
    const account = parseAccount(body.suite);
    const ready = (await loadStay(body.bookingId)).ready.filter((p) => p.account === account);
    if (!ready.length) throw new PublicError("nothing", "There is nothing to report for this stay right now.", 409);
    return { name: `alloggiati-${account === "pietra" ? "terra" : "mare"}-${romeDay()}.txt`, content: ready.flatMap((p) => p.lines).join("\r\n") };
  },

  async send(body) {
    if (body.faceChecked !== true) throw new PublicError("face_check", "First compare each guest's face with their ID.");
    const { booking, plan, ready } = await loadStay(body.bookingId);
    if (!ready.length) throw new PublicError("nothing", "There is nothing to send for this stay right now.", 409);
    // Until here nothing has left for real, so any problem simply stops it.
    const { sessions, sendable, version, offline } = await checkAll(ready);
    if (!sendable.length || body.version !== version) {
      if (ready.some((p) => p.state === "fix")) throw new PublicError("refused", "The portal found a mistake. Nothing was sent.", 409);
      if (offline) throw new PublicError("offline", `${offline} Nothing was sent.`, 409);
      throw new PublicError("changed", "The details have changed. Look at them again before you send.", 409);
    }

    const sent: number[] = [];
    let photosLeft = false;
    for (const p of sendable) {
      const { data: report, error } = await db.from("police_reports")
        .insert({ form_id: p.id, booking_id: booking.id, suite: p.account, people: p.lines.length, sent_on: romeDay() }).select("id").single();
      if (error?.code === "23505") continue; // Another press is already sending this form
      if (error) throw error;
      const save = (values: Partial<Report>) => must(db.from("police_reports").update(values).eq("id", report.id));
      let result;
      try {
        result = await sendLines(sessions.get(p.account!)!, p.lines);
      } catch (err) {
        if (!(err instanceof NoAnswer)) throw err;
        await save({ status: "unknown" });
        continue;
      }
      const accepted = result.rows.length ? result.rows.filter((r) => r.ok).length : result.accepted;
      const message = [result, ...result.rows].filter((r) => !r.ok && r.message).map((r) => r.message).join(" ") || null;
      if (result.ok && accepted === p.lines.length && result.accepted === accepted) {
        await save({ status: "sent", accepted });
        sent.push(p.id);
        photosLeft = !await finishForms([p.id]) || photosLeft;
      } else if (!accepted && !result.accepted) {
        await save({ status: "failed", accepted: 0, message });
      } else {
        await save({ status: "partial", accepted, message });
      }
    }
    // An older copy of a form that was sent is done as well.
    const copies = plan.filter((p) => p.state === "duplicate").map((p) => p.id);
    if (copies.length && sent.length === ready.length) photosLeft = !await finishForms(copies) || photosLeft;
    return { sent: sent.length, of: sendable.length, photosLeft };
  },

  /** The owner has looked on the portal how an unclear report ended. */
  async settle(body) {
    const report = await must<Report | null>(db.from("police_reports").select("*").eq("id", Number(body.reportId)).in("status", ["unknown", "partial"]).maybeSingle());
    if (!report) throw new PublicError("settled", "This is already settled.", 409);
    if (body.arrived !== true && report.status === "partial") throw new PublicError("partial", "The portal already has some of these people.", 409);
    await must(db.from("police_reports").update({ status: body.arrived === true ? "sent" : "failed" }).eq("id", report.id));
    if (body.arrived === true && report.form_id) await finishForms([report.form_id]);
    return { ok: true };
  },

  /** Saves the portal's receipts of the days before. */
  async receipts() {
    const today = romeDay();
    const monthAgo = new Date(Date.parse(today) - 30 * 86400000).toISOString().slice(0, 10);
    const waiting = await must<{ sent_on: string; suite: Account }[]>(db.from("police_reports").select("sent_on,suite").in("status", ["sent", "partial"])
      .is("receipt", null).lt("sent_on", today).gte("sent_on", monthAgo));
    let saved = 0, left = 0, message = "";
    for (const suite of ACCOUNTS) {
      const days = [...new Set(waiting.filter((r) => r.suite === suite).map((r) => r.sent_on))];
      let session: Session | null = null;
      for (const day of days) {
        try {
          session ??= await openSession(suite);
          const path = `${suite}/${day}.pdf`;
          await must(db.storage.from("police-receipts").upload(path, await receipt(session, day), { contentType: "application/pdf", upsert: true }));
          await must(db.from("police_reports").update({ receipt: path }).eq("sent_on", day).eq("suite", suite).in("status", ["sent", "partial"]));
          saved++;
        } catch (err) {
          if (!(err instanceof NoAnswer) && !(err instanceof PublicError)) throw err;
          message = err instanceof PublicError ? err.message : NOT_REACHED;
          left++;
        }
      }
    }
    return { saved, waiting: left, message };
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method !== "POST") throw new PublicError("bad_method", "Method not allowed", 405);
    const body: Body = await req.json().catch(() => ({}));
    if (!Object.hasOwn(actions, body?.action)) throw new PublicError("bad_action", "Unknown action.");
    if (body.action === "receipts") await requireTimerOrAdmin(req, db);
    else await requireAdmin(req, db);
    return json(await actions[body.action](body));
  } catch (err) {
    return errorResponse(err instanceof NoAnswer ? new PublicError("not_reached", NOT_REACHED, 502) : err);
  }
});
