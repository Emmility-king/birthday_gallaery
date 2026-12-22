"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ImagePlus, Menu, Music, Pencil, Upload, Video, X } from "lucide-react";
import BirthdayWishDialog from "./BirthdayWishDialog";
import UploadPhotoDialog, {
  CELEBRANT_PHOTOS_UPLOADED_EVENT,
  type UploadedCelebrantPhoto,
} from "./UploadPhotoDialog";
import UploadWishDialog, {
  VIDEO_WISH_UPLOADED_EVENT,
  type SupabaseUploadConfig,
} from "./UploadWishDialog";
import type { PublicVideo } from "@/lib/supabase-wishes";
import {
  getSpotifyPlayerState,
  SPOTIFY_STATE_EVENT,
  SPOTIFY_TOGGLE_EVENT,
} from "./SpotifyPlayer";

const links = [
  ["Museum Home", "/"],
  ["Spatial Corridor", "/corridor"],
  ["Timeline", "/timeline"],
  ["Video Wishes", "/wishes"],
  ["Birthday Letter", "/letter"],
] as const;

export default function Navbar({
  uploadConfig = null,
}: {
  uploadConfig?: SupabaseUploadConfig | null;
}) {
  const [playing, setPlaying] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [uploadMenuOpen, setUploadMenuOpen] = useState(false);
  const [wishDialogOpen, setWishDialogOpen] = useState(false);
  const [videoDialogOpen, setVideoDialogOpen] = useState(false);
  const [photoDialogOpen, setPhotoDialogOpen] = useState(false);
  const uploadMenuRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  const handleVideoUploaded = (video: PublicVideo) => {
    if (pathname === "/wishes") {
      window.dispatchEvent(
        new CustomEvent<PublicVideo>(VIDEO_WISH_UPLOADED_EVENT, { detail: video }),
      );
      return;
    }
    router.push("/wishes");
    router.refresh();
  };

  const handlePhotosUploaded = (photos: UploadedCelebrantPhoto[]) => {
    if (pathname === "/" || pathname === "/corridor" || pathname === "/timeline") {
      window.dispatchEvent(
        new CustomEvent<UploadedCelebrantPhoto[]>(CELEBRANT_PHOTOS_UPLOADED_EVENT, {
          detail: photos,
        }),
      );
      return;
    }
    router.push("/corridor");
    router.refresh();
  };

  useEffect(() => {
    setPlaying(getSpotifyPlayerState());
    const update = (event: Event) => setPlaying((event as CustomEvent<boolean>).detail);
    window.addEventListener(SPOTIFY_STATE_EVENT, update);
    return () => window.removeEventListener(SPOTIFY_STATE_EVENT, update);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setUploadMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!uploadMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        uploadMenuRef.current &&
        !uploadMenuRef.current.contains(event.target as Node)
      ) {
        setUploadMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [uploadMenuOpen]);

  return (
    <header className="fixed inset-x-0 top-3 z-50 flex justify-center px-3">
      <nav className="relative flex w-full max-w-[1100px] items-center justify-between gap-2 rounded-2xl border border-white/10 bg-ink/70 px-3 py-2.5 backdrop-blur-md sm:px-4">
        <div className="flex min-w-0 flex-1 items-baseline gap-3">
          <Link href="/" aria-label="Go to museum home" className="min-w-0 truncate whitespace-nowrap font-display text-sm text-gold hover:text-white sm:text-lg">
            Micheal Favour Adekunle Oragbade-Olafisoye
          </Link>
          <span className="hidden text-[9px] tracking-widest text-white/40 xl:inline">
            WALKTHROUGH SPATIAL GALLERY
          </span>
        </div>
        <ul className="hidden gap-5 text-[11px] xl:flex">
          {links.map(([label, href]) => (
            <li key={href}>
              <Link
                href={href}
                className={
                  pathname === href
                    ? "text-gold"
                    : "text-white/80 hover:text-white"
                }
                aria-current={pathname === href ? "page" : undefined}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-white xl:hidden"
        >
          {menuOpen ? <X size={15} /> : <Menu size={15} />}
        </button>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {uploadConfig && (
            <div ref={uploadMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setUploadMenuOpen((open) => !open)}
                aria-label="Upload pictures or video wish"
                aria-expanded={uploadMenuOpen}
                aria-haspopup="menu"
                title="Upload pictures or video wish"
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gold px-2.5 py-2 text-[11px] font-medium text-ink transition hover:bg-white sm:px-3.5 sm:py-1.5"
              >
                <Upload size={12} />
                <span className="hidden sm:inline">Upload</span>
              </button>
              {uploadMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-52 overflow-hidden rounded-xl border border-gold/25 bg-[#171722] p-1.5 shadow-2xl"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUploadMenuOpen(false);
                      setPhotoDialogOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs text-white/90 hover:bg-white/10 hover:text-gold"
                  >
                    <ImagePlus size={14} className="text-gold" />
                    <span>Upload celebrant pictures</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUploadMenuOpen(false);
                      setVideoDialogOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs text-white/90 hover:bg-white/10 hover:text-gold"
                  >
                    <Video size={14} className="text-gold" />
                    <span>Upload video wish</span>
                  </button>
                </div>
              )}
            </div>
          )}
          <button
            onClick={() => {
              setPlaying((p) => !p);
              window.dispatchEvent(new Event(SPOTIFY_TOGGLE_EVENT));
            }}
            aria-label={playing ? "Pause score" : "Play score"}
            aria-pressed={playing}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-white/10 px-2.5 py-2 text-[11px] text-white hover:bg-white/15 sm:px-3.5 sm:py-1.5"
          >
            <Music size={12} className={playing ? "text-gold" : ""} />
            <span className="hidden sm:inline">{playing ? "Pause Score" : "Play Score"}</span>
          </button>
          <button
            type="button"
            onClick={() => setWishDialogOpen(true)}
            aria-label="Write a birthday wish for Mike Favour Agbadi Olafisoye"
            title="Write a birthday wish"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-gold hover:bg-white/15"
          >
            <Pencil size={12} />
          </button>
        </div>
        {menuOpen && (
          <ul className="absolute inset-x-0 top-full mt-2 grid gap-1 rounded-2xl border border-white/10 bg-ink/95 p-2 text-sm shadow-xl backdrop-blur-md xl:hidden">
            {links.map(([label, href]) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className={`block rounded-xl px-4 py-3 ${
                    pathname === href
                      ? "bg-white/10 text-gold"
                      : "text-white/80 hover:bg-white/5 hover:text-white"
                  }`}
                  aria-current={pathname === href ? "page" : undefined}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </nav>
      <BirthdayWishDialog
        open={wishDialogOpen}
        onClose={() => setWishDialogOpen(false)}
        uploadConfig={uploadConfig}
      />
      {uploadConfig && (
        <>
          <UploadPhotoDialog
            open={photoDialogOpen}
            config={uploadConfig}
            onClose={() => setPhotoDialogOpen(false)}
            onUploaded={handlePhotosUploaded}
          />
          <UploadWishDialog
            open={videoDialogOpen}
            config={uploadConfig}
            onClose={() => setVideoDialogOpen(false)}
            onUploaded={handleVideoUploaded}
          />
        </>
      )}
    </header>
  );
}
