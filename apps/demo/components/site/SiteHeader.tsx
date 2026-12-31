import Link from "next/link";
import { links, nav } from "../../content/site-content";

const items = [
  { label: "Front page", href: "/" },
  { label: "Demo", href: "/demo" },
  { label: "Receipts", href: "/demo#receipts" },
];

/** Thin placard bar. `overlay` floats it over the front-page stage. */
export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  return (
    <header
      className={`${overlay ? "absolute" : "relative border-b border-line"} inset-x-0 top-0 z-40`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-5 sm:px-8 lg:px-12">
        <Link
          href="/"
          className="shrink-0 font-serif text-[19px] tracking-[0.22em] text-marble no-underline sm:text-[22px] sm:tracking-[0.32em]"
          aria-label="VIGILIS, front page"
        >
          {nav.brand}
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-0 sm:gap-5">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`link-quiet inline-flex min-h-11 items-center px-1.5 text-[13px] text-muted hover:text-marble ${
                item.label === "Front page" ? "max-sm:hidden" : ""
              }`}
            >
              {item.label}
            </Link>
          ))}
          <a
            href={links.repo}
            target="_blank"
            rel="noreferrer"
            className="link-quiet inline-flex min-h-11 items-center px-1.5 text-[13px] text-muted hover:text-marble"
          >
            GitHub
          </a>
        </nav>
      </div>
    </header>
  );
}
