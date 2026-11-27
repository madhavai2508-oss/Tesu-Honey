"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import {
  Badge,
  Card,
  DateTime,
  EmptyState,
  ErrorNote,
  inputClass,
  LoadingRows,
  Money,
  PageHeader,
  ConfirmDialog,
  Pagination,
  SuccessNote,
  TableScroll,
  Toolbar,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminApi, ApiError, type AdminOrderSummary, type Paged } from "@/lib/admin-api";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  MoreHorizontal,
  Printer,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";

/*
   The filter still works on the one stored status, but the options are grouped
   the way they are read. Ungrouped, the list ran "PendingPayment, Paid,
   Processing, Packed…" and the reader had to work out which words were about
   money and which were about a parcel before choosing one.
*/
const STATUS_GROUPS = [
  { label: "Payment", options: ["PendingPayment", "PaymentFailed", "Paid", "Refunded"] },
  { label: "Fulfilment", options: ["Processing", "Packed", "Shipped", "Delivered"] },
  { label: "Closed", options: ["Cancelled", "Returned"] },
];

/*
   The moves worth doing to a whole batch at once.

   Only the forward steps of fulfilment are here. Cancelling and refunding are
   deliberately left off: they need a reason each, and a reason typed once and
   applied to twenty different customers is not a reason.
*/
const BULK_MOVES = ["Processing", "Packed", "Shipped", "Delivered"];

/** Moves that must not happen without someone saying why. */
const NEEDS_REASON = new Set(["Cancelled", "Refunded"]);

export default function AdminOrdersPage() {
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
      <OrdersList />
    </Suspense>
  );
}

