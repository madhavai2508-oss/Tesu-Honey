"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarClock,
  Gift,
  Mail,
  MessageCircle,
  Phone,
  RotateCw,
  Video,
} from "lucide-react";

import {
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  ErrorNote,
  Field,
  inputClass,
  LoadingRows,
  PageHeader,
  SuccessNote,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import {
  adminApi,
  adminAuth,
  ApiError,
  type AdminGiftingLeadDetail,
  type GiftingLeadEvent,
  type GiftingLeadSibling,
} from "@/lib/admin-api";
import { cn } from "@/lib/utils";

import {
  ConsultationBadge,
  ErasedBadge,
  GiftBoxLabel,
  LeadStatusBadge,
  RouteBadge,
} from "../lead-badges";
import {
  actorLabel,
  BUDGET_LABELS,
  campaignEntries,
  consentSourceLabel,
  describeEvent,
  ERASED,
  formatDeliveryDate,
  formatIst,
  formatIstTime,
  formatPhone,
  giftBox,
  label,
  labelList,
  LEAD_STATUSES,
  QUANTITY_LABELS,
  RECIPIENT_LABELS,
  REQUIREMENT_LABELS,
  ROUTE_RULE_LABELS,
  SOURCE_LABELS,
  STATUS_LABELS,
  telHref,
  whatsappHref,
} from "../lead-labels";

/** The API's cap on the team's notes. */
const NOTES_MAX = 2000;

/** One action's outcome, shown right under the control that caused it. */
type Feedback = { tone: "success" | "error"; message: string } | null;

export function GiftingLeadDetail() {
  const params = useParams<{ id: string }>();
  const leadId = Number(params.id);

  // A mistyped URL is answered like an unknown lead, not as an API failure
  const validId = Number.isInteger(leadId) && leadId > 0;

  const [lead, setLead] = useState<AdminGiftingLeadDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFoundOnApi, setNotFoundOnApi] = useState(false);
  const missing = !validId || notFoundOnApi;

  // Bumped after every change — the effect below reloads the lead, timeline included
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!validId) return;

    let cancelled = false;

    adminApi
      .giftingLead(leadId)
      .then((l) => {
        if (cancelled) return;
        setLead(l);
        setError(null);
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) {
          setNotFoundOnApi(true);
          return;
        }
        setError(e instanceof ApiError ? e.message : "Could not load the lead.");
      });

    return () => {
      cancelled = true;
    };
  }, [validId, leadId, reloadKey]);

  const reload = () => setReloadKey((k) => k + 1);

  const back = (
    <Link
      href="/admin/gifting-leads"
      className="inline-flex h-9 items-center gap-1.5 rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] px-3 text-[length:var(--ad-fs-md)] transition-colors duration-150 hover:bg-[var(--ad-hover)]"
    >
      <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
      Back to leads
    </Link>
  );

  if (missing) {
    return (
      <>
        <PageHeader title="Lead not found" action={back} />
        <Card>
          <EmptyState
            message="There is no gifting lead with this number."
            hint="It may have been typed wrong. Search the inbox by lead number or the buyer's reference."
          />
        </Card>
      </>
    );
  }

  if (!lead) {
    return (
      <>
        <PageHeader title="Gifting lead" action={back} />
        <ErrorNote message={error} />
        {error ? (
          <Button variant="brand" size="brand" className="gap-2" onClick={reload}>
            <RotateCw size={15} strokeWidth={1.75} aria-hidden="true" />
            Try again
          </Button>
        ) : (
          <Card>
            <LoadingRows rows={4} />
          </Card>
        )}
      </>
    );
  }

  const erased = Boolean(lead.erasedAt);

  return (
    <>
      <PageHeader
        title={lead.leadNumber}
        subtitle={`Received ${formatIst(lead.receivedAt, { year: true })}${lead.reference ? ` · Ref ${lead.reference}` : ""}`}
        action={back}
      />

      {/* A failed reload after a change — the data on screen is the previous copy */}
      <ErrorNote message={error} />

      {/* ---- Where the lead stands, at a glance ---- */}
      <Card className="mb-5 px-5 py-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <span className="flex items-center gap-2">
            <span className="ad-label">Status</span>
            <LeadStatusBadge status={lead.status} />
          </span>
          <RouteBadge route={lead.route} tier={lead.tier} />
          {lead.consultationStatus !== "not_offered" && (
            <ConsultationBadge status={lead.consultationStatus} />
          )}
          {erased && <ErasedBadge />}
          <span className="ad-meta sm:ml-auto">
            {lead.assignedTo ? (
              <>
                Assigned to <span className="font-medium text-[var(--ad-ink)]">{lead.assignedTo}</span>
              </>
            ) : (
              "Not assigned yet"
            )}
          </span>
        </div>
      </Card>

      {/*
         Two columns on a wide screen; one on a phone, in the order the owner
         works a lead there: who is it, what do they want, then update it —
         before the routing and campaign detail that is only sometimes needed.

         `contents` dissolves each column wrapper below `lg`, so every card
         becomes a direct child of the single flex column and `order-*` can
         interleave the two. From `lg` up the wrappers are real columns again
         and the cards keep their relative order within each.
      */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-3 lg:items-start">
        <div className="contents lg:col-span-2 lg:flex lg:flex-col lg:gap-5">
          <ContactCard lead={lead} className="order-1" />
          <RequirementCard lead={lead} className="order-2" />
          <OtherRequestsCard requests={lead.otherRequests ?? []} className="order-3" />
          <RoutingCard lead={lead} className="order-5" />
          <SourceCard lead={lead} className="order-6" />
        </div>

        <div className="contents lg:flex lg:flex-col lg:gap-5">
          <FollowUpCard lead={lead} onChanged={reload} className="order-4" />
          <TimelineCard entries={lead.timeline ?? []} className="order-7" />
          <EraseCard lead={lead} onChanged={reload} className="order-8" />
        </div>
      </div>
    </>
  );
}

