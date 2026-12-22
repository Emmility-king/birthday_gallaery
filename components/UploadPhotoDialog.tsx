"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { CheckCircle2, ImagePlus, Loader2, Trash2, Upload, X } from "lucide-react";
import type { SupabaseUploadConfig } from "./UploadWishDialog";

export type UploadedCelebrantPhoto = {
  id: string;
  title: string;
  category: string;
  note: string;
  picture: string;
  isPortrait: boolean;
};

export const CELEBRANT_PHOTOS_UPLOADED_EVENT = "lumiere:celebrant-photos-uploaded";

const PHOTO_BUCKET = "celebrant-photos";
const MAX_PHOTO_BYTES = 15 * 1024 * 1024; // 15 MiB

const EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
};

const ALLOWED_MIMES = new Set(Object.values(EXT_TO_MIME));

const CATEGORY_PRESETS = [
  "FAMILY",
  "PARTNERSHIP",
  "LEADERSHIP",
  "FAITH",
  "SERVICE",
  "SPORT",
  "HONOR",
  "GRACE",
  "MEMORY",
];

type SelectedPhoto = {
  key: string;
  file: File;
  previewUrl: string;
  title: string;
  mimeType: string;
  isPortrait: boolean;
};

function getExt(name: string): string {
  const dot = name.lastIndexOf(".");
  if (dot === -1 || dot === name.length - 1) return "jpg";
  return name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
}

function resolveMime(file: File): string | null {
  const raw = file.type.trim().toLowerCase();
  if (ALLOWED_MIMES.has(raw)) return raw;
  return EXT_TO_MIME[getExt(file.name)] ?? null;
}

function stripExt(name: string): string {
  const dot = name.lastIndexOf(".");
  return (dot > 0 ? name.slice(0, dot) : name).replace(/[_-]+/g, " ").trim();
}

