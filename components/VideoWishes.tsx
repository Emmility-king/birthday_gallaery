"use client";

import { useEffect, useRef, useState } from "react";
import { motion, MotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { Trash2, Upload } from "lucide-react";
import Particles from "./Particles";
import UploadWishDialog, {
  VIDEO_WISH_UPLOADED_EVENT,
  type SupabaseUploadConfig,
} from "./UploadWishDialog";
import { GAP } from "@/lib/frames";
import type { PublicVideo } from "@/lib/supabase-wishes";

export type { PublicVideo };

type StoredWish = {
  id: string;
  name: string;
  blob: Blob;
  createdAt: number;
};

type VideoWish = Omit<StoredWish, "blob"> & {
  url: string;
  size?: number;
  poster: string;
  mimeType?: string;
  downloadName?: string;
  subtitle?: string;
  message?: string;
  sortOrder?: number;
  source: "public" | "supabase" | "browser";
};

const DATABASE_NAME = "lumiere-birthday-wishes";
const STORE_NAME = "videos";
const REMOVED_WISH_NAME = "20251218 1343-28.3045667.mp4";
let database: Promise<IDBDatabase> | undefined;

function toPublicWish(video: PublicVideo): VideoWish {
  const source = video.source ?? "public";
  const publicSenderNames: Record<string, string> = {
    "Pastor Augustine": "Pastor Augustine",
    "Mrs iraotor": "Mrs Iraotor",
  };
  const baseName = video.name.replace(/\.[^.]+$/, "");
  const displayName = baseName in publicSenderNames
    ? publicSenderNames[baseName]
    : video.name;
  const senderName =
    video.senderName ??
    (source === "public" ? publicSenderNames[baseName] : undefined);
  return {
    id: video.id,
    name: source === "public" ? displayName : video.name,
    createdAt: video.createdAt,
    url: video.url,
    size: video.size,
    mimeType: video.mimeType,
    downloadName: video.downloadName,
    poster: video.posterUrl ?? "",
    subtitle: senderName
      ? `From ${senderName}`
      : source === "supabase"
        ? "Video wish"
        : "From the wishes folder",
    message: video.message,
    sortOrder: video.sortOrder,
    source,
  };
}

function compareWishes(a: VideoWish, b: VideoWish) {
  if (a.sortOrder !== undefined || b.sortOrder !== undefined) {
    const orderDiff =
      (a.sortOrder ?? Number.MAX_SAFE_INTEGER) -
      (b.sortOrder ?? Number.MAX_SAFE_INTEGER);
    if (orderDiff !== 0) return orderDiff;
  }
  return a.createdAt - b.createdAt;
}

function openDatabase() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Could not open video storage."));
      request.onblocked = () => reject(new Error("Video storage is blocked by another open tab."));
    });
  }
  return database;
}

async function listStoredWishes(): Promise<StoredWish[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).getAll();
    let result: StoredWish[] = [];
    request.onsuccess = () => {
      result = request.result as StoredWish[];
    };
    transaction.oncomplete = () => resolve(result.sort((a, b) => a.createdAt - b.createdAt));
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not load saved videos."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Loading saved videos was interrupted."));
  });
}

async function deleteWish(id: string) {
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not delete this video."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Deleting this video was interrupted."));
  });
}

function describeError(error: unknown) {
  return error instanceof Error ? error.message : "The video could not be processed.";
}

async function getDeleteError(response: Response) {
  const text = await response.text();
  try {
    const body: unknown = JSON.parse(text);
    if (isRecord(body) && typeof body.error === "string") return body.error;
  } catch {
    return `The server could not delete this video (HTTP ${response.status}).`;
  }
  return `The server could not delete this video (HTTP ${response.status}).`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function formatSize(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function createVideoPoster(url: string): Promise<string> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "metadata";
    video.onloadeddata = () => {
      try {
        const scale = Math.min(1, 640 / video.videoWidth);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        const context = canvas.getContext("2d");
        if (!context || !canvas.width || !canvas.height) {
          resolve("");
        } else {
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        }
      } catch {
        resolve("");
      }
      video.onloadeddata = null;
      video.onerror = null;
      video.removeAttribute("src");
      video.load();
    };
    video.onerror = () => {
      video.onloadeddata = null;
      video.onerror = null;
      resolve("");
    };
    video.src = url;
  });
}

