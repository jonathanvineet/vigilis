/**
 * VIGILIS site content: every string the front page and the demo page render.
 *
 * Plain TypeScript data. No React, no JSX, no JSON imports, so this file
 * typechecks on its own.
 *
 * Rules (AGENTS.md):
 * - Every number, tx hash and contract ID is copied verbatim from
 *   docs/RESULTS.md or deployments/testnet.json. Each item that shows a
 *   number carries a `sources` note naming the RESULTS section.
 * - Test fixtures are labelled TEST FIXTURE. None of them is a real protocol
 *   exploit. Soroswap is the only third-party contract and it was not modified.
 * - Do not add numbers here that are not in RESULTS.md.
 *
 * Map and rationale: docs/UI_CONTENT_MAP.md
 */

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type AthenaState = "idle" | "guarded" | "reverted";

/** Where a number came from. `section` is the RESULTS.md heading. */
export interface Source {
  doc:
    | "docs/RESULTS.md"
    | "deployments/testnet.json"
    | "apps/demo/lib/faucet-grants.ts"
    | "scripts/agent-example.ts"
    | "apps/demo/app/api/attack/route.ts";
  section: string;
}

export interface Link {
  label: string;
  href: string;
  external?: boolean;
}

export interface TxRef {
  /** Short visible label, e.g. "Guarded swap, front-run". */
  label: string;
  hash: string;
  href: string;
  /** On-chain result as written in RESULTS.md. */
  outcome: "SUCCESS" | "FAILED";
  guarded: boolean | null;
  /** True when the target is one of our TEST FIXTURE contracts. */
  fixture: boolean;
  note?: string;
  sources: Source[];
}

export interface ContractRef {
  name: string;
  id: string;
  href: string;
  /** "TEST FIXTURE", "test asset", "third party, unmodified", ... */
  tag?: string;
}

export interface SceneCue {
  state: AthenaState;
  /** Overall page scroll progress window, 0..1. */
  progress: readonly [number, number];
  /** What the 3D and 2D layers do while this beat scrolls. */
  motion: string;
}

export interface Stat {
  value: string;
  label: string;
  tone?: "good" | "bad" | "neutral";
  sources: Source[];
}

export interface Beat {
  id: string;
  kicker: string;
  headline: string;
  sub: string;
  body: readonly string[];
  stats?: readonly Stat[];
  proof?: readonly TxRef[];
  fixtureLabel?: string;
  scene: SceneCue;
}

export interface FlowStep {
  n: number;
  title: string;
  body: string;
}

export interface CostRow {
  target: string;
  fixture: boolean;
  call: "unguarded" | "guarded";
  bounds: number;
  feeStroops: string;
  deltaStroops: string | null;
  cpuInstructions: string;
  cpuDelta: string | null;
  tx: TxRef;
}

export interface DemoStep {
  n: number;
  /** Anchor id on the demo page. Keep "compare", "guarded", "faucet". */
  anchor: string;
  title: string;
  helper: string;
  detail?: readonly string[];
  /** Existing component that renders this step. */
  component: string;
}

/* ------------------------------------------------------------------ */
/* Links and IDs                                                       */
/* ------------------------------------------------------------------ */

export const EXPLORER = "https://stellar.expert/explorer/testnet";
export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const contractUrl = (id: string) => `${EXPLORER}/contract/${id}`;
export const accountUrl = (id: string) => `${EXPLORER}/account/${id}`;

export const links = {
  repo: "https://github.com/jonathanvineet/vigilis",
  hostedDemo: "https://vigilis-demo.vercel.app",
  /** Served from apps/demo/public. Keep the path; README and DoraHacks link to it. */
  video: "/vigilis-demo.webm",
  varial: "https://varialwallet.com/",
  results: "https://github.com/jonathanvineet/vigilis/blob/main/docs/RESULTS.md",
  threatModel:
    "https://github.com/jonathanvineet/vigilis/blob/main/docs/THREAT_MODEL.md",
  deployments:
    "https://github.com/jonathanvineet/vigilis/blob/main/deployments/testnet.json",
  demo: "/demo",
} as const;

const RES = "docs/RESULTS.md" as const;
const DEP = "deployments/testnet.json" as const;

const src = {
  deploy: { doc: RES, section: "Deployment (testnet, 2026-12-18T18:45:06Z)" },
  g1: { doc: RES, section: "G1 feasibility gate: `pnpm --dir scripts gate`" },
  a6: { doc: RES, section: "A6 third-token drain: `pnpm --dir scripts vault`" },
  a7: { doc: RES, section: "A7 real protocol: Soroswap router" },
  a11a: { doc: RES, section: "A11a: relayed calls (scripts/relayer.ts)" },
  a11b: { doc: RES, section: "A11b: malicious target (scripts/evil-router.ts)" },
  feeNote: { doc: RES, section: "A11b: Testnet fee note (22 Dec)" },
  a10: { doc: RES, section: "A10: deployment frozen for submission (24 Dec)" },
  cost: { doc: RES, section: "Cost (from scripts/bench.ts)" },
  testnetJson: { doc: DEP, section: "root" },
} satisfies Record<string, Source>;

