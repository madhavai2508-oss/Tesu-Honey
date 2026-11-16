"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  Badge,
  Card,
  EmptyState,
  ErrorNote,
  inputClass,
  LoadingRows,
  Money,
  PageHeader,
  SuccessNote,
  TableScroll,
  Toolbar,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminApi, adminAuth, ApiError, type AdminProduct } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

/**
 * The offer band the API and the database both enforce (OfferRule.cs): the
 * "% off" shown on a product is always between 15% and 60%.
 */
const MIN_DISCOUNT = 15;
const MAX_DISCOUNT = 60;

/** The discount a price pair shows today, to the nearest whole percent. */
function discountOf(price: number, compareAt: number | null): string {
  return compareAt && compareAt > price
    ? String(Math.round(((compareAt - price) / compareAt) * 100))
    : "";
}

/**
 * The struck-through price that shows `percent` off a selling price, kept
 * inside the band so the save is never refused for a rounding edge.
 * Null when it cannot be worked out.
 */
function compareAtFor(price: number, percent: number): number | null {
  const min = Math.ceil((price * 100) / (100 - MIN_DISCOUNT));
  const max = Math.floor((price * 100) / (100 - MAX_DISCOUNT));
  if (!(price > 0) || min > max) return null;
  return Math.min(max, Math.max(min, Math.round((price * 100) / (100 - percent))));
}

/**
 * The products screen.
 *
 * Stock, price and discount are edited right here — no need to open a
 * separate page for each product. Stock is the daily job ("twenty jars came
 * in today"), so it is kept to a single click. Everything else lives on the
 * product's own page.
 */
export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  // Typing and searching are separate — no API call on every keystroke
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  // Bumped after a stock save, to reload the list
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
      setSaved(`${product.name}: stock is now ${onHand}.`);
      setError(null);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save stock.");
    }
  }

  async function savePricing(product: AdminProduct, unitPrice: number, compareAtPrice: number | null) {
    try {
      await adminApi.updateProduct(product.productId, { unitPrice, compareAtPrice });
      setSaved(`${product.name}: price saved.`);
      setError(null);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save the price.");
    }
  }

  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Manage stock and pricing here"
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

      <Toolbar
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search);
        }}
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or slug"
          aria-label="Search products"
          className={`${inputClass} max-w-xs`}
        />
        <Button type="submit" variant="brand" size="brand">
          Search
        </Button>
      </Toolbar>

      <Card>
        {products === null ? (
          <LoadingRows />
        ) : products.length === 0 ? (
          <EmptyState
            message="No products found."
            hint="Search by any part of the name or slug."
          />
        ) : (
          <TableScroll minWidth={1020}>
            <thead>
              <tr>
                <th>Product</th>
                <th>Price (₹)</th>
                <th>Discount %</th>
                <th>Stock</th>
                <th className="ad-right">Reserved</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <ProductRow
                  /*
                     onHand is part of the key, deliberately.

                     After a save the server returns the new stock, and the
                     row's local input must land on that number. Changing
                     the key remounts the row and its state resets on its
                     own. Syncing it from an effect is a React anti-pattern
                     (a cascading render).
                  */
                  key={`${p.productId}-${p.onHand}-${p.unitPrice}-${p.compareAtPrice}`}
                  product={p}
                  canManage={canManage}
                  onSaveStock={saveStock}
                  onSavePricing={savePricing}
                />
              ))}
            </tbody>
          </TableScroll>
        )}
      </Card>

      <p className="ad-meta mt-4">
        Reserved = units held in someone&rsquo;s checkout right now. Stock cannot be set
        below this number.
      </p>
      <p className="ad-meta mt-1">
        Discount % sets the struck-through price shown on the site (price ÷ (1 − discount)).
        It has to stay between {MIN_DISCOUNT}% and {MAX_DISCOUNT}%. Prices include GST.
        Changes go live immediately.
      </p>
    </>
  );
}

const smallInput =
  "h-9 w-20 rounded-[var(--ad-radius-sm)] border bg-[var(--ad-surface)] px-2.5 text-[length:var(--ad-fs-md)] tabular-nums outline-none transition-colors duration-150";

