import { revalidatePath } from "next/cache";
import { deleteSupabaseLetter, verifyAdminPassword } from "@/lib/supabase-admin";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function DELETE(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "A valid JSON request is required." }, { status: 400 });
  }

  if (!isRecord(body)) {
    return Response.json({ error: "A birthday wish ID and admin password are required." }, { status: 400 });
  }

  const auth = verifyAdminPassword(body.password);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  if (typeof body.id !== "string") {
    return Response.json({ error: "A valid birthday wish ID is required." }, { status: 400 });
  }

  const result = await deleteSupabaseLetter(body.id);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  revalidatePath("/letter");

  return Response.json({ deleted: result.title });
}
