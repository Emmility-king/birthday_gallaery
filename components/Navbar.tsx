"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Music, Pencil, Upload, X } from "lucide-react";
import BirthdayWishDialog from "./BirthdayWishDialog";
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
  const [wishDialogOpen, setWishDialogOpen] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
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

  useEffect(() => {
    setPlaying(getSpotifyPlayerState());
    const update = (event: Event) => setPlaying((event as CustomEvent<boolean>).detail);
    window.addEventListener(SPOTIFY_STATE_EVENT, update);
    return () => window.removeEventListener(SPOTIFY_STATE_EVENT, update);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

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
            <button
              type="button"
              onClick={() => setUploadDialogOpen(true)}
              aria-label="Upload a video wish"
              title="Upload a video wish"
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gold px-2.5 py-2 text-[11px] font-medium text-ink transition hover:bg-white sm:px-3.5 sm:py-1.5"
            >
              <Upload size={12} />
              <span className="hidden sm:inline">Upload</span>
            </button>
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
      <BirthdayWishDialog open={wishDialogOpen} onClose={() => setWishDialogOpen(false)} />
      {uploadConfig && (
        <UploadWishDialog
          open={uploadDialogOpen}
          config={uploadConfig}
          onClose={() => setUploadDialogOpen(false)}
          onUploaded={handleVideoUploaded}
        />
      )}
    </header>
  );
}
