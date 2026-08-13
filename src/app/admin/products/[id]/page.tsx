"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Card, ErrorNote, PageHeader, SuccessNote } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminApi, adminAuth, ApiError, type AdminProduct } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

/**
 * Ek product ka poora edit — details, price, GST, aur stock ki settings.
 *
 * "new" id pe yahi page naya product banata hai, taaki dono forms alag-alag
 * na likhne padein aur fields kabhi aapas mein alag na ho jaayein.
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
        <ErrorNote message="Aapke role ke paas products badalne ki permission nahi hai." />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={isNew ? "New product" : product?.name || "Product"}
        subtitle={isNew ? undefined : product?.slug}
        action={
          <Link href="/admin/products" className="text-body-sm underline underline-offset-4">
            Back to products
          </Link>
        }
      />

      <ErrorNote message={error} />
      <SuccessNote message={saved} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* ---- Details ---- */}
        <Card className="p-6">
          <h2 className="text-h4">Details</h2>
          <form onSubmit={saveDetails} className="mt-5 flex flex-col gap-4">
            {isNew && (
              <Field
                label="Slug"
                value={slug}
                onChange={setSlug}
                hint="URL mein aayega: /shop/tulsi. Baad mein badalna theek nahi — purane link toot jaate hain."
              />
            )}
            <Field label="Name" value={name} onChange={setName} />
            <Field
              label="Short name"
              value={shortName}
              onChange={setShortName}
              hint="Gift box tags pe dikhta hai — jaise 'Tulsi'"
            />
            <Field label="Size" value={size} onChange={setSize} hint="Jaise '250 g'" />
            <Field
              label="Short description"
              value={shortDescription}
              onChange={setShortDescription}
            />

            <div>
              <label className="text-body-sm opacity-70">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className="mt-2 w-full rounded-[6.8px] border border-black/15 bg-paper px-3 py-2 text-body-sm outline-none focus:border-black"
              />
              <p className="mt-1 text-body-sm opacity-50">Har line ek paragraph banegi.</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Price (₹)" value={unitPrice} onChange={setUnitPrice} type="number" />
              <Field
                label="Compare at (₹)"
                value={compareAtPrice}
                onChange={setCompareAtPrice}
                type="number"
                hint="Kaat kar dikhne wala daam"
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
              hint="Band karo to product site se hat jaayega, par purane orders waise ke waise rahenge."
            />

            <Button type="submit" variant="brand" size="brand" disabled={busy} className="mt-2 self-start">
              {busy ? "Saving…" : isNew ? "Create product" : "Save details"}
            </Button>
          </form>
        </Card>

        {/* ---- Stock ---- */}
        <Card className="p-6">
          <h2 className="text-h4">Stock</h2>

          {isNew ? (
            <p className="mt-5 text-body-sm opacity-60">
              Opening stock neeche daalo — product banate hi set ho jaayega.
            </p>
          ) : (
            <p className="mt-2 text-body-sm opacity-60">
              {product?.reserved ?? 0} units abhi checkout mein reserved hain.
            </p>
          )}

          <form onSubmit={isNew ? saveDetails : saveStock} className="mt-5 flex flex-col gap-4">
            <Field
              label={isNew ? "Opening stock" : "Units in stock"}
              value={onHand}
              onChange={setOnHand}
              type="number"
              hint={isNew ? undefined : "Godown mein ginti ke baad asli number likho."}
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
                  hint="Site pe bacha hua number tabhi dikhega jab stock isse kam ho. 0 karo to kabhi nahi dikhega."
                />

                <Toggle
                  label="Allow backorder"
                  checked={allowBackorder}
                  onChange={setAllowBackorder}
                  hint="On karo to stock 0 hone par bhi order liya jaayega."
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
  return (
    <div>
      <label className="text-body-sm opacity-70">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "mt-2 w-full rounded-[6.8px] border border-black/15 bg-paper px-3 py-2",
          "text-body-sm outline-none transition-colors focus:border-black",
        )}
      />
      {hint && <p className="mt-1 text-body-sm opacity-50">{hint}</p>}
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
    <div>
      <label className="flex cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="size-4"
        />
        <span className="text-body-sm">{label}</span>
      </label>
      {hint && <p className="mt-1 text-body-sm opacity-50">{hint}</p>}
    </div>
  );
}
