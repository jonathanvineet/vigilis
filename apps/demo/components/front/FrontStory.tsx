"use client";

import Link from "next/link";
import { memo, useEffect, useRef, useState, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Lenis from "lenis";
import { Athena } from "../three";
import {
  beats,
  codeSnippet,
  costTable,
  cta,
  deployment,
  flow,
  hero,
  threatsIntro,
  type AthenaState,
  type Beat,
} from "../../content/site-content";
import { TxLink, shortHash } from "../site/TxLink";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type Bus = RefObject<((state: AthenaState) => void) | null>;

const beat = (id: string) => {
  const found = beats.find((item) => item.id === id);
  if (!found) throw new Error(`Missing beat ${id}`);
  return found;
};

const THREATS = ["front-run", "hidden-drain", "lying-contract"] as const;
const ROMAN = ["I", "II", "III", "IV", "V"];

/** The five chapters the side rail and the counter follow. */
const CHAPTERS = [
  { href: "#vigil", label: "Overview" },
  { href: "#threats", label: "Threats" },
  { href: "#how", label: "How it works" },
  { href: "#proof", label: "Proof" },
  { href: "#try", label: "Try it" },
];

/** Statue brightness, size and position while each chapter is on screen. */
const STAGE: Record<string, { o: number; s: number; y: number; x?: number }> = {
  hero: { o: 1, s: 1, y: 0, x: 15 },
  statement: { o: 0.28, s: 0.94, y: 3 },
  threats: { o: 0.32, s: 0.92, y: 0 },
  "front-run": { o: 0.5, s: 1, y: 0 },
  "hidden-drain": { o: 0.5, s: 1, y: 0 },
  "lying-contract": { o: 0.5, s: 1, y: 0 },
  how: { o: 1, s: 1, y: -3, x: 18 },
  try: { o: 1, s: 0.9, y: -6 },
};

const BASE_STATE: Record<string, AthenaState> = {
  hero: "idle",
  statement: "idle",
  threats: "idle",
  "front-run": "guarded",
  "hidden-drain": "guarded",
  "lying-contract": "guarded",
  how: "guarded",
  proof: "guarded",
  cost: "guarded",
  "any-contract": "guarded",
  sdk: "guarded",
  try: "idle",
};

/** Fixed positions for the drifting sparks (deterministic, no random on render). */
const SPARKS = [
  [12, 22, 0],
  [27, 68, 1.4],
  [41, 14, 2.6],
  [58, 80, 0.7],
  [66, 30, 3.1],
  [79, 58, 1.9],
  [88, 18, 4.2],
  [8, 84, 2.2],
  [50, 46, 3.6],
  [93, 74, 0.3],
] as const;

function parseStat(value: string) {
  const clean = value.replace(/−/g, "-").replace(/,/g, "");
  return { n: Number.parseFloat(clean), dec: (clean.split(".")[1] ?? "").length };
}

function formatCount(n: number, dec: number) {
  const s = Math.abs(n).toFixed(dec);
  return `${n < 0 && Number(s) !== 0 ? "−" : ""}${s}`;
}

function toLines(text: string, max: number) {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last && last.length + 1 + word.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */

function Stage({ progressRef, bus }: { progressRef: RefObject<number>; bus: Bus }) {
  const [state, setState] = useState<AthenaState>("idle");
  useEffect(() => {
    bus.current = setState;
    return () => {
      bus.current = null;
    };
  }, [bus]);
  return <Athena progress={0} progressRef={progressRef} state={state} />;
}

function Wrap({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1480px] px-6 sm:px-10 lg:px-24 ${className}`}>{children}</div>;
}

/** A gilt rule with a lozenge in the middle. */
function Ornament({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`flex items-center gap-3 ${className}`}>
      <span className="h-px w-14 bg-gradient-to-r from-transparent to-bronze/70" />
      <span className="h-1.5 w-1.5 rotate-45 border border-bronze" />
      <span className="h-px w-14 bg-gradient-to-l from-transparent to-bronze/70" />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Hero                                                             */
/* ------------------------------------------------------------------ */

function Hero() {
  return (
    <section id="vigil" data-hero className="relative flex min-h-[100svh] flex-col justify-end pb-10 pt-32 lg:pb-14">
      <Wrap>
        <div className="max-w-[40rem] lift">
          <p className="eyebrow !text-bronze" data-hero-fade>
            {hero.kicker}
          </p>
          <h1 className="mega mt-6 text-[clamp(2.7rem,5vw,5.4rem)] text-marble">
            {toLines(hero.headline, 14).map((line) => (
              <span key={line} className="mask-line">
                <span data-hero-line>{line}</span>
              </span>
            ))}
          </h1>
          <p className="mt-7 max-w-[34rem] text-[clamp(1.15rem,1.45vw,1.4rem)] leading-relaxed text-marble/80" data-hero-fade>
            {hero.sub}
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6" data-hero-fade>
            <Link href={hero.ctas[0].href} className="btn btn-solid">
              {hero.ctas[0].label} <span className="arrow">↗</span>
            </Link>
            <a
              href={hero.ctas[1].href}
              target="_blank"
              rel="noreferrer"
              className="btn !px-0 text-marble/85 hover:text-gold-hi"
            >
              {hero.ctas[1].label} <span className="arrow">↗</span>
            </a>
          </div>
        </div>
      </Wrap>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Statement: words come out of the dark as you read.               */
/* ------------------------------------------------------------------ */

function Statement() {
  return (
    <section className="flex min-h-[100svh] items-center py-32" data-statement>
      <Wrap>
        <div className="mx-auto max-w-[60rem] text-center lift">
          <Ornament className="mb-14 justify-center" />
          {hero.body.map((paragraph, i) => (
            <p
              key={paragraph}
              className={`font-serif text-[clamp(1.9rem,3.9vw,3.9rem)] font-light leading-[1.12] ${
                i > 0 ? "mt-12 italic text-gold-hi" : "text-marble"
              }`}
            >
              {paragraph.split(" ").map((word, j) => (
                <span key={j} data-word>
                  {word}{" "}
                </span>
              ))}
            </p>
          ))}
        </div>
      </Wrap>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Threats: each one is a pinned shot, one idea on screen at a time */
/* ------------------------------------------------------------------ */

function Layer({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div data-layer className={`lift relative flex w-full py-16 motion-safe:lg:absolute motion-safe:lg:inset-0 motion-safe:lg:pt-0 ${className}`}>
      {children}
    </div>
  );
}

function Shot({ id, shot, children }: { id: string; shot: string; children: React.ReactNode }) {
  return (
    <section id={id} data-shot={shot} className="relative motion-safe:lg:h-[100svh] motion-safe:lg:overflow-hidden">
      {children}
    </section>
  );
}

function ThreatShot({ item, index }: { item: Beat; index: number }) {
  const stats = item.stats ?? [];
  const name = item.kicker.split("·")[1]?.trim() ?? item.kicker;
  const from = item.id === "hidden-drain" ? "0" : stats[0]?.value;
  const proof = (item.proof ?? []).slice(0, 2);
  return (
    <div data-beat={item.id} data-threat>
      <Shot id={item.id} shot={item.id}>
        {/* Title card */}
        <Layer className="items-center justify-center text-center">
          <Wrap>
            <p className="spaced text-[15px] uppercase text-bronze">
              Chapter {ROMAN[index]} · {name}
            </p>
            <h3 className="mega mx-auto mt-8 max-w-[17ch] text-[clamp(3rem,7vw,7.6rem)]">{item.headline.replace(/-/g, "\u2011")}</h3>
            <Ornament className="mt-10 justify-center" />
          </Wrap>
        </Layer>
        {/* The numbers */}
        <Layer className="items-end lg:pb-[17vh]">
          <Wrap>
            <p className="max-w-[30ch] font-serif text-[clamp(1.5rem,2.5vw,2.3rem)] italic leading-tight text-marble">
              {item.sub}
            </p>
            <div className="mt-10 grid max-w-[60rem] gap-10 sm:grid-cols-2">
              {stats[0] && (
                <div className="border-t border-line-strong pt-5">
                  <p className="eyebrow">{stats[0].label}</p>
                  <p className="num mt-3 text-[clamp(3.4rem,7.5vw,8rem)] leading-[0.85] text-marble/50" data-count={stats[0].value}>
                    {stats[0].value}
                  </p>
                </div>
              )}
              {stats[1] && (
                <div className="border-t border-revert/50 pt-5">
                  <p className="eyebrow !text-revert/85">{stats[1].label}</p>
                  <p
                    className="num mt-3 text-[clamp(3.4rem,7.5vw,8rem)] leading-[0.85] text-revert"
                    data-count={stats[1].value}
                    data-count-from={from}
                  >
                    {stats[1].value}
                  </p>
                </div>
              )}
            </div>
            {item.fixtureLabel && <p className="chip chip-fixture mt-8">{item.fixtureLabel}</p>}
          </Wrap>
        </Layer>
        {/* The revert */}
        {stats[2] && (
          <Layer className="items-center justify-center text-center">
            <Wrap>
              <p className="eyebrow !text-bronze">Guarded with VIGILIS</p>
              <p
                className="mx-auto mt-8 inline-block rounded-full border border-revert/40 px-[0.6em] py-[0.15em] font-mono text-[clamp(1.2rem,5.4vw,5.6rem)] leading-tight tracking-[-0.04em] text-revert"
                data-stamp
              >
                Error(Contract, #{stats[2].value})
              </p>
              <p className="mx-auto mt-10 max-w-[40ch] font-serif text-[clamp(1.3rem,1.9vw,1.8rem)] leading-snug text-marble">
                {stats[2].label}. Balances unchanged; only the network fee was paid.
              </p>
            </Wrap>
          </Layer>
        )}
        {/* What happened, with receipts */}
        <Layer className="items-end lg:pb-[17vh]">
          <Wrap>
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="space-y-4 text-[clamp(1.1rem,1.35vw,1.3rem)] leading-relaxed text-marble/90 lg:col-span-6">
                {item.body.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              <div className="lg:col-span-5 lg:col-start-8 [&_a]:!py-5">
                {proof.map((tx) => (
                  <TxLink key={tx.hash} tx={tx} compact />
                ))}
              </div>
            </div>
          </Wrap>
        </Layer>
      </Shot>
    </div>
  );
}

function Threats() {
  return (
    <>
      <div data-beat="threats">
        <section id={threatsIntro.id} className="flex min-h-[100svh] items-center justify-center py-32 text-center">
          <Wrap className="lift">
            <p className="eyebrow !text-bronze">{threatsIntro.kicker}</p>
            <h2 className="mega mx-auto mt-8 max-w-[13ch] text-[clamp(3.2rem,8.5vw,9.5rem)]" data-intro-title>
              {threatsIntro.headline}
            </h2>
            <p className="mx-auto mt-10 max-w-[52ch] text-[clamp(1.1rem,1.35vw,1.3rem)] leading-relaxed text-marble/70">{threatsIntro.sub}</p>
            <ol className="mx-auto mt-16 grid max-w-[54rem] gap-6 sm:grid-cols-3">
              {THREATS.map((id, i) => {
                const b = beat(id);
                return (
                  <li key={id} className="border-t border-line-strong pt-5">
                    <a href={`#${id}`} className="group block no-underline">
                      <span className="gilt font-serif text-[2.6rem] leading-none">{ROMAN[i]}</span>
                      <span className="mt-3 block text-[12.5px] uppercase tracking-[0.24em] text-muted transition-colors group-hover:text-gold-hi">
                        {b.kicker.split("·")[1]?.trim() ?? b.kicker}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </Wrap>
        </section>
      </div>
      {THREATS.map((id, i) => (
        <ThreatShot key={id} item={beat(id)} index={i} />
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 4. How: a pinned close-up on the helmet, five steps in turn.        */
/* ------------------------------------------------------------------ */

function How() {
  const item = beat("how");
  return (
    <div data-beat="how">
      <Shot id="how" shot="how">
        <Layer className="items-end lg:pb-[24vh]">
          <Wrap>
            <p className="eyebrow !text-bronze">{item.kicker}</p>
            <h2 className="mega mt-6 max-w-[15ch] text-[clamp(2.6rem,5vw,5.4rem)]">{item.headline}</h2>
            <p className="mt-8 max-w-[48ch] text-[clamp(1.1rem,1.35vw,1.3rem)] leading-relaxed text-marble/80">
              {item.sub} {item.body[0]}
            </p>
          </Wrap>
        </Layer>
        {flow.map((step) => (
          <Layer key={step.n} className="items-end lg:pb-[24vh]">
            <Wrap>
              <div className="flex items-end gap-7">
                <span className="gilt num text-[clamp(6rem,14vw,14rem)] leading-[0.72]">0{step.n}</span>
                <h3 className="mega pb-2 text-[clamp(1.8rem,3.2vw,3.2rem)]">{step.title}</h3>
              </div>
              <p className="mt-7 max-w-[46ch] text-[clamp(1.15rem,1.5vw,1.45rem)] leading-relaxed text-marble/90">
                {step.body}
              </p>
            </Wrap>
          </Layer>
        ))}
        <div className="pointer-events-none absolute inset-x-0 bottom-[9vh] hidden lg:block" aria-hidden="true">
          <Wrap>
            <div className="grid grid-cols-5 gap-3">
              {flow.map((step) => (
                <div key={step.n}>
                  <div className="h-px overflow-hidden bg-line-strong">
                    <div className="h-full origin-left scale-x-0 bg-gold-hi" data-seg />
                  </div>
                  <p className="mt-3 text-[12px] uppercase tracking-[0.22em] text-muted">{step.title}</p>
                </div>
              ))}
            </div>
          </Wrap>
        </div>
      </Shot>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. The record: framed chapters over warm dark.                      */
/* ------------------------------------------------------------------ */

function Proof() {
  const item = beat("proof");
  const txs = item.proof ?? [];
  return (
    <div data-beat="proof">
      <section id="proof" className="relative pb-32 pt-44" data-proof>
        <Wrap>
          <div className="text-center">
            <p className="eyebrow !text-bronze">{item.kicker}</p>
            <h2 className="mega mx-auto mt-7 max-w-[15ch] text-[clamp(2.8rem,6.4vw,7rem)]">{item.headline}</h2>
            <Ornament className="mt-10 justify-center" />
            <p className="mx-auto mt-10 max-w-[60ch] text-[clamp(1.1rem,1.35vw,1.3rem)] leading-relaxed text-marble/70">
              {item.sub} {item.body[0]}
            </p>
          </div>
          <dl className="mx-auto mt-24 grid max-w-[1100px] gap-14 text-center sm:grid-cols-3">
            {(item.stats ?? []).map((stat, i) => (
              <div key={stat.label}>
                <dt className="sr-only">{stat.label}</dt>
                <dd className={`num text-[clamp(4rem,8.5vw,9rem)] leading-[0.85] ${stat.tone === "good" ? "gilt" : "text-marble"}`}>
                  <span data-count={i < 2 ? stat.value : undefined}>{stat.value}</span>
                </dd>
                <p aria-hidden="true" className="mx-auto mt-5 max-w-[24ch] text-[13px] uppercase tracking-[0.16em] text-muted">
                  {stat.label}
                </p>
              </div>
            ))}
          </dl>

          {/* Credits roll: every receipt, label left of the axis, outcome and hash right. */}
          <div className="mx-auto mt-36 max-w-[1100px]">
            <p className="spaced text-center text-[15px] uppercase text-bronze">Recorded on Stellar Testnet</p>
            <ol className="mt-12">
              {txs.map((tx) => (
                <li key={tx.hash} data-credit>
                  <a
                    href={tx.href}
                    target="_blank"
                    rel="noreferrer"
                    className="group grid gap-1 py-3.5 no-underline sm:grid-cols-2 sm:gap-12"
                  >
                    <span className="font-serif text-[21px] leading-snug text-marble sm:text-right">
                      {tx.label}
                      {tx.fixture && (
                        <span className="ml-2 align-middle font-sans text-[9.5px] uppercase tracking-[0.2em] text-bronze">
                          test fixture
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-3 font-mono text-[13.5px]">
                      <span className={tx.outcome === "FAILED" ? "text-revert" : "text-ok"}>{tx.outcome}</span>
                      <span className="text-faint transition-colors group-hover:text-gold-hi">{shortHash(tx.hash)} ↗</span>
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </Wrap>
      </section>
    </div>
  );
}
/** One framed chapter: heading on the left, the evidence on the right. */
function Plate({
  id,
  item,
  side,
  children,
  extra,
}: {
  id: string;
  item: Beat;
  side?: React.ReactNode;
  children: React.ReactNode;
  extra?: React.ReactNode;
}) {
  return (
    <div data-beat={id}>
      <section id={id} className="relative py-14 lg:py-20" data-plate>
        <Wrap>
          <div className="surface p-7 sm:p-12 lg:p-16" data-plate-card>
            <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
              <div className="lg:col-span-5">
                <p className="eyebrow !text-bronze">{item.kicker}</p>
                <h2 className="display mt-6 text-[clamp(2.4rem,4.2vw,4.4rem)]">{item.headline}</h2>
                <p className="mt-7 text-[clamp(1.1rem,1.35vw,1.3rem)] leading-relaxed text-marble/80">{item.sub}</p>
                <div className="mt-4 space-y-3 text-[clamp(1.02rem,1.2vw,1.15rem)] leading-relaxed text-muted">
                  {item.body.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
                {side}
              </div>
              <div className="min-w-0 lg:col-span-7">{children}</div>
            </div>
            {extra}
          </div>
        </Wrap>
      </section>
    </div>
  );
}

function Cost() {
  const item = beat("cost");
  const unguarded = costTable.rows.find((r) => !r.fixture && r.call === "unguarded");
  const guarded = costTable.rows.find((r) => !r.fixture && r.call === "guarded" && r.bounds === 2);
  const u = unguarded ? parseStat(unguarded.feeStroops).n : 0;
  const g = guarded ? parseStat(guarded.feeStroops).n : 1;
  const lead = item.stats?.[0];
  return (
    <Plate
      id="cost"
      item={item}
      extra={
        <>
          <details className="group mt-14 border-t border-line pt-6">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4">
              <span>
                <span className="block font-serif text-[22px]">{costTable.title}</span>
                <span className="mt-1 block text-[15px] text-muted">{costTable.caption}</span>
              </span>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-bronze/40 text-bronze transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[40rem] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="text-[12px] uppercase tracking-[0.16em] text-muted">
                    <th className="py-3 pr-4 font-normal">Target</th>
                    <th className="py-3 pr-4 font-normal">Call</th>
                    <th className="py-3 pr-4 text-right font-normal">Bounds</th>
                    <th className="py-3 pr-4 text-right font-normal">Fee</th>
                    <th className="py-3 pr-4 text-right font-normal">Δ fee</th>
                    <th className="py-3 pr-4 text-right font-normal">CPU</th>
                    <th className="py-3 text-right font-normal">Tx</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {costTable.rows.map((row) => (
                    <tr key={row.tx.hash} className="border-t border-line">
                      <td className="py-3 pr-4 font-sans text-marble">{row.target}</td>
                      <td className="py-3 pr-4 text-muted">{row.call}</td>
                      <td className="py-3 pr-4 text-right">{row.bounds}</td>
                      <td className="py-3 pr-4 text-right">{row.feeStroops}</td>
                      <td className="py-3 pr-4 text-right text-bronze">{row.deltaStroops ?? "—"}</td>
                      <td className="py-3 pr-4 text-right text-muted">
                        {row.cpuInstructions}
                        {row.cpuDelta ? ` (${row.cpuDelta})` : ""}
                      </td>
                      <td className="py-3 text-right">
                        <a href={row.tx.href} target="_blank" rel="noreferrer" className="text-muted no-underline hover:text-gold-hi">
                          {shortHash(row.tx.hash)}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="mt-6 space-y-1.5 text-[16px] text-marble/85">
              {costTable.takeaways.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </details>
          <p className="mt-6 max-w-[80ch] text-[15px] leading-relaxed text-muted">
            <span className="text-bronze">Note: </span>
            {costTable.footnote}
          </p>
        </>
      }
    >
      <div data-bars>
        {lead && (
          <>
            <p className="gilt num text-[clamp(4.5rem,11vw,11rem)] leading-[0.85]">{lead.value}</p>
            <p className="mt-4 text-[13px] uppercase tracking-[0.16em] text-muted">{lead.label}</p>
          </>
        )}
        {unguarded && guarded && (
          <div className="mt-14 space-y-7">
            {[
              { label: "Soroswap swap, unguarded", row: unguarded, w: u / g, tone: "bg-marble/50" },
              { label: "Same swap, guarded, 2 bounds", row: guarded, w: 1, tone: "bg-gradient-to-r from-bronze to-gold-hi" },
            ].map((bar) => (
              <div key={bar.label}>
                <div className="flex justify-between gap-4 text-[15.5px]">
                  <span className="text-muted">{bar.label}</span>
                  <span className="font-mono text-[14px] text-marble">{bar.row.feeStroops} stroops</span>
                </div>
                <div className="mt-3 h-[3px] rounded-full bg-white/5">
                  <div className={`h-full origin-left rounded-full ${bar.tone}`} style={{ width: `${bar.w * 100}%` }} data-bar />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Plate>
  );
}

function AnyContract() {
  const item = beat("any-contract");
  const router = deployment.contracts.find((c) => c.name === "Soroswap router");
  return (
    <Plate
      id="any-contract"
      item={item}
      side={
        router && (
          <a href={router.href} target="_blank" rel="noreferrer" className="group mt-9 block no-underline">
            <span className="eyebrow">
              {router.name} · {router.tag}
            </span>
            <span className="mt-2 block break-all font-mono text-[13.5px] text-muted transition-colors group-hover:text-gold-hi">
              {router.id} ↗
            </span>
          </a>
        )
      }
    >
      <div data-any>
        <div className="overflow-hidden rounded-[22px] border border-line bg-black/30 p-6 sm:p-8">
          <svg viewBox="0 0 600 260" className="h-auto w-full" aria-hidden="true">
            <defs>
              <linearGradient id="vg-gold" x1="0" x2="1">
                <stop offset="0" stopColor="#f0d9a6" />
                <stop offset="1" stopColor="#c9a265" />
              </linearGradient>
            </defs>
            <line x1="0" y1="70" x2="600" y2="70" stroke="#c9a265" strokeOpacity="0.6" strokeDasharray="2 6" />
            <text x="0" y="56" fill="#c9a265" fontSize="12" letterSpacing="2" fontFamily="var(--font-sans)">
              YOUR SIGNED MINIMUM
            </text>
            <path
              data-price
              d="M0 40 C120 40 220 44 300 44 C330 44 335 210 370 212 L600 214"
              fill="none"
              stroke="url(#vg-gold)"
              strokeWidth="2"
              pathLength={1}
              strokeDasharray="1 1"
            />
            <circle data-price-dot cx="370" cy="212" r="7" fill="#e5573c" />
            <text x="388" y="246" fill="#a09482" fontSize="12" fontFamily="var(--font-sans)">
              3,000 vUSDC swap after signing
            </text>
          </svg>
        </div>
        <dl className="mt-10 grid gap-8 sm:grid-cols-2">
          {(item.stats ?? []).map((s) => (
            <div key={s.label} className="border-t border-line pt-5">
              <dt className="num text-[clamp(2.2rem,3.4vw,3.2rem)] leading-none text-marble">{s.value}</dt>
              <dd className="mt-3 text-[13px] uppercase tracking-[0.14em] text-muted">{s.label}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-8 grid gap-x-8 sm:grid-cols-2">
          {(item.proof ?? []).slice(0, 2).map((tx) => (
            <TxLink key={tx.hash} tx={tx} compact />
          ))}
        </div>
      </div>
    </Plate>
  );
}

const BUILDER = /\.(guard|spendAtMost|receiveAtLeast|preserve|expiresIn|send)\(/;

function Sdk() {
  const item = beat("sdk");
  const lines = codeSnippet.code.split("\n");
  return (
    <Plate
      id="sdk"
      item={item}
      side={
        <div className="mt-9">
          {(item.proof ?? []).map((tx) => (
            <TxLink key={tx.hash} tx={tx} compact />
          ))}
        </div>
      }
    >
      <div data-sdk>
        <figure className="overflow-hidden rounded-[22px] border border-line bg-black/40">
          <figcaption className="flex items-center justify-between gap-3 border-b border-line px-6 py-4">
            <span className="font-mono text-[13.5px] text-muted">{codeSnippet.filename}</span>
            <span className="h-1.5 w-1.5 rotate-45 border border-bronze" aria-hidden="true" />
          </figcaption>
          <pre className="overflow-x-auto px-6 pb-7 pt-5 text-[12.5px] leading-[1.85] sm:text-[15.5px]">
            <code>
              {lines.map((line, i) => (
                <span
                  key={i}
                  data-code-line
                  className={`block whitespace-pre ${
                    line.startsWith("//") ? "text-faint" : BUILDER.test(line) ? "text-gold-hi" : "text-marble/90"
                  }`}
                >
                  {line || " "}
                </span>
              ))}
            </code>
          </pre>
        </figure>
        <p className="mt-4 text-[15px] text-muted">{codeSnippet.caption}</p>
        <ul className="mt-7 grid gap-5 text-[15.5px] text-muted sm:grid-cols-3">
          {codeSnippet.notes.map((n) => (
            <li key={n} className="border-t border-line pt-3">
              {n}
            </li>
          ))}
        </ul>
      </div>
    </Plate>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Close: the statue whole again, her name behind her.              */
/* ------------------------------------------------------------------ */

function Try() {
  const [demo, video, code] = cta.actions;
  return (
    <div data-beat="try">
      <section id="try" className="relative flex min-h-[100svh] flex-col items-center justify-end pb-16 pt-32 text-center">
        <Wrap className="lift">
          <p className="eyebrow !text-bronze">{cta.kicker}</p>
          <h2 className="mega mx-auto mt-6 max-w-[16ch] text-[clamp(2.8rem,6.4vw,6.8rem)]">
            {toLines(cta.headline, 16).map((line) => (
              <span key={line} className="mask-line">
                <span data-cta-line>{line}</span>
              </span>
            ))}
          </h2>
          <p className="mx-auto mt-7 max-w-[44ch] text-[clamp(1.15rem,1.45vw,1.4rem)] text-marble/80">{cta.sub}</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href={demo.href} className="btn btn-solid max-sm:w-full">
              {demo.label} <span className="arrow">↗</span>
            </Link>
            <a href={video.href} className="btn btn-line max-sm:w-full">
              {video.label}
            </a>
            <a href={code.href} target="_blank" rel="noreferrer" className="btn text-marble/80 hover:text-gold-hi max-sm:w-full">
              {code.label} <span className="arrow">↗</span>
            </a>
          </div>
        </Wrap>
      </section>
    </div>
  );
}

const Story = memo(function Story() {
  return (
    <>
      <div data-chapter="0">
        <div data-beat="hero">
          <Hero />
        </div>
        <div data-beat="statement">
          <Statement />
        </div>
      </div>
      <div data-chapter="1">
        <Threats />
      </div>
      <div data-chapter="2">
        <How />
      </div>
      <div
        data-chapter="3"
        className="relative bg-ink [background-image:radial-gradient(70%_40%_at_15%_10%,rgba(201,162,101,0.1),transparent),radial-gradient(60%_35%_at_90%_55%,rgba(201,162,101,0.07),transparent)]"
      >
        <Proof />
        <Cost />
        <AnyContract />
        <Sdk />
        <div className="h-24" />
      </div>
      <div data-chapter="4">
        <Try />
      </div>
    </>
  );
});

/* ------------------------------------------------------------------ */
/* Choreography                                                        */
/* ------------------------------------------------------------------ */

function countTween(tl: gsap.core.Timeline, el: Element, from: number, at: number, duration: number) {
  const original = el.getAttribute("data-count") ?? "0";
  const target = parseStat(original);
  const dec = Math.max(target.dec, parseStat(String(from)).dec);
  const proxy = { v: from };
  tl.fromTo(
    proxy,
    { v: from },
    {
      v: target.n,
      duration,
      ease: "power2.out",
      onUpdate: () => {
        el.textContent = proxy.v === target.n ? original : formatCount(proxy.v, dec);
      },
    },
    at,
  );
}

export function FrontStory() {
  const root = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const bus = useRef<((state: AthenaState) => void) | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.075, anchors: true });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const stage = q("[data-stage]")[0] as HTMLElement | undefined;
      const wordmark = q("[data-wordmark]")[0] as HTMLElement | undefined;
      const bars = q("[data-letterbox]");

      /* One Athena state from the active chapter plus cues from its shot. */
      const cue = { beat: "hero", layer: {} as Record<string, number>, pulse: false, last: "idle" as AthenaState };
      const push = () => {
        let next = BASE_STATE[cue.beat] ?? "idle";
        if ((THREATS as readonly string[]).includes(cue.beat) && (cue.layer[cue.beat] ?? 0) >= 2) next = "reverted";
        if (cue.beat === "any-contract" && cue.pulse) next = "reverted";
        if (next !== cue.last) {
          cue.last = next;
          bus.current?.(next);
        }
      };

      const mm = gsap.matchMedia();
      mm.add(
        {
          desktop: "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
          mobile: "(max-width: 1023.98px) and (prefers-reduced-motion: no-preference)",
        },
        (ctx) => {
          const { desktop } = ctx.conditions as { desktop: boolean; mobile: boolean };

          /* Opening: the curtain parts, the halo is lit, the statue comes up out of the dark. */
          const open = gsap.timeline({ defaults: { ease: "expo.inOut" } });
          open
            .fromTo(q("[data-curtain-top]"), { scaleY: 1 }, { scaleY: 0, duration: 1.7 }, 0.15)
            .fromTo(q("[data-curtain-bottom]"), { scaleY: 1 }, { scaleY: 0, duration: 1.7 }, 0.15)
            .fromTo(q("[data-halo]"), { scale: 0.55, rotate: -90, autoAlpha: 0 }, { scale: 1, rotate: 0, autoAlpha: 1, duration: 2.6, ease: "expo.out" }, 0.55)
            .fromTo(q("[data-athena]"), { autoAlpha: 0, scale: 1.1 }, { autoAlpha: 1, scale: 1, duration: 2.8, ease: "power2.out" }, 0.7)
            .fromTo(q("[data-spark]"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.6, stagger: 0.08, ease: "power1.out" }, 1.4);
          if (wordmark)
            open.fromTo(
              wordmark,
              { autoAlpha: 0, letterSpacing: "0.12em", yPercent: 12 },
              { autoAlpha: 1, letterSpacing: "-0.01em", yPercent: 0, duration: 2.6, ease: "expo.out" },
              0.5,
            );
          open
            .fromTo(q("[data-hero-line]"), { yPercent: 115 }, { yPercent: 0, duration: 1.5, ease: "expo.out", stagger: 0.12 }, 1.3)
            .fromTo(q("[data-hero-fade]"), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1.3, ease: "expo.out", stagger: 0.09 }, 1.6)
            .fromTo(q("[data-rail]"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.2, ease: "power1.out" }, 2);

          /* The halo's light sweeps around the ring for the whole page. */
          gsap.to(q("[data-halo]"), {
            rotate: 360,
            ease: "none",
            immediateRender: false,
            scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: 1.2 },
          });

          /* Her name returns behind her at the close. */
          gsap.fromTo(
            q("[data-wordmark-end]"),
            { autoAlpha: 0, yPercent: 20 },
            {
              autoAlpha: 1,
              yPercent: 0,
              ease: "power2.out",
              scrollTrigger: { trigger: "#try", start: "top 80%", end: "top 20%", scrub: 0.8, refreshPriority: -1 },
            },
          );

          /* Framed chapters rise into place. */
          q("[data-plate-card]").forEach((card) => {
            gsap.fromTo(
              card,
              { y: 90, scale: 0.95, autoAlpha: 0.2 },
              {
                y: 0,
                scale: 1,
                autoAlpha: 1,
                ease: "power3.out",
                scrollTrigger: { trigger: card, start: "top 95%", end: "top 45%", scrub: 0.7, refreshPriority: -1 },
              },
            );
          });

          if (wordmark)
            gsap.to(wordmark, {
              yPercent: -40,
              autoAlpha: 0,
              ease: "none",
              immediateRender: false,
              scrollTrigger: { trigger: "[data-hero]", start: "top top", end: "bottom top", scrub: 0.6 },
            });
          gsap.fromTo(
            q("[data-hero-line]"),
            { yPercent: 0 },
            {
              yPercent: -115,
              ease: "power2.in",
              stagger: 0.06,
              immediateRender: false,
              scrollTrigger: { trigger: "[data-hero]", start: "35% top", end: "bottom top", scrub: 0.6 },
            },
          );

          /* Statement: words light up and are fully lit by the time the text is centred. */
          gsap.fromTo(
            q("[data-statement] [data-word]"),
            { opacity: 0.18 },
            {
              opacity: 1,
              ease: "none",
              stagger: 0.1,
              scrollTrigger: { trigger: "[data-statement] [data-word]", start: "top 85%", end: "top 35%", scrub: 0.4 },
            },
          );

          /* Threats intro title: tracking tightens as it arrives. */
          gsap.fromTo(
            q("[data-intro-title]"),
            { letterSpacing: "0.08em", autoAlpha: 0.35 },
            {
              letterSpacing: "0.01em",
              autoAlpha: 1,
              ease: "none",
              scrollTrigger: { trigger: "[data-intro-title]", start: "top 95%", end: "top 60%", scrub: 0.4 },
            },
          );

          /* Shots: pinned, one layer at a time, crossfading through blur. */
          q("[data-shot]").forEach((shot) => {
            const id = shot.getAttribute("data-shot") ?? "";
            const layers = Array.from(shot.querySelectorAll<HTMLElement>("[data-layer]"));
            const n = layers.length;
            if (!desktop) {
              // mobile: each layer plays its own small entrance, scrubbed
              layers.forEach((layer, i) => {
                const tl = gsap.timeline({
                  scrollTrigger: {
                    trigger: layer,
                    start: "top 75%",
                    end: "center 50%",
                    scrub: 0.6,
                    onToggle: (self) => {
                      if (self.isActive) {
                        cue.layer[id] = i;
                        push();
                      }
                    },
                  },
                });
                tl.fromTo(layer, { autoAlpha: 0.15, y: 30 }, { autoAlpha: 1, y: 0, ease: "power2.out" });
                layer.querySelectorAll("[data-count]").forEach((el) => {
                  const from = parseStat(el.getAttribute("data-count-from") ?? "0").n;
                  countTween(tl, el, from, 0, 1);
                });
              });
              return;
            }
            const tl: gsap.core.Timeline = gsap.timeline({
              defaults: { ease: "none" },
              scrollTrigger: {
                trigger: shot,
                start: "top top",
                end: () => `+=${window.innerHeight * (n * 0.9)}`,
                pin: true,
                scrub: 0.8,
                snap: { snapTo: "labels", duration: { min: 0.25, max: 0.8 }, ease: "power2.inOut", delay: 0.05 },
              },
              onUpdate: () => {
                const i = Math.max(0, Math.min(n - 1, Math.round(tl.time() - 0.15)));
                if (cue.layer[id] !== i) {
                  cue.layer[id] = i;
                  push();
                }
              },
            });
            gsap.set(layers.slice(1), { autoAlpha: 0 });
            tl.addLabel("l0", 0.15);
            layers.forEach((layer, i) => {
              if (i === 0) return;
              const at = i - 0.35;
              tl.to(layers[i - 1], { autoAlpha: 0, y: -40, filter: "blur(12px)", duration: 0.3, ease: "power2.in" }, at);
              tl.fromTo(
                layer,
                { autoAlpha: 0, y: 50, filter: "blur(14px)" },
                { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.4, ease: "power3.out" },
                at + 0.25,
              );
              tl.addLabel(`l${i}`, i + 0.15);
              layer.querySelectorAll("[data-count]").forEach((el) => {
                const from = parseStat(el.getAttribute("data-count-from") ?? "0").n;
                countTween(tl, el, from, at + 0.35, 0.5);
              });
              const stamp = layer.querySelector("[data-stamp]");
              if (stamp)
                tl.fromTo(
                  stamp,
                  { scale: 1.3, letterSpacing: "0.1em" },
                  { scale: 1, letterSpacing: "-0.04em", duration: 0.35, ease: "expo.out" },
                  at + 0.25,
                );
            });
            tl.to({}, { duration: 0.6 }, n - 0.6);
            const segs = shot.querySelectorAll("[data-seg]");
            segs.forEach((seg, i) => tl.to(seg, { scaleX: 1, duration: 0.4 }, i + 1 - 0.1));
          });

          /* Letterbox: thin black bars frame every pinned shot. */
          q("[data-threat], [data-beat='how']").forEach((el) => {
            ScrollTrigger.create({
              trigger: el,
              start: "top top",
              end: "bottom bottom",
              onToggle: (self) =>
                gsap.to(bars, { scaleY: self.isActive ? 1 : 0, duration: 0.9, ease: "expo.inOut", overwrite: "auto" }),
            });
          });

          /* Proof: counters, then the credits roll in line by line. */
          {
            const tl = gsap.timeline({
              defaults: { ease: "none" },
              scrollTrigger: { trigger: "[data-proof] dl", start: "top 85%", end: "top 40%", scrub: 0.6 },
            });
            q("[data-proof] dl [data-count]").forEach((el) => countTween(tl, el, 0, 0, 1));
            q("[data-credit]").forEach((row) => {
              gsap.fromTo(
                row,
                { autoAlpha: 0, y: 30, filter: "blur(6px)" },
                {
                  autoAlpha: 1,
                  y: 0,
                  filter: "blur(0px)",
                  ease: "power2.out",
                  scrollTrigger: { trigger: row, start: "top 95%", end: "top 75%", scrub: 0.5 },
                },
              );
            });
          }

          /* Cost: bars grow to their measured fee. */
          gsap.fromTo(
            q("[data-bar]"),
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: "power3.out",
              stagger: 0.2,
              scrollTrigger: { trigger: "[data-bars]", start: "top 80%", end: "center 50%", scrub: 0.6 },
            },
          );

          /* Any contract: the price line falls after signing. */
          {
            const tl: gsap.core.Timeline = gsap.timeline({
              defaults: { ease: "none" },
              scrollTrigger: { trigger: "[data-any]", start: "top 65%", end: "center 40%", scrub: 0.6 },
              onUpdate: () => {
                const p = tl.progress();
                const pulse = p >= 0.62 && p < 0.86;
                if (pulse !== cue.pulse) {
                  cue.pulse = pulse;
                  push();
                }
              },
            });
            tl.fromTo(q("[data-price]"), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1 }, 0).fromTo(
              q("[data-price-dot]"),
              { scale: 0, transformOrigin: "50% 50%" },
              { scale: 1, duration: 0.15, ease: "back.out(3)" },
              0.62,
            );
          }

          /* SDK: code types in. */
          gsap.fromTo(
            q("[data-code-line]"),
            { clipPath: "inset(0 100% 0 0)" },
            {
              clipPath: "inset(0 0% 0 0)",
              ease: "none",
              stagger: 0.15,
              scrollTrigger: { trigger: "[data-sdk] figure", start: "top 80%", end: "bottom 55%", scrub: 0.5 },
            },
          );

          /* Close: headline unmasks. */
          gsap.fromTo(
            q("[data-cta-line]"),
            { yPercent: 110 },
            {
              yPercent: 0,
              ease: "power3.out",
              stagger: 0.1,
              scrollTrigger: { trigger: "#try", start: "top 70%", end: "center 60%", scrub: 0.6 },
            },
          );

          /* Statue: brightness, size and position per chapter. */
          if (stage) {
            q("[data-beat]").forEach((el) => {
              const s = STAGE[el.getAttribute("data-beat") ?? ""];
              if (!s) return;
              ScrollTrigger.create({
                trigger: el,
                start: "top 55%",
                end: "bottom 55%",
                onToggle: (self) => {
                  if (!self.isActive) return;
                  gsap.to(stage, {
                    opacity: desktop ? s.o : Math.min(0.4, s.o * 0.45),
                    scale: s.s,
                    yPercent: s.y,
                    xPercent: desktop ? (s.x ?? 0) : 0,
                    duration: 1.8,
                    ease: "expo.out",
                    overwrite: "auto",
                  });
                },
              });
            });
          }
        },
      );

      /* Reduced motion: nothing moves; the still statue dims while you read. */
      mm.add("(prefers-reduced-motion: reduce)", () => {
        if (!stage) return;
        q("[data-beat]").forEach((el) => {
          const s = STAGE[el.getAttribute("data-beat") ?? ""];
          if (!s) return;
          ScrollTrigger.create({
            trigger: el,
            start: "top 55%",
            end: "bottom 55%",
            onToggle: (self) => {
              if (!self.isActive) return;
              gsap.set(stage, { opacity: s.o >= 1 ? 1 : 0.25 });
              const id = el.getAttribute("data-beat");
              if (wordmark) gsap.set(wordmark, { opacity: id === "hero" || id === "try" ? 1 : 0 });
            },
          });
        });
      });

      /* Side rail and chapter counter follow the five chapters. */
      const counter = q("[data-counter]")[0];
      const counterLabel = q("[data-counter-label]")[0];
      const dots = q("[data-dot]");
      const chapters = q("[data-chapter]");
      let chapter = -1;
      const syncChapter = () => {
        const mid = window.innerHeight / 2;
        let n = 0;
        chapters.forEach((el, i) => {
          if (el.getBoundingClientRect().top <= mid) n = i;
        });
        if (n === chapter) return;
        chapter = n;
        dots.forEach((d, i) => d.setAttribute("data-on", String(i === n)));
        if (counter) counter.textContent = String(n + 1).padStart(2, "0");
        if (counterLabel) counterLabel.textContent = CHAPTERS[n]?.label ?? "";
      };

      /* Athena state per chapter. */
      q("[data-beat]").forEach((el) => {
        const id = el.getAttribute("data-beat") ?? "";
        ScrollTrigger.create({
          trigger: el,
          start: "top 55%",
          end: "bottom 55%",
          onToggle: (self) => {
            if (self.isActive) {
              cue.beat = id;
              push();
            }
          },
        });
      });

      /* Camera: one full walk around her from the hero to the end of "how" (0 → 0.84),
         then back to the full figure (→ 1) under the solid chapters, ready for the close. */
      const howEnd = ScrollTrigger.create({ trigger: q('[data-beat="how"]')[0], start: "bottom bottom" });
      const tryTop = ScrollTrigger.create({ trigger: q('[data-beat="try"]')[0], start: "top 85%" });
      ScrollTrigger.create({
        trigger: root.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          const y = self.scroll();
          const a = self.start;
          const b = Math.max(a + 1, howEnd.start);
          const c = Math.max(b + 1, tryTop.start);
          progressRef.current = y <= b ? (0.84 * (y - a)) / (b - a) : 0.84 + 0.16 * Math.min(1, (y - b) / (c - b));
          syncChapter();
        },
        onRefresh: syncChapter,
      });

      ScrollTrigger.addEventListener("scrollEnd", syncChapter);
      ScrollTrigger.refresh();
      return () => {
        ScrollTrigger.removeEventListener("scrollEnd", syncChapter);
        mm.revert();
      };
    },
    { scope: root },
  );

  return (
    <div ref={root} className="relative">
      {/* Opening curtain (motion only). */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] motion-reduce:hidden">
        <div data-curtain-top className="absolute inset-x-0 top-0 h-1/2 origin-top scale-y-0 bg-ink" />
        <div data-curtain-bottom className="absolute inset-x-0 bottom-0 h-1/2 origin-bottom scale-y-0 bg-ink" />
      </div>

      {/* The page sits in a framed screen with a gilt hairline. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-3 z-40 hidden rounded-[30px] border border-bronze/20 shadow-[0_0_0_100vmax_#0a0806] lg:block"
      />
      {/* Letterbox bars for the pinned shots. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-3 z-30 hidden overflow-hidden rounded-[30px] lg:block">
        <div data-letterbox className="absolute inset-x-0 top-0 h-[6vh] origin-top scale-y-0 bg-black" />
        <div data-letterbox className="absolute inset-x-0 bottom-0 h-[6vh] origin-bottom scale-y-0 bg-black" />
      </div>

      {/* Chapter rail (left) and counter (right). */}
      <nav
        aria-label="Chapters"
        data-rail
        className="fixed left-8 top-1/2 z-40 hidden -translate-y-1/2 flex-col gap-5 lg:flex"
      >
        {CHAPTERS.map((c, i) => (
          <a
            key={c.href}
            href={c.href}
            data-dot
            data-on={i === 0 ? "true" : "false"}
            aria-label={c.label}
            className="group relative grid h-5 w-5 place-items-center no-underline"
          >
            <span className="h-[5px] w-[5px] rounded-full bg-marble/35 transition-all duration-500 group-hover:bg-gold-hi group-data-[on=true]:h-[7px] group-data-[on=true]:w-[7px] group-data-[on=true]:bg-gold-hi group-data-[on=true]:shadow-[0_0_12px_2px_rgba(233,207,152,0.6)]" />
            <span className="pointer-events-none absolute left-7 whitespace-nowrap text-[12px] uppercase tracking-[0.22em] text-marble/0 transition-colors group-hover:text-marble/80">
              {c.label}
            </span>
          </a>
        ))}
      </nav>
      <div
        aria-hidden="true"
        data-rail
        className="pointer-events-none fixed right-8 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-center gap-3 lg:flex"
      >
        <span data-counter className="num text-[22px] leading-none text-gold-hi">
          01
        </span>
        <span className="h-12 w-px bg-gradient-to-b from-bronze/70 to-transparent" />
        <span className="num text-[15px] leading-none text-marble/45">05</span>
        <span
          data-counter-label
          className="mt-4 text-[10px] uppercase tracking-[0.26em] text-marble/50 [writing-mode:vertical-rl]"
        >
          {CHAPTERS[0].label}
        </span>
      </div>

      {/* Stage: name, halo, statue, sparks, lens. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
          <div className="absolute inset-0 [background:radial-gradient(90%_70%_at_60%_40%,#1c150e_0%,#0a0806_70%)]" />
          <div className="absolute inset-x-0 top-[9vh] flex justify-center" data-wordmark>
            <span className="carved select-none text-[27vw] lg:text-[23vw]">VIGILIS</span>
          </div>
          <div className="absolute inset-x-0 top-[9vh] flex justify-center opacity-0" data-wordmark-end>
            <span className="carved select-none text-[27vw] lg:text-[23vw]">VIGILIS</span>
          </div>
          <div data-stage className="absolute inset-0 opacity-40 lg:opacity-100">
            <div className="absolute inset-0 grid place-items-center">
              <div data-halo className="halo relative aspect-square w-[min(74vh,82vw)] -translate-y-[4%]" />
            </div>
            <div data-athena className="absolute inset-0">
              <Stage progressRef={progressRef} bus={bus} />
            </div>
          </div>
          {SPARKS.map(([x, y, d]) => (
            <span
              key={`${x}-${y}`}
              data-spark
              className="spark"
              style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }}
            />
          ))}
          <div className="absolute inset-0 [background:radial-gradient(120%_90%_at_50%_42%,transparent_50%,rgba(5,4,3,0.8)_100%)]" />
          <div className="absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-t from-[#0a0806] via-[#0a0806]/70 to-transparent" />
        </div>
      </div>
      <div className="grain pointer-events-none fixed z-50" aria-hidden="true" />
      <div className="relative z-10">
        <Story />
      </div>
    </div>
  );
}
