export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { mintMemoryNft } from "@/lib/hedera";
import { query } from "@/lib/db";

export async function POST(req) {
  try {
    const { id, pointer } = await req.json();
    const result = await mintMemoryNft(pointer || `memento:${id}`);

    // Best-effort — don't fail the mint response if the DB write hiccups.
    try {
      await query(
        `update memories set hedera_token_id=$1, hedera_serial=$2, hedera_tx_id=$3 where id=$4`,
        [result.tokenId, result.serial, result.txId, id]
      );
    } catch (dbErr) {
      console.error("mint: failed to persist hedera fields", dbErr);
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("POST /api/mint failed", err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
