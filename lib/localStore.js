"use client";

const KEY = "memento.memories";

export function loadMemories() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveMemories(memories) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(memories));
  } catch {
    // storage full or unavailable — demo still works in-memory for the session
  }
}

export function addMemory(memory) {
  const memories = [memory, ...loadMemories()];
  saveMemories(memories);
  return memories;
}

export function patchMemory(id, patch) {
  const memories = loadMemories().map((m) => (m.id === id ? { ...m, ...patch } : m));
  saveMemories(memories);
  return memories;
}

export const SEED_MEMORY = {
  id: "seed-devfest-dc-2026",
  title: "A Day of Building & Connecting",
  description: "A moment captured at DevFest DC 2026.",
  note: "Met so many builders today — this is the energy I want to remember.",
  eventName: "DevFest DC 2026",
  location: "Arlington, Virginia",
  capturedAt: "2026-08-28T15:00:00",
  image:
    "data:image/svg+xml;utf8," +
    encodeURIComponent(`
      <svg xmlns='http://www.w3.org/2000/svg' width='800' height='800'>
        <defs>
          <linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
            <stop offset='0%' stop-color='#131613'/>
            <stop offset='100%' stop-color='#0b0d0b'/>
          </linearGradient>
        </defs>
        <rect width='800' height='800' fill='url(#g)'/>
        <circle cx='400' cy='330' r='120' fill='none' stroke='#33e667' stroke-width='3' opacity='0.6'/>
        <text x='400' y='650' font-family='monospace' font-size='28' fill='#33e667' text-anchor='middle'>MEMENTO</text>
        <text x='400' y='690' font-family='monospace' font-size='18' fill='#a3d9b9' text-anchor='middle'>DevFest DC 2026 · Arlington, VA</text>
      </svg>`),
  savedLocally: true,
  synced: true,
  hedera: null,
};
