"use client";

import { useEffect, useState } from "react";

import {
  Card,
  EmptyState,
  ErrorNote,
  formatMoney,
  LoadingRows,
  Money,
  PageHeader,
  Stat,
  TableScroll,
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
        subtitle="How each product is performing"
        action={
          /* Segmented control — three ranges in one housing. The active
             one takes the gold, the rest stay quiet. role="group" so a
             screen reader treats them as three options of one control. */
          <div
            role="group"
            aria-label="Date range"
            className="flex gap-1 rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] p-1"
          >
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => setDays(r.days)}
                aria-pressed={days === r.days}
                className={cn(
                  "rounded-[5px] px-3 py-1.5 text-[length:var(--ad-fs-md)] transition-colors duration-150",
                  days === r.days
                    ? "bg-brand-light font-medium text-ink"
                    : "text-[var(--ad-ink-muted)] hover:bg-[var(--ad-hover)] hover:text-ink",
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
        <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Product views" value={report.totals.views} />
          <Stat label="Added to cart" value={report.totals.addToCarts} />
          <Stat label="Units sold" value={report.totals.unitsSold} />
          <Stat label="Revenue" value={formatMoney(report.totals.revenue)} />
        </div>
      )}

      <Card>
        {!report ? (
          <LoadingRows rows={6} />
        ) : report.products.length === 0 ? (
          <EmptyState
            message="No data yet."
            hint="No product was viewed or ordered in this period."
          />
        ) : (
          <TableScroll minWidth={940}>
            <thead>
              <tr>
                <th>Product</th>
                <th className="ad-right">Views</th>
                <th className="ad-right">People viewed</th>
                <th className="ad-right">Cart adds</th>
                <th className="ad-right">People added</th>
                <th className="ad-right">View → cart</th>
                <th className="ad-right">Sold</th>
                <th className="ad-right">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {report.products.map((p) => (
                <Row key={p.sku} product={p} />
              ))}
            </tbody>
          </TableScroll>
        )}
      </Card>

      <div className="ad-meta mt-4 max-w-[70ch] space-y-1.5">
        <p>
          <strong className="font-medium text-[var(--ad-ink)]">Views</strong> = how many times it was opened.{" "}
          <strong className="font-medium text-[var(--ad-ink)]">People viewed</strong> = how many
          distinct people saw it. One person opening it five times is Views 5, People 1.
        </p>
        <p>
          <strong className="font-medium text-[var(--ad-ink)]">People added</strong> is the real
          answer to &ldquo;how many people added it to a cart&rdquo; — Cart adds climbs when the
          same person adds it again and again.
        </p>
        <p>Tracking is fully anonymous — no name, email or IP is stored.</p>
      </div>
    </>
  );
}

function Row({ product }: { product: ProductPerformance }) {
  return (
    <tr>
      <td>
        <span className="font-medium">{product.name}</span>
        <span className="ad-meta block text-[length:var(--ad-fs-sm)]">{product.sku}</span>
      </td>
      <td className="ad-right">{product.views}</td>
      <td className="ad-right">{product.uniqueViewers}</td>
      <td className="ad-right">{product.addToCarts}</td>
      {/* This is the column decisions get made on, so it carries a little
          more weight than the rest */}
      <td className="ad-right font-medium">{product.uniqueAdders}</td>
      <td className="ad-right">
        {product.uniqueViewers === 0 ? (
          <span className="ad-faint">—</span>
        ) : (
          `${product.viewToCartRate}%`
        )}
      </td>
      <td className="ad-right">{product.unitsSold}</td>
      <td className="ad-right font-medium">
        <Money amount={product.revenue} />
      </td>
    </tr>
  );
}
