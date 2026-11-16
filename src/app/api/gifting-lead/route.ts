import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

import { step1, step2 } from "@/app/new/gifting/form-content";
import { decideRoute, leadTier } from "@/app/new/gifting/lead-routing";
import {
  isValidIndianMobile,
  normaliseIndianMobile,
  type LeadDraft,
  type LeadSource,
  type StoredLead,
} from "@/app/new/gifting/lead-types";
import { isKnownCityLabel } from "@/app/new/gifting/india-cities";
import { isGiftType } from "@/app/new/gifting/gift-types";

/**
 * ─────────────────────────────────────────────────────────────
 *  CORPORATE GIFTING LEADS
 * ─────────────────────────────────────────────────────────────
 *  POST   store a new requirement, decide its route, return the route
 *  PATCH  annotate a stored lead with the visitor's next step
 *
 *  WHERE LEADS GO — first match wins:
 *
 *    1. GIFTING_API_URL set   → forwarded to the Tesu API, which stores
 *                               them in SQL Server, decides the route and
 *                               emails sales@dihat.in. THE REAL STORE.
 *    2. GIFTING_DEMO_MODE=1   → validated and routed, nothing stored.
 *    3. neither               → local JSON file (below), for a laptop.
 *
 *  The browser only ever talks to this route. The API address and its
 *  intake key stay on the server, and no preview domain needs a CORS
 *  entry on the API.
 *
 *  ── The JSON store (3) ──
 *
 *  WHY A FILE. Dihat has not chosen a CRM, and the blueprint forbids
 *  introducing one without confirmation. So leads are written to
 *  `data/gifting-leads.json` in the project root. The shape is the
 *  blueprint's "Lead record", so moving to a CRM later is a change of
 *  destination, not of data.
 *
 *  THIS IS NOT A PRODUCTION STORE ON SERVERLESS HOSTING. On Vercel the
 *  filesystem is read-only outside /tmp and wiped between invocations —
 *  leads written there would vanish. It is correct for `next dev` /
 *  `next start` on a single machine, which is what port 4500 is.
 *
 *  The file holds names and phone numbers. It is listed in `.gitignore`
 *  and `.vercelignore` and must never be committed.
 *
 *  THE SERVER DECIDES THE ROUTE. The browser sends answers; it does not
 *  send "route A". Routing, tier, timestamps and consent time are all
 *  computed here, because anything the client sends can be edited.
 * ─────────────────────────────────────────────────────────────
 */

const STORE_DIR = path.join(process.cwd(), "data");
const STORE_FILE = path.join(STORE_DIR, "gifting-leads.json");

/**
 * DEMO MODE — `GIFTING_DEMO_MODE=1`, set only on the gifting-only Vercel
 * projects (the owner's decision: "demo only, don't keep leads").
 *
 * Vercel's serverless filesystem is read-only, so the JSON store cannot
 * work there. In demo mode every submission is validated and routed exactly
 * as normal — the visitor sees the real Route A / Route B success screens —
 * but NOTHING IS STORED and nothing personal is logged.
 *
 * It is an explicit switch on purpose. The alternative, quietly falling back
 * when a write fails, would lose real leads without anyone noticing; without
 * the switch a failed write still answers 503 and the form says so.
 *
 * DO NOT share a demo-mode link with real buyers. Replace this with real
 * storage (Vercel Blob, a CRM, email) before the event QR points here.
 */
const DEMO_MODE = process.env.GIFTING_DEMO_MODE === "1";

/* ═══════════════ THE TESU API ═══════════════ */

/** e.g. https://tesu-api.example.com — no trailing slash needed. Server-only. */
const API_URL = (process.env.GIFTING_API_URL ?? "").replace(/\/+$/, "");

/**
 * Proves to the API that a lead came through this route. Must match the
 * API's `Gifting:IntakeKey`. Server-only: never NEXT_PUBLIC_.
 */
const INTAKE_KEY = process.env.GIFTING_API_INTAKE_KEY ?? "";

/** Long enough for a cold API, short enough that the form can say so. */
const API_TIMEOUT_MS = 10_000;

/**
 * The visitor's IP, as the host reports it, so the API rate-limits each
 * visitor rather than this server. Vercel sets x-forwarded-for itself;
 * the API only believes the value when the intake key is also present.
 */
function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || request.headers.get("x-real-ip") || "").slice(0, 64);
}

async function callApi(request: Request, path: string, method: "POST" | "PATCH", body: unknown) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (INTAKE_KEY) headers["X-Gifting-Intake-Key"] = INTAKE_KEY;
  const ip = clientIp(request);
  if (ip) headers["X-Gifting-Client-Ip"] = ip;

  return fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });
}

/**
 * Forwards a validated draft. The API validates again and is the one
 * that decides: the route it returns is the route that was stored.
 */
