import { timingSafeEqual } from "node:crypto";
import { readdir, unlink } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { revalidatePath } from "next/cache";
import { deleteSupabaseVideoWish } from "@/lib/supabase-wishes";

export const runtime = "nodejs";

const videoExtensions = new Set([
  ".3gp",
  ".avi",
  ".m4v",
  ".mkv",
  ".mov",
  ".mp4",
  ".mpeg",
  ".mpg",
  ".ogv",
  ".webm",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function DELETE(request: Request) {
  const expectedPassword = process.env.VIDEO_DELETE_PASSWORD;
  if (!expectedPassword) {
    return Response.json(
      { error: "Video deletion is not configured on the server." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "A valid JSON request is required." }, { status: 400 });
  }

  if (
    !isRecord(body) ||
    typeof body.password !== "string" ||
    body.password.length > 4096
  ) {
    return Response.json({ error: "A video identifier and admin password are required." }, { status: 400 });
  }

  const submittedPassword = Buffer.from(body.password);
  const configuredPassword = Buffer.from(expectedPassword);
  if (
    submittedPassword.length !== configuredPassword.length ||
    !timingSafeEqual(submittedPassword, configuredPassword)
  ) {
    return Response.json({ error: "The admin password is incorrect." }, { status: 401 });
  }

  if (body.source === "supabase") {
    if (typeof body.id !== "string") {
      return Response.json({ error: "A Supabase video wish ID is required." }, { status: 400 });
    }

    const result = await deleteSupabaseVideoWish(body.id);
    if (!result.ok) {
      return Response.json({ error: result.error }, { status: result.status });
    }

    revalidatePath("/wishes");
    return Response.json({ deleted: result.title, warning: result.storageWarning });
  }

  if (typeof body.fileName !== "string") {
    return Response.json({ error: "A video filename and admin password are required." }, { status: 400 });
  }

  const fileName = body.fileName;
  if (
    basename(fileName) !== fileName ||
    fileName.includes("\\") ||
    !videoExtensions.has(extname(fileName).toLowerCase())
  ) {
    return Response.json({ error: "That video filename is not allowed." }, { status: 400 });
  }

  const wishesDirectory = join(process.cwd(), "public", "wishes");
  const entries = await readdir(wishesDirectory, { withFileTypes: true });
  const video = entries.find(
    (entry) =>
      entry.isFile() &&
      entry.name === fileName &&
      videoExtensions.has(extname(entry.name).toLowerCase()),
  );
  if (!video) {
    return Response.json({ error: "That video is no longer on the website." }, { status: 404 });
  }

  await unlink(join(wishesDirectory, video.name));
  revalidatePath("/wishes");

  return Response.json({ deleted: video.name });
}
