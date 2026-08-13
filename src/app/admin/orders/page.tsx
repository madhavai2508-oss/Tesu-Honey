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
  Money,
  PageHeader,
  statusTone,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminApi, ApiError, type AdminOrderSummary, type Paged } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

const STATUSES = [
  "PendingPayment", "Paid", "Processing", "Packed",
  "Shipped", "Delivered", "Cancelled", "Refunded",
];

export default function AdminOrdersPage() {
  // useSearchParams ko Suspense chahiye, warna poora page request-time pe
  // atak jaata hai
  return (
    <Suspense fallback={<p className="text-body-sm opacity-50">Loading…</p>}>
      <OrdersList />
    </Suspense>
  );
}

function OrdersList() {
  const searchParams = useSearchParams();

  const [data, setData] = useState<Paged<AdminOrderSummary> | null>(null);
  const [error, setError] = useState<string | null>(null);

  // `search` input mein type hota hai; `query` submit pe commit hota hai.
  // Alag rakhe hain taaki har keystroke pe API call na jaaye.
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;

    adminApi
      .orders({ search: query || undefined, status: status || undefined, page })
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
  }, [query, status, page]);

  return (
    <>
      <PageHeader
        title="Orders"
        subtitle={data ? `${data.totalCount} orders` : undefined}
      />
      <ErrorNote message={error} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(search);
        }}
        className="mb-5 flex flex-wrap gap-3"
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Order number, email, phone or name"
          className="w-full max-w-xs rounded-[6.8px] border border-black/15 bg-paper px-4 py-2.5 text-body-sm outline-none focus:border-black"
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-[6.8px] border border-black/15 bg-paper px-3 py-2.5 text-body-sm outline-none focus:border-black"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <Button type="submit" variant="brand" size="brand">
          Search
        </Button>
      </form>

      <Card>
        {data === null ? (
          <EmptyState message="Loading…" />
        ) : data.items.length === 0 ? (
          <EmptyState message="Koi order nahi mila." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-body-sm">
              <thead>
                <tr className="border-b border-black/10 text-left opacity-60">
                  <th className="px-5 py-3 font-normal">Order</th>
                  <th className="px-5 py-3 font-normal">Customer</th>
                  <th className="px-5 py-3 font-normal">Placed</th>
                  <th className="px-5 py-3 font-normal">Items</th>
                  <th className="px-5 py-3 font-normal">Total</th>
                  <th className="px-5 py-3 font-normal">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {data.items.map((o) => (
                  <tr key={o.orderId}>
                    <td className="px-5 py-4">
                      <Link
                        href={`/admin/orders/${o.orderId}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {o.orderNumber}
                      </Link>
                    </td>
                    <td className="px-5 py-4">
                      {o.customerName}
                      <p className="mt-0.5 opacity-50">{o.shipCity}</p>
                    </td>
                    <td className="px-5 py-4">
                      <DateTime value={o.placedAt} />
                    </td>
                    <td className="px-5 py-4 tabular-nums">{o.itemCount}</td>
                    <td className="px-5 py-4">
                      <Money amount={o.grandTotal} />
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone={statusTone(o.status)}>{o.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {data && data.totalPages > 1 && (
        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className={cn("text-body-sm underline underline-offset-4", page <= 1 && "opacity-30")}
          >
            Previous
          </button>
          <span className="text-body-sm opacity-60">
            Page {data.page} of {data.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= data.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className={cn(
              "text-body-sm underline underline-offset-4",
              page >= data.totalPages && "opacity-30",
            )}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
