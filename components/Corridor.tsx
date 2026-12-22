"use client";
import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  MotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { Trash2, X } from "lucide-react";
import Particles from "./Particles";
import {
  buildFrameFromPhoto,
  frames as fallbackFrames,
  GAP,
  type FrameData,
} from "@/lib/frames";
import {
  CELEBRANT_PHOTOS_UPLOADED_EVENT,
  type UploadedCelebrantPhoto,
} from "./UploadPhotoDialog";

export default function Corridor({
  initialFrames = fallbackFrames,
}: {
  initialFrames?: FrameData[];
}) {
  const section = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const [frames, setFrames] = useState<FrameData[]>(initialFrames);
  const [mobile, setMobile] = useState(false);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<FrameData | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const N = Math.max(frames.length, 1);

  const handleDeletePhoto = async (frame: FrameData) => {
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
      setFrames((current) =>
        current
          .filter((item) => item.id !== frame.id)
          .map((item, idx) =>
            buildFrameFromPhoto(
              {
                id: item.id,
                title: item.title,
                category: item.date,
                note: item.note,
                picture: item.picture,
                isPortrait: item.h > item.w,
              },
              idx,
            ),
          ),
      );
      setOpen(null);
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
        const merged = [...newFrames, ...current].map((f, idx) =>
          buildFrameFromPhoto(
            {
              id: f.id,
              title: f.title,
              category: f.date,
              note: f.note,
              picture: f.picture,
              isPortrait: f.h > f.w,
            },
            idx,
          ),
        );
        return merged;
      });
      setActive(0);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener(CELEBRANT_PHOTOS_UPLOADED_EVENT, onUploaded);
    return () => window.removeEventListener(CELEBRANT_PHOTOS_UPLOADED_EVENT, onUploaded);
  }, []);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 1023px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start start", "end end"],
  });
  const p = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 24,
    mass: 0.4,
  });
  useMotionValueEvent(scrollYProgress, "change", (v) =>
    setActive(Math.round(v * (N - 1))),
  );

  // Pointer parallax: tilts the whole corridor
  const tiltX = useSpring(0, { stiffness: 80, damping: 20 });
  const tiltY = useSpring(0, { stiffness: 80, damping: 20 });
  const rotateY = useTransform(tiltX, [-1, 1], [-5, 5]);
  const rotateX = useTransform(tiltY, [-1, 1], [4, -4]);

  const jump = (i: number) => {
    const el = section.current;
    if (!el) return;
    const range = el.offsetHeight - window.innerHeight;
    window.scrollTo({
      top: el.offsetTop + (i / (N - 1)) * range,
      behavior: "smooth",
    });
  };

  const titleOpacity = useTransform(p, [0, 0.12], [1, 0]);
  const titleY = useTransform(p, [0, 0.12], [0, -40]);

  return (
    <section
      id="corridor"
      ref={section}
      style={{ height: `${N * 100 + 100}dvh` }}
      className="relative"
    >
      <div
        className="sticky top-0 h-dvh overflow-hidden"
        onPointerMove={(e) => {
          if (mobile) return;
          tiltX.set((e.clientX / window.innerWidth) * 2 - 1);
          tiltY.set((e.clientY / window.innerHeight) * 2 - 1);
        }}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,#292638_0%,#171722_42%,#0b0c12_100%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(245,184,61,.12),transparent_42%),linear-gradient(90deg,rgba(0,0,0,.4),transparent_24%,transparent_76%,rgba(0,0,0,.4))]" />
        <div className="pointer-events-none absolute inset-5 rounded-[2rem] border border-white/[0.06] shadow-[inset_0_0_80px_rgba(0,0,0,.24)] sm:inset-8" />
        <Particles progress={p} />

        <motion.div
          style={{ opacity: titleOpacity, y: titleY }}
          className="absolute inset-x-0 top-20 z-20 px-4 text-center sm:top-24"
        >
          <p className="text-[8px] tracking-[0.15em] text-gold/90 sm:text-[9px] sm:tracking-[0.4em]">
            Spatial Memory Corridor
          </p>
          <h1 className="mt-2 font-display text-xl leading-tight text-white [text-shadow:0_4px_30px_rgba(245,184,61,.25)] sm:text-2xl lg:text-3xl xl:text-5xl">
            HAPPY 60TH BIRTHDAY Micheal Favour Adekunle Oragbade-Olafisoye
          </h1>
          <div className="mx-auto mt-4 h-px w-20 bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
        </motion.div>

        {/* 3D stage */}
        <div
          className="absolute inset-0"
          style={{ perspective: 1500, perspectiveOrigin: "50% 44%" }}
        >
          <motion.div
            className="relative size-full"
            style={{
              transformStyle: "preserve-3d",
              rotateX: reduce ? 0 : rotateX,
              rotateY: reduce ? 0 : rotateY,
            }}
          >
            {frames.map((f, i) => (
              <Frame
                key={f.id ?? `${f.title}-${i}`}
                i={i}
                total={N}
                f={f}
                p={p}
                mobile={mobile}
                onOpen={() => setOpen(f)}
              />
            ))}
          </motion.div>
        </div>

        {/* Depth indicator */}
        <div className="absolute inset-x-0 bottom-4 z-20 flex flex-col items-center gap-3 sm:bottom-10">
          <div className="scrollbar-none flex max-w-[calc(100vw-2rem)] items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-white/5 p-1 text-[9px] backdrop-blur">
            <span className="shrink-0 px-2 tracking-widest text-white/50">
              DEPTH
            </span>
            {frames.map((_, i) => (
              <button
                key={i}
                onClick={() => jump(i)}
                aria-label={`Go to frame ${i + 1}`}
                aria-current={active === i}
                className={`grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1.5 transition-colors ${
                  active === i
                    ? "bg-gold font-medium text-ink"
                    : "text-white/60 hover:text-white"
                }`}
              >
                {String(i + 1).padStart(2, "0")}
              </button>
            ))}
          </div>
          <p className="text-[7px] tracking-widest text-white/50 sm:text-[8px] sm:tracking-[0.2em]">
            SCROLL DOWN TO FLY THROUGH MEMORIES · CLICK ANY FRAME
          </p>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <Lightbox
            f={open}
            onClose={() => {
              setError(null);
              setOpen(null);
            }}
            onDelete={open.id ? () => void handleDeletePhoto(open) : undefined}
            isDeleting={Boolean(open.id && deletingId === open.id)}
            error={error}
          />
        )}
      </AnimatePresence>
    </section>
  );
}

