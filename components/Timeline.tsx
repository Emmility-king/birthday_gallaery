"use client";

import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import {
  buildFrameFromPhoto,
  frames as fallbackFrames,
  type FrameData,
} from "@/lib/frames";
import {
  CELEBRANT_PHOTOS_UPLOADED_EVENT,
  type UploadedCelebrantPhoto,
} from "./UploadPhotoDialog";

export default function Timeline({
  initialFrames = fallbackFrames,
}: {
  initialFrames?: FrameData[];
}) {
  const [frames, setFrames] = useState<FrameData[]>(initialFrames);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timeline = useRef<HTMLOListElement>(null);
  const reduce = useReducedMotion();

  const handleDelete = async (frame: FrameData) => {
    if (!frame.id) return;
    if (!window.confirm(`Permanently remove "${frame.title}" from the website and database?`)) {
      return;
    }
    const password = window.prompt("Enter the admin password to delete this picture.");
    if (password === null) return;

    setError(null);
    setDeletingId(frame.id);
    try {
      const response = await fetch("/api/photos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: frame.id, password }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        warning?: string;
      } | null;
      if (!response.ok) {
        throw new Error(data?.error ?? `Could not delete this picture (HTTP ${response.status}).`);
      }
      setFrames((current) => current.filter((item) => item.id !== frame.id));
      if (data?.warning) setError(data.warning);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete this picture.");
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    const onUploaded = (event: Event) => {
      const added = (event as CustomEvent<UploadedCelebrantPhoto[]>).detail;
      if (!Array.isArray(added) || added.length === 0) return;
      setFrames((current) => {
        const existingIds = new Set(current.map((f) => f.id).filter(Boolean));
        const newFrames = added
          .filter((item) => !existingIds.has(item.id))
          .map((item, idx) => buildFrameFromPhoto(item, idx));
        return [...newFrames, ...current];
      });
    };
    window.addEventListener(CELEBRANT_PHOTOS_UPLOADED_EVENT, onUploaded);
    return () => window.removeEventListener(CELEBRANT_PHOTOS_UPLOADED_EVENT, onUploaded);
  }, []);
  const { scrollYProgress } = useScroll({
    target: timeline,
    offset: ["start 70%", "end 70%"],
  });
  const progress = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 24,
    mass: 0.4,
  });

  return (
    <main className="relative min-h-screen overflow-hidden px-5 pb-24 pt-28 sm:px-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_10%,rgba(245,184,61,.12),transparent_38%),linear-gradient(180deg,#171722_0%,#101119_55%,#0b0c12_100%)]" />
      <section className="relative z-10 mx-auto max-w-6xl">
        <header className="mx-auto max-w-3xl text-center">
          <p className="text-[9px] tracking-[0.3em] text-gold sm:text-[10px] sm:tracking-[0.4em]">
            THE COLLECTION
          </p>
          <h1 className="mt-4 font-display text-4xl leading-tight text-white [text-shadow:0_4px_30px_rgba(245,184,61,.2)] sm:text-6xl">
            A life in moments
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-white/55 sm:text-base">
            Follow the golden thread through the people, passions, and memories
            that make a life.
          </p>
          <div className="mt-6 inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-[9px] tracking-[0.2em] text-white/60 backdrop-blur">
            <span className="size-1.5 rounded-full bg-gold shadow-[0_0_10px_rgba(245,184,61,.9)]" />
            {frames.length} MOMENTS · SCROLL TO EXPLORE
          </div>
          {error && (
            <p
              role="alert"
              className="mx-auto mt-4 max-w-xl rounded-lg border border-red-400/25 bg-ink/80 px-4 py-2 text-xs text-red-200"
            >
              {error}
            </p>
          )}
        </header>

        <ol
          ref={timeline}
          aria-label="Timeline of memories"
          className="relative mt-14 space-y-12 sm:mt-20 sm:space-y-20"
        >
          <div
            aria-hidden="true"
            className="absolute inset-y-3 left-3 w-px -translate-x-1/2 bg-white/10 md:left-1/2"
          >
            <motion.span
              style={{ scaleY: reduce ? 1 : progress }}
              className="absolute inset-0 origin-top bg-gradient-to-b from-gold/40 via-gold to-gold/50 shadow-[0_0_16px_rgba(245,184,61,.6)]"
            />
          </div>
          {frames.map((frame, index) => (
            <TimelineEntry
              key={frame.id ?? `${frame.title}-${index}`}
              frame={frame}
              index={index}
              isDeleting={Boolean(frame.id && deletingId === frame.id)}
              onDelete={frame.id ? () => void handleDelete(frame) : undefined}
            />
          ))}
        </ol>

        <p className="mt-16 text-center text-[9px] tracking-[0.3em] text-white/35">
          THE STORY CONTINUES
        </p>
      </section>
    </main>
  );
}