export const deployment = {
  network: "Stellar Testnet",
  deployedAt: "2026-12-18T18:45:06Z",
  guard: {
    name: "VIGILIS guard",
    id: "CBXQFTP47EWKFIYVITX5CVAYLQOTR6XX4W6X75YWYTYCR5WXOKO75IC3",
    href: contractUrl("CBXQFTP47EWKFIYVITX5CVAYLQOTR6XX4W6X75YWYTYCR5WXOKO75IC3"),
  },
  contracts: [
    {
      name: "VIGILIS guard",
      id: "CBXQFTP47EWKFIYVITX5CVAYLQOTR6XX4W6X75YWYTYCR5WXOKO75IC3",
      href: contractUrl("CBXQFTP47EWKFIYVITX5CVAYLQOTR6XX4W6X75YWYTYCR5WXOKO75IC3"),
    },
    {
      name: "Soroswap router",
      id: "CCJUD55AG6W5HAI5LRVNKAE5WDP5XGZBUDS5WNTIVDU7O264UZZE7BRD",
      href: contractUrl("CCJUD55AG6W5HAI5LRVNKAE5WDP5XGZBUDS5WNTIVDU7O264UZZE7BRD"),
      tag: "third party, unmodified",
    },
    {
      name: "Soroswap pair vUSDC/vEURC",
      id: "CBWKL7IHAEZDTEVYF4EDRZYBGGJDA252V6SSPWQCTBUJE3Y6UFHUKRXX",
      href: contractUrl("CBWKL7IHAEZDTEVYF4EDRZYBGGJDA252V6SSPWQCTBUJE3Y6UFHUKRXX"),
      tag: "our test liquidity",
    },
    {
      name: "fixture_amm",
      id: "CCZVHGT3NFEJIEWQ57K6CC633GGH5JZNCFT4W4KFJLNIEGZGIIGWOEIU",
      href: contractUrl("CCZVHGT3NFEJIEWQ57K6CC633GGH5JZNCFT4W4KFJLNIEGZGIIGWOEIU"),
      tag: "TEST FIXTURE",
    },
    {
      name: "skimming_vault",
      id: "CAVGGV2O6QYSBMZQNXXSZ6YLGX6VV7WHBRGHY5HFEMJ76M3MLKMZ4265",
      href: contractUrl("CAVGGV2O6QYSBMZQNXXSZ6YLGX6VV7WHBRGHY5HFEMJ76M3MLKMZ4265"),
      tag: "TEST FIXTURE",
    },
    {
      name: "evil_router",
      id: "CDJ622GAKJXBR655RITD6VVMVIKEK2LPPX4Z5UBS6YWBQR42XO2V6IMH",
      href: contractUrl("CDJ622GAKJXBR655RITD6VVMVIKEK2LPPX4Z5UBS6YWBQR42XO2V6IMH"),
      tag: "TEST FIXTURE",
    },
    {
      name: "vUSDC SAC",
      id: "CAVM423HQ3ZZECGUCZ45SHRNE6KUTODFKGOGSV6EMOFUXIICHLB4BQ43",
      href: contractUrl("CAVM423HQ3ZZECGUCZ45SHRNE6KUTODFKGOGSV6EMOFUXIICHLB4BQ43"),
      tag: "test asset",
    },
    {
      name: "vEURC SAC",
      id: "CAGQRT3Y43UUFKOT53OCBA676IY6AACWBMMAHPCWGUD646ICYUUXDA4O",
      href: contractUrl("CAGQRT3Y43UUFKOT53OCBA676IY6AACWBMMAHPCWGUD646ICYUUXDA4O"),
      tag: "test asset",
    },
    {
      name: "vGOLD SAC",
      id: "CB34DYG5KOLIX2M4LOMZC4MRUKEXIYMB7SXOOULD4U5JKDIYZQV664L2",
      href: contractUrl("CB34DYG5KOLIX2M4LOMZC4MRUKEXIYMB7SXOOULD4U5JKDIYZQV664L2"),
      tag: "test asset",
    },
  ] satisfies ContractRef[],
  demoAccounts: {
    user: "GAVTQFSISI3A6NIRKT4WH5OJU5PMEAWST5KJLK4IYDUDMOO2JXEHX3S2",
    attacker: "GC4M7ZR6GS64DECFRBSEHNHZSXYNIPJAHWP35ILRD5AH3X5TWGVIIZXM",
  },
  sources: [src.deploy, src.testnetJson],
} as const;

/* ------------------------------------------------------------------ */
/* Recorded transactions (docs/RESULTS.md)                             */
/* ------------------------------------------------------------------ */

function tx(
  label: string,
  hash: string,
  outcome: TxRef["outcome"],
  guarded: boolean | null,
  fixture: boolean,
  sources: Source[],
  note?: string,
): TxRef {
  return { label, hash, href: txUrl(hash), outcome, guarded, fixture, sources, note };
}

