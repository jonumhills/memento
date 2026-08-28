"use client";

// Shared gallery — every memory anyone has saved (from Supabase), so the
// demo can show "everything whosoever captured it" on one page, not just
// what's in this browser's localStorage.
export async function fetchRemoteMemories() {
  const res = await fetch("/api/memories", { cache: "no-store" });
  if (!res.ok) throw new Error("failed to load memories");
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "failed to load memories");

  return data.memories.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    note: r.note,
    eventName: r.event_name,
    location: r.location,
    capturedAt: r.captured_at,
    image: r.image_url,
    savedLocally: true,
    synced: true,
    hedera: r.hedera_serial
      ? { tokenId: r.hedera_token_id, serial: r.hedera_serial, txId: r.hedera_tx_id }
      : null,
  }));
}

// Merge the shared/remote list with whatever's local. Remote is the source
// of truth for everyone else's memories; for a memory we just created in
// this session, keep the local data-URL image until the remote copy exists
// (avoids a broken-image flash while the Supabase write is still in flight).
export function mergeMemories(local, remote) {
  const byId = new Map(remote.map((m) => [m.id, m]));

  for (const m of local) {
    const existing = byId.get(m.id);
    if (existing) {
      byId.set(m.id, {
        ...existing,
        ...m,
        image: m.image?.startsWith("data:") ? m.image : existing.image,
      });
    } else {
      byId.set(m.id, m);
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.capturedAt || 0) - new Date(a.capturedAt || 0)
  );
}
