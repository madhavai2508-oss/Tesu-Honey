"use client";

import { useEffect, useState } from "react";

import {
  Card,
  EmptyState,
  ErrorNote,
  Money,
  PageHeader,
  Stat,
} from "@/components/admin/ui";
import { adminApi, ApiError, type ProductPerformance } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
];

type Report = Awaited<ReturnType<typeof adminApi.analytics>>;

/**
 * Product performance — "kitne logon ne dekha, kitno ne cart mein daala,
 * kitno ne khareeda".
 */
export default function AdminAnalyticsPage() {
  const [days, setDays] = useState(30);
  const [loaded, setLoaded] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    adminApi
      .analytics(days)
      .then((r) => !cancelled && setLoaded(r))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : "Could not load."));

    return () => {
      cancelled = true;
    };
  }, [days]);

  /*
     Range badalne pe purani report nahi dikhani chahiye — warna "7 days" par
     click karke 30 din ke numbers dikhte rehte hain.

     Isse effect ke andar setState(null) karke bhi ki jaa sakti thi, par wo
     cascading render karta hai. Yahan bas ye dekh lete hain ki jo report
     aayi hai wo isi range ki hai ya nahi.
  */
  const report = loaded?.days === days ? loaded : null;

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle="Kaunsa product kaisa chal raha hai"
        action={
          <div className="flex gap-1 rounded-[6.8px] border border-black/15 bg-paper p-1">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => setDays(r.days)}
                className={cn(
                  "rounded-[4px] px-3 py-1.5 text-body-sm transition-colors",
                  days === r.days ? "bg-brand-light text-ink" : "opacity-60 hover:opacity-100",
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        }
      />

      <ErrorNote message={error} />

      {report && (
        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Product views" value={report.totals.views} />
          <Stat label="Added to cart" value={report.totals.addToCarts} />
          <Stat label="Units sold" value={report.totals.unitsSold} />
          <Stat
            label="Revenue"
            value={new Intl.NumberFormat("en-IN", {
              style: "currency",
              currency: "INR",
              maximumFractionDigits: 0,
            }).format(report.totals.revenue)}
          />
        </div>
      )}

      <Card>
        {!report ? (
          <EmptyState message="Loading…" />
        ) : report.products.length === 0 ? (
          <EmptyState message="Abhi koi data nahi." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-body-sm">
              <thead>
                <tr className="border-b border-black/10 text-left opacity-60">
                  <th className="px-5 py-3 font-normal">Product</th>
                  <th className="px-5 py-3 text-right font-normal">Views</th>
                  <th className="px-5 py-3 text-right font-normal">People viewed</th>
                  <th className="px-5 py-3 text-right font-normal">Cart adds</th>
                  <th className="px-5 py-3 text-right font-normal">People added</th>
                  <th className="px-5 py-3 text-right font-normal">View → cart</th>
                  <th className="px-5 py-3 text-right font-normal">Sold</th>
                  <th className="px-5 py-3 text-right font-normal">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {report.products.map((p) => (
                  <Row key={p.sku} product={p} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="mt-4 space-y-1 text-body-sm opacity-50">
        <p>
          <strong>Views</strong> = kitni baar khula. <strong>People viewed</strong> = kitne
          alag logon ne dekha. Ek banda paanch baar dekhe to Views 5, People 1.
        </p>
        <p>
          <strong>People added</strong> hi asli jawab hai &ldquo;kitne logon ne cart mein
          daala&rdquo; ka — Cart adds ek hi bande ke baar-baar daalne se badh jaata hai.
        </p>
        <p>Tracking bilkul anonymous hai — koi naam, email ya IP save nahi hota.</p>
      </div>
    </>
  );
}

function Row({ product }: { product: ProductPerformance }) {
  return (
    <tr>
      <td className="px-5 py-4">
        {product.name}
        <p className="mt-0.5 opacity-50">{product.sku}</p>
      </td>
      <td className="px-5 py-4 text-right tabular-nums">{product.views}</td>
      <td className="px-5 py-4 text-right tabular-nums">{product.uniqueViewers}</td>
      <td className="px-5 py-4 text-right tabular-nums">{product.addToCarts}</td>
      <td className="px-5 py-4 text-right tabular-nums font-medium">{product.uniqueAdders}</td>
      <td className="px-5 py-4 text-right tabular-nums">
        {product.uniqueViewers === 0 ? (
          <span className="opacity-30">—</span>
        ) : (
          `${product.viewToCartRate}%`
        )}
      </td>
      <td className="px-5 py-4 text-right tabular-nums">{product.unitsSold}</td>
      <td className="px-5 py-4 text-right">
        <Money amount={product.revenue} />
      </td>
    </tr>
  );
}
