import { randomUUID } from "node:crypto";
import { readSession, studioHeaderOk } from "@/lib/auth";
import { sql } from "@/lib/db";
import { jsonError, jsonOk, sameOrigin } from "@/lib/http";
import { logError } from "@/lib/log";
import { MEDIA_ID, sniffImage } from "@/lib/media";

const MAX_BYTES = 2_000_000;

function safeName(value: string) {
  const base = value.split(/[/\\]/).pop() ?? "image";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 80);
  return cleaned || "image";
}

export async function POST(req: Request) {
  if (!sameOrigin(req) || !studioHeaderOk(req)) return jsonError("Open Studio to upload.", 403);
  if (!(await readSession())) return jsonError("Sign in required.", 401);
  const type = req.headers.get("content-type") ?? "";
  if (!type.includes("multipart/form-data")) return jsonError("Send an image file.", 400);
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return jsonError("Choose an image.", 400);
    if (file.size <= 0 || file.size > MAX_BYTES) return jsonError("Use an image under 2 MB.", 400);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const sniffed = sniffImage(bytes);
    if (!sniffed) return jsonError("Use a JPEG, PNG, WebP, or GIF.", 400);
    const id = randomUUID();
    if (!MEDIA_ID.test(id)) return jsonError("The upload could not be stored.", 500);
    await sql(
      "insert into media (id, filename, content_type, bytes) values ($1, $2, $3, $4)",
      [id, safeName(file.name), sniffed, bytes],
    );
    return jsonOk({ id });
  } catch (error) {
    logError("media", error);
    return jsonError("The image could not be stored.", 500);
  }
}
