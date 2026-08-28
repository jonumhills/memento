export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { query, ensureSchema } from "@/lib/db";

export async function POST(req) {
  try {
    const body = await req.json();
    const {
      id,
      title,
      description,
      note,
      eventName,
      location,
      latitude,
      longitude,
      capturedAt,
      image, // data URL
    } = body;

    await ensureSchema();
    await query(
      `insert into memories
        (id, title, description, note, event_name, location, latitude, longitude, captured_at, image_data)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       on conflict (id) do update set
        title=excluded.title, description=excluded.description, note=excluded.note,
        event_name=excluded.event_name, location=excluded.location,
        latitude=excluded.latitude, longitude=excluded.longitude,
        captured_at=excluded.captured_at, image_data=excluded.image_data`,
      [
        id,
        title,
        description,
        note,
        eventName,
        location,
        latitude ?? null,
        longitude ?? null,
        capturedAt ? new Date(capturedAt) : null,
        image,
      ]
    );

    // Derived from the actual request, so it's correct on localhost, LAN,
    // and every Vercel deployment/preview URL without extra env config.
    const origin = new URL(req.url).origin;
    const imageUrl = `${origin}/api/image/${id}`;
    return NextResponse.json({ ok: true, imageUrl });
  } catch (err) {
    console.error("POST /api/memories failed", err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}

export async function GET(req) {
  try {
    await ensureSchema();
    const { rows } = await query(
      `select id, title, description, note, event_name, location, latitude, longitude,
              captured_at, hedera_token_id, hedera_serial, hedera_tx_id, created_at
       from memories order by created_at desc limit 100`
    );
    const origin = new URL(req.url).origin;
    const memories = rows.map((r) => ({ ...r, image_url: `${origin}/api/image/${r.id}` }));
    return NextResponse.json({ ok: true, memories });
  } catch (err) {
    console.error("GET /api/memories failed", err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
