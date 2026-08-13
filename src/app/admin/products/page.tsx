"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  Badge,
  Card,
  EmptyState,
  ErrorNote,
  Money,
  PageHeader,
  SuccessNote,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminApi, adminAuth, ApiError, type AdminProduct } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

/**
 * Products screen.
 *
 * Stock yahin se badal jaata hai — har product ke liye alag page kholne ki
 * zarurat nahi. Roz ka kaam yahi hota hai ("aaj 20 jar aaye"), isliye use
 * ek click mein rakha hai. Baaki details ke liye product ka apna page hai.
 */
export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  // Typing alag, actual search alag — har keystroke pe API call nahi jaati
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  // Stock save karne ke baad list refresh karne ke liye
  const [reloadKey, setReloadKey] = useState(0);

  const canManage = adminAuth.can("manage");

  useEffect(() => {
    let cancelled = false;

    adminApi
      .products(query || undefined)
      .then((p) => {
        if (cancelled) return;
        setProducts(p);
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof ApiError ? e.message : "Could not load products.");
      });

    return () => {
      cancelled = true;
    };
  }, [query, reloadKey]);

  async function saveStock(product: AdminProduct, onHand: number) {
    try {
      await adminApi.setInventory(product.productId, { onHand, note: "Admin stock update" });
      setSaved(`${product.name}: stock ab ${onHand} hai.`);
      setError(null);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save stock.");
    }
  }

  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Stock aur price yahin se manage karo"
        action={
          canManage && (
            <Link href="/admin/products/new">
              <Button variant="brand" size="brand">
                Add product
              </Button>
            </Link>
          )
        }
      />

      <ErrorNote message={error} />
      <SuccessNote message={saved} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search);
        }}
        className="mb-5 flex gap-3"
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or slug"
          className="w-full max-w-xs rounded-[6.8px] border border-black/15 bg-paper px-4 py-2.5 text-body-sm outline-none focus:border-black"
        />
        <Button type="submit" variant="brand" size="brand">
          Search
        </Button>
      </form>

      <Card>
        {products === null ? (
          <EmptyState message="Loading…" />
        ) : products.length === 0 ? (
          <EmptyState message="Koi product nahi mila." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-body-sm">
              <thead>
                <tr className="border-b border-black/10 text-left opacity-60">
                  <th className="px-5 py-3 font-normal">Product</th>
                  <th className="px-5 py-3 font-normal">Price</th>
                  <th className="px-5 py-3 font-normal">Stock</th>
                  <th className="px-5 py-3 font-normal">Reserved</th>
                  <th className="px-5 py-3 font-normal">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {products.map((p) => (
                  <ProductRow
                    /*
                       Key mein onHand bhi hai — jaan-bujh ke.

                       Save ke baad server naya stock bhejta hai, aur row ka
                       local input us naye number pe aa jaana chahiye. Key
                       badalne se row remount hoti hai aur state apne aap
                       reset ho jaati hai. Effect se sync karna React ka
                       anti-pattern hai (cascading render).
                    */
                    key={`${p.productId}-${p.onHand}`}
                    product={p}
                    canManage={canManage}
                    onSaveStock={saveStock}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="mt-4 text-body-sm opacity-50">
        Reserved = wo units jo abhi kisi ke checkout mein rukey hain. Stock inse
        kam nahi kiya jaa sakta.
      </p>
    </>
  );
}

function ProductRow({
  product,
  canManage,
  onSaveStock,
}: {
  product: AdminProduct;
  canManage: boolean;
  onSaveStock: (p: AdminProduct, onHand: number) => Promise<void>;
}) {
  // Row ki key mein onHand hai, isliye naya stock aane pe ye component
  // remount hota hai aur input apne aap sahi value se shuru hota hai
  const [stock, setStock] = useState(String(product.onHand));
  const [busy, setBusy] = useState(false);

  const changed = stock !== String(product.onHand);
  const parsed = Number(stock);
  const valid = Number.isInteger(parsed) && parsed >= 0;

  async function save() {
    if (!valid || !changed) return;
    setBusy(true);
    await onSaveStock(product, parsed);
    setBusy(false);
  }

  return (
    <tr className={cn(!product.isActive && "opacity-50")}>
      <td className="px-5 py-4">
        <Link
          href={`/admin/products/${product.productId}`}
          className="underline-offset-4 hover:underline"
        >
          {product.name}
        </Link>
        <p className="mt-0.5 opacity-50">{product.slug}</p>
      </td>

      <td className="px-5 py-4">
        <Money amount={product.unitPrice} />
      </td>

      <td className="px-5 py-4">
        {canManage ? (
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save()}
              className={cn(
                "w-20 rounded-[6.8px] border bg-paper px-2.5 py-1.5 tabular-nums outline-none",
                valid ? "border-black/15 focus:border-black" : "border-destructive",
              )}
            />
            {changed && (
              <button
                type="button"
                onClick={save}
                disabled={busy || !valid}
                className="rounded-[6.8px] bg-brand-light px-3 py-1.5 text-ink disabled:opacity-40"
              >
                {busy ? "…" : "Save"}
              </button>
            )}
          </div>
        ) : (
          <span className="tabular-nums">{product.onHand}</span>
        )}
      </td>

      <td className="px-5 py-4 tabular-nums opacity-60">{product.reserved}</td>

      <td className="px-5 py-4">
        <div className="flex flex-wrap gap-1.5">
          {!product.isActive && <Badge>Hidden</Badge>}
          {product.isSoldOut ? (
            <Badge tone="bad">Sold out</Badge>
          ) : product.isLowStock ? (
            <Badge tone="warn">Low</Badge>
          ) : (
            <Badge tone="good">In stock</Badge>
          )}
          {product.allowBackorder && <Badge>Backorder</Badge>}
        </div>
      </td>

      <td className="px-5 py-4 text-right">
        <Link
          href={`/admin/products/${product.productId}`}
          className="underline underline-offset-4 opacity-60 hover:opacity-100"
        >
          Edit
        </Link>
      </td>
    </tr>
  );
}
