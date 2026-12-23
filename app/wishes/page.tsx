import { readdir, stat } from "node:fs/promises";
import { extname, join } from "node:path";
import VideoWishes from "@/components/VideoWishes";
import {
  fetchSupabaseVideoWishes,
  getSupabaseReadConfig,
  type PublicVideo,
} from "@/lib/supabase-wishes";

const videoTypes: Record<string, string> = {
  ".3gp": "video/3gpp",
  ".avi": "video/x-msvideo",
  ".m4v": "video/x-m4v",
  ".mkv": "video/x-matroska",
  ".mov": "video/quicktime",
  ".mp4": "video/mp4",
  ".mpeg": "video/mpeg",
  ".mpg": "video/mpeg",
  ".ogv": "video/ogg",
  ".webm": "video/webm",
};
const removedVideoName = "20251218 1343-28.3045667.mp4";
const browserCompatibleVideos: Record<string, string> = {
  "IMG_7769 (1).MOV": "/wishes/browser/IMG_7769.mp4",
  "IMG_7769.MOV": "/wishes/browser/IMG_7769.mp4",
};

async function getPublicVideoWishes(): Promise<PublicVideo[]> {
  const wishesDirectory = join(process.cwd(), "public", "wishes");
  const entries = await readdir(wishesDirectory, { withFileTypes: true });
  const videoEntries = entries
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name.toLowerCase() !== removedVideoName.toLowerCase() &&
        videoTypes[extname(entry.name).toLowerCase()],
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  const publicVideos = await Promise.all(
    videoEntries.map(async (entry): Promise<PublicVideo> => {
      const file = await stat(join(wishesDirectory, entry.name));
      const browserCompatibleUrl = browserCompatibleVideos[entry.name];
      return {
        id: `public-${entry.name}`,
        name: entry.name,
        createdAt: file.mtimeMs,
        size: file.size,
        url: browserCompatibleUrl ?? `/wishes/${encodeURIComponent(entry.name)}`,
        mimeType: browserCompatibleUrl
          ? "video/mp4"
          : videoTypes[extname(entry.name).toLowerCase()],
        downloadName: browserCompatibleUrl ? "IMG_7769.mp4" : entry.name,
        source: "public",
      };
    }),
  );

  return publicVideos;
}

function getWishKey(video: PublicVideo): string {
  const name =
    video.downloadName ??
    video.name ??
    "";
  return name
    .toLowerCase()
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default async function VideoWishesPage() {
  const [supabaseResult, publicVideos] = await Promise.all([
    fetchSupabaseVideoWishes(),
    getPublicVideoWishes(),
  ]);

  const supabaseKeys = new Set(
    supabaseResult.configured
      ? supabaseResult.videos.map(getWishKey)
      : [],
  );
  const unlistedPublicVideos = publicVideos.filter(
    (video) => !supabaseKeys.has(getWishKey(video)),
  );
  const combinedVideos = supabaseResult.configured
    ? [...supabaseResult.videos, ...unlistedPublicVideos]
    : publicVideos;

  const readConfig = getSupabaseReadConfig();
  return (
    <VideoWishes
      publicVideos={combinedVideos}
      initialError={
        supabaseResult.configured ? supabaseResult.error ?? null : null
      }
      uploadConfig={
        readConfig
          ? {
              url: readConfig.url,
              publishableKey: readConfig.anonKey,
              bucket: readConfig.defaultBucket,
            }
          : null
      }
    />
  );
}
