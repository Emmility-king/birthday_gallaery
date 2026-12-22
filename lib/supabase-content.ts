import {
  buildFrameFromPhoto,
  frames as fallbackFrames,
  type FrameData,
} from "./frames";
import { buildPublicStorageUrl, getSupabaseReadConfig } from "./supabase-wishes";

export type BirthdayLetter = {
  id: string;
  slug: string | null;
  title: string;
  senderName: string;
  body: string;
  signature: string | null;
  isFeatured: boolean;
  createdAt: string;
};

type CelebrantPhotoRow = {
  id: string;
  title: string;
  category: string;
  note: string;
  storage_bucket: string;
  storage_path: string;
  is_portrait: boolean;
  sort_order: number;
  created_at: string;
};

type BirthdayLetterRow = {
  id: string;
  slug: string | null;
  title: string;
  sender_name: string;
  body: string;
  signature: string | null;
  is_featured: boolean;
  sort_order: number;
  created_at: string;
};

export const FALLBACK_FEATURED_LETTER: BirthdayLetter = {
  id: "fallback-for-micheal",
  slug: "for-micheal",
  title: "For Micheal",
  senderName: "Family & Friends",
  body: [
    "Some moments do not need grand entrances. They become precious quietly, through light, laughter, and the people beside us.",
    "This little museum holds a few of those moments: places we went, ordinary afternoons we kept, and memories that continue to glow.",
    "May this next year bring you more reasons to pause, look closer, and remember how loved and celebrated you are.",
  ].join("\n\n"),
  signature: "With love",
  isFeatured: true,
  createdAt: new Date().toISOString(),
};

function buildReadHeaders(apiKey: string): Record<string, string> {
  if (apiKey.startsWith("sb_")) {
    return { apikey: apiKey };
  }
  return {
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`,
  };
}

export async function fetchCelebrantPhotos(): Promise<{
  frames: FrameData[];
  error?: string;
}> {
  const config = getSupabaseReadConfig();
  if (!config) {
    return { frames: fallbackFrames };
  }

  const endpoint = new URL(`${config.url}/rest/v1/celebrant_photos`);
  endpoint.searchParams.set(
    "select",
    "id,title,category,note,storage_bucket,storage_path,is_portrait,sort_order,created_at",
  );
  endpoint.searchParams.set("is_published", "eq.true");
  endpoint.searchParams.set("order", "sort_order.asc,created_at.asc");

  try {
    const response = await fetch(endpoint, {
      headers: {
        ...buildReadHeaders(config.anonKey),
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        frames: fallbackFrames,
        error: `Could not load celebrant photos from Supabase (HTTP ${response.status}).`,
      };
    }

    const rows = (await response.json()) as unknown;
    if (!Array.isArray(rows) || rows.length === 0) {
      return { frames: fallbackFrames };
    }

    const mapped = (rows as CelebrantPhotoRow[]).map((row, index) =>
      buildFrameFromPhoto(
        {
          id: row.id,
          title: row.title,
          category: row.category || "MEMORY",
          note: row.note || "",
          picture: buildPublicStorageUrl(
            config.url,
            row.storage_bucket || "celebrant-photos",
            row.storage_path,
          ),
          isPortrait: Boolean(row.is_portrait),
        },
        index,
      ),
    );

    return { frames: mapped };
  } catch {
    return {
      frames: fallbackFrames,
      error: "Could not reach Supabase to load celebrant photos.",
    };
  }
}

export async function fetchBirthdayLetters(): Promise<{
  featured: BirthdayLetter;
  wishes: BirthdayLetter[];
  error?: string;
}> {
  const config = getSupabaseReadConfig();
  if (!config) {
    return { featured: FALLBACK_FEATURED_LETTER, wishes: [] };
  }

  const endpoint = new URL(`${config.url}/rest/v1/birthday_letters`);
  endpoint.searchParams.set(
    "select",
    "id,slug,title,sender_name,body,signature,is_featured,sort_order,created_at",
  );
  endpoint.searchParams.set("is_published", "eq.true");
  endpoint.searchParams.set("order", "is_featured.desc,sort_order.asc,created_at.desc");

  try {
    const response = await fetch(endpoint, {
      headers: {
        ...buildReadHeaders(config.anonKey),
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        featured: FALLBACK_FEATURED_LETTER,
        wishes: [],
        error: `Could not load birthday letters from Supabase (HTTP ${response.status}).`,
      };
    }

    const rows = (await response.json()) as unknown;
    if (!Array.isArray(rows)) {
      return { featured: FALLBACK_FEATURED_LETTER, wishes: [] };
    }

    const mapped: BirthdayLetter[] = (rows as BirthdayLetterRow[]).map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      senderName: row.sender_name,
      body: row.body,
      signature: row.signature,
      isFeatured: Boolean(row.is_featured),
      createdAt: row.created_at,
    }));

    const featured = mapped.find((letter) => letter.isFeatured) ?? FALLBACK_FEATURED_LETTER;
    const wishes = mapped.filter((letter) => !letter.isFeatured);

    return { featured, wishes };
  } catch {
    return {
      featured: FALLBACK_FEATURED_LETTER,
      wishes: [],
      error: "Could not reach Supabase to load birthday letters.",
    };
  }
}