export const receipts = {
  // G1: front-run on the AMM TEST FIXTURE
  g1GuardedOk: tx(
    "Guarded swap, 100 vUSDC → 99.5015938 vEURC",
    "d2e4b0e30ae2abe46acfe7eb7c0531da2b05e1a7025c959d2026a322138f2787",
    "SUCCESS", true, true, [src.g1],
  ),
  g1FrontRunA: tx(
    "Test account front-runs 10,000 vUSDC",
    "4222846867f42dfcba945a620a9bb20dc4d492cc00c099ae900cadf2f6bac28d",
    "SUCCESS", null, true, [src.g1],
    "Price move before the guarded swap.",
  ),
  g1GuardedReverted: tx(
    "Guarded swap after front-run: error 1001",
    "6a38e663f02443da295f874aa54e2885f540972500419f3736a689d73a0f573b",
    "FAILED", true, true, [src.g1],
    "Would have received 68.93 < 98.11. User vUSDC/vEURC/vGOLD unchanged (fee only).",
  ),
  g1FrontRunB: tx(
    "Test account front-runs 10,000 vUSDC",
    "fae6583ba568967ad52298c5af69ec6fb25a9073f36a405dd387d91ef59a349e",
    "SUCCESS", null, true, [src.g1],
    "Price move before the unguarded swap.",
  ),
  g1UnguardedBad: tx(
    "Unguarded swap after front-run: 68.88 vEURC",
    "35ef894a78f53aefc3e324cb74d0de9ea060b1c45ec8dc97ffb26063202ca5c2",
    "SUCCESS", false, true, [src.g1],
    "Previewed 99.01, received 68.88 vEURC.",
  ),
  // A6: skimming vault TEST FIXTURE
  a6GuardedReverted: tx(
    "Guarded deposit with preserve(vGOLD): error 1001",
    "f4a3b52d4f975e83e857ba115a46d86c25527be252e40b2f0d0ace9470abedc2",
    "FAILED", true, true, [src.a6],
    "Forced on-chain to show the contract itself enforces the bound. Balances unchanged.",
  ),
  a6UnguardedDrain: tx(
    "Unguarded deposit: −100 vUSDC and −10 vGOLD",
    "d8d90a867b4018acdcedf9a4ab753cfc5954c9e4b8776543e95a2ab7dc9bff4d",
    "SUCCESS", false, true, [src.a6],
  ),
  // A7: Soroswap, third party, unmodified
  a7GuardedOk: tx(
    "Guarded Soroswap swap, 50 vUSDC → 49.6027303 vEURC",
    "a76297a39bb1eb8e14b43225e5c5bdf19f486f3c16d4ea0554c3bedaeb7a1489",
    "SUCCESS", true, false, [src.a7],
  ),
  a7Attack: tx(
    "Test account swaps 3,000 vUSDC through Soroswap",
    "30c8d5780a473f53643fd944e20b20de1053350c77ff63204d48f7e354de0716",
    "SUCCESS", null, false, [src.a7],
    "Moves the pool after the user signed.",
  ),
  a7GuardedReverted: tx(
    "Guarded Soroswap swap after price move: error 1001",
    "8eaa7f5fe1da7d99ec4ab7545c8f7ba137f6e05b8cdf91d90f8c6d6424854924",
    "FAILED", true, false, [src.a7],
    "Would have received 29.18 < 48.62. Balances unchanged.",
  ),
  a7Liquidity: tx(
    "Soroswap add_liquidity for the vUSDC/vEURC pair",
    "54bc5a7ca3f0206f964c1256b18e88a3efa6697b72f3d4a2e34efe20233fba83",
    "SUCCESS", null, false, [src.deploy],
  ),
  // A11a: relayed calls, AMM TEST FIXTURE
  a11aRelayedOk: tx(
    "Relayed guarded swap: relayer pays the fee",
    "4b9c4995eacdbc4a259ee6fc7a9b3bb94a680749273785f91f444495f3030daa",
    "SUCCESS", true, true, [src.a11a],
    "User −10 vUSDC, +9.8420289 vEURC (bound ≥ 9.3499274); user's XLM unchanged.",
  ),
  a11aLoosened: tx(
    "Relayer loosens the bound to 0: auth invalid_action",
    "741ba29be926b211bec829232af7604156a5bdb45343e34a3a9d271743bf686a",
    "FAILED", true, true, [src.a11a],
    "User balances unchanged.",
  ),
  a11aReplay: tx(
    "Relayer replays the signed entry: auth existing_value",
    "342e15d159cf917f793661f998d9365ef9bc8f468f5cb6fa3739b22f77806b49",
    "FAILED", true, true, [src.a11a],
    "Nonce already consumed. User balances unchanged.",
  ),
  // A11b: evil_router TEST FIXTURE
  a11bGuardedReverted: tx(
    "Guarded swap via evil_router: error 1001",
    "3b527bfde8aa9c1dd0f569d4a3ef98ce4dd69a366b73b199290cd6960a17b46a",
    "FAILED", true, true, [src.a11b],
    "Simulation rejects it; forced on-chain it FAILED. Balances unchanged.",
  ),
  a11bUnguardedRobbed: tx(
    "Unguarded swap via evil_router: −10 vUSDC, +0 vEURC",
    "2b4516958c5902edef781e30181ef9f8d0c4eeaeee2e3f842f9fa60435df2e1f",
    "SUCCESS", false, true, [src.a11b],
    "The router returned \"9.9 vEURC out\" and its own min-out check passed against that lie.",
  ),
  // A10: TTL extension
  a10Ttl: tx(
    "Extend all 25 demo entries to 60 days",
    "9cfae308030f1504860230b69019a4aaca245646ffcdacd2fbd5ae30f19c21ba",
    "SUCCESS", null, false, [src.a10],
    "Until about ledger 7,444,588, roughly 22 Feb 2027.",
  ),
} as const;

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

