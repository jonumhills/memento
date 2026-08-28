import { formatDate } from "@/lib/memoryText";

export default function MemoryCard({ memory }) {
  const date = memory.capturedAt ? formatDate(new Date(memory.capturedAt)) : "";

  return (
    <div className="rounded-3xl overflow-hidden border border-border bg-surface shadow-[0_0_60px_-15px_rgba(51,230,103,0.25)]">
      <div className="aspect-square w-full bg-surface-2">
        <img src={memory.image} alt={memory.title} className="w-full h-full object-cover" />
      </div>
      <div className="p-5">
        <p className="font-mono text-primary text-[11px] uppercase tracking-wide mb-1">
          {memory.eventName}
        </p>
        <h3 className="font-display text-2xl font-bold leading-tight mb-2">{memory.title}</h3>
        <p className="text-fg/70 text-sm mb-3">{memory.description}</p>
        <div className="flex items-center gap-2 text-xs font-mono text-fg/50 mb-3">
          <span>{memory.location}</span>
          <span>·</span>
          <span>{date}</span>
        </div>
        {memory.note && (
          <p className="text-sm italic text-primary-dim border-l-2 border-primary/40 pl-3">
            “{memory.note}”
          </p>
        )}
        {memory.hedera?.serial && (
          <a
            href={`https://hashscan.io/testnet/token/${memory.hedera.tokenId}/${memory.hedera.serial}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1 text-[11px] font-mono text-primary-dim hover:text-primary underline underline-offset-2 transition"
          >
            Minted on Hedera · #{memory.hedera.serial} — view NFT ↗
          </a>
        )}
      </div>
    </div>
  );
}
