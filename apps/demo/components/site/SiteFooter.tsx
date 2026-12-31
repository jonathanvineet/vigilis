import { deployment, footer } from "../../content/site-content";

export function SiteFooter({ walletLine = false }: { walletLine?: boolean }) {
  return (
    <footer className="relative z-10 overflow-hidden bg-ink">
      <div className="mx-auto max-w-[1480px] px-6 pt-28 sm:px-10 lg:px-24">
        <div className="grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="display text-[clamp(2.2rem,3.6vw,3.4rem)] text-marble">{footer.line}</p>
            {walletLine && (
              <p className="mt-6 max-w-[52ch] text-[14px] text-muted">
                VIGILIS uses your wallet to request transaction signatures on Stellar Testnet.
              </p>
            )}
            <p className="mt-6 max-w-[52ch] text-[14px] leading-relaxed text-muted">{footer.disclaimer}</p>
          </div>
          <div className="lg:col-span-3 lg:col-start-7">
            <p className="eyebrow">Out of scope</p>
            <ul className="mt-5 space-y-4 text-[14px] leading-snug text-muted">
              {footer.nonClaims.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-3">
            <p className="eyebrow">Records</p>
            <ul className="mt-3">
              {footer.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex min-h-11 items-center justify-between text-[14px] text-marble no-underline"
                  >
                    <span className="link-draw">{link.label}</span>
                    <span aria-hidden="true" className="text-faint transition-colors group-hover:text-gold-hi">
                      ↗
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-20 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-6">
          <p className="eyebrow">{footer.event}</p>
          <p className="break-all font-mono text-[11px] text-faint">Guard {deployment.guard.id}</p>
        </div>
      </div>
      <p
        aria-hidden="true"
        className="carved pointer-events-none mt-10 select-none text-center text-[25vw] translate-y-[8%]"
      >
        VIGILIS
      </p>
    </footer>
  );
}