function Row({
  label: rowLabel,
  value,
  className,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", className)}>
      <dt className="ad-meta shrink-0">{rowLabel}</dt>
      <dd className="min-w-0 text-right">{value}</dd>
    </div>
  );
}

/** A result line under a form — the same note as the page-level ones, without their gap. */
function InlineFeedback({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;

  return (
    <div className="mt-3 [&>div]:mb-0">
      {feedback.tone === "success" ? (
        <SuccessNote message={feedback.message} />
      ) : (
        <ErrorNote message={feedback.message} />
      )}
    </div>
  );
}

function errorMessage(e: unknown, fallback: string) {
  return e instanceof ApiError ? e.message : fallback;
}

/* ═══════════════════════════════════════════════════════════
   CONTACT
   ═══════════════════════════════════════════════════════════ */

/**
 * Who sent it, and the three ways to reach them.
 *
 * The buttons are the point of this card on a phone: one tap dials, opens the
 * WhatsApp chat or starts an email, with the +91 already in place. Each is a
 * 44px target and they share a row so the thumb does not have to hunt.
 */
function ContactCard({ lead, className }: { lead: AdminGiftingLeadDetail; className?: string }) {
  const erased = Boolean(lead.erasedAt) || lead.phone === ERASED;

  const action =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--ad-radius-sm)] border px-3 text-[length:var(--ad-fs-md)] font-medium transition-colors duration-150";
  const outline = `${action} border-[var(--ad-line-strong)] bg-[var(--ad-surface)] hover:bg-[var(--ad-hover)]`;

  return (
    <Card className={className}>
      <CardHeader title="Contact" />
      <div className="px-5 py-4">
        {erased ? (
          <p className="ad-meta">
            The buyer&apos;s name, company and contact details were erased
            {lead.erasedAt ? ` on ${formatIst(lead.erasedAt, { year: true })}` : ""}. Only the
            answers that identify no one are kept below.
          </p>
        ) : (
          <>
            <p className="ad-h2">{lead.company}</p>
            <p className="mt-0.5">
              {lead.name}
              {lead.city && <span className="ad-meta"> · {lead.city}</span>}
            </p>

            <dl className="mt-4 space-y-2 text-[length:var(--ad-fs-md)]">
              <Row
                label="Phone"
                value={
                  <a href={telHref(lead.phone)} className="tabular-nums underline-offset-4 hover:underline">
                    {formatPhone(lead.phone)}
                  </a>
                }
              />
              <Row
                label="Email"
                value={
                  lead.email ? (
                    <a
                      href={`mailto:${lead.email}`}
                      className="break-all underline-offset-4 hover:underline"
                    >
                      {lead.email}
                    </a>
                  ) : (
                    <span className="ad-faint">Not given</span>
                  )
                }
              />
            </dl>

            {/* Equal thirds on a phone, where they are thumb targets; natural
                width from `sm` up, where a half-screen button looks like a banner */}
            <div
              className={cn(
                "mt-4 grid gap-2 sm:flex sm:flex-wrap [&>a]:sm:px-4",
                lead.email ? "grid-cols-3" : "grid-cols-2",
              )}
            >
              <a
                href={telHref(lead.phone)}
                className={`${action} border-transparent bg-brand text-[var(--ad-surface)] hover:opacity-90`}
              >
                <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
                Call
              </a>
              <a href={whatsappHref(lead.phone)} target="_blank" rel="noreferrer" className={outline}>
                <MessageCircle size={16} strokeWidth={1.75} aria-hidden="true" />
                WhatsApp
              </a>
              {lead.email && (
                <a href={`mailto:${lead.email}`} className={outline}>
                  <Mail size={16} strokeWidth={1.75} aria-hidden="true" />
                  Email
                </a>
              )}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════
   REQUIREMENT
   ═══════════════════════════════════════════════════════════ */

/** What they asked for, in the words the form showed them. */
function RequirementCard({ lead, className }: { lead: AdminGiftingLeadDetail; className?: string }) {
  const recipients = labelList(RECIPIENT_LABELS, lead.recipients);
  const requirements = labelList(REQUIREMENT_LABELS, lead.requirements);
  const noteErased = lead.note === ERASED;
  const box = giftBox(lead.giftType);

  return (
    <Card className={className}>
      <CardHeader title="Requirement" />
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 px-5 py-4 sm:grid-cols-3">
        {/* The gift box leads: it is what this request is FOR, and a buyer's
            other requests differ from it in little else. */}
        <div className="border-b border-[var(--ad-line)] pb-4 sm:col-span-3">
          <dt className="ad-label">Gift box</dt>
          <dd className="mt-1.5 flex items-start gap-2">
            <Gift
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-[var(--ad-ink-faint)]"
            />
            {box ? (
              <span className="min-w-0">
                <span className="ad-h2 block">{box.size}</span>
                {box.honeys && <span className="mt-0.5 block">{box.honeys}</span>}
              </span>
            ) : (
              <span className="ad-faint">Not asked — this request came in before the form asked for one.</span>
            )}
          </dd>
        </div>

        <div>
          <dt className="ad-label">Quantity</dt>
          <dd className="mt-1 font-medium">
            {label(QUANTITY_LABELS, lead.quantity)}
            {lead.quantity !== "undecided" && " gifts"}
          </dd>
        </div>
        <div>
          <dt className="ad-label">Budget</dt>
          <dd className="mt-1">{label(BUDGET_LABELS, lead.budget)}</dd>
        </div>
        <div>
          <dt className="ad-label">Delivery by</dt>
          <dd className={cn("mt-1", !lead.deliveryDate && "ad-faint")}>
            {formatDeliveryDate(lead.deliveryDate)}
          </dd>
        </div>

        <div className="sm:col-span-3">
          <dt className="ad-label">For</dt>
          <dd className="mt-1.5">
            <Chips items={recipients} empty="Not given" />
          </dd>
        </div>

        <div className="sm:col-span-3">
          <dt className="ad-label">Requirements</dt>
          <dd className="mt-1.5">
            <Chips items={requirements} empty="None ticked" />
          </dd>
        </div>

        <div className="sm:col-span-3">
          <dt className="ad-label">Their note</dt>
          <dd className="mt-1.5">
            {lead.note && !noteErased ? (
              <p className="whitespace-pre-wrap break-words border-l-2 border-[var(--ad-line-strong)] pl-3 text-[length:var(--ad-fs-md)] leading-relaxed">
                {lead.note}
              </p>
            ) : (
              <span className="ad-faint text-[length:var(--ad-fs-md)]">
                {noteErased ? "Erased" : "No note"}
              </span>
            )}
          </dd>
        </div>
      </dl>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════
   OTHER GIFT BOXES
   ═══════════════════════════════════════════════════════════ */

/**
 * The same buyer's other requests, found by phone number.
 *
 * The form takes one gift box per request, so a buyer planning three boxes
 * arrives as three leads. Seen one at a time they look like three buyers; this
 * card puts them back under the one number, so the call covers all of them.
 * Hidden when the number has sent nothing else.
 */
function OtherRequestsCard({
  requests,
  className,
}: {
  requests: GiftingLeadSibling[];
  className?: string;
}) {
  if (requests.length === 0) return null;

  return (
    <Card className={className}>
      <CardHeader
        title="Other gift boxes from this number"
        description={`${requests.length} more ${requests.length === 1 ? "request" : "requests"} from the same phone, newest first.`}
      />
      <ul className="divide-y divide-[var(--ad-line)]">
        {requests.map((r) => (
          <li key={r.giftingLeadId}>
            {/* The whole row opens the lead — on a phone the number alone is too small a target */}
            <Link
              href={`/admin/gifting-leads/${r.giftingLeadId}`}
              className="group flex items-start justify-between gap-4 px-5 py-3.5 transition-colors duration-150 hover:bg-[var(--ad-hover)] active:bg-[var(--ad-hover)]"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[length:var(--ad-fs-md)] font-medium underline-offset-4 group-hover:underline">
                  {r.leadNumber}
                </span>
                <GiftBoxLabel
                  giftType={r.giftType}
                  className="mt-0.5 block text-[length:var(--ad-fs-md)]"
                />
                <span className="ad-meta block text-[length:var(--ad-fs-sm)]">
                  {label(QUANTITY_LABELS, r.quantity)}
                  {r.quantity !== "undecided" && " gifts"}
                  {" · "}
                  <span className="whitespace-nowrap tabular-nums">
                    {formatIst(r.receivedAt, { year: true })}
                  </span>
                </span>
              </span>

              {/* Only the badge sits opposite — anything wider here squeezes
                  the gift box into a column of single words on a phone */}
              <span className="shrink-0 pt-0.5">
                <LeadStatusBadge status={r.status} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Chips({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) {
    return <span className="ad-faint text-[length:var(--ad-fs-md)]">{empty}</span>;
  }

  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li
          key={item}
          className="rounded-full border border-[var(--ad-line-strong)] px-2.5 py-1 text-[length:var(--ad-fs-sm)] leading-none"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

/* ═══════════════════════════════════════════════════════════
   ROUTE & CONSULTATION
   ═══════════════════════════════════════════════════════════ */

/**
 * Why the lead went where it did, and what came of the consultation.
 *
 * The rule is shown in words because "Route A" alone invites the question
 * "why is a 50-gift enquiry strategic?" — and the answer is usually on this
 * line ("Gifts for key clients, partners or leadership").
 */
function RoutingCard({ lead, className }: { lead: AdminGiftingLeadDetail; className?: string }) {
  const booked = lead.consultationStatus === "booked";

  return (
    <Card className={className}>
      <CardHeader title="Route & consultation" />
      <dl className="space-y-2.5 px-5 py-4 text-[length:var(--ad-fs-md)]">
        <Row label="Route" value={<RouteBadge route={lead.route} tier={lead.tier} />} />
        <Row
          label="Why"
          value={
            <>
              {label(ROUTE_RULE_LABELS, lead.routeRuleId)}
              <span className="ad-meta block text-[length:var(--ad-fs-sm)]">
                {lead.consultationStatus === "slot_limit"
                  ? "This number had already booked two consultations that day, so no calendar was shown — call them."
                  : lead.route === "A"
                    ? "A planning consultation was offered."
                    : "Standard packs — follow up on WhatsApp."}
              </span>
            </>
          }
        />
        <Row label="Consultation" value={<ConsultationBadge status={lead.consultationStatus} />} />

        {lead.meetingStartsAt && (
          <Row
            label="Meeting"
            value={
              <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                <CalendarClock size={14} strokeWidth={1.75} aria-hidden="true" />
                {formatIst(lead.meetingStartsAt, { weekday: true })}
                {lead.meetingEndsAt && ` – ${formatIstTime(lead.meetingEndsAt)}`}
              </span>
            }
          />
        )}

        {booked && !lead.meetingStartsAt && (
          <p className="ad-meta text-[length:var(--ad-fs-sm)]">
            Booked, but the meeting time has not come through yet.
          </p>
        )}

        {lead.bookingUid && (
          <Row
            label="Booking ID"
            value={<span className="ad-meta break-all text-[length:var(--ad-fs-sm)]">{lead.bookingUid}</span>}
          />
        )}
      </dl>

      {lead.meetingUrl && (
        <div className="border-t border-[var(--ad-line)] px-5 py-4">
          <a
            href={lead.meetingUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--ad-radius-sm)] bg-brand px-4 text-[length:var(--ad-fs-md)] font-medium text-[var(--ad-surface)] transition-opacity duration-150 hover:opacity-90"
          >
            <Video size={16} strokeWidth={1.75} aria-hidden="true" />
            Join meeting
          </a>
        </div>
      )}
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════
   SOURCE & CONSENT
   ═══════════════════════════════════════════════════════════ */

/** Where the enquiry came from, and the record that the buyer agreed to be contacted. */
function SourceCard({ lead, className }: { lead: AdminGiftingLeadDetail; className?: string }) {
  const campaign = campaignEntries(lead.campaignJson);

  return (
    <Card className={className}>
      <CardHeader title="Source & consent" />
      <dl className="space-y-2.5 px-5 py-4 text-[length:var(--ad-fs-md)]">
        <Row label="Opened from" value={label(SOURCE_LABELS, lead.source)} />
        <Row
          label="Campaign"
          value={
            campaign.length === 0 ? (
              <span className="ad-faint">No campaign tags</span>
            ) : (
              <span className="flex flex-col items-end gap-0.5">
                {campaign.map(([key, value]) => (
                  <span key={key} className="break-all">
                    <span className="ad-meta">{key.replace(/^utm_/, "")}</span> {value}
                  </span>
                ))}
              </span>
            )
          }
        />
        <Row
          label="Consent given"
          value={<span className="tabular-nums">{formatIst(lead.consentAt, { year: true })}</span>}
          className="border-t border-[var(--ad-line)] pt-2.5"
        />
        <Row label="Consent from" value={consentSourceLabel(lead.consentSource)} />
        <Row
          label="Last updated"
          value={<span className="ad-meta tabular-nums">{formatIst(lead.updatedAt, { year: true })}</span>}
        />
      </dl>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════
   FOLLOW-UP — status, owner, notes
   ═══════════════════════════════════════════════════════════ */

function FollowUpCard({
  lead,
  onChanged,
  className,
}: {
  lead: AdminGiftingLeadDetail;
  onChanged: () => void;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader title="Follow-up" />
      <StatusSection lead={lead} onChanged={onChanged} />
      <AssigneeSection lead={lead} onChanged={onChanged} />
      <NotesSection lead={lead} onChanged={onChanged} />
    </Card>
  );
}

/**
 * Moves the lead along the pipeline.
 *
 * The note is optional but lands in the history beside the move, which is
 * where "why did this go to Lost?" gets answered later. Saving the same status
 * with a note is allowed — that is how a call gets logged without a move.
 */
function StatusSection({ lead, onChanged }: { lead: AdminGiftingLeadDetail; onChanged: () => void }) {
  const [status, setStatus] = useState(lead.status);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const moving = status !== lead.status;
  const canSave = moving || note.trim() !== "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;

    setBusy(true);
    setFeedback(null);

    try {
      await adminApi.setGiftingLeadStatus(lead.giftingLeadId, status, note.trim() || undefined);
      setFeedback({
        tone: "success",
        message: moving ? `Marked ${label(STATUS_LABELS, status)}.` : "Note added to the history.",
      });
      setNote("");
      onChanged();
    } catch (err) {
      setFeedback({ tone: "error", message: errorMessage(err, "Could not update the status.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="px-5 py-4">
      <Field label="Status" htmlFor="lead-status">
        <select
          id="lead-status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={inputClass}
        >
          {LEAD_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
              {s.value === lead.status ? " (current)" : ""}
            </option>
          ))}
        </select>
      </Field>

      <div className="mt-3">
        <Field label="Note" htmlFor="lead-status-note" hint="Optional — kept in the history.">
          <input
            id="lead-status-note"
            value={note}
            maxLength={1000}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Spoke to procurement, proposal by Friday"
            className={inputClass}
          />
        </Field>
      </div>

      <Button type="submit" variant="brand" size="brand" disabled={busy || !canSave} className="mt-3">
        {busy ? "Saving…" : moving ? `Mark ${label(STATUS_LABELS, status)}` : "Add note"}
      </Button>

      <InlineFeedback feedback={feedback} />
    </form>
  );
}

/**
 * Who is handling it. Free text on purpose — the person following up may be a
 * salesperson with no admin login at all.
 */
function AssigneeSection({ lead, onChanged }: { lead: AdminGiftingLeadDetail; onChanged: () => void }) {
  const [draft, setDraft] = useState(lead.assignedTo ?? "");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const me = adminAuth.user?.name || adminAuth.user?.email || "";
  const dirty = draft.trim() !== (lead.assignedTo ?? "");

  async function save(value: string) {
    setBusy(true);
    setFeedback(null);

    try {
      await adminApi.assignGiftingLead(lead.giftingLeadId, value.trim());
      setDraft(value.trim());
      setFeedback({
        tone: "success",
        message: value.trim() ? `Assigned to ${value.trim()}.` : "No longer assigned.",
      });
      onChanged();
    } catch (err) {
      setFeedback({ tone: "error", message: errorMessage(err, "Could not save the assignment.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty) void save(draft);
      }}
      className="border-t border-[var(--ad-line)] px-5 py-4"
    >
      <Field
        label="Assigned to"
        htmlFor="lead-assignee"
        hint="Any name the team will recognise. Empty it to unassign."
      >
        <div className="flex gap-2">
          <input
            id="lead-assignee"
            value={draft}
            maxLength={120}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Nobody yet"
            className={`${inputClass} min-w-0 flex-1`}
          />
          <Button type="submit" variant="brand" size="brand" disabled={busy || !dirty}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </div>
      </Field>

      {me && lead.assignedTo !== me && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void save(me)}
          className="ad-meta mt-2 min-h-9 underline underline-offset-4 hover:text-ink disabled:opacity-40"
        >
          Assign to me ({me})
        </button>
      )}

      <InlineFeedback feedback={feedback} />
    </form>
  );
}

/** The team's own notes. Never shown to the buyer; replaced whole on each save. */
function NotesSection({ lead, onChanged }: { lead: AdminGiftingLeadDetail; onChanged: () => void }) {
  const [draft, setDraft] = useState(lead.internalNotes ?? "");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const dirty = draft !== (lead.internalNotes ?? "");

  async function save() {
    setBusy(true);
    setFeedback(null);

    try {
      await adminApi.saveGiftingLeadNotes(lead.giftingLeadId, draft);
      setFeedback({ tone: "success", message: "Notes saved." });
      onChanged();
    } catch (err) {
      setFeedback({ tone: "error", message: errorMessage(err, "Could not save the notes.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-t border-[var(--ad-line)] px-5 py-4">
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor="lead-notes" className="ad-label block">
          Internal notes
        </label>
        <span
          className={cn(
            "ad-meta text-[length:var(--ad-fs-2xs)] tabular-nums",
            draft.length > NOTES_MAX * 0.9 && "text-amber-900",
          )}
        >
          {draft.length} / {NOTES_MAX}
        </span>
      </div>
      <textarea
        id="lead-notes"
        value={draft}
        maxLength={NOTES_MAX}
        onChange={(e) => setDraft(e.target.value)}
        rows={5}
        placeholder="What was discussed, what was promised, what happens next."
        className={`${inputClass} h-auto py-2 leading-relaxed`}
      />

      {/* The button only appears once something has changed — otherwise every
          lead carries a control with nothing to do. */}
      {dirty && (
        <Button variant="brand" size="brand" disabled={busy} className="mt-3" onClick={save}>
          {busy ? "Saving…" : "Save notes"}
        </Button>
      )}

      <InlineFeedback feedback={feedback} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   HISTORY
   ═══════════════════════════════════════════════════════════ */

/** Every change to the lead, oldest at the top — the same rail as an order's history. */
function TimelineCard({ entries, className }: { entries: GiftingLeadEvent[]; className?: string }) {
  if (entries.length === 0) return null;

  return (
    <Card className={className}>
      <CardHeader title="History" />
      <ol className="flex flex-col px-5 py-4">
        {entries.map((entry, i) => {
          const { title, detail } = describeEvent(entry);

          return (
            <li key={`${entry.eventType}-${entry.createdAt}-${i}`} className="flex gap-3">
              {/* The rail: a dot per event, joined by a line that stops at the last. */}
              <span aria-hidden="true" className="flex flex-col items-center pt-1.5">
                <span className="size-1.5 shrink-0 rounded-full bg-[var(--ad-ink-faint)]" />
                {i < entries.length - 1 && <span className="w-px flex-1 bg-[var(--ad-line-strong)]" />}
              </span>

              <span className={cn("min-w-0", i < entries.length - 1 && "pb-4")}>
                <span className="block text-[length:var(--ad-fs-md)] font-medium">{title}</span>
                {detail && (
                  <span className="block break-words text-[length:var(--ad-fs-sm)]">{detail}</span>
                )}
                <span className="ad-meta block text-[length:var(--ad-fs-sm)]">
                  <span className="whitespace-nowrap tabular-nums">{formatIst(entry.createdAt)}</span> ·{" "}
                  <span className="break-all">{actorLabel(entry.changedBy)}</span>
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════
   ERASE
   ═══════════════════════════════════════════════════════════ */

/**
 * Wipes the buyer's personal details, for a buyer who asks to be forgotten.
 *
 * Owner and Admin only, which is also what the API enforces — Staff never see
 * the card. Typing the lead number is the confirmation, so the erase is about
 * THIS lead rather than whichever tab happened to be open.
 */
function EraseCard({
  lead,
  onChanged,
  className,
}: {
  lead: AdminGiftingLeadDetail;
  onChanged: () => void;
  className?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  if (!adminAuth.can("manage")) return null;

  if (lead.erasedAt) {
    return (
      <Card className={cn("px-5 py-4", className)}>
        <p className="ad-label">Personal data</p>
        <p className="ad-meta mt-1.5">
          Erased on {formatIst(lead.erasedAt, { year: true })}. The answers that identify no one are
          kept for reporting.
        </p>
        <InlineFeedback feedback={feedback} />
      </Card>
    );
  }

  async function erase() {
    setBusy(true);
    setFeedback(null);

    try {
      await adminApi.eraseGiftingLead(lead.giftingLeadId, lead.leadNumber);
      setFeedback({ tone: "success", message: `Personal data on ${lead.leadNumber} erased.` });
      onChanged();
    } catch (err) {
      let message = errorMessage(err, "Could not erase the personal data.");
      if (err instanceof ApiError && err.status === 403) {
        message = "Only an Owner or Admin can erase personal data.";
      } else if (err instanceof ApiError && err.status === 404) {
        message = "The API did not recognise the erase request (HTTP 404). It may not be available on this server yet.";
      }
      setFeedback({ tone: "error", message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className={cn("border-red-200", className)}>
      <CardHeader
        title="Erase personal data"
        description="For a buyer who asks to be forgotten."
      />
      <div className="px-5 py-4">
        <p className="ad-meta">
          Name, company, phone, email, city and their note are replaced with “{ERASED}”. Quantity,
          budget, route, status and history stay. <strong className="font-medium text-[var(--ad-ink)]">This cannot be undone.</strong>
        </p>

        <button
          type="button"
          disabled={busy}
          onClick={() => setConfirming(true)}
          className="mt-3 inline-flex min-h-10 items-center rounded-[var(--ad-radius-sm)] border border-red-200 bg-red-50 px-4 text-[length:var(--ad-fs-md)] font-medium text-red-800 transition-colors duration-150 hover:bg-red-100 disabled:opacity-40"
        >
          {busy ? "Erasing…" : "Erase personal data…"}
        </button>

        <InlineFeedback feedback={feedback} />
      </div>

      <ConfirmDialog
        open={confirming}
        title={`Erase the personal data on ${lead.leadNumber}?`}
        body={`${lead.name} at ${lead.company} will be replaced with “${ERASED}” everywhere in the portal. This cannot be undone.`}
        confirmLabel="Erase for good"
        confirmPhrase={lead.leadNumber}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void erase();
        }}
      />
    </Card>
  );
}