export const nav = {
  brand: "VIGILIS",
  network: "Stellar Testnet",
  items: [
    { label: "Threats", href: "/#threats" },
    { label: "How it works", href: "/#how" },
    { label: "Proof", href: "/#proof" },
    { label: "Cost", href: "/#cost" },
    { label: "SDK", href: "/#sdk" },
  ] satisfies Link[],
  cta: { label: "Open the demo", href: "/demo" } satisfies Link,
  secondary: { label: "GitHub", href: links.repo, external: true } satisfies Link,
} as const;

/* ------------------------------------------------------------------ */
/* Front page beats, in scroll order                                   */
/* ------------------------------------------------------------------ */

export const hero: Beat & { ctas: Link[]; etymology: string } = {
  id: "hero",
  kicker: "Soroban guard · Stellar Testnet",
  headline: "Your limits, enforced by the chain.",
  sub: "Sign how far your balances may move. VIGILIS re-reads them after the call and reverts everything if a limit breaks.",
  body: [
    "A wallet shows you a simulated preview. The ledger can change before your transaction lands, and the safety settings inside the call were chosen by the dApp, not by you.",
    "With VIGILIS you sign your own: spend at most 100 vUSDC, receive at least 95 vEURC, lose no vGOLD.",
  ],
  ctas: [
    { label: "Open the live demo", href: "/demo" },
    { label: "Read the code", href: links.repo, external: true },
  ],
  etymology: "Vigilis (Latin): watchful. The one who keeps watch while you sign.",
  scene: {
    state: "idle",
    progress: [0, 0.1],
    motion:
      "Athena in three-quarter view, low key light on marble. Slow dolly in as the page starts to scroll. Headline lines rise in one at a time; the scroll cue fades at 5% progress.",
  },
};

export const threatsIntro = {
  id: "threats",
  kicker: "Three ways a signed swap goes wrong",
  headline: "The preview is not the outcome.",
  sub: "Each case below ran on Stellar Testnet. The targets are TEST FIXTURES we deployed to show the attack; none is a real protocol exploit.",
} as const;

