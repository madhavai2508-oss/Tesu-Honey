"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, PackageCheck } from "lucide-react";

import {
  Badge,
  Card,
  CardHeader,
  ErrorNote,
  formatMoney,
  LoadingRows,
  PageHeader,
  Stat,
} from "@/components/admin/ui";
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
      <PageHeader title="Dashboard" subtitle="Today at a glance" />
      <ErrorNote message={error} />

      {!data ? (
        <Card>
          <LoadingRows rows={3} />
        </Card>
      ) : (
        <>
          {/* Teen aankde ek saath — din ka pehla sawaal yahi hota hai */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Stat label="Today's orders" value={data.today.orders} hint="Paid orders only" />
            <Stat label="Today's revenue" value={formatMoney(data.today.revenue)} />
            <Stat label="Average order" value={formatMoney(data.today.averageOrderValue)} />
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* ---- Bhejne wale orders ---- */}
            <Card className="flex flex-col">
              <CardHeader
                title="To fulfil"
                description="Paid orders waiting to be packed."
              />

              <div className="flex flex-1 flex-col justify-between gap-5 px-5 py-5">
                <div className="flex items-center gap-3">
                  <PackageCheck
                    size={20}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="text-[var(--ad-ink-faint)]"
                  />
                  <span className="ad-num">{data.awaitingFulfilment}</span>
                </div>

                {/* Link ko button jaisi shakl di hai — ye is card ka
                    asli kaam hai, sirf ek underline wala text nahi */}
                <Link
                  href="/admin/orders?status=Paid"
                  className="inline-flex h-9 w-fit items-center gap-1.5 rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] px-3 text-[length:var(--ad-fs-md)] font-medium transition-colors duration-150 hover:bg-[var(--ad-hover)]"
                >
                  View orders
                  <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </Card>

            {/* ---- Stock khatam hone wala ---- */}
            <Card className="flex flex-col">
              <CardHeader
                title="Low stock"
                description="Running out soon."
                action={
                  data.lowStock.length > 0 ? (
                    <Badge tone="warn">{data.lowStock.length}</Badge>
                  ) : undefined
                }
              />

              {data.lowStock.length === 0 ? (
                <p className="ad-meta px-5 py-6">
                  All stocked up — nothing is running low.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--ad-line)]">
                  {data.lowStock.map((p) => (
                    <li key={p.slug} className="flex items-center justify-between gap-3 px-5 py-3">
                      <Link
                        href="/admin/products"
                        className="truncate text-[length:var(--ad-fs-md)] underline-offset-4 hover:underline"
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