function Frame({
  i,
  total,
  f,
  p,
  mobile,
  onOpen,
}: {
  i: number;
  total: number;
  f: FrameData;
  p: MotionValue<number>;
  mobile: boolean;
  onOpen: () => void;
}) {
  // Camera flies forward; z is this frame's distance from the camera
  const z = useTransform(p, (v) => -i * GAP + v * Math.max(total - 1, 0) * GAP);
  const opacity = useTransform(
    z,
    [-GAP * 3.2, -GAP * 1.8, 150, 480],
    [0, 1, 1, 0],
  );
  const filter = useTransform(z, [-GAP * 2.5, 0], ["blur(5px)", "blur(0px)"]);
  const pointerEvents = useTransform(z, (v) =>
    mobile
      ? Math.abs(v) > GAP / 2
        ? "none"
        : "auto"
      : v > 400 || v < -GAP * 2.5
        ? "none"
        : "auto",
  );
  const width = mobile
    ? Math.min(f.w, Math.max(220, document.documentElement.clientWidth - 40))
    : f.w;
  const height = mobile
    ? Math.min(f.h, Math.max(180, window.innerHeight * 0.42))
    : f.h;

  return (
    <motion.button
      onClick={onOpen}
      aria-label={`Open ${f.title}`}
      style={{
        position: "absolute",
        left: "50%",
        top: mobile ? (window.innerHeight < 640 ? "58%" : "56%") : "52%",
        width,
        height,
        x: (mobile ? 0 : f.x) - width / 2,
        y: (mobile ? 0 : f.y) - height / 2,
        z,
        opacity,
        filter,
        pointerEvents,
        rotateY: mobile ? 0 : f.x < -80 ? 6 : f.x > 80 ? -6 : 0,
        rotateX: mobile ? 0 : f.y < -20 ? -2 : f.y > 40 ? 2 : 0,
        transformStyle: "preserve-3d",
        background: `linear-gradient(145deg, rgba(246,220,157,.85), ${f.from} 24%, ${f.to} 78%, rgba(116,84,38,.85))`,
      }}
      whileHover={{ scale: 1.045, rotateY: 0 }}
      transition={{ type: "spring", stiffness: 220, damping: 22 }}
      className="group cursor-pointer overflow-hidden rounded-xl border border-[#f5d894]/50 p-[5px] text-left shadow-[0_38px_75px_-24px_rgba(0,0,0,.9),0_0_28px_rgba(245,184,61,.13),inset_0_1px_1px_rgba(255,255,255,.55)]"
    >
      <img
        src={f.picture}
        alt=""
        className="absolute inset-[5px] size-[calc(100%-10px)] rounded-[7px] object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.06]"
      />
      <span className="absolute inset-[5px] rounded-[7px] bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
      <span className="pointer-events-none absolute inset-[3px] rounded-[9px] border border-white/20" />
      <span className="absolute inset-x-4 bottom-4 z-10">
        <span className="flex items-end justify-between gap-2">
          <span className="font-display text-[15px] leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,.9)]">
            {f.title}
          </span>
          <span className="shrink-0 text-[10px] tracking-wider text-[#f9d98e] drop-shadow-[0_2px_6px_rgba(0,0,0,.9)]">
            {f.date}
          </span>
        </span>
        <span className="mt-1 line-clamp-2 text-[10px] leading-snug text-white/75 drop-shadow-[0_2px_6px_rgba(0,0,0,.9)]">
          {f.note}
        </span>
      </span>
    </motion.button>
  );
}