function OrdersList() {
  const searchParams = useSearchParams();

  const [data, setData] = useState<Paged<AdminOrderSummary> | null>(null);
  const [error, setError] = useState<string | null>(null);

  // `search` is what gets typed; `query` is committed on submit. They are
  // kept apart so an API call does not fire on every keystroke.
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [page, setPage] = useState(1);

  /* Newest first is the working default: the order that arrived last is the
     one most likely to need attention. */
  const [sortBy, setSortBy] = useState("placedAt");
  const [sortDesc, setSortDesc] = useState(true);

  /* The move waiting on a confirmation, if any. */
  const [pending, setPending] = useState<{ order: AdminOrderSummary; target: string } | null>(null);

  /* The order waiting on a typed confirmation before it is put back. */
  const [reverting, setReverting] = useState<AdminOrderSummary | null>(null);

  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    adminApi
      .orders({
        search: query || undefined,
        status: status || undefined,
        page,
        sortBy,
        sortDesc,
      })
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof ApiError ? e.message : "Could not load orders.");
      });

    return () => {
      cancelled = true;
    };
  }, [query, status, page, sortBy, sortDesc, reloadKey]);

  /**
   * Clicking a column sorts by it, descending first — for dates and money the
   * big end is almost always the interesting one. Clicking the same column
   * again flips it. Changing the sort returns to page one, because staying on
   * page four of a different ordering shows an arbitrary slice.
   */
  function sortOn(column: string) {
    if (column === sortBy) {
      setSortDesc((d) => !d);
    } else {
      setSortBy(column);
      setSortDesc(true);
    }
    setPage(1);
    setSelected(new Set());
  }

  const rows = data?.items ?? [];
  const sortProps = { sortBy, sortDesc, onSort: sortOn };
  const allSelected = rows.length > 0 && rows.every((o) => selected.has(o.orderId));

  function toggle(orderId: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(orderId)) next.add(orderId);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(rows.map((o) => o.orderId)));
  }

  /**
   * Moves one order, from its own row.
   *
   * Working an order should not require selecting it, opening it, and coming
   * back. Most of what happens to an order is one step forward, and this is
   * where the operator already is.
   */
  function moveOne(order: AdminOrderSummary, target: string) {
    // Anything that cannot be taken back goes through the dialog first.
    if (NEEDS_REASON.has(target)) {
      setPending({ order, target });
      return;
    }

    void applyMove(order, target);
  }

  async function revert(order: AdminOrderSummary, reason: string) {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const result = await adminApi.revertOrderStatus(order.orderId, order.orderNumber, reason);
      setNotice(
        `${order.orderNumber}: fulfilment put back from ${result.fulfilmentFrom} to ${result.fulfilment}.`,
      );
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not revert that order.");
    } finally {
      setBusy(false);
    }
  }

  async function applyMove(order: AdminOrderSummary, target: string, reason?: string) {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      await adminApi.setOrderStatus(order.orderId, target, undefined, reason);
      setNotice(`${order.orderNumber} marked ${target}.`);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not update that order.");
    } finally {
      setBusy(false);
    }
  }

  /**
   * Moves everything ticked.
   *
   * The server checks each order against the transition rules on its own and
   * reports back what could not move, rather than refusing the whole batch — a
   * mixed selection is the normal case, not a mistake.
   */
  async function moveSelected(target: string) {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const result = await adminApi.bulkOrderStatus([...selected], target);

      const moved = `${result.moved.length} order${result.moved.length === 1 ? "" : "s"} marked ${target}`;
      setNotice(
        result.skipped.length === 0
          ? `${moved}.`
          : `${moved}. ${result.skipped.length} left alone: ${result.skipped
              .map((s) => `${s.orderNumber ?? s.orderId} (${s.reason})`)
              .join(", ")}`,
      );

      setSelected(new Set());
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not update those orders.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Orders"
        subtitle={data ? `${data.totalCount} orders` : undefined}
      />
      <ErrorNote message={error} />
      <SuccessNote message={notice} />

      <ConfirmDialog
        open={pending !== null}
        title={
          pending
            ? `${pending.target === "Refunded" ? "Refund" : "Cancel"} ${pending.order.orderNumber}?`
            : ""
        }
        body={
          pending?.target === "Cancelled"
            ? "The reserved stock goes back on the shelf. This cannot be undone."
            : "The order is closed as refunded. This does not move money — issue the refund in Razorpay first. If the order has not shipped yet, its jars go back in stock."
        }
        confirmLabel={pending?.target === "Refunded" ? "Mark refunded" : "Cancel order"}
        reasonLabel="Reason"
        onCancel={() => setPending(null)}
        onConfirm={(reason) => {
          const move = pending;
          setPending(null);
          if (move) applyMove(move.order, move.target, reason);
        }}
      />

      <ConfirmDialog
        open={reverting !== null}
        title={`Put ${reverting?.orderNumber ?? ""} back a step?`}
        body={
          reverting
            ? `Fulfilment goes back from ${reverting.fulfilmentState}. Payment stays ${reverting.paymentState} — this never moves money, and it does not un-send a parcel.`
            : ""
        }
        confirmLabel="Revert fulfilment"
        confirmPhrase={reverting?.orderNumber}
        reasonLabel="Why is this being reverted?"
        onCancel={() => setReverting(null)}
        onConfirm={(reason) => {
          const order = reverting;
          setReverting(null);
          if (order && reason) revert(order, reason);
        }}
      />

      <Toolbar
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(search);
        }}
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Order number, email, phone or name"
          aria-label="Search orders"
          className={`${inputClass} max-w-xs`}
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by status"
          className={`${inputClass} w-auto`}
        >
          <option value="">All orders</option>
          {STATUS_GROUPS.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.options.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <Button type="submit" variant="brand" size="brand">
          Search
        </Button>
      </Toolbar>

      {/* Only present when something is ticked — an always-visible bar of
          disabled buttons is just furniture. */}
      {selected.size > 0 && (
        <div className="ad-card mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <span className="text-[length:var(--ad-fs-md)] font-medium">
            {selected.size} selected
          </span>

          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="ad-meta underline underline-offset-4 hover:text-ink"
          >
            Clear
          </button>

          <span className="ml-auto flex flex-wrap items-center gap-2">
            <span className="ad-label">Mark all</span>
            {BULK_MOVES.map((move) => (
              <button
                key={move}
                type="button"
                disabled={busy}
                onClick={() => moveSelected(move)}
                className="h-9 rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] px-3 text-[length:var(--ad-fs-md)] transition-colors duration-150 hover:bg-[var(--ad-hover)] disabled:opacity-40"
              >
                {move}
              </button>
            ))}
          </span>
        </div>
      )}

      <Card>
        {data === null ? (
          <LoadingRows />
        ) : data.items.length === 0 ? (
          <EmptyState
            message="No orders found."
            hint="Clear the filter, or search for something else."
          />
        ) : (
          <TableScroll minWidth={1080}>
            <thead>
              <tr>
                <th className="w-10">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select every order on this page"
                    className="size-4 accent-[var(--brand)]"
                  />
                </th>
                <SortHeader column="orderNumber" {...sortProps}>Order</SortHeader>
                <SortHeader column="customer" {...sortProps}>Customer</SortHeader>
                <SortHeader column="city" {...sortProps}>City</SortHeader>
                <SortHeader column="placedAt" {...sortProps}>Placed</SortHeader>
                {/* Counts and money to the right — the digits stack on one
                    edge, so totals compare at a glance */}
                <SortHeader column="items" align="right" {...sortProps}>Items</SortHeader>
                <SortHeader column="total" align="right" {...sortProps}>Total</SortHeader>
                <SortHeader column="paidAt" {...sortProps}>Payment</SortHeader>
                <SortHeader column="status" {...sortProps}>Fulfilment</SortHeader>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {data.items.map((o) => (
                <tr key={o.orderId} className={cn(selected.has(o.orderId) && "bg-[var(--ad-hover)]")}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selected.has(o.orderId)}
                      onChange={() => toggle(o.orderId)}
                      aria-label={`Select ${o.orderNumber}`}
                      className="size-4 accent-[var(--brand)]"
                    />
                  </td>
                  <td>
                    <Link
                      href={`/admin/orders/${o.orderId}`}
                      className="whitespace-nowrap font-medium underline-offset-4 hover:underline"
                    >
                      {o.orderNumber}
                    </Link>
                  </td>
                  <td>
                    <span className="block truncate">{o.customerName}</span>
                    <span className="ad-meta block text-[length:var(--ad-fs-sm)]">
                      {o.email}
                    </span>
                  </td>
                  <td className="ad-meta">{o.shipCity}</td>
                  <td className="ad-meta">
                    <DateTime value={o.placedAt} />
                  </td>
                  <td className="ad-right">{o.itemCount}</td>
                  <td className="ad-right font-medium">
                    <Money amount={o.grandTotal} />
                  </td>
                  <td>
                    <Badge tone={paymentTone(o.paymentState)}>{o.paymentState}</Badge>
                  </td>
                  <td>
                    <Badge tone={fulfilmentTone(o.fulfilmentState)}>{o.fulfilmentState}</Badge>
                  </td>
                  <td className="ad-right">
                    <RowActions
                      order={o}
                      busy={busy}
                      onMove={moveOne}
                      onRevert={() => setReverting(o)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableScroll>
        )}
      </Card>

      {data && (
        <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
      )}
    </>
  );
}

/**
 * The actions for one order, in its own row.
 *
 * The first move the server allows is the forward one — Paid leads to
 * Processing, Packed leads to Shipped — so it gets a button of its own. It is
 * the step taken on almost every order, and it should cost one click from the
 * list rather than a page load each way.
 *
 * The rest sit behind the menu. Cancel and refund live there deliberately:
 * they are rare, they are hard to undo, and they should take a moment longer
 * to reach than "this one is packed".
 */
function RowActions({
  order,
  busy,
  onMove,
  onRevert,
}: {
  order: AdminOrderSummary;
  busy: boolean;
  onMove: (order: AdminOrderSummary, target: string) => void;
  onRevert: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [next, ...rest] = order.allowedNextStatuses ?? [];

  const canRevert = order.status !== "Cancelled" && order.status !== "Refunded";

  /* Bill tabhi hai jab paisa aaya ho. Ek bina bhugtaan wale order ka
     "invoice" chhapna matlab aisa kaagaz banana jo tax invoice jaisa
     dikhta hai par hai nahi — aur uska number series se nikal jaata. */
  const hasBill = Boolean(order.paidAt);

  // A finished order still gets the menu, because putting one back is the whole
  // point of a revert.
  if (!next) {
    return (
      <span className="inline-flex items-center justify-end gap-1">
        {hasBill && <PrintBill order={order} />}
        {canRevert ? (
          <RevertOnly busy={busy} onRevert={onRevert} />
        ) : (
          <span className="ad-faint text-[length:var(--ad-fs-sm)]">Closed</span>
        )}
      </span>
    );
  }

  return (
    <span className="relative inline-flex items-center justify-end gap-1">
      {hasBill && <PrintBill order={order} />}
      <button
        type="button"
        disabled={busy}
        onClick={() => onMove(order, next)}
        title={`Mark ${order.orderNumber} ${next}`}
        className="inline-flex h-8 items-center gap-1.5 rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] px-2.5 text-[length:var(--ad-fs-sm)] font-medium transition-colors duration-150 hover:bg-[var(--ad-hover)] disabled:opacity-40"
      >
        <Check size={13} strokeWidth={2} aria-hidden="true" />
        {next}
      </button>

      {rest.length > 0 && (
        <>
          <button
            type="button"
            disabled={busy}
            aria-label={`More moves for ${order.orderNumber}`}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex size-8 items-center justify-center rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] text-[var(--ad-ink-muted)] transition-colors duration-150 hover:bg-[var(--ad-hover)] hover:text-ink disabled:opacity-40"
          >
            <MoreHorizontal size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>

          {open && (
            <>
              {/* Clicking anywhere else closes it, including on another row. */}
              <button
                type="button"
                aria-hidden="true"
                tabIndex={-1}
                onClick={() => setOpen(false)}
                className="fixed inset-0 z-10 cursor-default"
              />
              <span className="ad-card absolute right-0 top-9 z-20 flex min-w-[9rem] flex-col py-1 text-left">
                {rest.map((move) => (
                  <button
                    key={move}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onMove(order, move);
                    }}
                    className="px-3 py-2 text-left text-[length:var(--ad-fs-md)] transition-colors duration-150 hover:bg-[var(--ad-hover)]"
                  >
                    Mark {move}
                  </button>
                ))}

                {canRevert && (
                  <>
                    <span aria-hidden="true" className="my-1 h-px bg-[var(--ad-line)]" />
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onRevert();
                      }}
                      className="flex items-center gap-2 px-3 py-2 text-left text-[length:var(--ad-fs-md)] text-[var(--ad-ink-muted)] transition-colors duration-150 hover:bg-[var(--ad-hover)] hover:text-ink"
                    >
                      <Undo2 size={14} strokeWidth={1.75} aria-hidden="true" />
                      Revert fulfilment
                    </button>
                  </>
                )}
              </span>
            </>
          )}
        </>
      )}
    </span>
  );
}

