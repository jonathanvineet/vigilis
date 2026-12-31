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
  type Stat,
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
const ROMAN = ["I", "II", "III"];

/** Where the statue sits and how bright it is while each beat is in view. */
const STAGE: Record<string, { o: number; x: number }> = {
  hero: { o: 1, x: 0 },
  prologue: { o: 0.8, x: 0 },
  threats: { o: 0.55, x: 0 },
  "front-run": { o: 0.5, x: 16 },
  "hidden-drain": { o: 0.5, x: 16 },
  "lying-contract": { o: 0.5, x: 16 },
  how: { o: 1, x: 0 },
  proof: { o: 0.2, x: 0 },
  cost: { o: 0.32, x: 0 },
  "any-contract": { o: 0.85, x: 6 },
  sdk: { o: 0.2, x: 0 },
  try: { o: 1, x: -36 },
};

/** Base Athena state per beat; threats and any-contract refine it from their timelines. */
const BASE_STATE: Record<string, AthenaState> = {
  hero: "idle",
  prologue: "idle",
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

/** Split a headline into short lines for the masked reveal. */
function toLines(text: string, max: number) {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last && last.length + 1 + word.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

function parseStat(value: string) {
  const clean = value.replace(/−/g, "-").replace(/,/g, "");
  return { n: Number.parseFloat(clean), dec: (clean.split(".")[1] ?? "").length };
}

function formatCount(n: number, dec: number) {
  const s = Math.abs(n).toFixed(dec);
  return `${n < 0 && Number(s) !== 0 ? "−" : ""}${s}`;
}

/* ------------------------------------------------------------------ */
/* Stage: the pinned Athena. Owns its own state so beats never         */
/* re-render the page.                                                 */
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

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

function Wrap({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12 ${className}`}>{children}</div>
  );
}

function Hero() {
  const lines = toLines(hero.headline, 12);
  return (
    <section data-hero className="relative flex min-h-[100svh] flex-col justify-end pb-14 pt-28 sm:pb-20">
      <Wrap>
        <p className="placard" data-hero-fade>
          {hero.kicker}
        </p>
        <h1 className="display mt-6 text-[clamp(3.6rem,11vw,11.5rem)] text-marble">
          {lines.map((line) => (
            <span key={line} className="mask-line">
              <span data-hero-line>{line}</span>
            </span>
          ))}
        </h1>
        <div className="mt-10 grid gap-8 lg:grid-cols-12" data-hero-fade>
          <p className="max-w-[42ch] text-[17px] leading-relaxed text-marble/90 lg:col-span-5">{hero.sub}</p>
          <div className="flex flex-wrap items-center gap-3 lg:col-span-7 lg:col-start-6 lg:self-end">
            <Link href={hero.ctas[0].href} className="btn btn-solid max-sm:w-full">
              {hero.ctas[0].label}
            </Link>
            <a
              href={hero.ctas[1].href}
              target="_blank"
              rel="noreferrer"
              className="btn btn-line max-sm:w-full"
            >
              {hero.ctas[1].label}
            </a>
          </div>
        </div>
        <div className="mt-14 flex items-end justify-between gap-6 border-t border-line pt-5">
          <p className="max-w-[48ch] font-serif text-[17px] italic text-muted">{hero.etymology}</p>
          <p className="placard hidden items-center gap-3 sm:flex" data-scroll-cue>
            Scroll <span className="inline-block h-8 w-px origin-top bg-bronze" data-scroll-cue-line />
          </p>
        </div>
      </Wrap>
    </section>
  );
}

function Prologue() {
  return (
    <section className="flex min-h-[100svh] items-center py-24" data-prologue>
      <Wrap>
        <div className="max-w-[24ch] lg:max-w-[22ch]">
          {hero.body.map((paragraph, i) => (
            <p
              key={paragraph}
              className={`display text-[clamp(2rem,4.2vw,4rem)] leading-[1.05] ${i > 0 ? "mt-10 text-bronze" : "text-marble"}`}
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

function ThreatsIntro() {
  return (
    <section id={threatsIntro.id} className="flex min-h-[90svh] items-center py-24">
      <Wrap>
        <p className="placard">{threatsIntro.kicker}</p>
        <h2 className="display mt-6 max-w-[12ch] text-[clamp(3rem,7.5vw,7.5rem)]">{threatsIntro.headline}</h2>
        <p className="mt-8 max-w-[52ch] text-[16px] text-muted">{threatsIntro.sub}</p>
        <ol className="mt-12 max-w-xl border-t border-line">
          {THREATS.map((id, i) => (
            <li key={id} className="flex items-baseline gap-6 border-b border-line py-3">
              <span className="w-8 font-serif text-[20px] text-bronze">{ROMAN[i]}</span>
              <a href={`#${id}`} className="link-quiet text-[15px] text-marble no-underline">
                {beat(id).headline}
              </a>
            </li>
          ))}
        </ol>
      </Wrap>
    </section>
  );
}

