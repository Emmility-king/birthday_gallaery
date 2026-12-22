"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { CheckCircle2, Film, Loader2, Upload, X } from "lucide-react";
import type { PublicVideo } from "@/lib/supabase-wishes";

export type SupabaseUploadConfig = {
  url: string;
  publishableKey: string;
  bucket: string;
};

export const VIDEO_WISH_UPLOADED_EVENT = "lumiere:video-wish-uploaded";

const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MiB bucket limit

const EXTENSION_MIME_MAP: Record<string, string> = {
  mp4: "video/mp4",
  m4v: "video/x-m4v",
  mov: "video/quicktime",
  webm: "video/webm",
  ogv: "video/ogg",
  ogg: "video/ogg",
  "3gp": "video/3gpp",
  avi: "video/x-msvideo",
  mkv: "video/x-matroska",
  mpeg: "video/mpeg",
  mpg: "video/mpeg",
};

const ALLOWED_MIME_TYPES = new Set(Object.values(EXTENSION_MIME_MAP));

function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  if (dot === -1 || dot === fileName.length - 1) return "mp4";
  return fileName.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
}

function resolveMimeType(file: File): string | null {
  const raw = file.type.trim().toLowerCase();
  if (ALLOWED_MIME_TYPES.has(raw)) return raw;
  const ext = getExtension(file.name);
  return EXTENSION_MIME_MAP[ext] ?? null;
}

function stripExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return (dot > 0 ? fileName.slice(0, dot) : fileName).replace(/[_-]+/g, " ").trim();
}

function makeSlug(fileName: string): string {
  return (
    stripExtension(fileName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "wish"
  );
}

function encodeStoragePath(storagePath: string): string {
  return storagePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function buildHeaders(apiKey: string): Record<string, string> {
  if (apiKey.startsWith("sb_")) {
    return {
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`,
    };
  }
  return {
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`,
  };
}

function formatBytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function uploadFileWithProgress({
  config,
  storagePath,
  file,
  mimeType,
  onProgress,
}: {
  config: SupabaseUploadConfig;
  storagePath: string;
  file: File;
  mimeType: string;
  onProgress: (percent: number) => void;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const endpoint = `${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodeStoragePath(storagePath)}`;

    xhr.open("POST", endpoint, true);
    const headers = buildHeaders(config.publishableKey);
    Object.entries(headers).forEach(([key, value]) => xhr.setRequestHeader(key, value));
    xhr.setRequestHeader("Content-Type", mimeType);
    xhr.setRequestHeader("x-upsert", "false");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
        return;
      }
      let message = `Video upload failed (HTTP ${xhr.status}).`;
      try {
        const parsed = JSON.parse(xhr.responseText) as { message?: string; error?: string };
        if (parsed.message) message = parsed.message;
        else if (parsed.error) message = parsed.error;
      } catch {
        // ignore JSON parse failure
      }
      reject(new Error(message));
    };

    xhr.onerror = () => reject(new Error("Network error while uploading video."));
    xhr.onabort = () => reject(new Error("Video upload was cancelled."));
    xhr.send(file);
  });
}

type InsertedWishRow = {
  id: string;
  title: string;
  sender_name: string | null;
  message: string | null;
  storage_bucket: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number | null;
  download_name: string | null;
  sort_order: number;
  created_at: string;
};

