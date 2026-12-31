import { deployment, footer } from "../../content/site-content";

export function SiteFooter({ walletLine = false }: { walletLine?: boolean }) {
  return (
    <footer className="relative z-10 border-t border-line bg-ink">
      <div className="mx-auto grid max-w-[1440px] gap-12 px-5 py-16 sm:px-8 lg:grid-cols-12 lg:px-12">
        <div className="lg:col-span-6">
          <p className="display text-[clamp(2rem,4vw,3.25rem)] text-marble">{footer.line}</p>
          {walletLine && (
            <p className="mt-6 max-w-[56ch] text-[14px] text-muted">
              VIGILIS uses your wallet to request transaction signatures on Stellar Testnet.
            </p>
          )}
          <p className="mt-6 max-w-[56ch] text-[14px] text-muted">{footer.disclaimer}</p>
        </div>
        <div className="lg:col-span-3">
          <p className="placard">What it does not cover</p>
          <ul className="mt-4 space-y-3 text-[14px] text-muted">
            {footer.nonClaims.map((line) => (
              <li key={line} className="border-t border-line pt-3">
                {line}
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-3">
          <p className="placard">Records</p>
          <ul className="mt-4 text-[14px]">
            {footer.links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-11 items-center justify-between border-t border-line text-marble no-underline hover:text-bronze"
                >
                  {link.label} <span aria-hidden="true" className="text-muted">↗</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-6 break-all font-mono text-[11px] text-faint">
            Guard {deployment.guard.id}
          </p>
        </div>
        <p className="placard lg:col-span-12">{footer.event}</p>
      </div>
    </footer>
  );
}
