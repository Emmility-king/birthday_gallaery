export type PublicVideo = {
  id: string;
  name: string;
  createdAt: number;
  size?: number;
  url: string;
  mimeType: string;
  downloadName?: string;
  posterUrl?: string;
  senderName?: string;
  message?: string;
  sortOrder?: number;
  source?: "public" | "supabase";
};

type VideoWishRow = {
  id: string;
  title: string;
  sender_name: string | null;
  message: string | null;
  storage_bucket: string;
  storage_path: string;
  playback_url: string | null;
  poster_path: string | null;
  poster_url: string | null;
  mime_type: string;
  file_size_bytes: number | null;
  download_name: string | null;
  sort_order: number;
  created_at: string;
};

type SupabaseReadConfig = {
  url: string;
  anonKey: string;
  defaultBucket: string;
};

type SupabaseAdminConfig = {
  url: string;
  serviceRoleKey: string;
  defaultBucket: string;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeBaseUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

export function buildAuthHeaders(apiKey: string): Record<string, string> {
  // Modern Supabase keys (`sb_publishable_...` / `sb_secret_...`) are opaque
  // and must only be sent in `apikey`, not `Authorization: Bearer`.
  if (apiKey.startsWith("sb_")) {
    return { apikey: apiKey };
  }
  return {
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`,
  };
}

const DEFAULT_SUPABASE_URL = "https://omnmpbepxvifpwgryina.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_mhaxXgpG6F91wSz8AEOYhg_UMpqbaw6";
const DEFAULT_VIDEO_BUCKET = "video-wishes";

export function getSupabaseReadConfig(): SupabaseReadConfig {
  const url =
    normalizeBaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL) ??
    DEFAULT_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    DEFAULT_SUPABASE_PUBLISHABLE_KEY;
  return {
    url,
    anonKey,
    defaultBucket:
      process.env.SUPABASE_VIDEO_BUCKET?.trim() || DEFAULT_VIDEO_BUCKET,
  };
}

export function getSupabaseAdminConfig(): SupabaseAdminConfig | null {
  const url = normalizeBaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceRoleKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) return null;
  return {
    url,
    serviceRoleKey,
    defaultBucket: process.env.SUPABASE_VIDEO_BUCKET?.trim() || "video-wishes",
  };
}

export function isValidUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function isSafeStoragePath(storagePath: string): boolean {
  if (!storagePath.trim()) return false;
  if (storagePath.startsWith("/") || storagePath.includes("\\")) return false;
  return !storagePath.split("/").some((segment) => !segment || segment === "." || segment === "..");
}

export function encodeStoragePath(storagePath: string): string {
  return storagePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function isSafeMediaUrl(value: string | null): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  );
}

export function buildPublicStorageUrl(
  baseUrl: string,
  bucket: string,
  storagePath: string,
): string {
  return `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodeStoragePath(storagePath)}`;
}

function mapRowToPublicVideo(
  row: VideoWishRow,
  baseUrl: string,
  defaultBucket: string,
): PublicVideo | null {
  const bucket = row.storage_bucket?.trim() || defaultBucket;
  const url = isSafeMediaUrl(row.playback_url)
    ? row.playback_url.trim()
    : isSafeStoragePath(row.storage_path)
      ? buildPublicStorageUrl(baseUrl, bucket, row.storage_path)
      : null;

  if (!url) return null;

  const posterUrl = isSafeMediaUrl(row.poster_url)
    ? row.poster_url.trim()
    : row.poster_path && isSafeStoragePath(row.poster_path)
      ? buildPublicStorageUrl(baseUrl, bucket, row.poster_path)
      : undefined;

  const parsedCreatedAt = Date.parse(row.created_at);

  return {
    id: row.id,
    name: row.title,
    createdAt: Number.isNaN(parsedCreatedAt) ? Date.now() : parsedCreatedAt,
    size: typeof row.file_size_bytes === "number" ? row.file_size_bytes : undefined,
    url,
    mimeType: row.mime_type || "video/mp4",
    downloadName: row.download_name ?? undefined,
    posterUrl,
    senderName: row.sender_name ?? undefined,
    message: row.message ?? undefined,
    sortOrder: typeof row.sort_order === "number" ? row.sort_order : 0,
    source: "supabase",
  };
}

export async function fetchSupabaseVideoWishes(): Promise<
  | { configured: false }
  | { configured: true; videos: PublicVideo[]; error?: string }
> {
  const config = getSupabaseReadConfig();
  if (!config) return { configured: false };

  const selectColumns = [
    "id",
    "title",
    "sender_name",
    "message",
    "storage_bucket",
    "storage_path",
    "playback_url",
    "poster_path",
    "poster_url",
    "mime_type",
    "file_size_bytes",
    "download_name",
    "sort_order",
    "created_at",
  ].join(",");

  const endpoint = new URL(`${config.url}/rest/v1/video_wishes`);
  endpoint.searchParams.set("select", selectColumns);
  endpoint.searchParams.set("is_published", "eq.true");
  endpoint.searchParams.set("order", "sort_order.asc,created_at.asc");

  try {
    const response = await fetch(endpoint, {
      headers: {
        ...buildAuthHeaders(config.anonKey),
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        configured: true,
        videos: [],
        error: `Could not load video wishes from Supabase (HTTP ${response.status}). Confirm schema.sql has been executed and env keys are valid.`,
      };
    }

    const rows = (await response.json()) as unknown;
    if (!Array.isArray(rows)) {
      return {
        configured: true,
        videos: [],
        error: "Supabase returned an unexpected response for video_wishes.",
      };
    }

    const videos = rows
      .map((row) => mapRowToPublicVideo(row as VideoWishRow, config.url, config.defaultBucket))
      .filter((item): item is PublicVideo => item !== null);

    return { configured: true, videos };
  } catch {
    return {
      configured: true,
      videos: [],
      error: "Could not reach Supabase to load video wishes.",
    };
  }
}

async function deleteStorageObject(
  config: SupabaseAdminConfig,
  bucket: string,
  storagePath: string,
): Promise<boolean> {
  if (!isSafeStoragePath(storagePath)) return false;

  const response = await fetch(
    `${config.url}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeStoragePath(storagePath)}`,
    {
      method: "DELETE",
      headers: buildAuthHeaders(config.serviceRoleKey),
    },
  );

  return response.ok || response.status === 404;
}

export async function deleteSupabaseVideoWish(
  id: string,
): Promise<
  | { ok: true; title: string; storageWarning?: string }
  | { ok: false; status: number; error: string }
> {
  const config = getSupabaseAdminConfig();
  if (!config) {
    return {
      ok: false,
      status: 503,
      error:
        "Supabase deletion is not configured on the server. Add SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) to your server environment.",
    };
  }

  if (!isValidUuid(id)) {
    return { ok: false, status: 400, error: "Invalid video wish ID." };
  }

  const endpoint = new URL(`${config.url}/rest/v1/video_wishes`);
  endpoint.searchParams.set("id", `eq.${id}`);
  endpoint.searchParams.set("select", "id,title,storage_bucket,storage_path,poster_path");

  const response = await fetch(endpoint, {
    method: "DELETE",
    headers: {
      ...buildAuthHeaders(config.serviceRoleKey),
      Accept: "application/json",
      Prefer: "return=representation",
    },
  });

  if (!response.ok) {
    return {
      ok: false,
      status: 502,
      error: `Supabase could not delete this video wish (HTTP ${response.status}).`,
    };
  }

  const deletedRows = (await response.json()) as Array<{
    id: string;
    title: string;
    storage_bucket: string;
    storage_path: string;
    poster_path: string | null;
  }>;

  const deleted = deletedRows[0];
  if (!deleted) {
    return {
      ok: false,
      status: 404,
      error: "That video wish is no longer on the website.",
    };
  }

  const bucket = deleted.storage_bucket?.trim() || config.defaultBucket;
  const failedObjects: string[] = [];

  if (!(await deleteStorageObject(config, bucket, deleted.storage_path))) {
    failedObjects.push(deleted.storage_path);
  }
  if (
    deleted.poster_path &&
    !(await deleteStorageObject(config, bucket, deleted.poster_path))
  ) {
    failedObjects.push(deleted.poster_path);
  }

  return {
    ok: true,
    title: deleted.title,
    storageWarning: failedObjects.length
      ? `Removed from database, but could not remove Storage file(s): ${failedObjects.join(", ")}.`
      : undefined,
  };
}
