"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { CalendarClock, Gift, KanbanSquare, List, RotateCw, UserRound } from "lucide-react";

import {
  Card,
  EmptyState,
  ErrorNote,
  inputClass,
  LoadingRows,
  PageHeader,
  Pagination,
  TableScroll,
  Toolbar,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminApi, ApiError, type AdminGiftingLeadSummary, type Paged } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

import {
  ConsultationBadge,
  ErasedBadge,
  GiftBoxLabel,
  LeadStatusBadge,
  RouteBadge,
} from "./lead-badges";
import { formatIst, label, LEAD_STATUSES, QUANTITY_LABELS } from "./lead-labels";
import { LeadsOverview, PipelineBoard } from "./pipeline-board";

/** How long typing has to pause before the search goes out. */
const SEARCH_DELAY_MS = 350;

const STATUS_VALUES = new Set<string>(LEAD_STATUSES.map((s) => s.value));

export function GiftingLeadsList() {
  // useSearchParams needs Suspense, or the whole page is pinned to
  // request time
  return (
    <Suspense
      fallback={
        <Card>
          <LoadingRows />
        </Card>
      }
    >
      <LeadsInbox />
    </Suspense>
  );
}

function LeadsInbox() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [data, setData] = useState<Paged<AdminGiftingLeadSummary> | null>(null);
  const [error, setError] = useState<string | null>(null);

  /* Filters start from the address bar. Opening a lead and coming back — the
     phone's back gesture, most often — should land on the same filtered page,
     not on "all leads, page one". Anything unrecognised is dropped, because
     the API answers an unknown status with a 400. */
  const initialStatus = searchParams.get("status") ?? "";
  const initialRoute = searchParams.get("route") ?? "";

  // `search` is what gets typed; `query` is what was sent. A pause in typing
  // (or Enter) commits one to the other, so the API is not called per keystroke.
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [status, setStatus] = useState(STATUS_VALUES.has(initialStatus) ? initialStatus : "");
  const [route, setRoute] = useState(initialRoute === "A" || initialRoute === "B" ? initialRoute : "");
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get("page")) || 1));
  const [reloadKey, setReloadKey] = useState(0);

  /* Board (the pipeline) or List (the table). The view lives in the address
     bar like the filters do, so a refresh or a shared link keeps it. */
  const [view, setView] = useState<"board" | "list">(
    searchParams.get("view") === "list" ? "list" : "board",
  );
  /** Every lead, for the board: it shows the whole pipeline, not a page of it. */
  const [all, setAll] = useState<AdminGiftingLeadSummary[] | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [boardSearch, setBoardSearch] = useState("");

  /* Which request the rows on screen answer. While it differs from the
     current one, the old rows stay visible but dimmed — the table does not
     collapse to a skeleton every time a filter is tapped. */
  const requestKey = JSON.stringify([status, route, query, page, reloadKey]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const stale = data !== null && loadedKey !== requestKey;

  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    // Keep the address bar in step with the filters — see the note above
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (route) params.set("route", route);
    if (query) params.set("q", query);
    if (page > 1) params.set("page", String(page));
    if (view === "list") params.set("view", "list");
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);

    // The board loads its own data; the table's page is only fetched for the table
    if (view !== "list") return;

    adminApi
      .giftingLeads({
        status: status || undefined,
        route: route || undefined,
        q: query || undefined,
        page,
      })
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setLoadedKey(requestKey);
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof ApiError ? e.message : "Could not load gifting leads.");
      });

    return () => {
      cancelled = true;
    };
  }, [pathname, status, route, query, page, reloadKey, requestKey, view]);

  /* The board: every lead, page after page (50 at a time, up to 400). */
  useEffect(() => {
    if (view !== "board") return;
    let cancelled = false;

    (async () => {
      try {
        const first = await adminApi.giftingLeads({ page: 1 });
        let items = first.items;
        for (let p = 2; p <= Math.min(first.totalPages, 8); p++) {
          const next = await adminApi.giftingLeads({ page: p });
          items = items.concat(next.items);
        }
        if (!cancelled) {
          setAll(items);
          setBoardError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setBoardError(e instanceof ApiError ? e.message : "Could not load the pipeline.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [view, reloadKey]);

  /* A card moves on the board at once; the server hears about it behind it.
     If the server refuses, the card goes back and the reason is shown. */
  async function moveLead(lead: AdminGiftingLeadSummary, status: string) {
    const previous = lead.status;
    setMoveError(null);
    setAll((cur) =>
      cur ? cur.map((l) => (l.giftingLeadId === lead.giftingLeadId ? { ...l, status } : l)) : cur,
    );

    try {
      await adminApi.setGiftingLeadStatus(lead.giftingLeadId, status);
    } catch (e) {
      setAll((cur) =>
        cur
          ? cur.map((l) => (l.giftingLeadId === lead.giftingLeadId ? { ...l, status: previous } : l))
          : cur,
      );
      setMoveError(
        e instanceof ApiError ? e.message : `Could not move ${lead.company} — it is back where it was.`,
      );
    }
  }

  function commitSearch(value: string) {
    if (debounce.current) clearTimeout(debounce.current);
    setQuery(value.trim());
    setPage(1);
  }

  const filtered = Boolean(status || route || query);
  const rows = data?.items ?? [];

  const needle = boardSearch.trim().toLowerCase();
  const boardLeads =
    all && needle
      ? all.filter((l) =>
          [l.company, l.name, l.city, l.phone, l.leadNumber, l.reference]
            .join(" ")
            .toLowerCase()
            .includes(needle),
        )
      : all;

  return (
    <>
      <PageHeader
        title="Gifting leads"
        subtitle={
          view === "board"
            ? all
              ? `${all.length} ${all.length === 1 ? "lead" : "leads"} in the pipeline`
              : undefined
            : data
              ? `${data.totalCount} ${data.totalCount === 1 ? "lead" : "leads"}${filtered ? " match" : ""}`
              : undefined
        }
        action={
          <div
            role="group"
            aria-label="View"
            className="inline-flex rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] p-0.5"
          >
            {(
              [
                { value: "board", label: "Board", Icon: KanbanSquare },
                { value: "list", label: "List", Icon: List },
              ] as const
            ).map(({ value, label: text, Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={cn(
                  "flex min-h-9 items-center gap-1.5 rounded-[5px] px-3 text-[length:var(--ad-fs-md)] transition-colors duration-150",
                  view === value
                    ? "bg-brand-light font-medium text-ink"
                    : "text-[var(--ad-ink-muted)] hover:text-ink",
                )}
              >
                <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
                {text}
              </button>
            ))}
          </div>
        }
      />

      {view === "board" ? (
        <>
          <ErrorNote message={moveError ?? boardError} />

          {boardLeads === null ? (
            boardError ? (
              <Card>
                <div className="flex flex-col items-center px-5 py-12 text-center">
                  <p className="ad-meta max-w-sm">The pipeline could not be loaded.</p>
                  <Button
                    variant="brand"
                    size="brand"
                    className="mt-4 gap-2"
                    onClick={() => setReloadKey((k) => k + 1)}
                  >
                    <RotateCw size={15} strokeWidth={1.75} aria-hidden="true" />
                    Try again
                  </Button>
                </div>
              </Card>
            ) : (
              <Card>
                <LoadingRows />
              </Card>
            )
          ) : (
            <>
              <LeadsOverview leads={all ?? []} />

              <div className="mb-4">
                <input
                  type="search"
                  value={boardSearch}
                  onChange={(e) => setBoardSearch(e.target.value)}
                  placeholder="Find a lead — name, company, phone or DG-0009"
                  aria-label="Search the pipeline"
                  className={`${inputClass} w-full sm:max-w-md`}
                />
              </div>

              {all && all.length === 0 ? (
                <Card>
                  <EmptyState
                    message="No gifting leads yet."
                    hint="Requirements sent from the corporate gifting page land here."
                  />
                </Card>
              ) : (
                <PipelineBoard leads={boardLeads} onMove={moveLead} />
              )}
            </>
          )}
        </>
      ) : (
        <>
      <ErrorNote message={error} />

      {/* ─── Status ─────────────────────────────────────────────
          Tabs rather than a dropdown: "New" is the one the owner checks
          several times a day, and on a phone it should be one tap, not
          open-scroll-pick. The row scrolls sideways on its own when it
          does not fit — the page never does. */}
      <div
        role="group"
        aria-label="Filter by status"
        className="-mx-1 mb-3 flex gap-1 overflow-x-auto px-1 pb-1"
      >
        {[{ value: "", label: "All" }, ...LEAD_STATUSES].map((s) => {
          const active = status === s.value;
          return (
            <button
              key={s.value || "all"}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setStatus(s.value);
                setPage(1);
              }}
              className={cn(
                /* min-h-11 = a 44px touch target on phones */
                "flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-[var(--ad-radius-sm)] px-3 text-[length:var(--ad-fs-md)] transition-colors duration-150 md:min-h-9",
                active
                  ? "bg-brand-light font-medium text-ink"
                  : "text-[var(--ad-ink-muted)] hover:bg-[var(--ad-hover)] hover:text-ink",
              )}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      <Toolbar
        onSubmit={(e) => {
          e.preventDefault();
          commitSearch(search);
        }}
      >
        <input
          type="search"
          value={search}
          onChange={(e) => {
            const value = e.target.value;
            setSearch(value);
            if (debounce.current) clearTimeout(debounce.current);
            debounce.current = setTimeout(() => commitSearch(value), SEARCH_DELAY_MS);
          }}
          placeholder="Name, company, phone, DG-0009 or ref"
          title="Searches name, company, phone, email, city, lead number and the buyer's reference"
          aria-label="Search gifting leads"
          enterKeyHint="search"
          className={`${inputClass} min-w-0 flex-1 sm:max-w-md`}
        />
        <select
          value={route}
          onChange={(e) => {
            setRoute(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by route"
          className={`${inputClass} w-full sm:w-auto`}
        >
          <option value="">All routes</option>
          <option value="A">Route A · Strategic</option>
          <option value="B">Route B · Standard</option>
        </select>
      </Toolbar>

      <Card className={cn("transition-opacity duration-150", stale && "opacity-60")}>
        {data === null ? (
          error ? (
            <div className="flex flex-col items-center px-5 py-12 text-center">
              <p className="ad-meta max-w-sm">
                The leads could not be loaded. If the API was restarting, it is usually back within a minute.
              </p>
              <Button
                variant="brand"
                size="brand"
                className="mt-4 gap-2"
                onClick={() => setReloadKey((k) => k + 1)}
              >
                <RotateCw size={15} strokeWidth={1.75} aria-hidden="true" />
                Try again
              </Button>
            </div>
          ) : (
            <LoadingRows />
          )
        ) : rows.length === 0 ? (
          filtered ? (
            <EmptyState
              message="No leads match."
              hint="Pick another status or route, or search for something else."
            />
          ) : (
            <EmptyState
              message="No gifting leads yet."
              hint="Requirements sent from the corporate gifting page land here."
            />
          )
        ) : (
          <>
            {/* ─── Phone: one card per lead ───────────────────── */}
            <ul className="divide-y divide-[var(--ad-line)] md:hidden" aria-busy={stale}>
              {rows.map((lead) => (
                <li key={lead.giftingLeadId}>
                  <LeadCard lead={lead} />
                </li>
              ))}
            </ul>

            {/* ─── Desktop: the table ─────────────────────────── */}
            <div className="hidden md:block" aria-busy={stale}>
              {/* Seven columns, sized to fit the 1440px screen the owner uses
                  without scrolling sideways — the gift box took the room the
                  separate route and assigned columns used to have. */}
              <TableScroll minWidth={980}>
                <thead>
                  <tr>
                    <th>Lead</th>
                    <th>Company</th>
                    <th>Gift box</th>
                    <th className="ad-right">Gifts</th>
                    <th>Route &amp; consultation</th>
                    <th>Status</th>
                    <th>Received</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((lead) => (
                    <LeadRow key={lead.giftingLeadId} lead={lead} />
                  ))}
                </tbody>
              </TableScroll>
            </div>
          </>
        )}
      </Card>

      {data && (
        <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
      )}
        </>
      )}
    </>
  );
}

/**
 * One lead in the table.
 *
 * The lead number and the company both open the lead — the number is what the
 * team says aloud, the company is what the eye actually scans for.
 *
 * The gift box has a column of its own: a buyer planning three boxes sends
 * three rows that differ only there, so it has to be readable without opening
 * each one. The room for it comes from stacking what belongs together — city
 * under the buyer's name, the consultation under its route, the assignee under
 * the status.
 */
function LeadRow({ lead }: { lead: AdminGiftingLeadSummary }) {
  const href = `/admin/gifting-leads/${lead.giftingLeadId}`;
  const erased = Boolean(lead.erasedAt);

  return (
    <tr className={cn(erased && "text-[var(--ad-ink-muted)]")}>
      <td>
        <Link href={href} className="whitespace-nowrap font-medium underline-offset-4 hover:underline">
          {lead.leadNumber}
        </Link>
        {lead.reference && (
          <span className="ad-meta block whitespace-nowrap text-[length:var(--ad-fs-sm)] tracking-wide">
            Ref {lead.reference}
          </span>
        )}
      </td>
      <td>
        {erased ? (
          <ErasedBadge />
        ) : (
          /* A max-width on the <td> itself is ignored by table layout; on a
             wrapper it holds, so a long company truncates instead of pushing
             the Received column off the screen. */
          <div className="max-w-[14rem]">
            <Link href={href} className="block truncate underline-offset-4 hover:underline">
              {lead.company}
            </Link>
            <span className="ad-meta block text-[length:var(--ad-fs-sm)]">
              {lead.name}
              {lead.city && ` · ${lead.city}`}
            </span>
          </div>
        )}
      </td>
      <td>
        <div className="min-w-[8.5rem] max-w-[12rem]">
          <GiftBoxLabel giftType={lead.giftType} layout="stacked" />
        </div>
      </td>
      <td className="ad-right whitespace-nowrap">{label(QUANTITY_LABELS, lead.quantity)}</td>
      <td>
        <span className="flex flex-col items-start gap-1.5">
          <RouteBadge route={lead.route} tier={lead.tier} />
          <Consultation lead={lead} />
        </span>
      </td>
      <td>
        <span className="flex flex-col items-start gap-1">
          <LeadStatusBadge status={lead.status} />
          {lead.assignedTo && (
            <span
              title="Assigned to"
              className="ad-meta flex max-w-[9rem] items-center gap-1 text-[length:var(--ad-fs-sm)]"
            >
              <UserRound size={12} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
              <span className="sr-only">Assigned to </span>
              <span className="truncate">{lead.assignedTo}</span>
            </span>
          )}
        </span>
      </td>
      <td className="ad-meta whitespace-nowrap">{formatIst(lead.receivedAt)}</td>
    </tr>
  );
}

/**
 * One lead on a phone.
 *
 * The whole card is the link — a 390px screen has no room for a small target
 * inside a big one. Company leads, because that is what the owner scans for;
 * the status sits opposite it, because that is what decides whether to open it.
 */
function LeadCard({ lead }: { lead: AdminGiftingLeadSummary }) {
  const erased = Boolean(lead.erasedAt);

  return (
    <Link
      href={`/admin/gifting-leads/${lead.giftingLeadId}`}
      className="block px-4 py-3.5 transition-colors duration-150 active:bg-[var(--ad-hover)]"
    >
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span
            className={cn(
              "block truncate text-[length:var(--ad-fs-base)] font-medium",
              erased && "text-[var(--ad-ink-muted)]",
            )}
          >
            {erased ? "Personal data erased" : lead.company}
          </span>
          {!erased && (
            <span className="ad-meta block truncate">
              {lead.name}
              {lead.city && ` · ${lead.city}`}
            </span>
          )}
        </span>
        <span className="shrink-0 pt-0.5">
          <LeadStatusBadge status={lead.status} />
        </span>
      </span>

      {/* The gift box wraps rather than truncates — on a phone the honeys are
          the part that tells one of a buyer's boxes from the next. */}
      <span className="mt-2 flex items-start gap-1.5 text-[length:var(--ad-fs-md)]">
        <Gift
          size={14}
          strokeWidth={1.75}
          aria-hidden="true"
          className="mt-[3px] shrink-0 text-[var(--ad-ink-faint)]"
        />
        {lead.giftType ? (
          <GiftBoxLabel giftType={lead.giftType} className="min-w-0 font-medium" />
        ) : (
          <span className="ad-faint">Gift box not asked</span>
        )}
      </span>

      <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <RouteBadge route={lead.route} tier={lead.tier} />
        <span className="text-[length:var(--ad-fs-sm)]">
          {label(QUANTITY_LABELS, lead.quantity)}
          {lead.quantity !== "undecided" && " gifts"}
        </span>
      </span>

      <span className="mt-2 block">
        <Consultation lead={lead} />
      </span>

      <span className="ad-meta mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[length:var(--ad-fs-sm)]">
        <span className="tabular-nums">
          {lead.leadNumber}
          {lead.reference && ` · Ref ${lead.reference}`}
        </span>
        <span className="whitespace-nowrap tabular-nums">{formatIst(lead.receivedAt)}</span>
      </span>

      {lead.assignedTo && (
        <span className="ad-meta block truncate text-[length:var(--ad-fs-sm)]">
          Assigned to <span className="text-[var(--ad-ink)]">{lead.assignedTo}</span>
        </span>
      )}
    </Link>
  );
}

/**
 * The consultation state, and — once one is booked — when it is. A booked
 * meeting's time is the single most useful fact on the row, so it is never
 * hidden behind the lead page.
 */
function Consultation({ lead }: { lead: AdminGiftingLeadSummary }) {
  if (lead.consultationStatus === "not_offered") {
    return <span className="ad-faint text-[length:var(--ad-fs-sm)]">Not offered</span>;
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <ConsultationBadge status={lead.consultationStatus} />
      {lead.consultationStatus === "booked" && lead.meetingStartsAt && (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-[length:var(--ad-fs-sm)] tabular-nums">
          <CalendarClock size={13} strokeWidth={1.75} aria-hidden="true" />
          {formatIst(lead.meetingStartsAt, { weekday: true })}
        </span>
      )}
    </span>
  );
}