function TimelineEntry({
  frame,
  index,
  isDeleting,
  onDelete,
}: {
  frame: FrameData;
  index: number;
  isDeleting: boolean;
  onDelete?: () => void;
}) {
  const item = useRef<HTMLLIElement>(null);
  const reduce = useReducedMotion();
  const leftSide = index % 2 === 0;
  const { scrollYProgress } = useScroll({
    target: item,
    offset: ["start 85%", "center 60%"],
  });
  const opacity = useTransform(scrollYProgress, [0, 1], [0.35, 1]);
  const x = useTransform(scrollYProgress, [0, 1], [leftSide ? -36 : 36, 0]);
  const y = useTransform(scrollYProgress, [0, 1], [32, 0]);
  const rotateY = useTransform(scrollYProgress, [0, 1], [leftSide ? 9 : -9, 0]);

  return (
    <li
      ref={item}
      className="relative grid grid-cols-[28px_minmax(0,1fr)] items-center gap-x-4 md:grid-cols-[minmax(0,1fr)_52px_minmax(0,1fr)] md:gap-x-5"
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-3 top-1/2 z-0 h-px w-8 bg-gradient-to-r from-gold/0 via-gold/70 to-gold/20 md:w-1/2 ${
          leftSide ? "md:left-0" : "md:left-1/2"
        }`}
      />
      <span
        aria-hidden="true"
        className="absolute left-3 top-1/2 z-20 grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-gold/70 bg-ink text-[8px] font-medium tracking-wide text-gold shadow-[0_0_18px_rgba(245,184,61,.35)] md:left-1/2"
      >
        {String(index + 1).padStart(2, "0")}
      </span>
      <motion.article
        style={{
          opacity: reduce ? 1 : opacity,
          x: reduce ? 0 : x,
          y: reduce ? 0 : y,
          rotateY: reduce ? 0 : rotateY,
          transformPerspective: 1100,
          transformOrigin: leftSide ? "right center" : "left center",
          transformStyle: "preserve-3d",
        }}
        className={`group relative col-start-2 overflow-hidden rounded-3xl border border-white/10 bg-panel/75 shadow-[0_24px_70px_-30px_rgba(0,0,0,.9),0_0_30px_rgba(245,184,61,.04)] backdrop-blur-md transition-colors duration-500 hover:border-gold/40 ${
          leftSide ? "md:col-start-1" : "md:col-start-3"
        }`}
      >
        <div className="relative aspect-[16/10] overflow-hidden">
          <img
            src={frame.picture}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#101119] via-black/10 to-black/20" />
          <span className="absolute left-5 top-5 rounded-full border border-white/20 bg-black/35 px-3 py-1 text-[9px] tracking-[0.2em] text-white/80 backdrop-blur">
            MOMENT {String(index + 1).padStart(2, "0")}
          </span>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              disabled={isDeleting}
              aria-label={`Delete ${frame.title} from website and database`}
              title="Requires the admin password; deletes this picture from the site and database."
              className="absolute right-4 top-4 grid size-8 place-items-center rounded-full border border-white/20 bg-black/45 text-white/75 backdrop-blur hover:bg-red-500/70 hover:text-white disabled:cursor-wait disabled:opacity-50"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
        <div className="relative -mt-8 p-5 pt-0 sm:p-7 sm:pt-0">
          <p className="text-[9px] tracking-[0.3em] text-gold">{frame.date}</p>
          <h2 className="mt-2 font-display text-2xl text-white sm:text-3xl">
            {frame.title}
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-7 text-white/60">
            {frame.note}
          </p>
        </div>
      </motion.article>
    </li>
  );
}
