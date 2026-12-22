"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import type { BirthdayLetter } from "@/lib/supabase-content";
import { BIRTHDAY_LETTER_ADDED_EVENT } from "./BirthdayWishDialog";

export default function LettersWall({
  featured,
  initialWishes,
}: {
  featured: BirthdayLetter;
  initialWishes: BirthdayLetter[];
}) {
  const [wishes, setWishes] = useState<BirthdayLetter[]>(initialWishes);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onAdded = (event: Event) => {
      const detail = (event as CustomEvent<BirthdayLetter>).detail;
      if (!detail?.id || detail.isFeatured) return;
      setWishes((current) => [
        detail,
        ...current.filter((item) => item.id !== detail.id),
      ]);
    };
    window.addEventListener(BIRTHDAY_LETTER_ADDED_EVENT, onAdded);
    return () => window.removeEventListener(BIRTHDAY_LETTER_ADDED_EVENT, onAdded);
  }, []);

  const handleDelete = async (wish: BirthdayLetter) => {
    if (!window.confirm(`Permanently remove the wish from "${wish.senderName}"?`)) {
      return;
    }
    const password = window.prompt("Enter the admin password to delete this birthday wish.");
    if (password === null) return;

    setError(null);
    setDeletingId(wish.id);
    try {
      const response = await fetch("/api/letters", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: wish.id, password }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        throw new Error(data?.error ?? `Could not delete this wish (HTTP ${response.status}).`);
      }
      setWishes((current) => current.filter((item) => item.id !== wish.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete this wish.");
    } finally {
      setDeletingId(null);
    }
  };

  const paragraphs = featured.body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <main className="min-h-screen px-6 pb-24 pt-28">
      <section className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-panel/70 p-8 sm:p-12">
        <p className="text-[10px] tracking-[0.35em] text-gold">BIRTHDAY LETTER</p>
        <h1 className="mt-4 font-display text-4xl text-white sm:text-5xl">
          {featured.title}
        </h1>
        <div className="mt-8 space-y-5 text-sm leading-8 text-white/70">
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
          {featured.signature && (
            <p className="pt-4 font-display text-xl text-gold">{featured.signature}</p>
          )}
        </div>
      </section>

      <section className="mx-auto mt-12 max-w-2xl">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] tracking-[0.35em] text-gold">
              WRITTEN WISHES &amp; LETTERS
            </p>
            <h2 className="mt-2 font-display text-2xl text-white sm:text-3xl">
              From family &amp; friends
            </h2>
          </div>
          <span className="text-xs text-white/45">
            {wishes.length} {wishes.length === 1 ? "note" : "notes"}
          </span>
        </div>

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-red-400/25 bg-ink/80 px-4 py-2 text-xs text-red-200"
          >
            {error}
          </p>
        )}

        {wishes.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-panel/40 p-8 text-center text-sm text-white/50">
            No written birthday wishes yet. Tap the pencil button in the top bar to leave the first note for Micheal.
          </div>
        ) : (
          <div className="grid gap-4">
            {wishes.map((wish) => (
              <article
                key={wish.id}
                className="rounded-2xl border border-white/10 bg-panel/60 p-6 backdrop-blur"
              >
                <div className="flex items-start justify-between gap-4">
                  <p className="whitespace-pre-line text-sm leading-7 text-white/75">
                    {wish.body}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleDelete(wish)}
                    disabled={deletingId === wish.id}
                    aria-label={`Delete wish from ${wish.senderName}`}
                    title="Requires the admin password; deletes this wish from the site and database."
                    className="grid size-8 shrink-0 place-items-center rounded-full border border-white/15 bg-black/30 text-white/60 hover:bg-red-500/50 hover:text-white disabled:cursor-wait disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                  <p className="font-display text-base text-gold">
                    — {wish.senderName}
                  </p>
                  <time className="text-[10px] tracking-wider text-white/40">
                    {new Date(wish.createdAt).toLocaleDateString()}
                  </time>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
