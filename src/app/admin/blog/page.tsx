"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  Badge,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorNote,
  Field,
  inputClass,
  LoadingRows,
  PageHeader,
  SuccessNote,
  TableScroll,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminApi, adminAuth, ApiError, type AdminBlogPost, type SaveBlogPost } from "@/lib/admin-api";

/* The API sends UTC without a "Z"; add it, or the browser reads it as local time. */
const fmtDate = (s: string | null) =>
  s ? new Date(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s}Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";

const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const PICTURE_ACCEPT = PICTURE_TYPES.join(",");
const MAX_PICTURE = 5 * 1024 * 1024; // the API refuses more
const fileInputClass =
  "text-sm file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-[var(--ad-line-strong)] file:bg-[var(--ad-surface)] file:px-3 file:py-1.5 file:text-sm file:font-medium";

const pad = (n: number) => String(n).padStart(2, "0");
const toDateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** The API's UTC time (sent without a "Z") as the browser's local yyyy-mm-dd, for the date box. */
const dateOf = (s: string | null | undefined) =>
  s ? toDateInput(new Date(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s}Z`)) : "";

const BLANK: SaveBlogPost = { title: "", excerpt: "", body: "", coverImageUrl: "", isPublished: false };

/**
 * The Blog screen: write a post, add pictures and links, publish or hide it. Shoppers see published
 * posts at /blog. A post's web address comes from its title the first time it is saved and never
 * changes, so a shared link keeps working. The body is plain text; the markers are explained under it.
 */
export default function AdminBlogPage() {
  const [posts, setPosts] = useState<AdminBlogPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: number | null; form: SaveBlogPost } | null>(null);
  const [deleting, setDeleting] = useState<AdminBlogPost | null>(null);
  const canManage = adminAuth.can("manage");

  const load = useCallback(() => {
    adminApi
      .blogPosts()
      .then((p) => { setPosts(p); setError(null); })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Could not load the posts."));
  }, []);

  useEffect(load, [load]);

  const toForm = (p: AdminBlogPost): SaveBlogPost => ({
    title: p.title, excerpt: p.excerpt ?? "", body: p.body, coverImageUrl: p.coverImageUrl ?? "", isPublished: p.isPublished,
    publishedAt: p.publishedAt,
  });

  async function toggle(p: AdminBlogPost) {
    try {
      await adminApi.updateBlogPost(p.blogPostId, { ...toForm(p), isPublished: !p.isPublished });
      setSaved(`"${p.title}" is now ${p.isPublished ? "hidden" : "published"}.`);
      setError(null);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not change the post.");
    }
  }

  async function remove(p: AdminBlogPost) {
    setDeleting(null);
    try {
      await adminApi.deleteBlogPost(p.blogPostId);
      setSaved(`"${p.title}" deleted.`);
      setError(null);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not delete the post.");
    }
  }

  return (
    <>
      <PageHeader
        title="Blog"
        subtitle="Posts shown at /blog. A post is visible to shoppers only while it is published."
        action={canManage && <Button variant="brand" size="brand" onClick={() => setEditing({ id: null, form: BLANK })}>New post</Button>}
      />

      <ErrorNote message={error} />
      <SuccessNote message={saved} />

      <Card>
        {posts === null ? (
          <LoadingRows />
        ) : posts.length === 0 ? (
          <EmptyState message="No posts yet." hint="Press New post to write the first one." />
        ) : (
          <TableScroll minWidth={760}>
            <thead>
              <tr><th>Post</th><th>Address</th><th>Published</th><th>Status</th><th aria-label="Actions" /></tr>
            </thead>
            <tbody>
              {posts.map((p) => (
                <tr key={p.blogPostId}>
                  <td>
                    <p className="font-semibold">{p.title}</p>
                    {p.excerpt && <p className="ad-meta">{p.excerpt}</p>}
                  </td>
                  <td className="ad-meta">/blog/{p.slug}</td>
                  <td className="ad-meta">{fmtDate(p.publishedAt) || "Never"}</td>
                  <td><Badge tone={p.isPublished ? "good" : "neutral"}>{p.isPublished ? "Published" : "Draft"}</Badge></td>
                  <td className="whitespace-nowrap text-right">
                    {canManage && (
                      <span className="inline-flex gap-1.5">
                        {p.isPublished && (
                          <Button variant="outline" size="sm" onClick={() => window.open(`/blog/${p.slug}`, "_blank", "noopener")}>View</Button>
                        )}
                        <Button variant="outline" size="sm" onClick={() => setEditing({ id: p.blogPostId, form: toForm(p) })}>Edit</Button>
                        <Button variant="outline" size="sm" onClick={() => toggle(p)}>{p.isPublished ? "Hide" : "Publish"}</Button>
                        <Button variant="destructive" size="sm" onClick={() => setDeleting(p)}>Delete</Button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableScroll>
        )}
      </Card>

      {editing && (
        <PostDialog
          key={editing.id ?? "new"}
          id={editing.id}
          initial={editing.form}
          onClose={() => setEditing(null)}
          onSaved={(msg) => { setEditing(null); setSaved(msg); setError(null); load(); }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete "${deleting?.title ?? ""}"?`}
        body="This removes the post for good and its address stops working. To only take it off the site, hide it instead."
        confirmLabel="Delete"
        onConfirm={() => deleting && remove(deleting)}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}