export default function UploadWishDialog({
  open,
  config,
  onClose,
  onUploaded,
}: {
  open: boolean;
  config: SupabaseUploadConfig;
  onClose: () => void;
  onUploaded: (video: PublicVideo) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [videoMeta, setVideoMeta] = useState<{
    width?: number;
    height?: number;
    duration?: number;
  }>({});
  const [title, setTitle] = useState("");
  const [senderName, setSenderName] = useState("");
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<"idle" | "uploading" | "saving" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  const busy = status === "uploading" || status === "saving";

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
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function resetForm() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setVideoMeta({});
    setTitle("");
    setSenderName("");
    setMessage("");
    setProgress(0);
    setStatus("idle");
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (!selected) return;

    setError(null);

    if (selected.size === 0) {
      setError("That file appears to be empty.");
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setError(
        `This video is ${formatBytes(selected.size)}. Please choose a video under 50 MB (or compress it to MP4 first).`,
      );
      return;
    }
    if (!resolveMimeType(selected)) {
      setError("Please choose a supported video file (MP4, MOV, WebM, M4V, OGV, or AVI).");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextUrl = URL.createObjectURL(selected);
    setFile(selected);
    setPreviewUrl(nextUrl);
    setVideoMeta({});
    setStatus("idle");
    setProgress(0);
    if (!title.trim()) {
      setTitle(stripExtension(selected.name).slice(0, 120));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy) return;

    const mimeType = resolveMimeType(file);
    if (!mimeType) {
      setError("Unsupported video format.");
      return;
    }

    const cleanTitle = title.trim() || stripExtension(file.name) || "Birthday video wish";
    const ext = getExtension(file.name);
    const storagePath = `wishes/${crypto.randomUUID()}-${makeSlug(file.name)}.${ext}`;

    setError(null);
    setProgress(0);
    setStatus("uploading");

    try {
      await uploadFileWithProgress({
        config,
        storagePath,
        file,
        mimeType,
        onProgress: setProgress,
      });

      setStatus("saving");
      const response = await fetch(`${config.url}/rest/v1/video_wishes`, {
        method: "POST",
        headers: {
          ...buildHeaders(config.publishableKey),
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          title: cleanTitle,
          sender_name: senderName.trim() || null,
          message: message.trim() || null,
          storage_bucket: config.bucket,
          storage_path: storagePath,
          mime_type: mimeType,
          file_size_bytes: file.size,
          duration_seconds:
            videoMeta.duration && Number.isFinite(videoMeta.duration) && videoMeta.duration > 0
              ? Number(videoMeta.duration.toFixed(2))
              : null,
          width: videoMeta.width && videoMeta.width > 0 ? Math.round(videoMeta.width) : null,
          height: videoMeta.height && videoMeta.height > 0 ? Math.round(videoMeta.height) : null,
          download_name: file.name,
          is_published: true,
          sort_order: 0,
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Video uploaded, but saving details failed (HTTP ${response.status}): ${body}`);
      }

      const rows = (await response.json()) as InsertedWishRow[];
      const row = rows[0];
      if (!row) {
        throw new Error("Video uploaded, but Supabase did not return the saved record.");
      }

      const playbackUrl = `${config.url}/storage/v1/object/public/${encodeURIComponent(row.storage_bucket)}/${encodeStoragePath(row.storage_path)}`;
      const parsedCreatedAt = Date.parse(row.created_at);

      const newVideo: PublicVideo = {
        id: row.id,
        name: row.title,
        createdAt: Number.isNaN(parsedCreatedAt) ? Date.now() : parsedCreatedAt,
        size: row.file_size_bytes ?? file.size,
        url: playbackUrl,
        mimeType: row.mime_type || mimeType,
        downloadName: row.download_name ?? file.name,
        senderName: row.sender_name ?? undefined,
        message: row.message ?? undefined,
        sortOrder: row.sort_order ?? 0,
        source: "supabase",
      };

      setStatus("done");
      onUploaded(newVideo);
      resetForm();
      onClose();
    } catch (reason) {
      setStatus("idle");
      setError(reason instanceof Error ? reason.message : "Could not upload video wish.");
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
        aria-labelledby="upload-video-wish-title"
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-gold/25 bg-[#171722] p-6 shadow-2xl sm:p-8"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-[9px] tracking-[0.3em] text-gold">SHARE A VIDEO MEMORY</p>
            <h2 id="upload-video-wish-title" className="mt-2 font-display text-3xl text-white">
              Upload a video wish
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/55">
              Saved straight to the gallery so everyone can watch and replay it. Max 50 MB (MP4 recommended).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close upload dialog"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-white/70 hover:bg-white/15 hover:text-white disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="video-wish-file"
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gold/35 bg-black/25 px-4 py-6 text-center transition hover:border-gold/70 hover:bg-black/35"
            >
              {file ? (
                <>
                  <Film size={22} className="text-gold" />
                  <span className="max-w-full truncate text-sm font-medium text-white">
                    {file.name}
                  </span>
                  <span className="text-xs text-white/50">
                    {formatBytes(file.size)} · Click to choose a different video
                  </span>
                </>
              ) : (
                <>
                  <Upload size={22} className="text-gold" />
                  <span className="text-sm font-medium text-white">Choose a video file</span>
                  <span className="text-xs text-white/50">MP4, MOV, WebM, M4V · up to 50 MB</span>
                </>
              )}
            </label>
            <input
              ref={fileInputRef}
              id="video-wish-file"
              type="file"
              accept="video/mp4,video/webm,video/ogg,video/quicktime,video/x-m4v,video/3gpp,video/x-msvideo,video/x-matroska,video/mpeg,.mp4,.mov,.webm,.m4v,.ogv,.avi"
              onChange={handleFileChange}
              disabled={busy}
              className="sr-only"
            />
          </div>

          {previewUrl && (
            <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
              <video
                src={previewUrl}
                controls
                playsInline
                preload="metadata"
                onLoadedMetadata={(event) => {
                  const target = event.currentTarget;
                  setVideoMeta({
                    width: target.videoWidth || undefined,
                    height: target.videoHeight || undefined,
                    duration: Number.isFinite(target.duration) ? target.duration : undefined,
                  });
                }}
                className="max-h-52 w-full object-contain"
              />
            </div>
          )}

          <div>
            <label htmlFor="video-wish-title" className="mb-1.5 block text-xs text-white/70">
              Title
            </label>
            <input
              id="video-wish-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              maxLength={120}
              disabled={busy}
              placeholder="e.g. Happy Birthday Dad!"
              className="w-full rounded-xl border border-white/10 bg-black/25 px-4 py-2.5 text-sm text-white placeholder:text-white/30"
            />
          </div>

          <div>
            <label htmlFor="video-wish-sender" className="mb-1.5 block text-xs text-white/70">
              Your name <span className="text-white/40">(optional)</span>
            </label>
            <input
              id="video-wish-sender"
              value={senderName}
              onChange={(event) => setSenderName(event.target.value)}
              maxLength={80}
              disabled={busy}
              placeholder="Who is sending this wish?"
              className="w-full rounded-xl border border-white/10 bg-black/25 px-4 py-2.5 text-sm text-white placeholder:text-white/30"
            />
          </div>

          <div>
            <label htmlFor="video-wish-message" className="mb-1.5 block text-xs text-white/70">
              Short note <span className="text-white/40">(optional)</span>
            </label>
            <textarea
              id="video-wish-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={1000}
              rows={3}
              disabled={busy}
              placeholder="Add a caption to appear with your video…"
              className="w-full resize-y rounded-xl border border-white/10 bg-black/25 px-4 py-2.5 text-sm leading-relaxed text-white placeholder:text-white/30"
            />
          </div>

          {busy && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-white/70">
                <span className="inline-flex items-center gap-2">
                  <Loader2 size={13} className="animate-spin text-gold" />
                  {status === "saving" ? "Saving to gallery…" : "Uploading video…"}
                </span>
                <span>{progress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gold transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {status === "done" && (
            <p className="inline-flex items-center gap-2 text-xs text-emerald-300">
              <CheckCircle2 size={14} /> Uploaded! Adding it to the gallery…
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
              disabled={!file || busy}
              className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-medium text-ink transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {status === "saving"
                ? "Publishing…"
                : status === "uploading"
                  ? `Uploading ${progress}%`
                  : "Upload & Display"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
