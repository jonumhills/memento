import MemoryCard from "@/components/MemoryCard";
import { motion } from "framer-motion";

export default function Gallery({ memories }) {
  if (!memories.length) return null;

  return (
    <section className="w-full max-w-5xl mx-auto px-4 pb-24">
      <h2 className="font-mono text-xs uppercase tracking-widest text-fg/40 mb-5">
        Mementos from DevFest DC
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {memories.map((m, i) => (
          <motion.div
            key={m.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i * 0.05, 0.3) }}
          >
            <MemoryCard memory={m} />
          </motion.div>
        ))}
      </div>
    </section>
  );
}
