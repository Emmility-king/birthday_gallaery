"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Heart, Loader2, X } from "lucide-react";
import type { BirthdayLetter } from "@/lib/supabase-content";
import type { SupabaseUploadConfig } from "./UploadWishDialog";

export const BIRTHDAY_LETTER_ADDED_EVENT = "lumiere:birthday-letter-added";

type LocalWish = { id: string; name: string; message: string; createdAt: number };
const STORAGE_KEY = "lumiere-written-birthday-wishes";

function buildHeaders(apiKey: string): Record<string, string> {
  if (apiKey.startsWith("sb_")) return { apikey: apiKey };
  return { apikey: apiKey, Authorization: `Bearer ${apiKey}` };
}

export default function BirthdayWishDialog({
  open,
  onClose,
  uploadConfig = null,
}: {
  open: boolean;
  onClose: () => void;
  uploadConfig?: SupabaseUploadConfig | null;
}) {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, saving, onClose]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanMessage = message.trim();
    if (!cleanMessage || saving) return;

    const cleanName = name.trim() || "A friend";
    setError(null);
    setSaving(true);

    try {
      if (uploadConfig) {
        const response = await fetch(`${uploadConfig.url}/rest/v1/birthday_letters`, {
          method: "POST",
          headers: {
            ...buildHeaders(uploadConfig.publishableKey),
            "Content-Type": "application/json",
            Prefer: "return=representation",
          },
          body: JSON.stringify({
            title: "Birthday Wish",
            sender_name: cleanName,
            body: cleanMessage,
            is_featured: false,
            is_published: true,
            sort_order: 0,
          }),
        });

        if (!response.ok) {
          const text = await response.text();
          throw new Error(`Could not save your birthday wish (HTTP ${response.status}): ${text}`);
        }

        const rows = (await response.json()) as Array<{
          id: string;
          slug: string | null;
          title: string;
          sender_name: string;
          body: string;
          signature: string | null;
          is_featured: boolean;
          created_at: string;
        }>;
        const row = rows[0];
        if (row) {
          const letter: BirthdayLetter = {
            id: row.id,
            slug: row.slug,
            title: row.title,
            senderName: row.sender_name,
            body: row.body,
            signature: row.signature,
            isFeatured: Boolean(row.is_featured),
            createdAt: row.created_at,
          };
          window.dispatchEvent(
            new CustomEvent<BirthdayLetter>(BIRTHDAY_LETTER_ADDED_EVENT, { detail: letter }),
          );
        }
      } else {
        const saved = localStorage.getItem(STORAGE_KEY);
        const existing = saved ? (JSON.parse(saved) as LocalWish[]) : [];
        const next = [
          { id: crypto.randomUUID(), name: cleanName, message: cleanMessage, createdAt: Date.now() },
          ...existing,
        ];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      }

      setName("");
      setMessage("");
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save your birthday wish.");
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 py-8 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="birthday-wish-title"
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-gold/20 bg-[#171722] p-6 shadow-2xl sm:p-8"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-[9px] tracking-[0.3em] text-gold">A LITTLE LOVE TO KEEP</p>
            <h2 id="birthday-wish-title" className="mt-2 font-display text-3xl text-white">
              Write your birthday wish
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/55">
              For Mike Favour Agbadi Olafisoye
              {uploadConfig ? " · Saved to the Birthday Letter wall for everyone to read" : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close birthday wish form"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-white/70 hover:bg-white/15 hover:text-white disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={submit}>
          <label htmlFor="birthday-wish-name" className="mb-2 block text-xs text-white/70">
            Your name <span className="text-white/40">(optional)</span>
          </label>
          <input
            id="birthday-wish-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            disabled={saving}
            placeholder="Who is wishing?"
            className="mb-4 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white placeholder:text-white/30"
          />
          <label htmlFor="birthday-wish-message" className="mb-2 block text-xs text-white/70">
            Your birthday message
          </label>
          <textarea
            id="birthday-wish-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            required
            maxLength={5000}
            rows={5}
            disabled={saving}
            placeholder="Write something heartfelt…"
            className="w-full resize-y rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm leading-relaxed text-white placeholder:text-white/30"
          />
          {error && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-red-400/25 bg-red-950/40 px-3 py-2 text-xs text-red-200"
            >
              {error}
            </p>
          )}
          <div className="mt-4 flex items-center justify-between gap-4">
            <span className="text-[10px] text-white/40">{message.length}/5000</span>
            <button
              type="submit"
              disabled={!message.trim() || saving}
              className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-medium text-ink transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Heart size={14} />}
              {saving ? "Saving…" : "Save wish"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
