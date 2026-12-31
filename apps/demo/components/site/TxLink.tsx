import type { TxRef } from "../../content/site-content";

export function shortHash(hash: string) {
  return `${hash.slice(0, 6)}…${hash.slice(-4)}`;
}

/** One recorded testnet transaction: outcome, what happened, truncated hash. */
export function TxLink({ tx, compact = false }: { tx: TxRef; compact?: boolean }) {
  const failed = tx.outcome === "FAILED";
  return (
    <a
      href={tx.href}
      target="_blank"
      rel="noreferrer"
      className="group flex items-start gap-4 border-t border-line py-4 no-underline transition-colors hover:border-line-strong"
    >
      <span
        aria-hidden="true"
        className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${failed ? "bg-revert" : "bg-ok"}`}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] leading-snug tracking-[-0.01em] text-marble">{tx.label}</span>
        {!compact && tx.note && <span className="mt-1 block text-[15px] leading-snug text-muted">{tx.note}</span>}
        <span className="mt-2 flex flex-wrap items-center gap-2">
          <span className={`chip ${failed ? "chip-bad" : "chip-ok"}`}>{tx.outcome}</span>
          {tx.fixture && <span className="chip chip-fixture">Test fixture</span>}
          <span className="font-mono text-[13px] text-faint transition-colors group-hover:text-bronze">
            {shortHash(tx.hash)} ↗
          </span>
        </span>
      </span>
    </a>
  );
}
