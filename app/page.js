"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import CaptureFlow from "@/components/CaptureFlow";
import Gallery from "@/components/Gallery";
import { loadMemories, addMemory, patchMemory, SEED_MEMORY } from "@/lib/localStore";
import { fetchRemoteMemories, mergeMemories } from "@/lib/remoteStore";

const POLL_MS = 6000;

export default function Home() {
  const [memories, setMemories] = useState([]);
  const [flowOpen, setFlowOpen] = useState(false);

  useEffect(() => {
    const existing = loadMemories();
    if (existing.length === 0) {
      setMemories(addMemory(SEED_MEMORY));
    } else {
      setMemories(existing);
    }

    let cancelled = false;
    async function refreshFromServer() {
      try {
        const remote = await fetchRemoteMemories();
        if (cancelled) return;
        setMemories((prev) => mergeMemories(prev, remote));
      } catch {
        // offline or Supabase unreachable — local memories still render fine
      }
    }

    refreshFromServer();
    const interval = setInterval(refreshFromServer, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  function handleComplete(memory) {
    const updated = patchMemory(memory.id, memory);
    const withNew = updated.some((m) => m.id === memory.id)
      ? updated
      : addMemory(memory);
    setMemories(withNew);
  }

  return (
    <main className="flex-1 grain">
      <section className="flex flex-col items-center justify-center text-center px-4 pt-28 pb-20">
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-mono text-primary text-xs sm:text-sm uppercase tracking-[0.2em] mb-5"
        >
          Events end. Memories shouldn’t.
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="font-display text-5xl sm:text-7xl font-bold tracking-tight text-glow"
        >
          Memento
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mt-4 text-fg/60 text-lg max-w-md"
        >
          Turn experiences into memories.
        </motion.p>
        <motion.button
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          onClick={() => setFlowOpen(true)}
          className="mt-10 px-8 py-4 rounded-full bg-primary text-on-primary font-display font-semibold text-lg hover:opacity-90 hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer"
        >
          Capture a Memory
        </motion.button>
      </section>

      <Gallery memories={memories} />

      {flowOpen && (
        <CaptureFlow onComplete={handleComplete} onClose={() => setFlowOpen(false)} />
      )}
    </main>
  );
}