function Lightbox({
  f,
  onClose,
  onDelete,
  isDeleting,
  error,
}: {
  f: FrameData;
  onClose: () => void;
  onDelete?: () => void;
  isDeleting: boolean;
  error: string | null;
}) {
  return (
    <motion.div
      className="fixed inset-0 z-[60] grid place-items-center bg-ink/80 p-4 backdrop-blur-md sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={f.title}
    >
      <motion.div
        initial={{ scale: 0.85, rotateX: 18, y: 30 }}
        animate={{ scale: 1, rotateX: 0, y: 0 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: "spring", stiffness: 160, damping: 20 }}
        onClick={(e) => e.stopPropagation()}
        style={{
          background: `linear-gradient(145deg, ${f.from}, ${f.to})`,
          transformPerspective: 1000,
        }}
        className="relative flex aspect-[4/3] max-h-[calc(100dvh-2rem)] w-full max-w-xl flex-col justify-end overflow-y-auto rounded-2xl border border-white/10 p-6 sm:p-8"
      >
        <img
          src={f.picture}
          alt={f.title}
          className="absolute inset-0 size-full rounded-2xl object-cover object-top"
        />
        <span className="absolute inset-0 rounded-2xl bg-gradient-to-t from-black/95 via-black/30 to-transparent" />
        <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              disabled={isDeleting}
              aria-label={`Delete ${f.title} from website and database`}
              title="Requires the admin password; deletes this picture from the site and database."
              className="grid size-8 place-items-center rounded-full bg-black/45 text-white/80 hover:bg-red-500/70 hover:text-white disabled:cursor-wait disabled:opacity-50"
            >
              <Trash2 size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 place-items-center rounded-full bg-black/30 text-white hover:bg-black/50"
          >
            <X size={14} />
          </button>
        </div>
        <div className="relative z-10">
          {error && (
            <p
              role="alert"
              className="mb-3 rounded-lg border border-red-400/25 bg-black/75 px-3 py-2 text-xs text-red-200 backdrop-blur"
            >
              {error}
            </p>
          )}
          <p className="text-xs text-gold">{f.date}</p>
          <h2 className="font-display text-2xl text-white sm:text-3xl">
            {f.title}
          </h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/70">
            {f.note}
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}
