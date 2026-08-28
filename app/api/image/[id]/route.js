export const runtime = "nodejs";

import { query } from "@/lib/db";

export async function GET(_req, { params }) {
  const { id } = await params;
  const { rows } = await query(`select image_data from memories where id = $1`, [id]);
  const dataUrl = rows[0]?.image_data;

  if (!dataUrl) {
    return new Response("Not found", { status: 404 });
  }

  const match = /^data:(.+);base64,(.*)$/.exec(dataUrl);
  if (!match) {
    return new Response("Bad image data", { status: 500 });
  }
  const [, contentType, base64] = match;
  const buffer = Buffer.from(base64, "base64");

  return new Response(buffer, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