async function forwardLead(request: Request, draft: LeadDraft) {
  let res: Response;
  try {
    res = await callApi(request, "/api/gifting-leads", "POST", draft);
  } catch (err) {
    /* Timeout or unreachable. The error, never the lead. */
    console.error("[gifting-lead] API unreachable:", (err as Error).name);
    return NextResponse.json({ error: "store_unavailable" }, { status: 503 });
  }

  if (res.status === 201) {
    const data = (await res.json()) as { id: string; route: "A" | "B"; tier: string; slotLimitReached?: boolean };
    return NextResponse.json(
      { id: data.id, route: data.route, tier: data.tier, slotLimitReached: Boolean(data.slotLimitReached) },
      { status: 201 },
    );
  }

  if (res.status === 400) {
    /* A ValidationProblem: { errors: { field: [message] } }. The form
       checks the same rules first, so this means the two lists drifted. */
    const problem = (await res.json().catch(() => ({}))) as { errors?: Record<string, unknown> };
    const field = Object.keys(problem.errors ?? {})[0] ?? "unknown";
    console.warn(`[gifting-lead] API rejected field "${field}"`);
    return NextResponse.json({ error: "invalid_field", field }, { status: 422 });
  }

  if (res.status === 429) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  /* 401 means GIFTING_API_INTAKE_KEY and the API's key differ — a
     configuration fault the visitor cannot fix, so it is logged loudly. */
  console.error(`[gifting-lead] API answered ${res.status}${res.status === 401 ? " — check GIFTING_API_INTAKE_KEY" : ""}`);
  return NextResponse.json({ error: "store_unavailable" }, { status: 503 });
}

async function forwardNextStep(request: Request, id: string, action: string) {
  /* The API's route only matches a GUID, so anything else is refused here
     rather than turned into a confusing 404. */
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  try {
    const res = await callApi(request, `/api/gifting-leads/${id}/next-step`, "PATCH", { action });
    if (res.ok) return NextResponse.json({ ok: true });
    if (res.status === 404) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (res.status === 400) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
    console.error(`[gifting-lead] API answered ${res.status} to a next step`);
  } catch (err) {
    console.error("[gifting-lead] API unreachable:", (err as Error).name);
  }
  return NextResponse.json({ error: "store_unavailable" }, { status: 503 });
}

/** A requirement form is a few hundred bytes. Anything near this is not one. */
const MAX_BODY_BYTES = 16_000;

const SOURCES: readonly LeadSource[] = [
  "hero",
  "header",
  "sticky",
  "solution",
  "format_help",
  "customization",
  "process",
  "final",
];

/* ═══════════════ STORE ═══════════════ */

/**
 * Writes are serialised through one promise chain.
 *
 * Two submissions arriving together would otherwise both read the file,
 * both append, and the second write would silently drop the first lead.
 * One process, one queue — which is also why this store assumes a single
 * server instance.
 */
let queue: Promise<unknown> = Promise.resolve();

