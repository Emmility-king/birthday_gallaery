"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Heart, X } from "lucide-react";

type Wish = { id: string; name: string; message: string; createdAt: number };
const STORAGE_KEY = "lumiere-written-birthday-wishes";

export default function BirthdayWishDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      setWishes(saved ? JSON.parse(saved) as Wish[] : []);
    } catch {
      setWishes([]);
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!message.trim()) return;
    const next = [{ id: crypto.randomUUID(), name: name.trim() || "A friend", message: message.trim(), createdAt: Date.now() }, ...wishes];
    setWishes(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setName("");
    setMessage("");
    onClose();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 py-8 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="birthday-wish-title" className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-gold/20 bg-[#171722] p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-[9px] tracking-[0.3em] text-gold">A LITTLE LOVE TO KEEP</p>
            <h2 id="birthday-wish-title" className="mt-2 font-display text-3xl text-white">Write your birthday wish</h2>
            <p className="mt-2 text-xs leading-relaxed text-white/55">For Mike Favour Agbadi Olafisoye</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close birthday wish form" className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-white/70 hover:bg-white/15 hover:text-white"><X size={16} /></button>
        </div>

        <form onSubmit={submit}>
          <label htmlFor="birthday-wish-name" className="mb-2 block text-xs text-white/70">Your name <span className="text-white/40">(optional)</span></label>
          <input id="birthday-wish-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={60} placeholder="Who is wishing?" className="mb-4 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white placeholder:text-white/30" />
          <label htmlFor="birthday-wish-message" className="mb-2 block text-xs text-white/70">Your birthday message</label>
          <textarea id="birthday-wish-message" value={message} onChange={(event) => setMessage(event.target.value)} required maxLength={1000} rows={5} placeholder="Write something heartfelt…" className="w-full resize-y rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm leading-relaxed text-white placeholder:text-white/30" />
          <div className="mt-4 flex items-center justify-between gap-4">
            <span className="text-[10px] text-white/40">{message.length}/1000</span>
            <button type="submit" disabled={!message.trim()} className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-medium text-ink transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"><Heart size={14} /> Save wish</button>
          </div>
        </form>

        {wishes.length > 0 && <p className="mt-5 border-t border-white/10 pt-4 text-xs text-white/45">{wishes.length} birthday {wishes.length === 1 ? "wish" : "wishes"} saved on this device.</p>}
      </section>
    </div>
  );
}
