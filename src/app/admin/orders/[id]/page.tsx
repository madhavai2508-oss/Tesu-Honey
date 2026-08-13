"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  Badge,
  Card,
  DateTime,
  ErrorNote,
  Money,
  PageHeader,
  statusTone,
  SuccessNote,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminApi, ApiError } from "@/lib/admin-api";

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
};

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const orderId = Number(params.id);

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  async function moveTo(status: string) {
    setBusy(true);
    setError(null);
    setSaved(null);

    try {
      await adminApi.setOrderStatus(orderId, status);
      setSaved(`Order ab ${status} hai.`);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not update the status.");
    } finally {
      setBusy(false);
    }
  }

  if (!order) {
    return (
      <>
        <PageHeader title="Order" />
        <ErrorNote message={error} />
        {!error && <p className="text-body-sm opacity-50">Loading…</p>}
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={order.orderNumber}
        subtitle={`Placed ${new Date(order.placedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`}
        action={
          <Link href="/admin/orders" className="text-body-sm underline underline-offset-4">
            Back to orders
          </Link>
        }
      />

      <ErrorNote message={error} />
      <SuccessNote message={saved} />

      {/* ---- Status + aage ke steps ---- */}
      <Card className="mb-6 p-5">
        <div className="flex flex-wrap items-center gap-4">
          <Badge tone={statusTone(order.status)}>{order.status}</Badge>

          {order.allowedNextStatuses.length === 0 ? (
            <span className="text-body-sm opacity-50">Ye order poora ho chuka hai.</span>
          ) : (
            <div className="flex flex-wrap gap-2">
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ---- Items ---- */}
        <Card className="lg:col-span-2">
          <h2 className="border-b border-black/10 px-5 py-4 text-h4">Items</h2>
          <table className="w-full text-body-sm">
            <tbody className="divide-y divide-black/10">
              {order.lines.map((l) => (
                <tr key={l.orderLineId}>
                  <td className="px-5 py-4">{l.productName}</td>
                  <td className="px-5 py-4 text-right tabular-nums opacity-60">× {l.qty}</td>
                  <td className="px-5 py-4 text-right">
                    <Money amount={l.lineTotal} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="space-y-2 border-t border-black/10 px-5 py-4 text-body-sm">
            <Row label="Subtotal" value={<Money amount={order.money.itemsSubtotal} />} />
            {order.money.discountAmount > 0 && (
              <Row label="Discount" value={<Money amount={-order.money.discountAmount} />} />
            )}
            <Row label="Shipping" value={<Money amount={order.money.shippingCharge} />} />
            <Row
              label="Total"
              value={<Money amount={order.money.grandTotal} />}
              className="border-t border-black/10 pt-2 text-h4"
            />
          </dl>
        </Card>

        <div className="flex flex-col gap-6">
          {/* ---- Customer ---- */}
          <Card className="p-5">
            <h2 className="text-h4">Customer</h2>
            <div className="mt-3 space-y-1 text-body-sm">
              <p>{order.customer.customerName}</p>
              <p className="opacity-60">
                <a href={`mailto:${order.customer.email}`} className="underline underline-offset-4">
                  {order.customer.email}
                </a>
              </p>
              <p className="opacity-60">
                <a href={`tel:${order.customer.phone}`} className="underline underline-offset-4">
                  {order.customer.phone}
                </a>
              </p>
            </div>

            <h3 className="mt-5 text-body-sm opacity-60">Ship to</h3>
            <address className="mt-1 text-body-sm not-italic">
              {order.shipTo.shipAddressLine}
              <br />
              {order.shipTo.shipCity} {order.shipTo.shipPincode}
            </address>
          </Card>

          {/* ---- GST ---- */}
          <Card className="p-5">
            <h2 className="text-h4">GST</h2>
            <dl className="mt-3 space-y-2 text-body-sm">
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
                className="border-t border-black/10 pt-2"
              />
            </dl>
            <p className="mt-3 text-body-sm opacity-50">
              Prices GST-inclusive hain — customer se alag se kuch nahi liya gaya.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="text-h4">Payment</h2>
            <dl className="mt-3 space-y-2 text-body-sm">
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
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex justify-between gap-4 ${className ?? ""}`}>
      <dt className="opacity-60">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
