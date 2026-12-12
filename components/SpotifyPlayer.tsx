"use client";

import { useEffect, useState } from "react";

export const SPOTIFY_TOGGLE_EVENT = "lumiere-toggle-score";
export const SPOTIFY_STATE_EVENT = "lumiere-score-state";

let spotifyPlayerIsPlaying = false;

export function getSpotifyPlayerState() {
  return spotifyPlayerIsPlaying;
}

export default function SpotifyPlayer() {
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const toggle = () => setPlaying((current) => !current);
    window.addEventListener(SPOTIFY_TOGGLE_EVENT, toggle);
    return () => window.removeEventListener(SPOTIFY_TOGGLE_EVENT, toggle);
  }, []);

  useEffect(() => {
    spotifyPlayerIsPlaying = playing;
    window.dispatchEvent(new CustomEvent(SPOTIFY_STATE_EVENT, { detail: playing }));
  }, [playing]);

  if (!playing) return null;

  return (
    <aside
      className="fixed bottom-4 left-4 z-[55] w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-white/10 bg-ink/95 shadow-2xl backdrop-blur-md"
      aria-label="Birthday music player"
    >
      <iframe
        title="Birthday music"
        src="https://open.spotify.com/embed/playlist/37i9dQZF1DXdPec7aLTmlC?utm_source=generator&theme=0&autoplay=1"
        width="100%"
        height="152"
        frameBorder="0"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
      />
    </aside>
  );
}