export const beats: Beat[] = [
  {
    id: "front-run",
    kicker: "Threat 1 · Front-run",
    headline: "Front-run after you signed.",
    sub: "Previewed 99.01 vEURC. Received 68.88.",
    body: [
      "A test account sold 10,000 vUSDC into the AMM after the user simulated and signed. The direct swap still succeeded, at the worse price.",
      "Guarded with a 1% tolerance, the same attack would have paid 68.93 against a signed minimum of 98.11. The transaction failed with error 1001. The user's tokens did not move. Only the network fee was spent.",
    ],
    fixtureLabel: "TEST FIXTURE: fixture_amm",
    stats: [
      { value: "99.01", label: "vEURC previewed", tone: "neutral", sources: [src.g1] },
      { value: "68.88", label: "vEURC received, unguarded", tone: "bad", sources: [src.g1] },
      { value: "1001", label: "guarded: bound 1 broken, reverted", tone: "good", sources: [src.g1] },
    ],
    proof: [receipts.g1UnguardedBad, receipts.g1GuardedReverted, receipts.g1FrontRunA],
    scene: {
      state: "reverted",
      progress: [0.1, 0.22],
      motion:
        "Two ledger cards slide in beside the statue. The unguarded card counts down from 99.01 to 68.88 as the user scrolls. At 0.19 the guarded card hits 98.11, flashes red once, and the statue's state flips to reverted (one red pulse through the Aegis ring).",
    },
  },
  {
    id: "hidden-drain",
    kicker: "Threat 2 · Hidden drain",
    headline: "A second token leaves quietly.",
    sub: "Deposit 100 vUSDC. Lose 10 vGOLD too.",
    body: [
      "The skimming vault takes the deposit and also pulls 10 vGOLD from the user. Unguarded, both left the account.",
      "Before signing, the SDK reads the authorization tree, finds the vGOLD transfer and refuses to build the transaction until vGOLD has a bound. With preserve(vGOLD) signed, the call failed on-chain with error 1001.",
    ],
    fixtureLabel: "TEST FIXTURE: skimming_vault",
    stats: [
      { value: "−100", label: "vUSDC, expected", tone: "neutral", sources: [src.a6] },
      { value: "−10", label: "vGOLD, not in the preview you meant to sign", tone: "bad", sources: [src.a6] },
      { value: "1001", label: "guarded: preserve(vGOLD) broken, reverted", tone: "good", sources: [src.a6] },
    ],
    proof: [receipts.a6UnguardedDrain, receipts.a6GuardedReverted],
    scene: {
      state: "reverted",
      progress: [0.22, 0.34],
      motion:
        "A gold coin detaches from the balance stack and drifts out of frame. The auth tree draws itself line by line; the vGOLD branch lights amber. Ring segment for vGOLD locks, coin snaps back: red pulse, reverted.",
    },
  },
  {
    id: "lying-contract",
    kicker: "Threat 3 · Lying contract",
    headline: "The contract lied about payment.",
    sub: "It reported 9.9 vEURC out. It paid nothing.",
    body: [
      "evil_router has the same call shape as Soroswap's router. It takes 10 vUSDC, sends it to an attacker account and returns fake amounts. Its own min-out check passed against its own lie.",
      "VIGILIS never trusts a return value. It reads token balances before and after. The guarded call failed with error 1001 and nothing moved.",
    ],
    fixtureLabel: "TEST FIXTURE: evil_router",
    stats: [
      { value: "9.9", label: "vEURC the router claimed", tone: "neutral", sources: [src.a11b] },
      { value: "0", label: "vEURC actually received, unguarded", tone: "bad", sources: [src.a11b] },
      { value: "1001", label: "guarded: reverted, balances unchanged", tone: "good", sources: [src.a11b] },
    ],
    proof: [receipts.a11bUnguardedRobbed, receipts.a11bGuardedReverted],
    scene: {
      state: "reverted",
      progress: [0.34, 0.46],
      motion:
        "A returned value \"9.9\" floats up in mono type, then the real balance read underneath it shows +0. The two numbers split apart. Statue turns her head toward the balance, not the claim. Red pulse.",
    },
  },
  {
    id: "how",
    kicker: "How it works",
    headline: "Sign the bounds. The chain checks them.",
    sub: "One guard contract wraps any Soroban call. Every check happens inside the same transaction.",
    body: [
      "The target, function, arguments, bounds and expiry are all covered by your one signature. Change any of them and the signature no longer matches.",
    ],
    scene: {
      state: "guarded",
      progress: [0.46, 0.6],
      motion:
        "Pinned section. Statue turns to profile. The Aegis ring assembles in five segments, one per step, as each step label scrolls into focus. Segment 5 closes the ring and the state settles on guarded.",
    },
  },
  {
    id: "proof",
    kicker: "Proof",
    headline: "Every claim has a transaction hash.",
    sub: "All 24 transactions linked in our results exist on Stellar Testnet. 18 succeeded. The 6 marked FAILED are on-chain failures, as recorded.",
    body: [
      "Open any row on Stellar Expert. The failed guarded calls show error 1001 in the on-chain events. The user's balances did not change; only the fee was charged.",
    ],
    stats: [
      { value: "24", label: "linked testnet transactions, all verified", tone: "neutral", sources: [src.a10] },
      { value: "6", label: "on-chain failures, each one an attack stopped", tone: "good", sources: [src.a10] },
      { value: "60 days", label: "demo contract entries kept alive, to about 22 Feb 2027", tone: "neutral", sources: [src.a10] },
    ],
    proof: [
      receipts.g1GuardedOk,
      receipts.g1GuardedReverted,
      receipts.g1UnguardedBad,
      receipts.a6GuardedReverted,
      receipts.a6UnguardedDrain,
      receipts.a7GuardedOk,
      receipts.a7GuardedReverted,
      receipts.a11aRelayedOk,
      receipts.a11aLoosened,
      receipts.a11aReplay,
      receipts.a11bGuardedReverted,
      receipts.a11bUnguardedRobbed,
    ],
    scene: {
      state: "guarded",
      progress: [0.6, 0.72],
      motion:
        "Statue recedes and dims; a ledger table scrolls up row by row. Hashes type in, outcome chips settle green (SUCCESS) or red (FAILED). Counter ticks to 24.",
    },
  },
  {
    id: "cost",
    kicker: "Cost",
    headline: "About 4,500 stroops more per swap.",
    sub: "A guarded swap with 2 bounds costs about 0.00047 XLM more than the same swap unguarded.",
    body: [
      "+4,471 stroops on the AMM test fixture (+33%). +4,729 on Soroswap (+28%). Each extra bound adds roughly 1,500 stroops. 8 bounds is the maximum and stays far below network limits.",
      "The guard only reads balances. It never adds a read-write ledger entry.",
    ],
    stats: [
      { value: "+4,729", label: "stroops, Soroswap, 2 bounds", tone: "neutral", sources: [src.cost] },
      { value: "+28%", label: "vs the same Soroswap swap unguarded", tone: "neutral", sources: [src.cost] },
      { value: "~1,500", label: "stroops per extra bound", tone: "neutral", sources: [src.cost] },
    ],
    scene: {
      state: "guarded",
      progress: [0.72, 0.8],
      motion:
        "Two bars grow side by side (16,602 vs 21,331 stroops for Soroswap); the difference segment glows. Statue holds in the background, ring steady.",
    },
  },
  {
    id: "any-contract",
    kicker: "Works with any contract",
    headline: "Works with Soroswap, unmodified.",
    sub: "The guard called Soroswap's deployed testnet router as is. No adapter, no fork.",
    body: [
      "A guarded swap of 50 vUSDC received 49.6027303 vEURC.",
      "Then a test account swapped 3,000 vUSDC through the same pool after the user signed. The guarded swap would have paid 29.18 against a bound of 48.62, so it failed with error 1001 and the user's balances stayed put.",
    ],
    stats: [
      { value: "49.6027303", label: "vEURC received for 50 vUSDC", tone: "good", sources: [src.a7] },
      { value: "29.18 < 48.62", label: "after the price move: reverted", tone: "good", sources: [src.a7] },
    ],
    proof: [receipts.a7GuardedOk, receipts.a7GuardedReverted, receipts.a7Attack],
    scene: {
      state: "guarded",
      progress: [0.8, 0.88],
      motion:
        "Router contract ID slides in under the statue's shield. Price line drops at the 3,000 vUSDC swap; a single red pulse runs around the ring (brief reverted, then back to guarded).",
    },
  },
  {
    id: "sdk",
    kicker: "For wallets and agents",
    headline: "Drop it into a wallet or agent.",
    sub: "The TypeScript SDK builds the guarded call, finds every token it can move, and decodes failures.",
    body: [
      "Wallets: make guarding the default for contract calls, and show the user the bounds decoded from the transaction they are about to sign.",
      "Agents and bots: give them a hard floor. Our agent example caps each swap at 1 vUSDC spent, requires at least 0.9 vEURC back and preserves vGOLD.",
      "Relayers can pay the fee. They cannot loosen the bounds. A relayer that set the vEURC bound to 0 was rejected with auth invalid_action, and a replay of a used entry with auth existing_value.",
    ],
    proof: [receipts.a11aRelayedOk, receipts.a11aLoosened, receipts.a11aReplay],
    scene: {
      state: "guarded",
      progress: [0.88, 0.95],
      motion:
        "Statue out of frame to the left; code block types in line by line, each builder method highlighting the matching ring segment.",
    },
  },
];

