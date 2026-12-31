import type { TxRef } from "../../content/site-content";

export function shortHash(hash: string) {
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

/** A recorded testnet transaction as a truncated mono link with its outcome. */
export function TxLink({ tx, compact = false }: { tx: TxRef; compact?: boolean }) {
  const failed = tx.outcome === "FAILED";
  return (
    <a
      href={tx.href}
      target="_blank"
      rel="noreferrer"
      className="group grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 border-t border-line py-3 no-underline sm:grid-cols-[auto_minmax(0,1fr)_auto]"
    >
      <span className={`chip ${failed ? "chip-bad" : "chip-ok"}`}>{tx.outcome}</span>
      <span className="min-w-0 text-[14px] leading-snug text-marble">
        {tx.label}
        {tx.fixture && <span className="ml-2 align-middle chip chip-fixture">TEST FIXTURE</span>}
        {!compact && tx.note && (
          <span className="mt-1 block text-[13px] text-muted">{tx.note}</span>
        )}
      </span>
      <span className="col-start-2 font-mono text-[12px] text-muted transition-colors group-hover:text-bronze sm:col-start-auto">
        {shortHash(tx.hash)} <span aria-hidden="true">↗</span>
      </span>
    </a>
  );
}
