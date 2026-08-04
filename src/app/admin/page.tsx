"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Badge, Card, ErrorNote, PageHeader, Stat } from "@/components/admin/ui";
import { adminApi, ApiError } from "@/lib/admin-api";

type Dashboard = Awaited<ReturnType<typeof adminApi.dashboard>>;

export default function AdminDashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    adminApi
      .dashboard()
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : "Could not load."));

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Aaj ka hisaab" />
      <ErrorNote message={error} />

      {!data ? (
        <p className="text-body-sm opacity-50">Loading…</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Stat label="Today's orders" value={data.today.orders} hint="Paid orders only" />
            <Stat
              label="Today's revenue"
              value={
                new Intl.NumberFormat("en-IN", {
                  style: "currency",
                  currency: "INR",
                  maximumFractionDigits: 0,
                }).format(data.today.revenue)
              }
            />
            <Stat
              label="Average order"
              value={
                new Intl.NumberFormat("en-IN", {
                  style: "currency",
                  currency: "INR",
                  maximumFractionDigits: 0,
                }).format(data.today.averageOrderValue)
              }
            />
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* ---- Bhejne wale orders ---- */}
            <Card className="p-5">
              <h2 className="text-h4">To fulfil</h2>
              <p className="mt-2 text-body-sm opacity-60">
                Paid orders waiting to be packed.
              </p>
              <p className="mt-4 text-h3 tabular-nums">{data.awaitingFulfilment}</p>
              <Link
                href="/admin/orders?status=Paid"
                className="mt-4 inline-block text-body-sm underline underline-offset-4"
              >
                View orders
              </Link>
            </Card>

            {/* ---- Stock khatam hone wala ---- */}
            <Card className="p-5">
              <h2 className="text-h4">Low stock</h2>

              {data.lowStock.length === 0 ? (
                <p className="mt-4 text-body-sm opacity-50">
                  Sab theek hai — kuch bhi khatam hone wala nahi.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-black/10">
                  {data.lowStock.map((p) => (
                    <li key={p.slug} className="flex items-center justify-between py-2.5">
                      <Link
                        href="/admin/products"
                        className="text-body-sm underline-offset-4 hover:underline"
                      >
                        {p.name}
                      </Link>
                      <Badge tone={p.available === 0 ? "bad" : "warn"}>
                        {p.available === 0 ? "Sold out" : `${p.available} left`}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