function LedgerRow({ stat, index, from }: { stat: Stat; index: number; from?: string }) {
  const bad = stat.tone === "bad";
  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 border-t border-line py-4"
      data-ledger-row={index}
    >
      <span className="text-[13px] leading-snug text-muted">{stat.label}</span>
      <span
        className={`num text-[clamp(1.75rem,3.2vw,2.75rem)] leading-none ${bad ? "text-revert" : "text-marble"}`}
        data-count={stat.value}
        data-count-from={from}
      >
        {stat.value}
      </span>
    </div>
  );
}

function Threat({ item, index }: { item: Beat; index: number }) {
  const stats = item.stats ?? [];
  const name = item.kicker.split("·")[1]?.trim() ?? item.kicker;
  const countFrom = item.id === "hidden-drain" ? "0" : stats[0]?.value;
  return (
    <div data-beat={item.id} data-threat={item.id}>
      <section id={item.id} className="flex min-h-[100svh] items-center py-24 lg:py-0" data-pin>
        <Wrap>
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-5">
              <p className="placard">
                <span className="text-bronze">{ROMAN[index]}.</span> {name}
              </p>
              <h2 className="display mt-5 text-[clamp(2.6rem,5.2vw,5.25rem)]">{item.headline}</h2>
              <p className="mt-6 font-serif text-[clamp(1.3rem,1.9vw,1.75rem)] italic leading-snug text-bronze">
                {item.sub}
              </p>
              <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-muted">
                {item.body.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </div>
            <div className="lg:col-span-5 lg:col-start-7 xl:col-span-4 xl:col-start-7">
              <div className="border border-line bg-ink/85 p-5 backdrop-blur-[2px] sm:p-6" data-ledger>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
                  <span className="placard">Ledger</span>
                  {item.fixtureLabel && <span className="chip chip-fixture">{item.fixtureLabel}</span>}
                </div>
                {stats[0] && <LedgerRow stat={stats[0]} index={0} />}
                {stats[1] && <LedgerRow stat={stats[1]} index={1} from={countFrom} />}
                {stats[2] && (
                  <div className="border-t border-revert/60 pt-4" data-slam>
                    <p className="num text-[clamp(1.1rem,1.8vw,1.5rem)] text-revert">
                      Error(Contract, #{stats[2].value})
                    </p>
                    <p className="mt-2 text-[13px] text-marble">{stats[2].label}</p>
                    <p className="mt-1 font-mono text-[12px] text-muted">Balances unchanged. Network fee only.</p>
                  </div>
                )}
              </div>
              {item.proof && (
                <div className="mt-6" data-proof>
                  {item.proof.map((tx) => (
                    <TxLink key={tx.hash} tx={tx} compact />
                  ))}
                </div>
              )}
            </div>
          </div>
        </Wrap>
      </section>
    </div>
  );
}

const ARC_R = 46;
const ARC_C = 2 * Math.PI * ARC_R;
const ARC_LEN = ARC_C / 5 - 4;

function How() {
  const item = beat("how");
  return (
    <div data-beat="how">
      <section id="how" className="flex min-h-[100svh] items-center py-24 lg:py-0" data-how-pin>
        <Wrap>
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-6">
              <p className="placard">{item.kicker}</p>
              <h2 className="display mt-5 max-w-[14ch] text-[clamp(2.6rem,5.2vw,5.25rem)]">{item.headline}</h2>
              <p className="mt-6 max-w-[46ch] text-[15px] text-muted">{item.sub}</p>
              <p className="mt-3 max-w-[46ch] text-[15px] text-muted">{item.body[0]}</p>
              <div className="mt-10 flex items-center gap-6">
                <svg viewBox="0 0 120 120" className="h-24 w-24 shrink-0 -rotate-90" aria-hidden="true">
                  <circle cx="60" cy="60" r={ARC_R} fill="none" stroke="rgba(233,228,218,0.12)" strokeWidth="2" />
                  {flow.map((step, i) => (
                    <circle
                      key={step.n}
                      data-arc
                      cx="60"
                      cy="60"
                      r={ARC_R}
                      fill="none"
                      stroke="#c8a96a"
                      strokeWidth="3"
                      strokeDasharray={`${ARC_LEN} ${ARC_C}`}
                      strokeDashoffset={-(i * ARC_C) / 5}
                    />
                  ))}
                </svg>
                <p className="placard">Five checks, one transaction</p>
              </div>
            </div>
            <ol className="border-t border-line lg:col-span-5 lg:col-start-8">
              {flow.map((step) => (
                <li key={step.n} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-4 border-b border-line py-5" data-step>
                  <span className="font-serif text-[2rem] leading-none text-bronze">{step.n}</span>
                  <div>
                    <h3 className="text-[16px] font-medium text-marble">{step.title}</h3>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Wrap>
      </section>
    </div>
  );
}

function Proof() {
  const item = beat("proof");
  const stats = item.stats ?? [];
  const ticker = (item.proof ?? []).map((tx) => tx);
  return (
    <div data-beat="proof">
      <section id="proof" className="py-28 lg:py-36" data-proof-section>
        <Wrap>
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-6">
              <p className="placard">{item.kicker}</p>
              <h2 className="display mt-5 max-w-[14ch] text-[clamp(2.6rem,5.2vw,5.25rem)]">{item.headline}</h2>
              <p className="mt-6 max-w-[52ch] text-[15px] text-muted">{item.sub}</p>
              <p className="mt-3 max-w-[52ch] text-[15px] text-muted">{item.body[0]}</p>
            </div>
            <dl className="grid grid-cols-1 gap-6 self-end sm:grid-cols-3 sm:gap-4 border-t border-line pt-5 lg:col-span-5 lg:col-start-8">
              {stats.map((stat, i) => (
                <div key={stat.label} className="min-w-0">
                  <dt className="sr-only">{stat.label}</dt>
                  <dd className={`num text-[clamp(1.6rem,3vw,2.75rem)] leading-none ${stat.tone === "good" ? "text-bronze" : "text-marble"}`}>
                    <span data-count={i < 2 ? stat.value : undefined}>{stat.value}</span>
                  </dd>
                  <p aria-hidden="true" className="mt-2 text-[12px] leading-snug text-muted">
                    {stat.label}
                  </p>
                </div>
              ))}
            </dl>
          </div>
        </Wrap>
        <div className="mt-16 overflow-hidden border-y border-line py-4" aria-hidden="true">
          <div className="ticker font-mono text-[13px] text-faint" data-ticker>
            {[...ticker, ...ticker].map((tx, i) => (
              <span key={i}>
                <span className={tx.outcome === "FAILED" ? "text-revert" : "text-ok"}>{tx.outcome}</span>{" "}
                {tx.hash}
              </span>
            ))}
          </div>
        </div>
        <Wrap className="mt-12">
          <div className="grid gap-x-10 lg:grid-cols-2">
            {(item.proof ?? []).map((tx) => (
              <div key={tx.hash} data-receipt>
                <TxLink tx={tx} />
              </div>
            ))}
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
  return (
    <div data-beat="cost">
      <section id="cost" className="py-28 lg:py-36">
        <Wrap>
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-6">
              <p className="placard">{item.kicker}</p>
              <h2 className="display mt-5 max-w-[14ch] text-[clamp(2.6rem,5.2vw,5.25rem)]">{item.headline}</h2>
              <p className="mt-6 max-w-[52ch] text-[15px] text-muted">{item.sub}</p>
              <div className="mt-3 max-w-[52ch] space-y-3 text-[15px] text-muted">
                {item.body.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </div>
            {unguarded && guarded && (
              <div className="self-end lg:col-span-5 lg:col-start-8" data-bars>
                <p className="placard">Soroswap router, fee in stroops</p>
                {[
                  { label: "Unguarded", row: unguarded, w: u / g },
                  { label: "Guarded, 2 bounds", row: guarded, w: 1 },
                ].map((bar) => (
                  <div key={bar.label} className="mt-5">
                    <div className="flex justify-between text-[13px]">
                      <span className="text-muted">{bar.label}</span>
                      <span className="num text-marble">{bar.row.feeStroops}</span>
                    </div>
                    <div className="mt-2 h-3 w-full bg-surface">
                      <div className="flex h-full origin-left" style={{ width: `${bar.w * 100}%` }} data-bar>
                        <div className="h-full bg-marble/70" style={{ width: `${(u / g / bar.w) * 100}%` }} />
                        {bar.w === 1 && <div className="h-full flex-1 bg-bronze" />}
                      </div>
                    </div>
                  </div>
                ))}
                <p className="mt-4 font-mono text-[13px] text-bronze">
                  {guarded.deltaStroops} stroops · {guarded.cpuDelta} CPU
                </p>
              </div>
            )}
          </div>

          <div className="mt-20 overflow-x-auto" data-lenis-prevent-touch>
            <table className="w-full min-w-[40rem] border-collapse text-left text-[13px]">
              <caption className="mb-4 text-left">
                <span className="placard">{costTable.title}</span>
                <span className="mt-2 block max-w-[70ch] text-[13px] text-muted">{costTable.caption}</span>
              </caption>
              <thead>
                <tr className="border-b border-line-strong text-[11px] uppercase tracking-[0.14em] text-muted">
                  <th className="py-3 pr-4 font-medium">Target</th>
                  <th className="py-3 pr-4 font-medium">Call</th>
                  <th className="py-3 pr-4 text-right font-medium">Bounds</th>
                  <th className="py-3 pr-4 text-right font-medium">Fee</th>
                  <th className="py-3 pr-4 text-right font-medium">Δ fee</th>
                  <th className="py-3 pr-4 text-right font-medium">CPU</th>
                  <th className="py-3 text-right font-medium">Tx</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {costTable.rows.map((row) => (
                  <tr key={row.tx.hash} className="border-b border-line">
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
                      <a href={row.tx.href} target="_blank" rel="noreferrer" className="text-muted hover:text-bronze">
                        {shortHash(row.tx.hash)}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            <ul className="space-y-2 text-[14px] text-marble lg:col-span-6">
              {costTable.takeaways.map((t) => (
                <li key={t} className="border-t border-line pt-2">
                  {t}
                </li>
              ))}
            </ul>
            <p className="text-[13px] leading-relaxed text-muted lg:col-span-5 lg:col-start-8">
              <span className="text-bronze">Note. </span>
              {costTable.footnote}
            </p>
          </div>
        </Wrap>
      </section>
    </div>
  );
}

function AnyContract() {
  const item = beat("any-contract");
  const router = deployment.contracts.find((c) => c.name === "Soroswap router");
  const stats = item.stats ?? [];
  return (
    <div data-beat="any-contract">
      <section id="any-contract" className="py-28 lg:py-36" data-any>
        <Wrap>
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-6">
              <p className="placard">{item.kicker}</p>
              <h2 className="display mt-5 max-w-[14ch] text-[clamp(2.6rem,5.2vw,5.25rem)]">{item.headline}</h2>
              <p className="mt-6 max-w-[52ch] text-[15px] text-muted">{item.sub}</p>
              <div className="mt-3 max-w-[52ch] space-y-3 text-[15px] text-muted">
                {item.body.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              {router && (
                <a
                  href={router.href}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-8 block border-t border-line pt-4 no-underline"
                >
                  <span className="placard">
                    {router.name} · {router.tag}
                  </span>
                  <span className="mt-2 block break-all font-mono text-[12px] text-muted hover:text-bronze">
                    {router.id} ↗
                  </span>
                </a>
              )}
            </div>
            <div className="lg:col-span-5 lg:col-start-8">
              <div className="border border-line bg-ink/85 p-5 sm:p-6">
                <p className="placard">vEURC out for the signed swap</p>
                <svg viewBox="0 0 400 160" className="mt-4 h-auto w-full" aria-hidden="true">
                  <line x1="0" y1="40" x2="400" y2="40" stroke="rgba(200,169,106,0.5)" strokeDasharray="3 5" />
                  <text x="0" y="30" fill="#c8a96a" fontSize="11" fontFamily="var(--font-mono)">
                    signed minimum
                  </text>
                  <path
                    data-price
                    d="M0 22 L150 24 L190 23 L215 128 L400 130"
                    fill="none"
                    stroke="#e9e4da"
                    strokeWidth="1.5"
                    pathLength={1}
                    strokeDasharray="1 1"
                  />
                  <circle data-price-dot cx="215" cy="128" r="5" fill="#d2553f" />
                  <text x="222" y="150" fill="#9b958a" fontSize="11" fontFamily="var(--font-mono)">
                    3,000 vUSDC swap after signing
                  </text>
                </svg>
                <dl className="mt-4">
                  {stats.map((s) => (
                    <div key={s.label} className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-4 border-t border-line py-3">
                      <dt className="num text-[clamp(1.2rem,2vw,1.6rem)] text-marble">{s.value}</dt>
                      <dd className="text-right text-[13px] text-muted">{s.label}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="mt-6">
                {(item.proof ?? []).map((tx) => (
                  <TxLink key={tx.hash} tx={tx} compact />
                ))}
              </div>
            </div>
          </div>
        </Wrap>
      </section>
    </div>
  );
}

const BUILDER = /\.(guard|spendAtMost|receiveAtLeast|preserve|expiresIn|send)\(/;

function Sdk() {
  const item = beat("sdk");
  const lines = codeSnippet.code.split("\n");
  return (
    <div data-beat="sdk">
      <section id="sdk" className="py-28 lg:py-36" data-sdk>
        <Wrap>
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-5">
              <p className="placard">{item.kicker}</p>
              <h2 className="display mt-5 max-w-[14ch] text-[clamp(2.6rem,5.2vw,5.25rem)]">{item.headline}</h2>
              <p className="mt-6 max-w-[52ch] text-[15px] text-muted">{item.sub}</p>
              <div className="mt-3 max-w-[52ch] space-y-3 text-[15px] text-muted">
                {item.body.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </div>
            <div className="min-w-0 lg:col-span-7">
              <figure className="border border-line bg-surface">
                <figcaption className="flex items-center justify-between border-b border-line px-5 py-3">
                  <span className="font-mono text-[12px] text-muted">{codeSnippet.filename}</span>
                  <span className="placard">{codeSnippet.language}</span>
                </figcaption>
                <pre className="overflow-x-auto p-5 text-[12.5px] leading-[1.75] sm:text-[13px]" data-lenis-prevent-touch>
                  <code>
                    {lines.map((line, i) => (
                      <span
                        key={i}
                        data-code-line
                        className={`block whitespace-pre ${
                          line.startsWith("//") ? "text-faint" : BUILDER.test(line) ? "text-bronze" : "text-marble"
                        }`}
                      >
                        {line || " "}
                      </span>
                    ))}
                  </code>
                </pre>
              </figure>
              <p className="mt-3 text-[13px] text-muted">{codeSnippet.caption}</p>
              <ul className="mt-6 space-y-2 text-[13px] text-muted">
                {codeSnippet.notes.map((n) => (
                  <li key={n} className="border-t border-line pt-2">
                    {n}
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                {(item.proof ?? []).map((tx) => (
                  <TxLink key={tx.hash} tx={tx} compact />
                ))}
              </div>
            </div>
          </div>
        </Wrap>
      </section>
    </div>
  );
}

function Try() {
  const [demo, video, code] = cta.actions;
  return (
    <div data-beat="try">
      <section id="try" className="flex min-h-[100svh] items-end pb-20 pt-28">
        <Wrap>
          <p className="placard">{cta.kicker}</p>
          <h2 className="display mt-6 max-w-[11ch] text-[clamp(3.4rem,9vw,9.5rem)]">
            {toLines(cta.headline, 14).map((line) => (
              <span key={line} className="mask-line">
                <span data-cta-line>{line}</span>
              </span>
            ))}
          </h2>
          <p className="mt-8 max-w-[46ch] text-[17px] text-marble/90">{cta.sub}</p>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Link href={demo.href} className="btn btn-solid max-sm:w-full">
              {demo.label}
            </Link>
            <a href={video.href} className="btn btn-line max-sm:w-full">
              {video.label}
            </a>
            <a
              href={code.href}
              target="_blank"
              rel="noreferrer"
              className="link-quiet inline-flex min-h-11 items-center px-2 text-[14px] text-muted hover:text-marble"
            >
              {code.label} ↗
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
      <div data-beat="hero">
        <Hero />
      </div>
      <div data-beat="prologue">
        <Prologue />
      </div>
      <div data-beat="threats">
        <ThreatsIntro />
      </div>
      {THREATS.map((id, i) => (
        <Threat key={id} item={beat(id)} index={i} />
      ))}
      <How />
      <Proof />
      <Cost />
      <AnyContract />
      <Sdk />
      <Try />
    </>
  );
});

/* ------------------------------------------------------------------ */
/* Choreography                                                        */
/* ------------------------------------------------------------------ */

function setCount(el: Element, value: number, dec: number, done: boolean) {
  el.textContent = done ? (el.getAttribute("data-count") ?? "") : formatCount(value, dec);
}

/** Tween that counts an element's number from `from` to its `data-count`. */
function countTween(tl: gsap.core.Timeline, el: Element, from: number, at: number, duration: number) {
  const target = parseStat(el.getAttribute("data-count") ?? "0");
  const dec = Math.max(target.dec, parseStat(String(from)).dec);
  const proxy = { v: from };
  tl.fromTo(
    proxy,
    { v: from },
    {
      v: target.n,
      duration,
      ease: "power2.out",
      onUpdate: () => setCount(el, proxy.v, dec, proxy.v === target.n),
    },
    at,
  );
}

export function FrontStory() {
  const root = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const bus = useRef<((state: AthenaState) => void) | null>(null);

  // Lenis smooth scroll, driving ScrollTrigger. Off under reduced motion.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.1, anchors: true });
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

      /* Director: one Athena state from the active beat plus timeline cues. */
      const cue = { beat: "hero", slam: {} as Record<string, boolean>, pulse: false, last: "idle" as AthenaState };
      const push = () => {
        let next = BASE_STATE[cue.beat] ?? "idle";
        if (cue.slam[cue.beat]) next = "reverted";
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

          /* Hero: masked line reveal on load, masked exit on scroll. */
          const heroLines = q("[data-hero-line]");
          gsap.fromTo(
            heroLines,
            { yPercent: 108 },
            { yPercent: 0, duration: 1.25, ease: "expo.out", stagger: 0.11, delay: 0.15 },
          );
          gsap.fromTo(
            q("[data-hero-fade]"),
            { autoAlpha: 0, y: 16 },
            { autoAlpha: 1, y: 0, duration: 1, ease: "power3.out", delay: 0.65, stagger: 0.1 },
          );
          gsap
            .timeline({
              scrollTrigger: { trigger: "[data-hero]", start: "top top", end: "bottom 15%", scrub: 0.6 },
            })
            .fromTo(
              heroLines,
              { yPercent: 0 },
              { yPercent: -108, ease: "power2.in", stagger: 0.08, immediateRender: false },
              0.25,
            )
            .to(q("[data-scroll-cue]"), { autoAlpha: 0, duration: 0.15 }, 0);
          gsap.fromTo(
            q("[data-scroll-cue-line]"),
            { scaleY: 0 },
            { scaleY: 1, duration: 1.4, ease: "power2.inOut", repeat: -1, yoyo: true },
          );

          /* Prologue: words light up as they pass the reading line. */
          gsap.fromTo(
            q("[data-prologue] [data-word]"),
            { opacity: 0.14 },
            {
              opacity: 1,
              ease: "none",
              stagger: 0.1,
              scrollTrigger: { trigger: "[data-prologue]", start: "top 70%", end: "bottom 65%", scrub: 0.5 },
            },
          );

          /* Threats: ledger counts, then the revert slams in. Pinned on desktop. */
          THREATS.forEach((id) => {
            const wrap = root.current?.querySelector(`[data-threat="${id}"]`);
            if (!wrap) return;
            const section = wrap.querySelector("[data-pin]") as HTMLElement;
            const ledger = wrap.querySelector("[data-ledger]") as HTMLElement;
            const rows = wrap.querySelectorAll("[data-ledger-row]");
            const counts = wrap.querySelectorAll("[data-ledger-row] [data-count]");
            const slam = wrap.querySelector("[data-slam]");
            const proof = wrap.querySelectorAll("[data-proof] > a");
            const tl: gsap.core.Timeline = gsap.timeline({
              defaults: { ease: "none" },
              scrollTrigger: desktop
                ? { trigger: section, start: "top top", end: "+=150%", pin: true, scrub: 0.6, anticipatePin: 1 }
                : { trigger: ledger, start: "top 85%", end: "bottom 30%", scrub: 0.6 },
              onUpdate: () => {
                const passed = tl.progress() >= 0.68;
                if (cue.slam[id] !== passed) {
                  cue.slam[id] = passed;
                  push();
                }
              },
            });
            tl.to({}, { duration: 10 }, 0);
            if (rows[0]) tl.fromTo(rows[0], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 0);
            if (counts[0]) countTween(tl, counts[0], 0, 0.3, 3);
            if (rows[1]) tl.fromTo(rows[1], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 3.4);
            if (counts[1]) {
              const from = parseStat(counts[1].getAttribute("data-count-from") ?? "0").n;
              countTween(tl, counts[1], from, 3.8, 2.8);
            }
            if (slam) {
              tl.fromTo(
                slam,
                { autoAlpha: 0, scale: 1.12, y: -18, transformOrigin: "0% 50%" },
                { autoAlpha: 1, scale: 1, y: 0, duration: 0.5, ease: "expo.out" },
                6.8,
              );
              tl.fromTo(
                ledger,
                { borderColor: "rgba(233,228,218,0.12)" },
                { borderColor: "rgba(210,85,63,0.85)", duration: 0.25 },
                6.8,
              ).to(ledger, { borderColor: "rgba(210,85,63,0.35)", duration: 1.2 }, 7.1);
            }
            if (proof.length)
              tl.fromTo(proof, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.3 }, 7.6);
          });

          /* How: five steps advance one by one while the ring closes. */
          {
            const section = q("[data-how-pin]")[0];
            const steps = q("[data-step]");
            const arcs = q("[data-arc]");
            const tl = gsap.timeline({
              defaults: { ease: "none" },
              scrollTrigger: desktop
                ? {
                    trigger: section,
                    start: "top top",
                    end: "+=200%",
                    pin: true,
                    scrub: 0.6,
                    snap: { snapTo: "labels", duration: { min: 0.2, max: 0.6 }, ease: "power1.inOut", delay: 0.1 },
                  }
                : { trigger: section, start: "top 70%", end: "bottom 60%", scrub: 0.6 },
            });
            gsap.set(steps, { opacity: 0.28 });
            gsap.set(arcs, { opacity: 0 });
            steps.forEach((step, i) => {
              tl.addLabel(`s${i}`, i);
              tl.to(step, { opacity: 1, duration: 0.4 }, i);
              tl.fromTo(arcs[i], { opacity: 0, scale: 0.9, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 0.5 }, i);
              if (i < steps.length - 1) tl.to(step, { opacity: 0.45, duration: 0.3 }, i + 0.8);
            });
            tl.addLabel("end", steps.length - 0.4);
          }

          /* Proof: counters, slow hash ticker, receipts drawn in row by row. */
          {
            const section = q("[data-proof-section]")[0];
            const tl = gsap.timeline({
              defaults: { ease: "none" },
              scrollTrigger: { trigger: section, start: "top 75%", end: "center 45%", scrub: 0.6 },
            });
            q("[data-proof-section] dl [data-count]").forEach((el) => countTween(tl, el, 0, 0, 1));
            gsap.fromTo(
              q("[data-ticker]"),
              { xPercent: 0 },
              {
                xPercent: -50,
                ease: "none",
                scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: 1 },
              },
            );
            gsap.fromTo(
              q("[data-receipt]"),
              { clipPath: "inset(0 100% 0 0)" },
              {
                clipPath: "inset(0 0% 0 0)",
                ease: "none",
                stagger: 0.12,
                scrollTrigger: { trigger: q("[data-receipt]")[0], start: "top 90%", end: "+=70%", scrub: 0.6 },
              },
            );
          }

          /* Cost: bars grow to their measured fee. */
          gsap.fromTo(
            q("[data-bar]"),
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: "power2.out",
              stagger: 0.25,
              scrollTrigger: { trigger: "[data-bars]", start: "top 85%", end: "top 45%", scrub: 0.6 },
            },
          );

          /* Any contract: the price line drops after signing; one red pulse. */
          {
            const tl: gsap.core.Timeline = gsap.timeline({
              defaults: { ease: "none" },
              scrollTrigger: { trigger: "[data-any]", start: "top 65%", end: "center 35%", scrub: 0.6 },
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
              0.6,
            );
          }

          /* SDK: the code types in, line by line. */
          gsap.fromTo(
            q("[data-code-line]"),
            { clipPath: "inset(0 100% 0 0)" },
            {
              clipPath: "inset(0 0% 0 0)",
              ease: "none",
              stagger: 0.15,
              scrollTrigger: { trigger: "[data-sdk] figure", start: "top 80%", end: "bottom 50%", scrub: 0.5 },
            },
          );

          /* CTA headline: masked lines rise in. */
          gsap.fromTo(
            q("[data-cta-line]"),
            { yPercent: 108 },
            {
              yPercent: 0,
              ease: "power3.out",
              stagger: 0.12,
              scrollTrigger: { trigger: "#try", start: "top 75%", end: "top 25%", scrub: 0.6 },
            },
          );

          /* Stage placement per beat. */
          if (stage) {
            q("[data-beat]").forEach((el) => {
              const id = el.getAttribute("data-beat") ?? "";
              const s = STAGE[id] ?? { o: 1, x: 0 };
              ScrollTrigger.create({
                trigger: el,
                start: "top 55%",
                end: "bottom 55%",
                onToggle: (self) => {
                  if (!self.isActive) return;
                  gsap.to(stage, {
                    opacity: desktop ? s.o : Math.min(0.35, s.o * 0.4),
                    xPercent: desktop ? s.x : 0,
                    duration: 1.4,
                    ease: "power3.out",
                    overwrite: "auto",
                  });
                },
              });
            });
          }
        },
      );

      /* Athena state per beat (all modes, so the order of triggers stays stable). */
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

      /* Master: whole narrative scroll → camera progress 0..1. Created last so pins are measured. */
      ScrollTrigger.create({
        trigger: root.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          progressRef.current = self.progress;
        },
      });

      ScrollTrigger.refresh();
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} className="relative">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
          <div
            data-stage
            className="absolute inset-x-0 top-0 h-[78svh] opacity-30 sm:h-full lg:inset-x-auto lg:right-0 lg:w-[56%] lg:opacity-100"
          >
            <Stage progressRef={progressRef} bus={bus} />
          </div>
        </div>
      </div>
      <div className="relative z-10">
        <Story />
      </div>
    </div>
  );
}
