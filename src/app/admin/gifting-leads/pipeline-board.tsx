"use client";

import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { CalendarClock, Gift, UserRound } from "lucide-react";

import { Card } from "@/components/admin/ui";
import type { AdminGiftingLeadSummary } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

import { AnimatedNumber } from "../../new/components/motion/AnimatedNumber";
import { GiftBoxLabel, RouteBadge } from "./lead-badges";
import {
  formatIst,
  label,
  LEAD_STATUSES,
  leadStatusTone,
  parseUtc,
  QUANTITY_LABELS,
  STATUS_LABELS,
} from "./lead-labels";

if (typeof window !== "undefined") {
  gsap.registerPlugin(Flip);
}

/**
 * ─────────────────────────────────────────────────────────────
 *  THE PIPELINE — gifting leads as a board
 * ─────────────────────────────────────────────────────────────
 *  The inbox answers "what came in". A board answers "where does each
 *  enquiry stand and what should I do next": one column per stage, a card
 *  per lead, and moving a lead is dragging its card to the next column (or
 *  picking the stage from the card's own menu, which is also how it works
 *  on a phone, where there is no dragging).
 *
 *  A move is applied to the board at once and sent to the server behind it;
 *  if the server refuses, the card goes back where it was and the reason is
 *  shown. Cards that change column glide there (GSAP Flip) so the eye can
 *  follow what moved.
 *
 *  Spam is not a stage of the pipeline: it is reachable from the List view's
 *  status tabs, and stays off the board.
 * ─────────────────────────────────────────────────────────────
 */

const STAGES = LEAD_STATUSES.filter((s) => s.value !== "spam");

