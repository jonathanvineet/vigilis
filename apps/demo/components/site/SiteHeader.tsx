import Link from "next/link";
import { links } from "../../content/site-content";

const items = [
  { label: "Story", href: "/" },
  { label: "Receipts", href: "/demo#receipts" },
];

/** Top bar. `overlay` sits over the front-page stage without a background. */
export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  return (
    <header className={`${overlay ? "absolute" : "relative"} inset-x-0 top-0 z-40`}>
      <div className="mx-auto flex h-24 max-w-[1480px] items-center justify-between gap-4 px-6 sm:px-10 lg:h-28 lg:px-24">
        <Link href="/" className="group flex items-center gap-3 no-underline" aria-label="VIGILIS home">
          <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full border border-bronze/50">
            <span className="h-2 w-2 rotate-45 bg-gradient-to-br from-gold-hi to-bronze" />
          </span>
          <span className="font-serif text-[21px] font-medium uppercase tracking-[0.2em] text-marble">Vigilis</span>
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-3">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="hidden min-h-11 items-center px-3 text-[11.5px] uppercase tracking-[0.22em] text-marble/70 no-underline transition-colors hover:text-gold-hi sm:inline-flex"
            >
              {item.label}
            </Link>
          ))}
          <a
            href={links.repo}
            target="_blank"
            rel="noreferrer"
            className="hidden min-h-11 items-center px-3 text-[11.5px] uppercase tracking-[0.22em] text-marble/70 no-underline transition-colors hover:text-gold-hi sm:inline-flex"
          >
            GitHub
          </a>
          <Link href="/demo" className="btn btn-line ml-2 !min-h-10 !px-5 !text-[11px]">
            Open demo <span className="arrow">↗</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
