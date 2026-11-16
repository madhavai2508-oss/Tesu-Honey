"use client";

import type { OrderDetail } from "@/lib/account-api";

/**
 * Order kahan pahuncha — chaar padaav ki ek seedhi lakeer.
 *
 * Ye poori history nahi dikhati. Order ki asli history mein har chhoti
 * harkat likhi hoti hai (kisne badla, kya note likha), aur wo dukaan
 * chalane ke liye hai — grahak ke liye sirf ek sawaal maayne rakhta
 * hai: "mera parcel kahan hai".
 *
 * Isliye padaav pehle se tay hain, aur timeline sirf ye batata hai ki
 * kaun sa kab hua. Jo hua hi nahi uska waqt nahi dikhta — khaali
 * jagah "abhi baaki hai" ka sabse saaf tareeka hai.
 *
 * Cancel/return/refund is lakeer pe hain hi nahi. Wo raaste ka ant
 * hain, agla padaav nahi — unhe padaav dikhana matlab ye kehna ki
 * uske baad kuch aur aayega.
 */

const STEPS = [
  { status: "Paid", label: "Order confirmed", hint: "We have your payment" },
  { status: "Processing", label: "Preparing", hint: "Your honey is being packed" },
  { status: "Shipped", label: "Dispatched", hint: "On its way to you" },
  { status: "Delivered", label: "Delivered", hint: "Enjoy" },
] as const;

/** Packed apna padaav nahi hai — grahak ke liye wo "Preparing" ka hi hissa hai. */
const FOLDED: Record<string, string> = { Packed: "Processing" };

export function OrderProgress({ order }: { order: OrderDetail }) {
  const reached = new Map<string, string>();
  for (const entry of order.timeline) {
    const step = FOLDED[entry.status] ?? entry.status;
    // Pehli baar jab wo padaav chhua gaya — baad ke revert ya dobara
    // set karne se asli taareekh nahi badalni chahiye.
    if (!reached.has(step)) reached.set(step, entry.at);
  }

  const ended = order.fulfilment === "Cancelled" || order.fulfilment === "Returned";

  if (ended) {
    return (
      <div className="dn-ord-ended">
        <p className="dn-ord-ended-title">
          {order.fulfilment === "Cancelled" ? "This order was cancelled" : "This order was returned"}
        </p>
        {order.cancelReason && <p className="dn-ord-ended-why">{order.cancelReason}</p>}
        {order.payment === "Refunded" && (
          <p className="dn-ord-ended-why">Your refund has been processed.</p>
        )}
      </div>
    );
  }

  // Aakhri chhua hua padaav — usi tak lakeer bhari rehti hai.
  const lastIndex = STEPS.reduce(
    (last, step, i) => (reached.has(step.status) ? i : last),
    -1,
  );

  return (
    <ol className="dn-ord-steps">
      {STEPS.map((step, i) => {
        const at = reached.get(step.status);
        const done = i <= lastIndex;
        const current = i === lastIndex;

        return (
          <li
            key={step.status}
            className={`dn-ord-step${done ? " is-done" : ""}${current ? " is-now" : ""}`}
            style={{ "--i": i } as React.CSSProperties}
          >
            <span aria-hidden className="dn-ord-dot" />
            <div className="dn-ord-step-text">
              <p className="dn-ord-step-label">{step.label}</p>
              <p className="dn-ord-step-hint">{at ? formatWhen(at) : step.hint}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Status ka chhota nishaan — list aur detail dono pe wahi. */
export function StatusPill({ state }: { state: string }) {
  return <span className={`dn-ord-pill dn-ord-pill-${tone(state)}`}>{spell(state)}</span>;
}

function tone(state: string): "good" | "warn" | "bad" | "wait" {
  switch (state) {
    case "Delivered":
    case "Paid":
      return "good";
    case "Cancelled":
    case "Failed":
      return "bad";
    case "Returned":
    case "Refunded":
      return "warn";
    default:
      return "wait";
  }
}

/** "Unfulfilled" ek daftar ka shabd hai, grahak ka nahi. */
function spell(state: string) {
  switch (state) {
    case "Unfulfilled":
      return "Being prepared";
    case "Processing":
      return "Being prepared";
    case "Shipped":
      return "On the way";
    case "Pending":
      return "Payment pending";
    default:
      return state;
  }
}

export function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