function withStore<T>(fn: (leads: StoredLead[]) => { leads: StoredLead[]; result: T }): Promise<T> {
  const run = queue.then(async () => {
    await mkdir(STORE_DIR, { recursive: true });

    let leads: StoredLead[] = [];
    try {
      leads = JSON.parse(await readFile(STORE_FILE, "utf8")) as StoredLead[];
    } catch (err) {
      /* Missing file is the first lead ever. A corrupt file is not — refuse
         to overwrite it, or one bad write would erase every lead before it. */
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }

    const { leads: next, result } = fn(leads);

    /* Write-then-rename, so a crash mid-write leaves the old file intact
       rather than a half-written one. */
    const tmp = `${STORE_FILE}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(next, null, 2), "utf8");
    await rename(tmp, STORE_FILE);

    return result;
  });

  /* The queue must survive a failed write, or every later lead fails too. */
  queue = run.catch(() => {});
  return run;
}

/* ═══════════════ VALIDATION ═══════════════ */

const ids = (opts: readonly { id: string }[]) => new Set(opts.map((o) => o.id));

const QUANTITY = ids(step1.quantity.options);
const BUDGET = ids(step1.budget.options);
const RECIPIENTS = ids(step2.recipients.options);
const REQUIREMENTS = ids(step2.requirements.options);

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Rebuilds the draft field by field from the raw body.
 *
 * Nothing is spread from the request. Unknown keys are dropped, every
 * choice is checked against the options the form actually offers, and
 * free text is length-capped. Returns an error string for the first
 * thing that is wrong, which is all a well-behaved client ever needs —
 * the form validates the same rules before sending.
 */
function parseDraft(raw: Record<string, unknown>): { draft: LeadDraft } | { error: string } {
  const giftType = str(raw.giftType, 80);
  if (!isGiftType(giftType)) return { error: "giftType" };

  const quantity = str(raw.quantity, 20);
  if (!QUANTITY.has(quantity)) return { error: "quantity" };

  const budget = str(raw.budget, 20);
  if (!BUDGET.has(budget)) return { error: "budget" };

  const dateUndecided = raw.dateUndecided === true;
  const deliveryDate = dateUndecided ? "" : str(raw.deliveryDate, 10);
  if (!dateUndecided && !/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate)) return { error: "date" };

  const recipients = Array.isArray(raw.recipients)
    ? [...new Set(raw.recipients.filter((r): r is string => typeof r === "string" && RECIPIENTS.has(r)))]
    : [];
  if (recipients.length === 0) return { error: "recipients" };

  const requirements = Array.isArray(raw.requirements)
    ? [...new Set(raw.requirements.filter((r): r is string => typeof r === "string" && REQUIREMENTS.has(r)))]
    : [];

  const name = str(raw.name, 120);
  const company = str(raw.company, 160);
  const city = str(raw.city, 80);
  if (!name) return { error: "name" };
  if (!company) return { error: "company" };
  /* A label from the city list, exactly — the form offers nothing else. */
  if (!isKnownCityLabel(city)) return { error: "city" };

  const phoneRaw = str(raw.phone, 24);
  if (!isValidIndianMobile(phoneRaw)) return { error: "phone" };
  const phone = normaliseIndianMobile(phoneRaw);

  const email = str(raw.email, 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "email" };

  /* Consent must be an explicit `true` from the visitor. Not truthy — true. */
  if (raw.consent !== true) return { error: "consent" };

  const source = SOURCES.includes(raw.source as LeadSource) ? (raw.source as LeadSource) : "hero";

  const campaign: Record<string, string> = {};
  if (raw.campaign && typeof raw.campaign === "object") {
    for (const [k, v] of Object.entries(raw.campaign as Record<string, unknown>).slice(0, 10)) {
      if (/^[a-z_]{1,20}$/.test(k) && typeof v === "string") campaign[k] = v.slice(0, 120);
    }
  }

  return {
    draft: {
      giftType,
      quantity,
      budget,
      deliveryDate,
      dateUndecided,
      recipients,
      requirements,
      note: str(raw.note, 1000),
      name,
      company,
      phone,
      email,
      city,
      consent: true,
      source,
      campaign,
    },
  };
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return null;
  try {
    const body = JSON.parse(text);
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

/* ═══════════════ POST — STORE A LEAD ═══════════════ */

export async function POST(request: Request) {
  const raw = await readJson(request);
  if (!raw) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  /* The honeypot: a field no person can see. A bot that fills it gets the
     same 201 a person gets, so it learns nothing — and nothing is kept. */
  if (typeof raw.website === "string" && raw.website.trim() !== "") {
    return NextResponse.json({ id: randomUUID(), route: "B", tier: "standard" }, { status: 201 });
  }

  const parsed = parseDraft(raw);
  if ("error" in parsed) {
    return NextResponse.json({ error: "invalid_field", field: parsed.error }, { status: 422 });
  }

  const { draft } = parsed;

  if (API_URL) return forwardLead(request, draft);

  const decision = decideRoute(draft);
  const now = new Date().toISOString();

  const lead: StoredLead = {
    ...draft,
    id: randomUUID(),
    receivedAt: now,
    consentAt: now,
    /* Where consent was given: this form, on this page, from this CTA. */
    consentSource: `gifting-requirement-form:${draft.source}`,
    route: decision.route,
    routeRuleId: decision.ruleId,
    tier: leadTier(draft),
    assignedAdvisor: null,
    consultationStatus: decision.route === "A" ? "offered" : "not_offered",
  };

  if (DEMO_MODE) {
    /* Route and tier only — never the name, number, email or note. */
    console.info(`[gifting-lead] demo mode: lead validated, NOT stored (route ${lead.route}, rule ${lead.routeRuleId})`);
    return NextResponse.json({ id: lead.id, route: lead.route, tier: lead.tier }, { status: 201 });
  }

  try {
    await withStore((leads) => ({ leads: [...leads, lead], result: null }));
  } catch (err) {
    /* Logged without the lead — the error, not the person's details. */
    console.error("[gifting-lead] store write failed:", (err as Error).message);
    return NextResponse.json({ error: "store_unavailable" }, { status: 503 });
  }

  /* Only what the browser needs to show the next step. The routing rule
     that fired stays server-side. */
  return NextResponse.json({ id: lead.id, route: lead.route, tier: lead.tier }, { status: 201 });
}

/* ═══════════════ PATCH — RECORD THE NEXT STEP ═══════════════ */

const ACTION_STATUS = {
  consultation_start: "offered",
  callback: "callback_requested",
  whatsapp: "not_offered",
} as const satisfies Record<string, StoredLead["consultationStatus"]>;

export async function PATCH(request: Request) {
  const raw = await readJson(request);
  const id = raw ? str(raw.id, 40) : "";
  const action = raw ? str(raw.action, 30) : "";

  if (!id || !(action in ACTION_STATUS)) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  if (API_URL) return forwardNextStep(request, id, action);

  /* Nothing was stored, so there is nothing to annotate. */
  if (DEMO_MODE) return NextResponse.json({ ok: true, demo: true });

  try {
    const found = await withStore((leads) => {
      const i = leads.findIndex((l) => l.id === id);
      if (i === -1) return { leads, result: false };

      const next = [...leads];
      next[i] = {
        ...next[i],
        consultationStatus: ACTION_STATUS[action as keyof typeof ACTION_STATUS],
      };
      return { leads: next, result: true };
    });

    return found
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "not_found" }, { status: 404 });
  } catch (err) {
    console.error("[gifting-lead] store update failed:", (err as Error).message);
    return NextResponse.json({ error: "store_unavailable" }, { status: 503 });
  }
}
