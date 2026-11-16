"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { ArrowLeft, Truck } from "lucide-react";

import {
  Badge,
  Card,
  CardHeader,
  ConfirmDialog,
  DateTime,
  ErrorNote,
  Field,
  inputClass,
  LoadingRows,
  Money,
  PageHeader,
  statusTone,
  SuccessNote,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import {
  adminApi,
  ApiError,
  type OrderPayment,
  type OrderShipment,
  type OrderTimelineEntry,
} from "@/lib/admin-api";

type OrderDetail = {
  orderId: number;
  orderNumber: string;
  status: string;
  allowedNextStatuses: string[];
  customer: { customerName: string; email: string; phone: string };
  shipTo: {
    shipAddressLine: string;
    shipCity: string;
    shipStateCode: string;
    shipPincode: string;
  };
  money: {
    itemsSubtotal: number;
    shippingCharge: number;
    discountAmount: number;
    grandTotal: number;
  };
  gst: {
    placeOfSupplyCode: string;
    isInterState: boolean;
    taxableValue: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    totalTaxAmount: number;
  };
  lines: {
    orderLineId: number;
    productName: string;
    qty: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  placedAt: string;
  paidAt: string | null;
  cancelReason: string | null;
  adminNotes: string | null;
  timeline: OrderTimelineEntry[];
  payment: OrderPayment | null;
  shipment: OrderShipment | null;
};

/** Statuses that need a reason typed before the move is allowed. */
const NEEDS_REASON = new Set(["Cancelled", "Refunded"]);

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const orderId = Number(params.id);

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);

  // Status badalne ke baad order dobara laane ke liye — badhao, effect chalega
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    adminApi
      .order(orderId)
      .then((o) => {
        if (cancelled) return;
        setOrder(o as unknown as OrderDetail);
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof ApiError ? e.message : "Could not load the order.");
      });

    return () => {
      cancelled = true;
    };
  }, [orderId, reloadKey]);

  function moveTo(status: string) {
    /* Cancelling or refunding without saying why leaves the next person — often
       the same person, months later — with no way to answer a dispute. Both the
       warning and the reason box appear before anything happens. */
    if (NEEDS_REASON.has(status)) {
      setPending(status);
      return;
    }

    void applyMove(status);
  }

  async function applyMove(status: string, reason?: string) {
    setBusy(true);
    setError(null);
    setSaved(null);

    try {
      await adminApi.setOrderStatus(orderId, status, undefined, reason);
      setSaved(`Order marked ${status}.`);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not update the status.");
    } finally {
      setBusy(false);
    }
  }

  async function saveNotes(notes: string) {
    setError(null);
    try {
      await adminApi.saveOrderNotes(orderId, notes);
      setSaved("Notes saved.");
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save the notes.");
    }
  }

  async function saveShipment(draft: Parameters<typeof adminApi.saveShipment>[1]) {
    setError(null);
    try {
      await adminApi.saveShipment(orderId, draft);
      setSaved("Dispatch details saved.");
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save the dispatch details.");
    }
  }

  if (!order) {
    return (
      <>
        <PageHeader title="Order" />
        <ErrorNote message={error} />
        {!error && (
          <Card>
            <LoadingRows rows={4} />
          </Card>
        )}
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={order.orderNumber}
        subtitle={`Placed ${new Date(order.placedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`}
        action={
          <Link
            href="/admin/orders"
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] px-3 text-[length:var(--ad-fs-md)] transition-colors duration-150 hover:bg-[var(--ad-hover)]"
          >
            <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
            Back to orders
          </Link>
        }
      />

      <ErrorNote message={error} />
      <SuccessNote message={saved} />

      <ConfirmDialog
        open={pending !== null}
        title={`${pending === "Refunded" ? "Refund" : "Cancel"} ${order.orderNumber}?`}
        body={
          pending === "Cancelled"
            ? "The reserved stock goes back on the shelf. This cannot be undone."
            : "The order is closed as refunded. Money is not moved by this — issue the refund with the gateway separately."
        }
        confirmLabel={pending === "Refunded" ? "Mark refunded" : "Cancel order"}
        reasonLabel="Reason"
        onCancel={() => setPending(null)}
        onConfirm={(reason) => {
          const move = pending;
          setPending(null);
          if (move) applyMove(move, reason);
        }}
      />

      {/* ---- Status + aage ke steps ---- */}
      <Card className="mb-5 px-5 py-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <span className="ad-label">Status</span>
          <Badge tone={statusTone(order.status)}>{order.status}</Badge>

          {order.cancelReason && (
            <span className="ad-meta">
              <span className="ad-label">Reason</span> {order.cancelReason}
            </span>
          )}

          {order.allowedNextStatuses.length === 0 ? (
            <span className="ad-meta">This order is complete.</span>
          ) : (
            <div className="ml-auto flex flex-wrap gap-2">
              {/* Buttons API se aate hain (allowedNextStatuses), hardcoded nahi —
                  isliye yahan wahi dikhta hai jo server sach mein maanega */}
              {order.allowedNextStatuses.map((next) => (
                <Button
                  key={next}
                  variant="brand"
                  size="brand"
                  disabled={busy}
                  onClick={() => moveTo(next)}
                >
                  Mark {next}
                </Button>
              ))}
            </div>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* ---- Items ---- */}
        <Card className="lg:col-span-2">
          <CardHeader title="Items" />
          <table className="ad-table">
            <tbody>
              {order.lines.map((l) => (
                <tr key={l.orderLineId}>
                  <td>{l.productName}</td>
                  <td className="ad-right ad-meta">× {l.qty}</td>
                  <td className="ad-right">
                    <Money amount={l.lineTotal} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals ko halke background pe rakha hai — ye lines items
              nahi hain, unka hisaab hain */}
          <dl className="space-y-2 border-t border-[var(--ad-line-strong)] bg-[var(--ad-canvas)] px-5 py-4 text-[length:var(--ad-fs-md)]">
            <Row label="Subtotal" value={<Money amount={order.money.itemsSubtotal} />} />
            {order.money.discountAmount > 0 && (
              <Row label="Discount" value={<Money amount={-order.money.discountAmount} />} />
            )}
            <Row label="Shipping" value={<Money amount={order.money.shippingCharge} />} />
            <Row
              label="Total"
              value={<Money amount={order.money.grandTotal} />}
              className="border-t border-[var(--ad-line)] pt-2.5"
              emphasis
            />
          </dl>

          <ShipmentPanel shipment={order.shipment} onSave={saveShipment} />
          <NotesPanel notes={order.adminNotes} onSave={saveNotes} />
        </Card>

        <div className="flex flex-col gap-5">
          <TimelinePanel entries={order.timeline} />
          <PaymentPanel payment={order.payment} />

          {/* ---- Customer ---- */}
          <Card>
            <CardHeader title="Customer" />
            <div className="px-5 py-4">
              <p className="font-medium">{order.customer.customerName}</p>
              <p className="mt-1 text-[length:var(--ad-fs-md)]">
                <a
                  href={`mailto:${order.customer.email}`}
                  className="text-[var(--ad-ink-muted)] underline underline-offset-4 hover:text-ink"
                >
                  {order.customer.email}
                </a>
              </p>
              <p className="text-[length:var(--ad-fs-md)]">
                <a
                  href={`tel:${order.customer.phone}`}
                  className="text-[var(--ad-ink-muted)] underline underline-offset-4 hover:text-ink"
                >
                  {order.customer.phone}
                </a>
              </p>

              <h3 className="ad-label mt-5">Ship to</h3>
              <address className="mt-1.5 text-[length:var(--ad-fs-md)] not-italic">
                {order.shipTo.shipAddressLine}
                <br />
                {order.shipTo.shipCity} {order.shipTo.shipPincode}
              </address>
            </div>
          </Card>

          {/* ---- GST ---- */}
          <Card>
            <CardHeader title="GST" />
            <dl className="space-y-2 px-5 py-4 text-[length:var(--ad-fs-md)]">
              <Row
                label="Type"
                value={order.gst.isInterState ? "Inter-state (IGST)" : "Intra-state (CGST + SGST)"}
              />
              <Row label="Taxable value" value={<Money amount={order.gst.taxableValue} />} />
              {order.gst.isInterState ? (
                <Row label="IGST" value={<Money amount={order.gst.igstAmount} />} />
              ) : (
                <>
                  <Row label="CGST" value={<Money amount={order.gst.cgstAmount} />} />
                  <Row label="SGST" value={<Money amount={order.gst.sgstAmount} />} />
                </>
              )}
              <Row
                label="Total tax"
                value={<Money amount={order.gst.totalTaxAmount} />}
                className="border-t border-[var(--ad-line)] pt-2.5 font-medium"
              />
              <p className="ad-meta pt-1 text-[length:var(--ad-fs-sm)]">
                Prices include GST — nothing was charged to the customer on top.
              </p>
            </dl>
          </Card>

          <Card>
            <CardHeader title="Payment" />
            <dl className="space-y-2 px-5 py-4 text-[length:var(--ad-fs-md)]">
              <Row label="Placed" value={<DateTime value={order.placedAt} />} />
              <Row label="Paid" value={<DateTime value={order.paidAt} />} />
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({
  label,
  value,
  className,
  emphasis = false,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
  /** Sirf grand total ke liye — label chhota hi rehta hai, number bada */
  emphasis?: boolean;
}) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${className ?? ""}`}>
      <dt className={emphasis ? "ad-label" : "ad-meta"}>{label}</dt>
      <dd className={emphasis ? "ad-num-sm text-right" : "text-right"}>{value}</dd>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   DISPATCH
   ═══════════════════════════════════════════════════════════ */

/**
 * Where the courier and the waybill get in.
 *
 * This is the one panel that turns a status into something the customer can
 * use. The row has existed in dbo.Shipments since the first migration and had
 * no way to be filled in, so tracking numbers lived in WhatsApp.
 *
 * Saving is an upsert on the server, which means a mistyped waybill can simply
 * be corrected — it does not create a second parcel.
 */
function ShipmentPanel({
  shipment,
  onSave,
}: {
  shipment: OrderShipment | null;
  onSave: (draft: Parameters<typeof adminApi.saveShipment>[1]) => Promise<void>;
}) {
  const [courierName, setCourier] = useState(shipment?.courierName ?? "");
  const [awbNumber, setAwb] = useState(shipment?.awbNumber ?? "");
  const [trackingUrl, setTracking] = useState(shipment?.trackingUrl ?? "");
  const [weight, setWeight] = useState(shipment?.weightGrams?.toString() ?? "");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    await onSave({
      courierName,
      awbNumber,
      trackingUrl,
      weightGrams: weight.trim() === "" ? null : Number(weight),
    });
    setBusy(false);
  }

  return (
    <div className="border-t border-[var(--ad-line)]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-1 pt-4">
        <h2 className="ad-h2 flex items-center gap-2">
          <Truck size={17} strokeWidth={1.75} aria-hidden="true" />
          Dispatch
        </h2>
        {shipment && (
          <span className="ad-meta">
            {shipment.status}
            {shipment.shippedAt && (
              <>
                {" · sent "}
                <DateTime value={shipment.shippedAt} />
              </>
            )}
          </span>
        )}
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 gap-3 px-5 pb-5 pt-3 sm:grid-cols-2">
        <Field label="Courier" htmlFor="courier">
          <input
            id="courier"
            value={courierName}
            onChange={(e) => setCourier(e.target.value)}
            placeholder="Delhivery, Blue Dart, India Post…"
            className={inputClass}
          />
        </Field>

        <Field label="Tracking number" htmlFor="awb">
          <input
            id="awb"
            value={awbNumber}
            onChange={(e) => setAwb(e.target.value)}
            placeholder="Waybill / AWB"
            className={`${inputClass} tabular-nums`}
          />
        </Field>

        <Field label="Tracking link" htmlFor="trackingUrl" hint="Optional — what the customer clicks.">
          <input
            id="trackingUrl"
            type="url"
            value={trackingUrl}
            onChange={(e) => setTracking(e.target.value)}
            placeholder="https://…"
            className={inputClass}
          />
        </Field>

        <Field label="Weight (g)" htmlFor="weight">
          <input
            id="weight"
            type="number"
            min={0}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </Field>

        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit" variant="brand" size="brand" disabled={busy}>
            {busy ? "Saving…" : "Save dispatch details"}
          </Button>

          {shipment?.trackingUrl && (
            <a
              href={shipment.trackingUrl}
              target="_blank"
              rel="noreferrer"
              className="ad-meta underline underline-offset-4 hover:text-ink"
            >
              Open tracking
            </a>
          )}
        </div>
      </form>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   NOTES
   ═══════════════════════════════════════════════════════════ */

/** Working notes: packing instructions, a phone call, a promise made. */
function NotesPanel({
  notes,
  onSave,
}: {
  notes: string | null;
  onSave: (notes: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState(notes ?? "");
  const [busy, setBusy] = useState(false);
  const dirty = draft !== (notes ?? "");

  return (
    <div className="border-t border-[var(--ad-line)] px-5 py-4">
      <label htmlFor="adminNotes" className="ad-label mb-1.5 block">
        Notes
      </label>
      <textarea
        id="adminNotes"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        rows={3}
        placeholder="Anything the next person needs to know."
        className={`${inputClass} h-auto py-2 leading-relaxed`}
      />

      {/* The button only appears once something has changed — otherwise every
          order carries a control with nothing to do. */}
      {dirty && (
        <Button
          variant="brand"
          size="brand"
          disabled={busy}
          className="mt-3"
          onClick={async () => {
            setBusy(true);
            await onSave(draft);
            setBusy(false);
          }}
        >
          {busy ? "Saving…" : "Save notes"}
        </Button>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TIMELINE
   ═══════════════════════════════════════════════════════════ */

/**
 * Every transition, oldest at the top.
 *
 * The rows come straight from dbo.OrderStatusHistory, which has recorded who
 * moved an order and when since the beginning — the portal simply never showed
 * it, so "who marked this shipped?" had no answer.
 */
function TimelinePanel({ entries }: { entries: OrderTimelineEntry[] }) {
  if (entries.length === 0) return null;

  return (
    <Card>
      <CardHeader title="History" />
      <ol className="flex flex-col px-5 py-4">
        {entries.map((entry, i) => (
          <li key={`${entry.toStatus}-${entry.createdAt}-${i}`} className="flex gap-3">
            {/* The rail: a dot per event, joined by a line that stops at the last. */}
            <span aria-hidden="true" className="flex flex-col items-center pt-1.5">
              <span className="size-1.5 shrink-0 rounded-full bg-[var(--ad-ink-faint)]" />
              {i < entries.length - 1 && (
                <span className="w-px flex-1 bg-[var(--ad-line-strong)]" />
              )}
            </span>

            <span className={i < entries.length - 1 ? "pb-4" : ""}>
              <span className="block text-[length:var(--ad-fs-md)] font-medium">
                {entry.toStatus}
              </span>
              <span className="ad-meta block text-[length:var(--ad-fs-sm)]">
                <DateTime value={entry.createdAt} /> · {entry.changedBy}
              </span>
              {entry.note && (
                <span className="ad-meta block text-[length:var(--ad-fs-sm)]">{entry.note}</span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════
   PAYMENT
   ═══════════════════════════════════════════════════════════ */

/**
 * What the gateway did, in the gateway's own words.
 *
 * Deliberately separate from the order's status: an order can read "Paid" while
 * this is the only place recording that it was a UPI collect, or why a card was
 * declined. Both are what a dispute turns on.
 */
function PaymentPanel({ payment }: { payment: OrderPayment | null }) {
  if (!payment) {
    return (
      <Card>
        <CardHeader title="Payment" />
        <p className="ad-meta px-5 py-4">
          No payment was attempted — the customer never reached the gateway.
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader title="Payment" />
      <dl className="space-y-2 px-5 py-4 text-[length:var(--ad-fs-md)]">
        <Row
          label="Status"
          value={
            <Badge tone={payment.status === "Captured" ? "good" : payment.status === "Failed" ? "bad" : "warn"}>
              {payment.status}
            </Badge>
          }
        />
        <Row label="Method" value={payment.method ?? "—"} />
        <Row label="Amount" value={<Money amount={payment.amount} />} />
        <Row
          label="Reference"
          value={
            <span className="tabular-nums">{payment.providerPaymentId ?? payment.providerOrderId}</span>
          }
        />
        {payment.capturedAt && (
          <Row label="Captured" value={<DateTime value={payment.capturedAt} />} />
        )}
        {payment.failureReason && (
          <p className="ad-meta pt-1 text-[length:var(--ad-fs-sm)]">{payment.failureReason}</p>
        )}
      </dl>
    </Card>
  );
}