/** The five steps inside the "how" beat. */
export const flow: FlowStep[] = [
  {
    n: 1,
    title: "Sign",
    body: "You sign the call and your bounds together: spend at most, receive at least, preserve. One authorization covers target, function, arguments, bounds and expiry.",
  },
  {
    n: 2,
    title: "Snapshot",
    body: "The guard reads your balance on every bounded token before the call.",
  },
  {
    n: 3,
    title: "Execute",
    body: "The target runs. Soroswap, a vault, any contract. The guard does not trust what it returns.",
  },
  {
    n: 4,
    title: "Re-read",
    body: "The guard reads the same balances again and checks min ≤ Δ ≤ max for each bound.",
  },
  {
    n: 5,
    title: "Commit or revert",
    body: "Every bound holds: the result stands. One fails: error 1000 + its index, and the whole call rolls back. You pay the network fee, nothing else.",
  },
];

/* ------------------------------------------------------------------ */
/* Cost table (docs/RESULTS.md · Cost, measured 21 Dec, warm run)      */
/* ------------------------------------------------------------------ */

export const costTable = {
  title: "Measured fees, swap of 10 vUSDC",
  caption:
    "Fee charged in stroops (1 XLM = 10,000,000 stroops), read from each SUCCESS tx. Measured 21 Dec on testnet; second of two back-to-back runs.",
  rows: [
    {
      target: "Fixture AMM (TEST FIXTURE)", fixture: true, call: "unguarded", bounds: 0,
      feeStroops: "13,444", deltaStroops: null, cpuInstructions: "1,095,023", cpuDelta: null,
      tx: tx("Unguarded fixture swap", "8d365ac4bf89bc37d6bf16a0cc077675641e7f9b7160fb44fc9f1235fbe1c108", "SUCCESS", false, true, [src.cost]),
    },
    {
      target: "Fixture AMM (TEST FIXTURE)", fixture: true, call: "guarded", bounds: 1,
      feeStroops: "16,638", deltaStroops: "+3,194", cpuInstructions: "1,822,312", cpuDelta: "+66%",
      tx: tx("Guarded fixture swap, 1 bound", "9a9709948d9279b6974c6c4cf016f045ee035deb3bb5d1f55cf020ea52dec52d", "SUCCESS", true, true, [src.cost]),
    },
    {
      target: "Fixture AMM (TEST FIXTURE)", fixture: true, call: "guarded", bounds: 2,
      feeStroops: "17,915", deltaStroops: "+4,471", cpuInstructions: "2,084,983", cpuDelta: "+90%",
      tx: tx("Guarded fixture swap, 2 bounds", "9cee5e23501ad2ccdff31e7fbc68f47238769c6c5582512cdce066835408cc49", "SUCCESS", true, true, [src.cost]),
    },
    {
      target: "Fixture AMM (TEST FIXTURE)", fixture: true, call: "guarded", bounds: 4,
      feeStroops: "22,625", deltaStroops: "+9,181", cpuInstructions: "2,728,138", cpuDelta: "+149%",
      tx: tx("Guarded fixture swap, 4 bounds", "499548dd9b2c24caf4c9b325e3ad5a8bb7664bd77c22d0488093f2c9e714a4f2", "SUCCESS", true, true, [src.cost]),
    },
    {
      target: "Fixture AMM (TEST FIXTURE)", fixture: true, call: "guarded", bounds: 8,
      feeStroops: "27,191", deltaStroops: "+13,747", cpuInstructions: "3,812,559", cpuDelta: "+248%",
      tx: tx("Guarded fixture swap, 8 bounds", "4c7dd5b106d5ce743148a9567590403fd6ca43467a6db7b374b3cdd4c7253a15", "SUCCESS", true, true, [src.cost]),
    },
    {
      target: "Soroswap router", fixture: false, call: "unguarded", bounds: 0,
      feeStroops: "16,602", deltaStroops: null, cpuInstructions: "2,522,604", cpuDelta: null,
      tx: tx("Unguarded Soroswap swap", "8d9f672b2ce558418cbf20cbc7189bbeede0e31962dca76ecd3ef5f64caad2ad", "SUCCESS", false, false, [src.cost]),
    },
    {
      target: "Soroswap router", fixture: false, call: "guarded", bounds: 2,
      feeStroops: "21,331", deltaStroops: "+4,729", cpuInstructions: "3,533,743", cpuDelta: "+40%",
      tx: tx("Guarded Soroswap swap, 2 bounds", "8dad9c225b6e5fa58e783e06e5d32f43d020469cc973a16ee14e0d78e36fd9aa", "SUCCESS", true, false, [src.cost]),
    },
    {
      target: "Soroswap router", fixture: false, call: "guarded", bounds: 8,
      feeStroops: "30,610", deltaStroops: "+14,008", cpuInstructions: "5,273,483", cpuDelta: "+109%",
      tx: tx("Guarded Soroswap swap, 8 bounds", "9f44178eeeec9e94083e3f412cf4d3d012f8fe745fd395f2daf3940b767190af", "SUCCESS", true, false, [src.cost]),
    },
  ] satisfies CostRow[],
  takeaways: [
    "2 bounds: about +4,500 to +4,700 stroops (~0.00047 XLM) over the same swap unguarded.",
    "Each extra bound: roughly 1,500 stroops and 260k–320k CPU instructions.",
    "No added read-write entries. The guard only reads.",
  ],
  footnote:
    "Since 21 Dec, testnet rent for contract storage has risen steeply, so any swap may cost several testnet XLM right now. The guard's own share is unchanged (2 bounds ≈ +6k stroops). The table above is kept as measured on 21 Dec.",
  sources: [src.cost, src.feeNote],
} as const;