function ProductRow({
  product,
  canManage,
  onSaveStock,
  onSavePricing,
}: {
  product: AdminProduct;
  canManage: boolean;
  onSaveStock: (p: AdminProduct, onHand: number) => Promise<void>;
  onSavePricing: (p: AdminProduct, unitPrice: number, compareAtPrice: number | null) => Promise<void>;
}) {
  // The key carries stock, price and compare-at, so this component remounts
  // when a save lands and every input starts from the correct value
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

  /* ---- Price and discount ----
     The discount is typed as a percent; what is stored is the struck-through
     price it works out to. */
  const startDiscount = discountOf(product.unitPrice, product.compareAtPrice);
  const [price, setPrice] = useState(String(product.unitPrice));
  const [discount, setDiscount] = useState(startDiscount);
  const [pricing, setPricing] = useState(false);

  const priceNum = Number(price);
  const priceValid = price !== "" && priceNum > 0;
  const discountNum = Number(discount);
  const discountBlank = discount.trim() === "";
  /* The API treats an empty compare-at as "leave it alone", so an offer that
     exists can be changed but not blanked out; only a product that has none
     may leave this empty. */
  const discountValid = discountBlank
    ? startDiscount === ""
    : discountNum >= MIN_DISCOUNT && discountNum <= MAX_DISCOUNT;
  const was = priceValid && !discountBlank && discountValid ? compareAtFor(priceNum, discountNum) : null;
  const pricingChanged = price !== String(product.unitPrice) || discount !== startDiscount;
  const pricingOk = priceValid && discountValid && (discountBlank || was !== null);

  async function savePrice() {
    if (!pricingOk || !pricingChanged) return;
    setPricing(true);
    await onSavePricing(product, priceNum, discountBlank ? null : was);
    setPricing(false);
  }

  return (
    <tr className={cn(!product.isActive && "opacity-55")}>
      <td>
        <Link
          href={`/admin/products/${product.productId}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {product.name}
        </Link>
        <span className="ad-meta block text-[length:var(--ad-fs-sm)]">{product.slug}</span>
      </td>

      {canManage ? (
        <>
          <td>
            <input
              type="number"
              min={1}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && savePrice()}
              aria-label={`Price for ${product.name}`}
              aria-invalid={!priceValid}
              className={cn(
                smallInput,
                priceValid ? "border-[var(--ad-line-strong)] focus:border-brand" : "border-destructive",
              )}
            />
          </td>

          <td>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={MIN_DISCOUNT}
                max={MAX_DISCOUNT}
                value={discount}
                placeholder="none"
                onChange={(e) => setDiscount(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && savePrice()}
                aria-label={`Discount percent for ${product.name}`}
                aria-invalid={!discountValid}
                className={cn(
                  smallInput,
                  discountValid ? "border-[var(--ad-line-strong)] focus:border-brand" : "border-destructive",
                )}
              />
              {/* Appears only once something changed, like the stock Save */}
              {pricingChanged && (
                <button
                  type="button"
                  onClick={savePrice}
                  disabled={pricing || !pricingOk}
                  className="h-9 rounded-[var(--ad-radius-sm)] bg-brand-light px-3 text-[length:var(--ad-fs-md)] font-medium text-ink transition-opacity duration-150 disabled:opacity-40"
                >
                  {pricing ? "Saving…" : "Save price"}
                </button>
              )}
            </div>
            <span
              className={cn(
                "block text-[length:var(--ad-fs-sm)]",
                discountValid ? "ad-meta" : "text-destructive",
              )}
            >
              {!discountValid
                ? `Between ${MIN_DISCOUNT}% and ${MAX_DISCOUNT}%`
                : was
                  ? `Shown as ₹${was} → ₹${priceNum}`
                  : discountBlank
                    ? "No offer shown"
                    : ""}
            </span>
          </td>
        </>
      ) : (
        <>
          <td>
            <Money amount={product.unitPrice} />
          </td>
          <td className="ad-meta">{startDiscount ? `${startDiscount}%` : "—"}</td>
        </>
      )}

      <td>
        {canManage ? (
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save()}
              aria-label={`Stock for ${product.name}`}
              aria-invalid={!valid}
              className={cn(
                smallInput,
                valid ? "border-[var(--ad-line-strong)] focus:border-brand" : "border-destructive",
              )}
            />
            {/* The Save button appears only once the number changes —
                otherwise every row carries a button with nothing to do */}
            {changed && (
              <button
                type="button"
                onClick={save}
                disabled={busy || !valid}
                className="h-9 rounded-[var(--ad-radius-sm)] bg-brand-light px-3 text-[length:var(--ad-fs-md)] font-medium text-ink transition-opacity duration-150 disabled:opacity-40"
              >
                {busy ? "Saving…" : "Save"}
              </button>
            )}
          </div>
        ) : (
          <span className="tabular-nums">{product.onHand}</span>
        )}
      </td>

      <td className="ad-right ad-meta">{product.reserved}</td>

      <td>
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

      <td className="ad-right">
        <Link
          href={`/admin/products/${product.productId}`}
          className="text-[var(--ad-ink-muted)] underline underline-offset-4 hover:text-ink"
        >
          Edit
        </Link>
      </td>
    </tr>
  );
}