/**
 * Money that arrived is green, money that failed is red, money still owed is
 * neutral — it is nobody's problem yet.
 */
function paymentTone(state: string): "neutral" | "good" | "warn" | "bad" {
  switch (state) {
    case "Paid":
      return "good";
    case "Failed":
      return "bad";
    case "Refunded":
      return "warn";
    default:
      return "neutral";
  }
}

/**
 * Amber means work is owed. Green means the parcel arrived, or there is nothing
 * left to do. Red is only for an order that ended badly.
 *
 * Kept separate from paymentTone deliberately: a paid order that has not shipped
 * should read as green money and amber goods at the same time, which one shared
 * scale cannot say.
 */
function fulfilmentTone(state: string): "neutral" | "good" | "warn" | "bad" {
  switch (state) {
    case "Delivered":
      return "good";
    case "Unfulfilled":
    case "Processing":
    case "Packed":
    case "Shipped":
      return "warn";
    case "Cancelled":
    case "Returned":
      return "bad";
    default:
      return "neutral";
  }
}

/**
 * A column header that sorts.
 *
 * The arrow is not decoration: it says both which column the table is ordered
 * by and which way. Columns that are not the active one show a faint
 * double-arrow, so it is obvious they can be clicked at all — a sortable table
 * that looks unsortable gets used as if it were.
 *
 * `aria-sort` carries the same information to a screen reader, which otherwise
 * hears a column of buttons with no indication that one of them is in effect.
 */