/* ------------------------------------------------------------------ */
/* SDK snippet (API from docs/INTERFACES.md §6, as used in             */
/* scripts/agent-example.ts and apps/demo/lib)                         */
/* ------------------------------------------------------------------ */

export const codeSnippet = {
  language: "ts",
  filename: "swap.ts",
  caption: "Guard a Soroswap swap. The router is called as is.",
  code: `import { Vigilis } from "@vigilis/sdk";

const result = await new Vigilis({ deployments })
  .guard({ user, target: soroswapRouter, func: "swap_exact_tokens_for_tokens", args })
  .spendAtMost("vUSDC", "100")
  .receiveAtLeast("vEURC", "95")
  .preserve("vGOLD")
  .expiresIn(60)
  .send({ sign: createVarialSigner(user) });

// result.status: "SUCCESS" | "VIOLATED" | "REJECTED" | "TARGET_FAILED"`,
  notes: [
    "Amounts are decimal strings. No floats.",
    "If the simulated call moves a token you did not bound, building the transaction throws MissingBoundError.",
    "Up to 8 bounds per call.",
  ],
} as const;

/* ------------------------------------------------------------------ */
/* CTA and footer                                                      */
/* ------------------------------------------------------------------ */

export const cta: Beat & { actions: Link[] } = {
  id: "try",
  kicker: "Try it",
  headline: "Run it yourself on testnet.",
  sub: "Prepare both lanes without a wallet. Connect Varial to sign your own guarded swap.",
  body: [],
  actions: [
    { label: "Open the demo", href: "/demo" },
    { label: "Watch the 3-minute walkthrough", href: links.video },
    { label: "Read the code", href: links.repo, external: true },
  ],
  scene: {
    state: "idle",
    progress: [0.95, 1],
    motion:
      "Statue returns to centre, front view, ring closed and quiet. Light rises slowly. Buttons fade in last.",
  },
};

export const footer = {
  line: "The wallet sets the bounds. The chain enforces them.",
  disclaimer:
    "Unaudited hackathon code. Stellar Testnet only. Fixture contracts are test fixtures we deployed to demonstrate attacks; they are not real protocol exploits.",
  nonClaims: [
    "Balances only. Allowances, debt and positions are not checked.",
    "Protection applies only to calls sent through the guard.",
    "A compromised wallet UI can still show you the wrong bounds.",
  ],
  links: [
    { label: "GitHub", href: links.repo, external: true },
    { label: "Results", href: links.results, external: true },
    { label: "Threat model", href: links.threatModel, external: true },
    { label: "Contract IDs", href: links.deployments, external: true },
    { label: "Guard on Stellar Expert", href: deployment.guard.href, external: true },
  ] satisfies Link[],
  event: "Built for Stellar Hacks: Full Orbit.",
} as const;