export default function VideoWishes({
  publicVideos,
  initialError = null,
  uploadConfig = null,
}: {
  publicVideos: PublicVideo[];
  initialError?: string | null;
  uploadConfig?: SupabaseUploadConfig | null;
}) {
  const section = useRef<HTMLElement>(null);
  const [wishes, setWishes] = useState<VideoWish[]>(() =>
    publicVideos.map(toPublicWish).sort(compareWishes),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(initialError);
  const [deletingWishId, setDeletingWishId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [mobile, setMobile] = useState(false);
  const urls = useRef(new Set<string>());
  const reduce = useReducedMotion();
  const count = Math.max(wishes.length, 1);
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start start", "end end"],
  });
  const progress = useSpring(scrollYProgress, { stiffness: 300, damping: 32, mass: 0.15 });
  const tiltX = useSpring(0, { stiffness: 80, damping: 20 });
  const tiltY = useSpring(0, { stiffness: 80, damping: 20 });
  const rotateY = useTransform(tiltX, [-1, 1], [-4, 4]);
  const rotateX = useTransform(tiltY, [-1, 1], [3, -3]);
  const titleOpacity = useTransform(progress, [0, 0.12], [1, 0]);
  const titleY = useTransform(progress, [0, 0.12], [0, -40]);

  useMotionValueEvent(scrollYProgress, "change", (value) => {
    setActive(Math.round(value * Math.max(wishes.length - 1, 0)));
  });

  useEffect(() => {
    const query = window.matchMedia("(max-width: 1023px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const createUrl = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    urls.current.add(url);
    return url;
  };

  useEffect(() => {
    let cancelled = false;
    listStoredWishes()
      .then(async (stored) => {
        if (cancelled) return;

        const removed = stored.filter(
          (wish) => wish.name.trim().toLowerCase() === REMOVED_WISH_NAME.toLowerCase(),
        );
        for (const wish of removed) {
          try {
            await deleteWish(wish.id);
          } catch (reason) {
            if (!cancelled) {
              setError(`Could not remove ${wish.name}: ${describeError(reason)}`);
            }
          }
        }
        if (cancelled) return;

        const loaded = stored
          .filter((wish) => wish.name.trim().toLowerCase() !== REMOVED_WISH_NAME.toLowerCase())
          .map(({ blob, ...wish }) => ({
            ...wish,
            size: blob.size,
            url: createUrl(blob),
            poster: "",
            mimeType: blob.type,
            source: "browser" as const,
          }));
        setWishes(
          [...publicVideos.map(toPublicWish), ...loaded].sort(compareWishes),
        );
        loaded.forEach((wish) => {
          void createVideoPoster(wish.url).then((poster) => {
            if (!cancelled && poster) {
              setWishes((current) =>
                current.map((item) => item.id === wish.id ? { ...item, poster } : item),
              );
            }
          });
        });
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(describeError(reason));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      urls.current.forEach((url) => URL.revokeObjectURL(url));
      urls.current.clear();
    };
  }, []);

  const handleDelete = async (wish: VideoWish) => {
    const isRemote = wish.source === "public" || wish.source === "supabase";
    if (isRemote) {
      if (!window.confirm(`Permanently remove "${wish.name}" from the website for everyone?`)) {
        return;
      }
    }

    setError(null);
    setDeletingWishId(wish.id);
    try {
      if (isRemote) {
        const payload =
          wish.source === "supabase"
            ? { source: "supabase", id: wish.id }
            : { fileName: wish.name };
        const response = await fetch("/api/wishes", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error(await getDeleteError(response));
        const body: unknown = await response.json().catch(() => null);
        if (isRecord(body) && typeof body.warning === "string") {
          setError(body.warning);
        }
      } else {
        await deleteWish(wish.id);
        URL.revokeObjectURL(wish.url);
        urls.current.delete(wish.url);
      }
      setWishes((current) => current.filter((item) => item.id !== wish.id));
    } catch (reason) {
      setError(describeError(reason));
    } finally {
      setDeletingWishId(null);
    }
  };

  const handleUploaded = (video: PublicVideo) => {
    const newWish = toPublicWish(video);
    setError(null);
    setWishes((current) => {
      const next = [...current.filter((item) => item.id !== newWish.id), newWish].sort(
        compareWishes,
      );
      const insertedIndex = next.findIndex((item) => item.id === newWish.id);
      if (insertedIndex >= 0) {
        setActive(insertedIndex);
        window.requestAnimationFrame(() => {
          const element = section.current;
          if (!element || next.length < 2) {
            window.scrollTo({ top: 0, behavior: "smooth" });
            return;
          }
          const range = element.offsetHeight - window.innerHeight;
          window.scrollTo({
            top: element.offsetTop + (insertedIndex / (next.length - 1)) * range,
            behavior: "smooth",
          });
        });
      }
      return next;
    });
  };

  useEffect(() => {
    const onUploaded = (event: Event) => {
      const detail = (event as CustomEvent<PublicVideo>).detail;
      if (detail?.id && detail?.url) {
        handleUploaded(detail);
      }
    };
    window.addEventListener(VIDEO_WISH_UPLOADED_EVENT, onUploaded);
    return () => window.removeEventListener(VIDEO_WISH_UPLOADED_EVENT, onUploaded);
  }, []);

  const jump = (index: number) => {
    const element = section.current;
    if (!element || wishes.length < 2) return;
    const range = element.offsetHeight - window.innerHeight;
    window.scrollTo({
      top: element.offsetTop + (index / (wishes.length - 1)) * range,
      behavior: "smooth",
    });
  };

  return (
    <main>
      <section
        ref={section}
        style={{ height: wishes.length ? `${count * 55 + 100}dvh` : "100dvh" }}
        className="relative"
      >
        <div
          className="sticky top-0 h-dvh overflow-hidden"
          onPointerMove={(event) => {
            if (mobile) return;
            tiltX.set((event.clientX / window.innerWidth) * 2 - 1);
            tiltY.set((event.clientY / window.innerHeight) * 2 - 1);
          }}
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,#292638_0%,#171722_42%,#0b0c12_100%)]" />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(245,184,61,.12),transparent_42%),linear-gradient(90deg,rgba(0,0,0,.4),transparent_24%,transparent_76%,rgba(0,0,0,.4))]" />
          <div className="pointer-events-none absolute inset-5 rounded-[2rem] border border-white/[0.06] shadow-[inset_0_0_80px_rgba(0,0,0,.24)] sm:inset-8" />
          <Particles progress={progress} />

          <motion.div
            style={{ opacity: titleOpacity, y: titleY }}
            className="absolute inset-x-0 top-24 z-20 flex flex-col items-center px-6 text-center"
          >
            <p className="text-[8px] tracking-[0.15em] text-gold/90 sm:text-[9px] sm:tracking-[0.4em]">A GALLERY OF GOOD WISHES</p>
            <h1 className="mt-2 font-display text-2xl leading-tight text-white [text-shadow:0_4px_30px_rgba(245,184,61,.25)] sm:text-5xl">
              Birthday Video Wishes
            </h1>
            <p className="mt-2 text-xs text-white/50">
              {loading
                ? "Gathering your wishes…"
                : `${wishes.length} ${wishes.length === 1 ? "video" : "videos"} · Scroll or choose a number to browse · Original proportions preserved`}
            </p>
            <button
              type="button"
              onClick={() => {
                if (uploadConfig) setUploadOpen(true);
                else setError("Video uploads are unavailable because the Supabase connection is not configured.");
              }}
              className="pointer-events-auto mt-4 inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-medium text-ink shadow-[0_10px_30px_rgba(245,184,61,.28)] transition hover:bg-white"
            >
              <Upload size={14} /> Upload video wish
            </button>
            {error && (
              <p role="alert" className="mt-3 max-w-xl rounded-lg border border-red-400/20 bg-ink/80 px-3 py-2 text-xs text-red-200">
                {error}
              </p>
            )}
          </motion.div>

          {wishes.length > 0 ? (
            <div className="absolute inset-0" style={{ perspective: 1500, perspectiveOrigin: "50% 44%" }}>
              <motion.div
                className="relative size-full"
                style={{
                  transformStyle: "preserve-3d",
                  rotateX: reduce ? 0 : rotateX,
                  rotateY: reduce ? 0 : rotateY,
                }}
              >
                {wishes.map((wish, index) => (
                  <WishFrame
                    key={wish.id}
                    wish={wish}
                    index={index}
                    count={count}
                    progress={progress}
                    mobile={mobile}
                    isActive={active === index}
                    isDeleting={deletingWishId === wish.id}
                    onDelete={() => void handleDelete(wish)}
                  />
                ))}
              </motion.div>
            </div>
          ) : !loading && (
            <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center">
              <p className="font-display text-2xl text-white">The first wish is waiting</p>
              <p className="mt-2 text-sm text-white/50">There are no birthday video wishes yet.</p>
              {uploadConfig && (
                <button
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-medium text-ink transition hover:bg-white"
                >
                  <Upload size={14} /> Upload the first video wish
                </button>
              )}
            </div>
          )}

          {wishes.length > 1 && (
            <div className="absolute inset-x-0 bottom-8 z-20 flex flex-col items-center gap-3">
              <div className="scrollbar-none flex max-w-[calc(100vw-2rem)] items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-white/5 p-1 text-[9px] backdrop-blur">
                <span className="shrink-0 px-2 tracking-widest text-white/50">WISHES</span>
                {wishes.map((wish, index) => (
                  <button
                    key={wish.id}
                    type="button"
                    onClick={() => jump(index)}
                    aria-label={`Go to video wish ${index + 1}`}
                    aria-current={active === index}
                    className={`grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-2 transition-colors ${
                      active === index ? "bg-gold font-medium text-ink" : "text-white/60 hover:text-white"
                    }`}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </button>
                ))}
                {uploadConfig && (
                  <button
                    type="button"
                    onClick={() => setUploadOpen(true)}
                    aria-label="Upload a new video wish"
                    className="ml-1 inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-gold/90 px-2.5 text-[9px] font-medium tracking-wider text-ink transition hover:bg-white"
                  >
                    <Upload size={11} /> UPLOAD
                  </button>
                )}
              </div>
              <p className="text-[8px] tracking-[0.2em] text-white/50">SCROLL DOWN TO GLIDE THROUGH WISHES</p>
            </div>
          )}
        </div>
      </section>

      {uploadConfig && (
        <UploadWishDialog
          open={uploadOpen}
          config={uploadConfig}
          onClose={() => setUploadOpen(false)}
          onUploaded={handleUploaded}
        />
      )}
    </main>
  );
}

function WishFrame({
  wish,
  index,
  count,
  progress,
  mobile,
  isActive,
  isDeleting,
  onDelete,
}: {
  wish: VideoWish;
  index: number;
  count: number;
  progress: MotionValue<number>;
  mobile: boolean;
  isActive: boolean;
  isDeleting: boolean;
  onDelete: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [videoSize, setVideoSize] = useState<{ width: number; height: number } | null>(null);
  const [playbackError, setPlaybackError] = useState(false);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });
  useEffect(() => {
    const updateViewport = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    updateViewport();
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);
  const layout = [
    { width: 360, height: 300, x: -210, y: -10 },
    { width: 310, height: 330, x: 190, y: 30 },
    { width: 380, height: 290, x: 0, y: 0 },
    { width: 320, height: 330, x: -190, y: 20 },
  ][index % 4];
  const maxWidth = mobile
    ? Math.max(160, viewport.width - 40)
    : layout.width;
  const maxHeight = mobile
    ? Math.max(150, viewport.height * 0.54)
    : Math.min(layout.height, viewport.height * 0.54);
  const scale = videoSize
    ? Math.min(maxWidth / videoSize.width, maxHeight / videoSize.height)
    : 1;
  const frameWidth = videoSize ? videoSize.width * scale : Math.min(layout.width, maxWidth);
  const frameHeight = videoSize ? videoSize.height * scale : Math.min(layout.height, maxHeight);
  const z = useTransform(progress, (value) => -index * GAP + value * Math.max(count - 1, 0) * GAP);
  const opacity = useTransform(z, [-GAP * 3.2, -GAP * 1.8, 150, 480], [0, 1, 1, 0]);
  const filter = useTransform(z, [-GAP * 2.5, 0], ["blur(5px)", "blur(0px)"]);
  const pointerEvents = useTransform(z, (value) => value > 400 || value < -GAP * 2.5 ? "none" : "auto");

  useMotionValueEvent(z, "change", (value) => {
    if (value > 400 || value < -GAP * 1.8) video.current?.pause();
  });

  return (
    <motion.article
      style={{
        position: "absolute",
        left: "50%",
        top: mobile ? "62%" : "60%",
        width: frameWidth,
        height: frameHeight,
        x: (mobile ? 0 : layout.x) - frameWidth / 2,
        y: layout.y - frameHeight / 2,
        z,
        opacity,
        filter,
        pointerEvents,
        rotateY: layout.x < -80 ? 6 : layout.x > 80 ? -6 : 0,
        rotateX: layout.y < 0 ? -2 : 2,
        transformStyle: "preserve-3d",
      }}
      className="relative overflow-visible"
    >
      <div className="absolute inset-x-0 bottom-full z-30 mb-2 flex items-center justify-between gap-3 rounded-lg border border-white/15 bg-black/65 px-3 py-2 backdrop-blur">
        <div className="min-w-0">
          <h2 className="truncate font-display text-sm text-white drop-shadow-[0_2px_8px_rgba(0,0,0,.9)]">
            <span title={wish.name}>{wish.name}</span>
          </h2>
          <p className="mt-0.5 text-[9px] tracking-wider text-[#f9d98e] drop-shadow-[0_2px_6px_rgba(0,0,0,.9)]">
            {wish.subtitle ?? new Date(wish.createdAt).toLocaleDateString()}
            {wish.size ? ` · ${formatSize(wish.size)}` : ""}
          </p>
          {wish.message && (
            <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-white/80">
              {wish.message}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onDelete}
          disabled={isDeleting}
          aria-label={`Delete ${wish.name}${wish.source === "browser" ? "" : " from website"}`}
          title={wish.source === "browser" ? "Delete this saved video." : "Remove this video for everyone."}
          className="grid size-8 shrink-0 place-items-center rounded-full border border-white/15 bg-black/45 text-white/70 hover:bg-red-400/30 hover:text-white disabled:cursor-wait disabled:opacity-50"
        >
          <Trash2 size={14} />
        </button>
      </div>
      <div className="size-full overflow-hidden rounded-xl border border-[#f5d894]/50 bg-gradient-to-br from-[#f6dc9d] via-[#28232a] to-[#745426] p-[5px] shadow-[0_38px_75px_-24px_rgba(0,0,0,.9),0_0_28px_rgba(245,184,61,.13),inset_0_1px_1px_rgba(255,255,255,.55)]">
        <div className="relative size-full overflow-hidden rounded-[7px] border border-white/20 bg-black">
          <video
            ref={video}
            poster={wish.poster || undefined}
            controls
            playsInline
            preload={isActive ? "metadata" : "none"}
            onLoadedMetadata={(event) => {
              const { videoWidth, videoHeight } = event.currentTarget;
              if (videoWidth && videoHeight) {
                setVideoSize({ width: videoWidth, height: videoHeight });
                setPlaybackError(false);
              }
            }}
            onError={() => setPlaybackError(true)}
            className="size-full object-contain"
          >
            <source
              src={wish.url}
              type={wish.mimeType}
              onError={() => setPlaybackError(true)}
            />
            Your browser does not support video playback.
          </video>
          {playbackError && (
            <div role="alert" className="absolute inset-x-3 bottom-14 z-20 rounded-lg border border-white/15 bg-black/80 p-3 text-center text-xs text-white/90 backdrop-blur">
              This video could not be played in your browser.
              <a
                href={wish.url}
                download={wish.downloadName ?? wish.name}
                className="ml-1 font-medium text-gold underline underline-offset-2"
              >
                Download it
              </a>
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
}