function makeSlug(name: string): string {
  return (
    stripExt(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "photo"
  );
}

function encodeStoragePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

function buildHeaders(apiKey: string): Record<string, string> {
  if (apiKey.startsWith("sb_")) return { apikey: apiKey };
  return { apikey: apiKey, Authorization: `Bearer ${apiKey}` };
}

function detectPortrait(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalHeight > img.naturalWidth);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

export default function UploadPhotoDialog({
  open,
  config,
  onClose,
  onUploaded,
}: {
  open: boolean;
  config: SupabaseUploadConfig;
  onClose: () => void;
  onUploaded: (photos: UploadedCelebrantPhoto[]) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<SelectedPhoto[]>([]);
  const [category, setCategory] = useState("MEMORY");
  const [note, setNote] = useState("");
  const [uploadedBy, setUploadedBy] = useState("");
  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [doneCount, setDoneCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, busy, onClose]);

  useEffect(() => {
    return () => {
      items.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
    // Cleanup only on unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function reset() {
    items.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setItems([]);
    setCategory("MEMORY");
    setNote("");
    setUploadedBy("");
    setBusy(false);
    setProgressText("");
    setDoneCount(0);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    setError(null);
    const rejected: string[] = [];
    const added: SelectedPhoto[] = [];

    for (const file of Array.from(fileList)) {
      const mime = resolveMime(file);
      if (!mime) {
        rejected.push(`${file.name} (unsupported format — use JPG, PNG, WebP, GIF, or AVIF)`);
        continue;
      }
      if (file.size === 0 || file.size > MAX_PHOTO_BYTES) {
        rejected.push(`${file.name} (must be between 1 byte and 15 MB)`);
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      const isPortrait = await detectPortrait(previewUrl);
      added.push({
        key: crypto.randomUUID(),
        file,
        previewUrl,
        title: stripExt(file.name).slice(0, 80) || "Celebrant Photo",
        mimeType: mime,
        isPortrait,
      });
    }

    if (added.length > 0) {
      setItems((prev) => [...prev, ...added]);
    }
    if (rejected.length > 0) {
      setError(`Skipped: ${rejected.join("; ")}`);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeItem(key: string) {
    setItems((prev) => {
      const target = prev.find((item) => item.key === key);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.key !== key);
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (items.length === 0 || busy) return;

    setBusy(true);
    setError(null);
    setDoneCount(0);

    const uploaded: UploadedCelebrantPhoto[] = [];
    const cleanCategory = category.trim().toUpperCase() || "MEMORY";
    const cleanNote = note.trim();
    const cleanUploader = uploadedBy.trim() || null;

    try {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        setProgressText(`Uploading photo ${i + 1} of ${items.length}…`);

        const ext = getExt(item.file.name);
        const storagePath = `photos/${crypto.randomUUID()}-${makeSlug(item.file.name)}.${ext}`;
        const uploadRes = await fetch(
          `${config.url}/storage/v1/object/${PHOTO_BUCKET}/${encodeStoragePath(storagePath)}`,
          {
            method: "POST",
            headers: {
              ...buildHeaders(config.publishableKey),
              "Content-Type": item.mimeType,
              "x-upsert": "false",
            },
            body: item.file,
          },
        );

        if (!uploadRes.ok) {
          const text = await uploadRes.text();
          throw new Error(`Upload failed for "${item.file.name}" (HTTP ${uploadRes.status}): ${text}`);
        }

        const insertRes = await fetch(`${config.url}/rest/v1/celebrant_photos`, {
          method: "POST",
          headers: {
            ...buildHeaders(config.publishableKey),
            "Content-Type": "application/json",
            Prefer: "return=representation",
          },
          body: JSON.stringify({
            title: item.title.trim() || "Celebrant Photo",
            category: cleanCategory,
            note: cleanNote,
            storage_bucket: PHOTO_BUCKET,
            storage_path: storagePath,
            mime_type: item.mimeType,
            file_size_bytes: item.file.size,
            is_portrait: item.isPortrait,
            uploaded_by: cleanUploader,
            is_published: true,
            sort_order: 0,
          }),
        });

        if (!insertRes.ok) {
          const text = await insertRes.text();
          throw new Error(`Uploaded "${item.file.name}", but saving details failed (HTTP ${insertRes.status}): ${text}`);
        }

        const rows = (await insertRes.json()) as Array<{
          id: string;
          title: string;
          category: string;
          note: string;
          storage_bucket: string;
          storage_path: string;
          is_portrait: boolean;
        }>;
        const row = rows[0];
        if (row) {
          uploaded.push({
            id: row.id,
            title: row.title,
            category: row.category,
            note: row.note,
            picture: `${config.url}/storage/v1/object/public/${encodeURIComponent(row.storage_bucket)}/${encodeStoragePath(row.storage_path)}`,
            isPortrait: row.is_portrait,
          });
        }
        setDoneCount(i + 1);
      }

      if (uploaded.length > 0) {
        onUploaded(uploaded);
      }
      reset();
      onClose();
    } catch (reason) {
      setBusy(false);
      setProgressText("");
      setError(reason instanceof Error ? reason.message : "Could not upload photos.");
      if (uploaded.length > 0) {
        onUploaded(uploaded);
      }
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 px-4 py-8 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-photo-dialog-title"
        className="max-h-full w-full max-w-2xl overflow-y-auto rounded-2xl border border-gold/25 bg-[#171722] p-6 shadow-2xl sm:p-8"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-[9px] tracking-[0.3em] text-gold">CELEBRANT GALLERY</p>
            <h2 id="upload-photo-dialog-title" className="mt-2 font-display text-3xl text-white">
              Upload birthday pictures
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/55">
              Select one or multiple photos of Micheal — they are saved to Supabase and shown in both the Spatial Corridor and Timeline.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close photo upload dialog"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-white/70 hover:bg-white/15 hover:text-white disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="celebrant-photo-files"
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gold/35 bg-black/25 px-4 py-6 text-center transition hover:border-gold/70 hover:bg-black/35"
            >
              <ImagePlus size={22} className="text-gold" />
              <span className="text-sm font-medium text-white">
                {items.length > 0 ? "Add more pictures" : "Choose one or more pictures"}
              </span>
              <span className="text-xs text-white/50">JPG, PNG, WebP, GIF, AVIF · up to 15 MB each</span>
            </label>
            <input
              ref={fileInputRef}
              id="celebrant-photo-files"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif,.jpg,.jpeg,.png,.webp,.gif,.avif"
              onChange={handleFiles}
              disabled={busy}
              className="sr-only"
            />
          </div>

          {items.length > 0 && (
            <div className="grid max-h-60 grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3">
              {items.map((item) => (
                <div
                  key={item.key}
                  className="overflow-hidden rounded-xl border border-white/10 bg-black/30"
                >
                  <div className="relative aspect-[4/3] bg-black">
                    <img
                      src={item.previewUrl}
                      alt={item.title}
                      className="size-full object-cover object-top"
                    />
                    {!busy && (
                      <button
                        type="button"
                        onClick={() => removeItem(item.key)}
                        aria-label={`Remove ${item.file.name}`}
                        className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/70 text-white/80 hover:bg-red-500/80 hover:text-white"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                  <input
                    value={item.title}
                    onChange={(event) => {
                      const next = event.target.value;
                      setItems((prev) =>
                        prev.map((entry) =>
                          entry.key === item.key ? { ...entry, title: next } : entry,
                        ),
                      );
                    }}
                    maxLength={80}
                    disabled={busy}
                    placeholder="Photo title"
                    className="w-full border-t border-white/10 bg-transparent px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/30"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="celebrant-photo-category" className="mb-1.5 block text-xs text-white/70">
                Category / label
              </label>
              <input
                id="celebrant-photo-category"
                list="celebrant-category-presets"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                maxLength={32}
                disabled={busy}
                placeholder="MEMORY"
                className="w-full rounded-xl border border-white/10 bg-black/25 px-4 py-2.5 text-sm text-white placeholder:text-white/30"
              />
              <datalist id="celebrant-category-presets">
                {CATEGORY_PRESETS.map((preset) => (
                  <option key={preset} value={preset} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="celebrant-photo-uploader" className="mb-1.5 block text-xs text-white/70">
                Uploaded by <span className="text-white/40">(optional)</span>
              </label>
              <input
                id="celebrant-photo-uploader"
                value={uploadedBy}
                onChange={(event) => setUploadedBy(event.target.value)}
                maxLength={80}
                disabled={busy}
                placeholder="Your name"
                className="w-full rounded-xl border border-white/10 bg-black/25 px-4 py-2.5 text-sm text-white placeholder:text-white/30"
              />
            </div>
          </div>

          <div>
            <label htmlFor="celebrant-photo-note" className="mb-1.5 block text-xs text-white/70">
              Caption / note <span className="text-white/40">(optional, applied to batch)</span>
            </label>
            <textarea
              id="celebrant-photo-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={1000}
              rows={2}
              disabled={busy}
              placeholder="A brief memory about these pictures…"
              className="w-full resize-y rounded-xl border border-white/10 bg-black/25 px-4 py-2.5 text-sm text-white placeholder:text-white/30"
            />
          </div>

          {busy && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-white/70">
                <span className="inline-flex items-center gap-2">
                  <Loader2 size={13} className="animate-spin text-gold" />
                  {progressText}
                </span>
                <span>
                  {doneCount}/{items.length}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gold transition-all duration-150"
                  style={{
                    width: `${items.length ? Math.round((doneCount / items.length) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>
          )}

          {doneCount > 0 && !busy && !error && (
            <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
              <CheckCircle2 size={14} /> Saved {doneCount} {doneCount === 1 ? "picture" : "pictures"} to gallery!
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-400/25 bg-red-950/40 px-3 py-2 text-xs text-red-200"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="rounded-full border border-white/15 px-4 py-2 text-xs text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={items.length === 0 || busy}
              className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-medium text-ink transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {busy
                ? `Uploading ${doneCount}/${items.length}`
                : `Upload ${items.length || ""} ${items.length === 1 ? "picture" : "pictures"}`}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