function SortHeader({
  column,
  children,
  sortBy,
  sortDesc,
  onSort,
  align = "left",
}: {
  column: string;
  children: React.ReactNode;
  sortBy: string;
  sortDesc: boolean;
  onSort: (column: string) => void;
  align?: "left" | "right";
}) {
  const active = sortBy === column;
  const Icon = active ? (sortDesc ? ArrowDown : ArrowUp) : ArrowUpDown;

  return (
    <th
      aria-sort={active ? (sortDesc ? "descending" : "ascending") : "none"}
      className={align === "right" ? "ad-right" : undefined}
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        className={cn(
          "inline-flex items-center gap-1 uppercase tracking-[inherit] transition-colors duration-150 hover:text-ink",
          align === "right" && "flex-row-reverse",
          active && "text-ink",
        )}
      >
        {children}
        <Icon
          size={12}
          strokeWidth={2}
          aria-hidden="true"
          className={active ? undefined : "opacity-35"}
        />
      </button>
    </th>
  );
}

/**
 * The tax invoice, one click from the row.
 *
 * A link rather than a button, and it opens in its own tab: printing a bill is
 * usually one stop in a run of them, and losing the filtered list you were
 * working through to print a single order would be its own small annoyance.
 */
function PrintBill({ order }: { order: AdminOrderSummary }) {
  return (
    <Link
      href={`/admin/orders/${order.orderId}/invoice`}
      target="_blank"
      title={`Print the bill for ${order.orderNumber}`}
      aria-label={`Print the bill for ${order.orderNumber}`}
      className="inline-flex size-8 items-center justify-center rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] text-[var(--ad-ink-muted)] transition-colors duration-150 hover:bg-[var(--ad-hover)] hover:text-ink"
    >
      <Printer size={14} strokeWidth={1.75} aria-hidden="true" />
    </Link>
  );
}

/** An order with nowhere left to go forward can still be put back. */
function RevertOnly({ busy, onRevert }: { busy: boolean; onRevert: () => void }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onRevert}
      className="inline-flex h-8 items-center gap-1.5 rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] px-2.5 text-[length:var(--ad-fs-sm)] text-[var(--ad-ink-muted)] transition-colors duration-150 hover:bg-[var(--ad-hover)] hover:text-ink disabled:opacity-40"
    >
      <Undo2 size={13} strokeWidth={1.75} aria-hidden="true" />
      Revert
    </button>
  );
}