/* ------------------------------------------------------------------ */
/* Demo page (/demo)                                                   */
/* ------------------------------------------------------------------ */

export const demoIntro = {
  headline: "Run VIGILIS on Stellar Testnet.",
  sub: "Connect a wallet, get test tokens, then send the same swap with and without the guard and compare the ledger.",
  noWallet:
    "No wallet? Skip to step 3. You can prepare and inspect both transactions using the public demo account. Signing needs Varial.",
} as const;

export const demoSteps: DemoStep[] = [
  {
    n: 1,
    anchor: "connect",
    title: "Connect Varial",
    helper:
      "Varial is a Stellar browser wallet (formerly Freighter). Switch it to Testnet before you connect.",
    detail: [
      "The demo reads your public address and network only. Every transaction asks Varial for a separate signature.",
    ],
    component: "app/page.tsx › wallet-panel (useVarialWallet)",
  },
  {
    n: 2,
    anchor: "faucet",
    title: "Get test funds",
    helper:
      "Activate the account with test XLM, add the three demo trustlines in one signature, then claim test tokens once.",
    detail: [
      "Faucet grant: 1000 vUSDC and 50 vGOLD per account.",
      "Testnet rent is high right now. Keep a few test XLM for each swap.",
    ],
    component: "app/page.tsx › TestnetAccountPanel",
  },
  {
    n: 3,
    anchor: "compare",
    title: "Compare guarded and unguarded",
    helper:
      "Prepare the same swap twice. The guarded lane carries your bounds; the direct lane has none. Sign each, then compare the balances read from the ledger before and after.",
    detail: [
      "The pool minimum is set to zero on purpose, as a compromised dApp would. Only your VIGILIS bounds protect the guarded lane.",
      "Fixture operator (TEST FIXTURE): sells 10,000 vUSDC into the AMM test fixture to move its price between your review and your signature. It only runs on a local server with an operator key. On the hosted demo, use the recorded receipts in step 5.",
    ],
    component: "app/scenario-comparison.tsx",
  },
  {
    n: 4,
    anchor: "guarded",
    title: "Review and sign a guarded call",
    helper:
      "Pick Soroswap or a test fixture, set your limits, and review the exact transaction Varial will sign: decoded bounds, authorization tree, expiry and hash.",
    detail: [
      "If the call can move a token you did not bound, signing is blocked and the missing token is named.",
    ],
    component: "app/guarded-signing.tsx",
  },
  {
    n: 5,
    anchor: "receipts",
    title: "Check the recorded receipts",
    helper:
      "Attacks we ran on testnet, with links. The guarded calls failed with error 1001; the unguarded ones went through.",
    component: "new: static list from `demoReceipts`",
  },
];

/** Receipts list for demo step 5. */
export const demoReceipts: readonly TxRef[] = [
  receipts.g1UnguardedBad,
  receipts.g1GuardedReverted,
  receipts.a6UnguardedDrain,
  receipts.a6GuardedReverted,
  receipts.a11bUnguardedRobbed,
  receipts.a11bGuardedReverted,
  receipts.a7GuardedOk,
  receipts.a7GuardedReverted,
];

/**
 * Suggested replacements for labels inside existing components. Optional:
 * the stitcher may keep the current strings. Keys name the current string.
 */
export const demoLabelUpdates = {
  "B7 lab": "Testnet",
  "Guarded vs unguarded": "Same swap, with and without the guard",
  "Prepare guarded review": "Prepare guarded swap",
  "Prepare unguarded review": "Prepare direct swap",
  "Remove the pool minimum (demo baseline)": "Set the pool minimum to zero (as a compromised dApp would)",
  "Fixture operator": "Fixture operator (TEST FIXTURE)",
  "Operator key not configured": "Operator off on this server. Use the recorded receipts.",
  "Demo preview": "Preview with the demo account",
  "Use my wallet": "Use my wallet",
} as const;

/** Wallet and network state copy (matches states in lib/varial.ts WalletState). */
export const walletStates = {
  checking: "Looking for Varial…",
  missing: "Varial is not installed in this browser.",
  missingAction: "Get Varial",
  disconnected: "Approve the connection in Varial to share your public address.",
  connectAction: "Connect Varial",
  wrongNetwork:
    "Varial is on another network. Switch it to Stellar Testnet; this page updates on its own.",
  connected: "Connected to Stellar Testnet",
  readOnly:
    "Read-only preview with the public testnet demo account. Connect Varial to sign and submit.",
} as const;

/* ------------------------------------------------------------------ */
/* Routing                                                             */
/* ------------------------------------------------------------------ */

/**
 * Old hash links published in README, docs/HACKATHON.md and the DoraHacks
 * submission point at "/#compare". Hashes never reach the server, so the
 * front page must forward these on the client.
 */
export const legacyHashRedirects: Record<string, string> = {
  "#compare": "/demo#compare",
  "#guarded": "/demo#guarded",
  "#faucet": "/demo#faucet",
};

export const sources = {
  results: RES,
  deployments: DEP,
  all: src,
} as const;
