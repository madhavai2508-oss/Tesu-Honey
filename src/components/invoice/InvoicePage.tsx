"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";

import { InvoiceSheet, type InvoiceData } from "./InvoiceSheet";

/**
 * Bill ka poora page — fetch, sheet, aur ek button.
 *
 * Admin aur grahak dono isi ko use karte hain; farq sirf itna hai ki
 * bill kahan se aata hai aur "wapas" ka teer kahan le jaata hai. Wo
 * dono props se aate hain.
 *
 * "Download" kyun, "Print" nahi: log bill SAMBHAAL ke rakhna chahte
 * hain, kaagaz pe utaarna nahi. Browser ka print dialog dono deta hai
 * — usmein "Save as PDF" pehle se maujood hai — par button pe "Print"
 * likha ho to aadha user samajhta hai ki uske paas printer hona
 * chahiye. Kaam ek hi hai; naam wo hai jo user chahta hai.
 */
export function InvoicePage({
  load,
  backHref,
  backLabel,
}: {
  load: () => Promise<InvoiceData>;
  backHref: string;
  backLabel: string;
}) {
  const [data, setData] = useState<InvoiceData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    load()
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Could not load the bill.");
      });

    return () => {
      cancelled = true;
    };
  }, [load]);

  if (error) {
    return (
      <div className="dih-invoice">
        <div className="iv-empty">
          <p className="iv-empty-title">No bill for this order yet.</p>
          <p className="iv-empty-sub">{error}</p>
          <Link href={backHref} className="iv-empty-link">
            {backLabel}
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="dih-invoice">
        <p className="iv-empty-sub" style={{ padding: "3rem", textAlign: "center" }}>
          Loading your bill…
        </p>
      </div>
    );
  }

  return (
    <div className="dih-invoice">
      {/* Screen-only chrome. Print pe ye gaayab ho jaata hai. */}
      <div className="iv-bar">
        <Link href={backHref} className="iv-back">
          <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
          {backLabel}
        </Link>
        <button type="button" onClick={() => window.print()} className="iv-download">
          <Download size={14} strokeWidth={1.75} aria-hidden="true" />
          Download bill
        </button>
      </div>

      <InvoiceSheet data={data} />

      <p className="iv-hint">
        Choose <b>Save as PDF</b> as the destination to keep a copy.
      </p>
    </div>
  );
}
