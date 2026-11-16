"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ArrowLeft } from "lucide-react";

import {
  Card,
  CardHeader,
  ErrorNote,
  inputClass,
  PageHeader,
  SuccessNote,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminApi, adminAuth, ApiError, type AdminProduct } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

/**
 * Ek product ka poora edit — details, price, GST, aur stock ki settings.
 *
 * On the "new" id this same page creates a product, so the two forms are
 * never written twice and their fields can never drift apart.
 */
export default function AdminProductEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const isNew = params.id === "new";
  const productId = isNew ? 0 : Number(params.id);

  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Details
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [size, setSize] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [hsnCode, setHsnCode] = useState("0409");
  const [gstRate, setGstRate] = useState("5");
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState("0");

  // Stock
  const [onHand, setOnHand] = useState("0");
  const [lowStockThreshold, setLowStockThreshold] = useState("5");
  const [showStockCountBelow, setShowStockCountBelow] = useState("10");
  const [allowBackorder, setAllowBackorder] = useState(false);

  const canManage = adminAuth.can("manage");

  useEffect(() => {
    if (isNew) return;

    let cancelled = false;

    adminApi
      .product(productId)
      .then((p) => {
        if (cancelled) return;
        setProduct(p);
        setSlug(p.slug);
        setName(p.name);
        setShortName(p.shortName);
        setSize(p.size ?? "");
        setUnitPrice(String(p.unitPrice));
        setCompareAtPrice(p.compareAtPrice ? String(p.compareAtPrice) : "");
        setHsnCode(p.hsnCode);
        setGstRate(String(p.gstRatePercent));
        setIsActive(p.isActive);
        setSortOrder(String(p.sortOrder));
        setOnHand(String(p.onHand));
        setLowStockThreshold(String(p.lowStockThreshold));
        setShowStockCountBelow(String(p.showStockCountBelow ?? p.lowStockThreshold));
        setAllowBackorder(p.allowBackorder);
      })
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : "Could not load."));

    return () => {
      cancelled = true;
    };
  }, [isNew, productId]);

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(null);

    try {
      if (isNew) {
        const created = await adminApi.createProduct({
          slug: slug.trim(),
          name: name.trim(),
          shortName: shortName.trim(),
          shortDescription: shortDescription.trim() || null,
          // Har line ek paragraph
          description: description.split("\n").map((l) => l.trim()).filter(Boolean),
          size: size.trim() || null,
          unitPrice: Number(unitPrice),
          compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
          hsnCode: hsnCode.trim(),
          gstRatePercent: Number(gstRate),
          isActive,
          sortOrder: Number(sortOrder),
          openingStock: Number(onHand) || 0,
        });

        router.replace(`/admin/products/${created.productId}`);
        return;
      }

      const updated = await adminApi.updateProduct(productId, {
        name: name.trim(),
        shortName: shortName.trim(),
        shortDescription: shortDescription.trim() || null,
        description: description.split("\n").map((l) => l.trim()).filter(Boolean),
        size: size.trim() || null,
        unitPrice: Number(unitPrice),
        compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
        hsnCode: hsnCode.trim(),
        gstRatePercent: Number(gstRate),
        isActive,
        sortOrder: Number(sortOrder),
      });

      setProduct(updated);
      setSaved("Details save ho gaye.");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function saveStock(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(null);

    try {
      const updated = await adminApi.setInventory(productId, {
        onHand: Number(onHand),
        lowStockThreshold: Number(lowStockThreshold),
        showStockCountBelow: Number(showStockCountBelow),
        allowBackorder,
        note: "Admin update",
      });

      setProduct(updated);
      setSaved("Stock settings save ho gayi.");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save stock.");
    } finally {
      setBusy(false);
    }
  }

  if (!canManage) {
    return (
      <>
        <PageHeader title="Product" />
        <ErrorNote message="Your role does not have permission to edit products." />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={isNew ? "New product" : product?.name || "Product"}
        subtitle={isNew ? undefined : product?.slug}
        action={
          <Link
            href="/admin/products"
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] px-3 text-[length:var(--ad-fs-md)] transition-colors duration-150 hover:bg-[var(--ad-hover)]"
          >
            <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
            Back to products
          </Link>
        }
      />

      <ErrorNote message={error} />
      <SuccessNote message={saved} />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {/* ---- Details ---- */}
        <Card>
          <CardHeader title="Details" description="What customers see on the site." />
          <form onSubmit={saveDetails} className="flex flex-col gap-4 px-5 py-5">
            {isNew && (
              <Field
                label="Slug"
                value={slug}
                onChange={setSlug}
                hint="Appears in the URL: /shop/tulsi. Changing it later breaks existing links."
              />
            )}
            <Field label="Name" value={name} onChange={setName} />
            <Field
              label="Short name"
              value={shortName}
              onChange={setShortName}
              hint="Shown on gift box tags — for example 'Tulsi'"
            />
            <Field label="Size" value={size} onChange={setSize} hint="For example '250 g'" />
            <Field
              label="Short description"
              value={shortDescription}
              onChange={setShortDescription}
            />

            <div>
              <label htmlFor="description" className="ad-label mb-1.5 block">
                Description
              </label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className={cn(inputClass, "h-auto py-2 leading-relaxed")}
              />
              <p className="ad-meta mt-1.5 text-[length:var(--ad-fs-sm)]">
                Each line becomes its own paragraph.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Price (₹)" value={unitPrice} onChange={setUnitPrice} type="number" />
              <Field
                label="Compare at (₹)"
                value={compareAtPrice}
                onChange={setCompareAtPrice}
                type="number"
                hint="The struck-through price"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="HSN code" value={hsnCode} onChange={setHsnCode} />
              <Field label="GST %" value={gstRate} onChange={setGstRate} type="number" />
            </div>

            <Field label="Sort order" value={sortOrder} onChange={setSortOrder} type="number" />

            <Toggle
              label="Show on the site"
              checked={isActive}
              onChange={setIsActive}
              hint="Switch off and the product leaves the site; existing orders are unaffected."
            />

            <Button type="submit" variant="brand" size="brand" disabled={busy} className="mt-2 self-start">
              {busy ? "Saving…" : isNew ? "Create product" : "Save details"}
            </Button>
          </form>
        </Card>

        {/* ---- Stock ---- */}
        <Card>
          <CardHeader
            title="Stock"
            description={
              isNew
                ? "Set the opening stock below — it is applied the moment the product is created."
                : `${product?.reserved ?? 0} units are reserved in checkouts right now.`
            }
          />

          <form onSubmit={isNew ? saveDetails : saveStock} className="flex flex-col gap-4 px-5 py-5">
            <Field
              label={isNew ? "Opening stock" : "Units in stock"}
              value={onHand}
              onChange={setOnHand}
              type="number"
              hint={isNew ? undefined : "Enter the true count after a stock check."}
            />

            {!isNew && (
              <>
                <Field
                  label="Low stock alert below"
                  value={lowStockThreshold}
                  onChange={setLowStockThreshold}
                  type="number"
                  hint="Isse neeche jaate hi dashboard pe alert aayega."
                />

                <Field
                  label={'Show "Only N available" below'}
                  value={showStockCountBelow}
                  onChange={setShowStockCountBelow}
                  type="number"
                  hint="The site shows units left only once stock falls below this. Set 0 to never show it."
                />

                <Toggle
                  label="Allow backorder"
                  checked={allowBackorder}
                  onChange={setAllowBackorder}
                  hint="Switch on to keep accepting orders even at zero stock."
                />

                <Button type="submit" variant="brand" size="brand" disabled={busy} className="mt-2 self-start">
                  {busy ? "Saving…" : "Save stock"}
                </Button>
              </>
            )}
          </form>
        </Card>
      </div>
    </>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  hint?: string;
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <div>
      <label htmlFor={id} className="ad-label mb-1.5 block">
        {label}
      </label>
      <input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />
      {hint && <p className="ad-meta mt-1.5 text-[length:var(--ad-fs-sm)]">{hint}</p>}
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}) {
  return (
    <div className="rounded-[var(--ad-radius-sm)] border border-[var(--ad-line)] bg-[var(--ad-canvas)] px-3.5 py-3">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 size-4 accent-[var(--brand)]"
        />
        <span>
          <span className="block text-[length:var(--ad-fs-base)] font-medium">{label}</span>
          {hint && (
            <span className="ad-meta mt-0.5 block text-[length:var(--ad-fs-sm)]">{hint}</span>
          )}
        </span>
      </label>
    </div>
  );
}
