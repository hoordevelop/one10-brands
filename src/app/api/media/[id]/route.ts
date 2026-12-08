import { readSession } from "@/lib/auth";
import { sql } from "@/lib/db";
import { asBytes, MEDIA_ID, allowedImageType } from "@/lib/media";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!MEDIA_ID.test(id)) return new Response(null, { status: 404 });
  try {
    const published = await sql<{ id: string }>(
      "select id from portfolio_items where image_id = $1 and published = true limit 1",
      [id],
    );
    const visible = published.length > 0 || (await readSession());
    if (!visible) return new Response(null, { status: 404 });
    const rows = await sql<{ content_type: string; bytes: unknown }>(
      "select content_type, bytes from media where id = $1",
      [id],
    );
    const row = rows[0];
    const bytes = row ? asBytes(row.bytes) : null;
    if (!row || !bytes || !allowedImageType(row.content_type)) return new Response(null, { status: 404 });
    return new Response(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": row.content_type,
        "Cache-Control": published.length > 0 ? "public, max-age=3600" : "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