/** "3 h ago", "2 d ago" — how long a lead has been waiting. */
function timeAgo(value: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - parseUtc(value).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} d ago`;
}

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ═══════════════ OVERVIEW ═══════════════ */

/**
 * Four numbers that say what needs the team today. They are counted from the
 * leads on the board, so they move the moment a card is dragged.
 */
export function LeadsOverview({ leads }: { leads: AdminGiftingLeadSummary[] }) {
  // "Upcoming" is judged against the moment the board was opened
  const [now] = useState(() => Date.now());

  const stats = useMemo(() => {
    const live = leads.filter((l) => l.status !== "spam" && !l.erasedAt);
    const upcoming = live
      .filter(
        (l) =>
          l.consultationStatus === "booked" &&
          l.meetingStartsAt &&
          parseUtc(l.meetingStartsAt).getTime() >= now,
      )
      .sort(
        (a, b) =>
          parseUtc(a.meetingStartsAt!).getTime() - parseUtc(b.meetingStartsAt!).getTime(),
      );

    return {
      fresh: live.filter((l) => l.status === "new").length,
      callbacks: live.filter(
        (l) => l.consultationStatus === "callback_requested" && l.status === "new",
      ).length,
      open: live.filter((l) => ["contacted", "qualified", "proposal_sent"].includes(l.status))
        .length,
      won: live.filter((l) => l.status === "won").length,
      next: upcoming[0],
      booked: upcoming.length,
    };
  }, [leads, now]);

  const items: { label: string; value: number; hint?: string; accent?: boolean }[] = [
    {
      label: "New — to reply",
      value: stats.fresh,
      hint: stats.callbacks ? `${stats.callbacks} asked for a call` : "Nobody has replied yet",
      accent: stats.fresh > 0,
    },
    { label: "In progress", value: stats.open, hint: "Contacted, qualified or proposal sent" },
    {
      label: "Meetings booked",
      value: stats.booked,
      hint: stats.next
        ? `Next: ${stats.next.company} · ${formatIst(stats.next.meetingStartsAt, { weekday: true })}`
        : "No upcoming consultation",
    },
    { label: "Won", value: stats.won },
  ];

  return (
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((s) => (
        <Card
          key={s.label}
          className={cn(
            "px-5 py-4",
            s.accent && "border-[color-mix(in_srgb,var(--brand)_45%,transparent)]",
          )}
        >
          <p className="ad-label">{s.label}</p>
          <p className="ad-num mt-2.5">
            <AnimatedNumber value={s.value} format={(n) => String(n)} />
          </p>
          {s.hint && (
            <p className="ad-meta ad-faint mt-1.5 truncate text-[length:var(--ad-fs-sm)]" title={s.hint}>
              {s.hint}
            </p>
          )}
        </Card>
      ))}
    </div>
  );
}

/* ═══════════════ BOARD ═══════════════ */

export function PipelineBoard({
  leads,
  onMove,
}: {
  leads: AdminGiftingLeadSummary[];
  /** Applies the move to the data; the board reads it back through `leads`. */
  onMove: (lead: AdminGiftingLeadSummary, status: string) => void;
}) {
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<string | null>(null);

  /* The positions of every card just before a move. After the board has
     re-rendered, Flip compares them with where the cards now are and glides
     the ones that changed column. */
  const before = useRef<ReturnType<typeof Flip.getState> | null>(null);

  useLayoutEffect(() => {
    if (before.current && !reducedMotion()) {
      Flip.from(before.current, { duration: 0.5, ease: "power3.inOut", nested: true });
    }
    before.current = null;
  }, [leads]);

  const byStage = useMemo(() => {
    const map = new Map<string, AdminGiftingLeadSummary[]>(STAGES.map((s) => [s.value, []]));
    for (const lead of leads) map.get(lead.status)?.push(lead);
    return map;
  }, [leads]);

  const move = (lead: AdminGiftingLeadSummary, status: string) => {
    if (lead.status === status) return;
    before.current = Flip.getState("[data-flip-id]");
    onMove(lead, status);
  };

  return (
    <div
      className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-3"
      role="group"
      aria-label="Gifting pipeline"
    >
      {STAGES.map((stage) => {
        const cards = byStage.get(stage.value) ?? [];
        const tone = leadStatusTone(stage.value);
        const isOver = over === stage.value && dragging !== null;

        return (
          <section
            key={stage.value}
            aria-label={`${stage.label}, ${cards.length}`}
            onDragOver={(e) => {
              if (dragging === null) return;
              e.preventDefault();
              setOver(stage.value);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              const lead = leads.find((l) => l.giftingLeadId === dragging);
              setOver(null);
              setDragging(null);
              if (lead) move(lead, stage.value);
            }}
            className={cn(
              "flex w-[17.5rem] shrink-0 snap-start flex-col rounded-[var(--ad-radius)] border bg-[color-mix(in_srgb,var(--ad-ink)_3%,var(--ad-surface))] transition-colors duration-150",
              isOver
                ? "border-[var(--brand)] bg-[color-mix(in_srgb,var(--brand)_10%,var(--ad-surface))]"
                : "border-[var(--ad-line)]",
            )}
          >
            <header className="flex items-center justify-between gap-2 px-3.5 pb-2 pt-3">
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={cn(
                    "size-2 rounded-full",
                    tone === "warn" && "bg-amber-500",
                    tone === "good" && "bg-green-600",
                    tone === "bad" && "bg-red-600",
                    tone === "neutral" && "bg-[var(--ad-ink-faint)]",
                  )}
                />
                <h2 className="text-[length:var(--ad-fs-md)] font-semibold">{stage.label}</h2>
              </span>
              <span className="rounded-full bg-[var(--ad-hover)] px-2 py-0.5 text-[length:var(--ad-fs-2xs)] font-medium tabular-nums text-[var(--ad-ink-muted)]">
                {cards.length}
              </span>
            </header>

            <ul className="flex min-h-24 flex-1 flex-col gap-2 px-2.5 pb-2.5">
              {cards.map((lead) => (
                <BoardCard
                  key={lead.giftingLeadId}
                  lead={lead}
                  isDragging={dragging === lead.giftingLeadId}
                  onDragStart={() => setDragging(lead.giftingLeadId)}
                  onDragEnd={() => {
                    setDragging(null);
                    setOver(null);
                  }}
                  onMove={(status) => move(lead, status)}
                />
              ))}
              {cards.length === 0 && (
                <li className="grid flex-1 place-items-center rounded-[var(--ad-radius-sm)] border border-dashed border-[var(--ad-line-strong)] px-3 py-6 text-center text-[length:var(--ad-fs-sm)] text-[var(--ad-ink-faint)]">
                  {dragging !== null ? "Drop here" : "Nothing here"}
                </li>
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function BoardCard({
  lead,
  isDragging,
  onDragStart,
  onDragEnd,
  onMove,
}: {
  lead: AdminGiftingLeadSummary;
  isDragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onMove: (status: string) => void;
}) {
  const erased = Boolean(lead.erasedAt);
  const strategic = lead.route === "A";
  const waiting = lead.status === "new";

  return (
    <li
      data-flip-id={lead.giftingLeadId}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(lead.giftingLeadId));
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cn(
        "group relative cursor-grab rounded-[var(--ad-radius-sm)] border bg-[var(--ad-surface)] p-3 shadow-[var(--ad-shadow)] transition-[box-shadow,opacity,transform] duration-150 active:cursor-grabbing hover:shadow-[var(--ad-shadow-lifted)]",
        strategic
          ? "border-[color-mix(in_srgb,var(--brand)_40%,transparent)]"
          : "border-[var(--ad-line)]",
        isDragging && "rotate-[1.5deg] opacity-45",
      )}
    >
      <Link
        href={`/admin/gifting-leads/${lead.giftingLeadId}`}
        draggable={false}
        className="block underline-offset-4 hover:underline"
      >
        <span
          className={cn(
            "block truncate text-[length:var(--ad-fs-base)] font-semibold",
            erased && "font-medium text-[var(--ad-ink-muted)]",
          )}
        >
          {erased ? "Personal data erased" : lead.company}
        </span>
      </Link>

      {!erased && (
        <p className="ad-meta mt-0.5 truncate text-[length:var(--ad-fs-sm)]">
          {lead.name}
          {lead.city && ` · ${lead.city}`}
        </p>
      )}

      <p className="mt-2 flex items-start gap-1.5 text-[length:var(--ad-fs-md)]">
        <Gift
          size={13}
          strokeWidth={1.75}
          aria-hidden
          className="mt-[3px] shrink-0 text-[var(--ad-ink-faint)]"
        />
        <span className="min-w-0">
          <GiftBoxLabel giftType={lead.giftType} className="font-medium" />
          <span className="ad-meta block text-[length:var(--ad-fs-sm)]">
            {label(QUANTITY_LABELS, lead.quantity)}
            {lead.quantity !== "undecided" && " gifts"}
          </span>
        </span>
      </p>

      {lead.consultationStatus === "booked" && lead.meetingStartsAt && (
        <p className="mt-2 flex items-center gap-1.5 text-[length:var(--ad-fs-sm)] font-medium tabular-nums text-green-800">
          <CalendarClock size={13} strokeWidth={1.75} aria-hidden />
          {formatIst(lead.meetingStartsAt, { weekday: true })}
        </p>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <RouteBadge route={lead.route} tier={lead.tier} />
        <span
          className={cn(
            "whitespace-nowrap text-[length:var(--ad-fs-sm)] tabular-nums",
            waiting ? "font-semibold text-amber-800" : "text-[var(--ad-ink-faint)]",
          )}
          title={formatIst(lead.receivedAt, { year: true })}
        >
          {timeAgo(lead.receivedAt)}
        </span>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--ad-line)] pt-2">
        {lead.assignedTo ? (
          <span className="ad-meta flex min-w-0 items-center gap-1 text-[length:var(--ad-fs-sm)]">
            <UserRound size={12} strokeWidth={1.75} aria-hidden className="shrink-0" />
            <span className="sr-only">Assigned to </span>
            <span className="truncate">{lead.assignedTo}</span>
          </span>
        ) : (
          <span className="ad-faint text-[length:var(--ad-fs-sm)]">Unassigned</span>
        )}

        {/* Dragging does not exist on a phone, and some people do not drag —
            the card can always be moved from here */}
        <select
          value={lead.status}
          onChange={(e) => onMove(e.target.value)}
          aria-label={`Move ${lead.company} to another stage`}
          className="h-8 max-w-[8.5rem] rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] px-1.5 text-[length:var(--ad-fs-sm)] text-[var(--ad-ink-muted)] outline-none transition-colors duration-150 focus:border-brand"
        >
          {LEAD_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.value === lead.status ? label(STATUS_LABELS, s.value) : `→ ${s.label}`}
            </option>
          ))}
        </select>
      </div>
    </li>
  );
}