function PostDialog({ id, initial, onClose, onSaved }: { id: number | null; initial: SaveBlogPost; onClose: () => void; onSaved: (message: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [f, setF] = useState<SaveBlogPost>(initial);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const initialDate = dateOf(initial.publishedAt);
  const [date, setDate] = useState(initialDate);
  const caret = useRef<number | null>(null); // where the cursor was in the post text; null = add at the end
  const isNew = id === null;

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const set = <K extends keyof SaveBlogPost>(k: K, v: SaveBlogPost[K]) => setF((p) => ({ ...p, [k]: v }));

  /** Uploads the chosen files in order and returns their addresses. Stops at the first bad file and says why. */
  async function upload(files: FileList | null): Promise<string[]> {
    const urls: string[] = [];
    const chosen = Array.from(files ?? []);
    if (chosen.length === 0) return urls;
    setUploading(true);
    setProblem(null);
    try {
      for (const file of chosen) {
        if (!PICTURE_TYPES.includes(file.type)) throw new Error(`"${file.name}" is not a JPG, PNG, WebP or GIF picture.`);
        if (file.size > MAX_PICTURE) throw new Error(`"${file.name}" is over 5 MB. Make it smaller and try again.`);
        urls.push((await adminApi.uploadBlogImage(file)).url);
      }
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Could not upload the picture.");
    } finally {
      setUploading(false);
    }
    return urls;
  }

  async function pickCover(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const [url] = await upload(input.files);
    input.value = "";
    if (url) set("coverImageUrl", url);
  }

  /** Puts each picture on its own line, at the cursor in the post text (or at the end). */
  async function addPictures(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const urls = await upload(input.files);
    input.value = "";
    // The cover is already shown beside the title, so the same picture is not added to the text as well.
    const fresh = urls.filter((u) => u !== f.coverImageUrl);
    if (fresh.length < urls.length) setProblem("That picture is already the cover, so it was not added to the text again.");
    if (fresh.length === 0) return;
    // Read the cursor now: the updater below runs later, after it has been cleared.
    const cursor = caret.current;
    caret.current = null;
    setF((p) => {
      const at = Math.min(cursor ?? p.body.length, p.body.length);
      const pictures = fresh.map((u) => `![](${u})`).join("\n\n");
      return { ...p, body: [p.body.slice(0, at).trimEnd(), pictures, p.body.slice(at).trimStart()].filter(Boolean).join("\n\n") };
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      const body: SaveBlogPost = {
        ...f,
        title: f.title.trim(),
        excerpt: f.excerpt?.trim() || null,
        coverImageUrl: f.coverImageUrl?.trim() || null,
        // Only a date the admin actually picked is sent (noon UTC, so it reads as the same day in any timezone);
        // otherwise null makes the API keep the current date, or use today's the first time it goes live.
        publishedAt: date && date !== initialDate ? `${date}T12:00:00Z` : null,
      };
      if (isNew) await adminApi.createBlogPost(body);
      else await adminApi.updateBlogPost(id, body);
      onSaved(`"${body.title}" saved${body.isPublished ? " and published" : " as a draft"}.`);
    } catch (err) {
      if (err instanceof ApiError) {
        const fields = err.fieldErrors ? Object.values(err.fieldErrors).flat().join(" ") : "";
        setProblem(fields || err.message);
      } else setProblem("Could not save the post.");
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(44rem,calc(100vw-2rem))] rounded-[var(--ad-radius)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] p-0 text-[var(--ad-ink)] backdrop:bg-black/40"
    >
      <form onSubmit={submit} className="grid gap-4 p-6">
        <h2 className="ad-h2">{isNew ? "New post" : "Edit post"}</h2>
        <ErrorNote message={problem} />

        <Field label="Title" htmlFor="bp-title" hint={isNew ? "The web address is made from this and cannot be changed later." : undefined}>
          <input id="bp-title" required maxLength={160} value={f.title} onChange={(e) => set("title", e.target.value)} className={inputClass} />
        </Field>

        <Field label="Short summary" htmlFor="bp-excerpt" hint="Shown on the blog list and in search results. Optional.">
          <input id="bp-excerpt" maxLength={320} value={f.excerpt ?? ""} onChange={(e) => set("excerpt", e.target.value)} className={inputClass} />
        </Field>

        <Field label="Cover picture" htmlFor="bp-cover" hint="Upload the image without a background (a transparent PNG is preferred). Shown beside the title and on the blog list. JPG, PNG, WebP or GIF, up to 5 MB. Optional.">
          <div className="flex flex-wrap items-center gap-3">
            {f.coverImageUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- an uploaded picture hosted on S3, not a static asset
              <img src={f.coverImageUrl} alt="Cover preview" className="h-20 w-32 rounded-md border border-[var(--ad-line)] object-cover" />
            )}
            <input id="bp-cover" type="file" accept={PICTURE_ACCEPT} onChange={pickCover} disabled={uploading} className={fileInputClass} />
            {f.coverImageUrl && (
              <Button type="button" variant="outline" size="sm" onClick={() => set("coverImageUrl", "")}>Remove</Button>
            )}
          </div>
        </Field>

        <Field label="Post" htmlFor="bp-body">
          <textarea
            id="bp-body" required rows={10} style={{ height: "auto", minHeight: "12rem" }} value={f.body}
            onChange={(e) => set("body", e.target.value)}
            onBlur={(e) => { caret.current = e.currentTarget.selectionStart; }}
            className={`${inputClass} font-mono text-[0.9em] leading-relaxed`}
          />
        </Field>
        <div className="-mt-2 flex flex-wrap items-center gap-3">
          <input id="bp-pictures" type="file" multiple accept={PICTURE_ACCEPT} onChange={addPictures} disabled={uploading} aria-label="Add pictures to the post" className={fileInputClass} />
          <span className="ad-meta">{uploading ? "Uploading…" : "Upload images without a background (a transparent PNG is preferred). Pick one or more; each goes on its own line where your cursor is."}</span>
        </div>
        <p className="ad-meta -mt-2">
          Leave a blank line between paragraphs. <code>## Heading</code> makes a heading. A picture is a line like <code>![caption](https://…)</code>: type a caption between the brackets, or leave them empty for none.
          {" "}<code>[link text](https://…)</code> makes a link.
        </p>

        <Field
          label="Post date"
          htmlFor="bp-date"
          hint={initialDate ? "The date shown on the post. Pick another day to change it; it cannot be in the future." : "The date shown on the post. Leave it empty to use today's date when the post is published."}
        >
          <input id="bp-date" type="date" max={toDateInput(new Date())} value={date} onChange={(e) => setDate(e.target.value)} className={`${inputClass} sm:max-w-[14rem]`} />
        </Field>

        <label className="flex items-start gap-2.5">
          <input type="checkbox" checked={f.isPublished} onChange={(e) => set("isPublished", e.target.checked)} className="mt-1 size-4" />
          <span>
            <span className="font-medium">Published</span>
            <span className="ad-meta block">Off = a draft only you can see here. On = visible to everyone at /blog.</span>
          </span>
        </label>

        <div className="flex justify-end gap-2.5 pt-1">
          <Button type="button" variant="outline" onClick={() => ref.current?.close()}>Cancel</Button>
          <Button type="submit" variant="brand" size="brand" disabled={busy || uploading}>{busy ? "Saving…" : "Save post"}</Button>
        </div>
      </form>
    </dialog>
  );
}
