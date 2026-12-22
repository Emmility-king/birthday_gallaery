import { timingSafeEqual } from "node:crypto";
import {
  buildAuthHeaders,
  getSupabaseAdminConfig,
  isSafeStoragePath,
  isValidUuid,
  encodeStoragePath,
} from "./supabase-wishes";

export function verifyAdminPassword(
  submitted: unknown,
): { ok: true } | { ok: false; status: number; error: string } {
  const expectedPassword = process.env.VIDEO_DELETE_PASSWORD;
  if (!expectedPassword) {
    return {
      ok: false,
      status: 503,
      error: "Admin deletion is not configured on the server (missing VIDEO_DELETE_PASSWORD).",
    };
  }

  if (typeof submitted !== "string" || submitted.length > 4096) {
    return {
      ok: false,
      status: 400,
      error: "An admin password is required.",
    };
  }

  const submittedBuffer = Buffer.from(submitted);
  const configuredBuffer = Buffer.from(expectedPassword);
  if (
    submittedBuffer.length !== configuredBuffer.length ||
    !timingSafeEqual(submittedBuffer, configuredBuffer)
  ) {
    return {
      ok: false,
      status: 401,
      error: "The admin password is incorrect.",
    };
  }

  return { ok: true };
}

async function deleteStorageObject(
  url: string,
  secretKey: string,
  bucket: string,
  storagePath: string,
): Promise<boolean> {
  if (!isSafeStoragePath(storagePath)) return false;

  const response = await fetch(
    `${url}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeStoragePath(storagePath)}`,
    {
      method: "DELETE",
      headers: buildAuthHeaders(secretKey),
    },
  );

  return response.ok || response.status === 404;
}

export async function deleteSupabasePhoto(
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
    return { ok: false, status: 400, error: "Invalid photo ID." };
  }

  const endpoint = new URL(`${config.url}/rest/v1/celebrant_photos`);
  endpoint.searchParams.set("id", `eq.${id}`);
  endpoint.searchParams.set("select", "id,title,storage_bucket,storage_path");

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
      error: `Supabase could not delete this picture (HTTP ${response.status}).`,
    };
  }

  const deletedRows = (await response.json()) as Array<{
    id: string;
    title: string;
    storage_bucket: string;
    storage_path: string;
  }>;

  const deleted = deletedRows[0];
  if (!deleted) {
    return {
      ok: false,
      status: 404,
      error: "That picture is no longer on the website.",
    };
  }

  const bucket = deleted.storage_bucket?.trim() || "celebrant-photos";
  const storageDeleted = await deleteStorageObject(
    config.url,
    config.serviceRoleKey,
    bucket,
    deleted.storage_path,
  );

  return {
    ok: true,
    title: deleted.title,
    storageWarning: storageDeleted
      ? undefined
      : `Removed from database, but could not remove Storage file: ${deleted.storage_path}.`,
  };
}

export async function deleteSupabaseLetter(
  id: string,
): Promise<
  | { ok: true; title: string }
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
    return { ok: false, status: 400, error: "Invalid birthday wish ID." };
  }

  const endpoint = new URL(`${config.url}/rest/v1/birthday_letters`);
  endpoint.searchParams.set("id", `eq.${id}`);
  endpoint.searchParams.set("is_featured", "eq.false");
  endpoint.searchParams.set("select", "id,title,sender_name");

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
      error: `Supabase could not delete this wish (HTTP ${response.status}).`,
    };
  }

  const deletedRows = (await response.json()) as Array<{
    id: string;
    title: string;
    sender_name: string;
  }>;

  const deleted = deletedRows[0];
  if (!deleted) {
    return {
      ok: false,
      status: 404,
      error: "That wish was not found (or is the protected featured letter).",
    };
  }

  return {
    ok: true,
    title: deleted.sender_name || deleted.title,
  };
}
