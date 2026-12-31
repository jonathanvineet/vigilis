# UI content map: VIGILIS redesign

Inventory of the current demo app, the proposed route structure, the front-page scroll script and the demo-page arrangement. All copy lives in `apps/demo/content/site-content.ts` (typed, importable). This doc explains where each piece goes and what must not break.

Rules carried over from AGENTS.md: numbers, hashes and contract IDs come from `docs/RESULTS.md` / `deployments/testnet.json` only; fixtures are labelled TEST FIXTURE everywhere they appear; no fixture is presented as a real protocol exploit.

---

## 1. Functional inventory (current app)

### 1.1 Files

| File | What it is | Redesign |
|---|---|---|
| `app/layout.tsx` | Root layout, metadata `title: "VIGILIS"`, imports `globals.css` | Keep. Update description copy only. |
| `app/page.tsx` | Client page. Header, wallet panel, `GuardedSigning`, `ScenarioComparison`, `TestnetAccountPanel`, footer. Holds `balanceRevision` and `preview` state | Moves to `app/demo/page.tsx` (see §2). Logic 1:1. |
| `app/scenario-comparison.tsx` | "Guarded vs unguarded" lab, `id="compare"`. Includes `AttackConsole`, `ReviewSummary`, `RunResult`, `SnapshotTable` | Keep logic 1:1; restyle only. |
| `app/guarded-signing.tsx` | "Guarded transaction" review and sign, `id="guarded"`. Includes `AuthorizationTree` | Keep logic 1:1; restyle only. |
| `app/faucet/page.tsx` | Server `redirect("/#faucet")` | Change target to `/demo#faucet`. Keep the route: README links `/faucet`. |
| `app/api/attack/route.ts` | Fixture operator API (GET status, POST `move-price` / `unwind`) | Do not move. |
| `app/api/faucet/route.ts` + `service.ts` | Faucet API (GET availability, POST claim) | Do not move. Tests import these by path. |
| `app/globals.css` | 898 lines, all current class names | Replaced by the redesign. Class names used in components must be re-provided or components re-classed. |
| `lib/use-varial-wallet.ts` | Hook: wallet state, polls every 4 s + on focus/visibility, `connect`/`disconnect`/`refresh` | Keep. |
| `lib/varial.ts` | Varial wrapper: `inspectWallet`, `connectWallet`, `disconnectWallet`, `isTestnet`, `requireTestnetAccount`, `createVarialSigner` (verifies hash + signature, rechecks wallet) | Keep. |
| `lib/testnet-account.ts` | Horizon reads, Friendbot funding, `addDemoTrustlines` (one Varial-signed changeTrust tx) | Keep. |
| `lib/faucet.ts`, `lib/faucet-grants.ts` | Client faucet calls; grant constant `{ vUSDC: "1000", vGOLD: "50" }` | Keep. |
| `lib/guarded-review.ts` | Scenarios (Soroswap, AMM test fixture, skimming vault test fixture), `buildTargetCall`, `buildGuardedCall`, `decodeReview` (parses the actual XDR, enforces guard ID, auth shape, auto-bounds), `formatUnits`, `boundLabel`, `submitReviewed` | Keep. |
| `lib/comparison.ts` | `snapshotBalances` (ledger entries), `balanceDiff`, `quoteSwap`, `prepareComparison`, `signComparison`, `runComparison` (submits the exact reviewed envelope) | Keep. |
| `test/varial.test.ts` | Wallet lifecycle + signer verification | Imports `../lib/varial`. |
| `test/testnet-account.test.ts` | Friendbot, trustlines | Imports `../lib/testnet-account`, `../lib/varial`. |
| `test/guarded-review.test.ts` | decodeReview / boundLabel / submitReviewed against SDK fixtures | Imports `../lib/guarded-review`, `../../../packages/sdk/test/fixtures/*.json`. |
| `test/faucet.test.ts` | Faucet service + route | Imports `../app/api/faucet/service` and `../app/api/faucet/route`. **Moving the API folder breaks this test.** |
| `public/vigilis-demo.webm` | 3-minute captioned walkthrough (4.7 MB) | Keep at `/vigilis-demo.webm`. Linked from README, HACKATHON, DEMO_SCRIPT. |
| `vercel.json` | `framework: nextjs`, build `pnpm --filter @vigilis/sdk build && pnpm build` | Keep. Any new 3D dependency must install under this build. |

### 1.2 Wallet panel (`app/page.tsx`)

States (`WalletState` in `lib/varial.ts`), all must survive:

| State | Current UI |
|---|---|
| `checking` | "Checking for Varial…" |
| `missing` | Install prompt, **Get Varial ↗** (varialwallet.com), **Check again** (`refresh`) |
| `disconnected` | "Approve the connection in Varial…", **Connect Varial** (`connect`), busy label "Connecting…" |
| `error` | Error notice with `wallet.message`, then the connect button |
| `connected` + testnet | Pill "Connected", address with **Copy**/"Copied", network "Stellar Testnet", **Disconnect wallet** ("Disconnecting…") |
| `connected` + other network | Pill "Wrong network", network name, warning "Open Varial and switch to Stellar Testnet…", disconnect |
| hook `error` | Error notice under the panel |

Derived page state (must be preserved exactly):
- `ready = connected && isTestnet(session)`.
- `readOnly = !ready || preview`. When read-only, both `GuardedSigning` and `ScenarioComparison` use `deployments.demoAccounts.user` (public demo account `GAVTQ…X3S2`) and cannot submit. This is the **wallet-free path the hosted demo is advertised for**.
- `preview` toggle ("Demo preview" / "Use my wallet") only offered when `ready`.
- `GuardedSigning` is keyed by `${signingAddress}:${readOnly}` (resets on account/mode change). `TestnetAccountPanel` is keyed by `${address}:${balanceRevision}`; `GuardedSigning.onSettled` bumps the revision so balances refresh after a signed tx.

### 1.3 Testnet account panel (`TestnetAccountPanel`, only when `ready`)

- Loading: "Reading your account from Stellar Testnet…"; **Refresh** button (also re-checks faucet availability).
- Unfunded: "Activate your testnet account", **Get test XLM** (Friendbot) → "Requesting test XLM…".
- Funded: balance table (XLM native + vUSDC/vEURC/vGOLD with trustline Active/Missing and balance).
- Missing trustlines: "Add demo trustlines", lists missing codes, **Add trustlines** → "Waiting for Varial…"; success notice "Trustlines confirmed. View transaction" (stellar.expert tx link).
- Trustlines ready: `id="faucet"` block, "Claim 1000 vUSDC and 50 vGOLD once per testnet account", **Claim test tokens** → "Claiming…" → "Claimed"; disabled until `/api/faucet` reports `available`; "awaiting configuration" warning when not; result "Test tokens sent. View transaction" or "already claimed".
- **View account on Stellar Expert ↗** (`/account/<address>`).
- Note: the `#faucet` anchor only exists once trustlines are ready, so `/faucet` currently lands at the page top for new users. The redesign should put `id="faucet"` on the whole step-2 block.

### 1.4 Guarded signing (`app/guarded-signing.tsx`, `id="guarded"`)

- Form: target select (Soroswap / AMM test fixture / Skimming vault test fixture), **Maximum vUSDC spend**, **Minimum vEURC received** (hidden for vault), **Preserve vGOLD balance** checkbox, scenario note (vault: "This test fixture also pulls vGOLD…"; swaps: "target's minimum output is set to zero…"). Defaults: Soroswap, 1, 0.9, vGOLD on.
- **Review transaction** → "Simulating…". In non-read-only mode first calls `requireTestnetAccount`.
- Review success: "Bounds to be signed" + "Simulation passed" pill; per bound: label (`boundLabel`), `min ≤ Δ ≤ max` ("unlimited"), subject ("Your wallet"/"Demo account"/address), simulated change; meta list: Target (name + ID), Function, Expires at ledger, Transaction fee (XLM), Transaction hash; **View unsigned XDR**.
- Review blocked: "Signing blocked: missing bounds" with each uncovered token and suggested minimum.
- **Authorization tree** (recursive, expandable args JSON).
- **Sign and submit with Varial** (not in read-only) → "Awaiting wallet / ledger…" → "Transaction completed".
- Result: SUCCESS "all bounds satisfied" + deltas; VIOLATED "Transaction reverted — <bound label>"; TARGET_FAILED; REJECTED `<name>`; tx link to stellar.expert.
- Error notice; on sign error the review is cleared.

### 1.5 Scenario comparison (`app/scenario-comparison.tsx`, `id="compare"`)

- Form: target, vUSDC input, Minimum vEURC (disabled for vault), "Preserve vGOLD too", "Remove the pool minimum (demo baseline)". Defaults: fixture, 100, 95, vGOLD on, pool minimum kept. Any change clears reviews, runs and the attack hash.
- Read-only notice when no wallet.
- **AttackConsole / Fixture operator** (TEST FIXTURE): GET `/api/attack` on mount; "Operator key configured / not configured"; fixed action "sell 10,000 vUSDC into the fixture"; **Move fixture price** / **Reset fixture**; last-move tx link. Disabled on Vercel (`process.env.VERCEL`) and without `ATTACKER_SECRET`, so **on the hosted demo it always shows "not configured"**.
- Two lanes (guarded "VIGILIS guard / Bounds", unguarded "Direct invocation / No bounds"): **Prepare <lane> review** → "Simulating…"; `ReviewSummary` (Ready to sign / Signing blocked, simulated output, bound ranges, missing bounds, unsigned XDR); **Sign and submit this lane** → "Awaiting Varial…" (not read-only, once per review).
- `RunResult`: status, tx link, fixture price-move link, "Quote after fixture move", `SnapshotTable` (ledger balance before/after/change for vUSDC, vEURC, vGOLD, XLM + ledger numbers), snapshot error warning.
- "B7 lab" pill is an internal task ID; replace (see `demoLabelUpdates`).

### 1.6 API routes

| Route | Method | Behaviour | Env |
|---|---|---|---|
| `/api/faucet` | GET | `{ available, grants }`, `no-store` | `FAUCET_ISSUER_SECRET` (must match vUSDC/vGOLD issuer) |
| `/api/faucet` | POST `{address}` | 400 invalid address, 503 not configured/unavailable, 409 unfunded/no trustline/limit, 200 `claimed {hash}` or `already_claimed`. Atomic payments + `vf:<address>` manageData marker | same |
| `/api/attack` | GET | `{ available, scenario: "fixture", fixedMoveAmount: "10000 vUSDC", active }` | `ATTACKER_SECRET`, `VERCEL` |
| `/api/attack` | POST `{action}` | `move-price` / `unwind` on fixture_amm only; 409 busy/unconfigured, 400 bad action, 502 failure. Checks key equals `demoAccounts.attacker` | same |

Both use `runtime = "nodejs"`, `dynamic = "force-dynamic"`. Client code calls them with absolute paths (`/api/...`), so moving pages does not affect them.

### 1.7 Data sources

- `deployments/testnet.json`, imported by relative path (`../../../deployments/testnet.json` from `app/` and `lib/`, five levels from `app/api/*/`). **Moving a component one folder deeper requires fixing this path.**
- Soroban RPC `https://soroban-testnet.stellar.org` (via SDK), Horizon `https://horizon-testnet.stellar.org`, Friendbot `https://friendbot.stellar.org`.
- `@vigilis/sdk` (workspace), `@stellar/stellar-sdk` 17.5.0, `@stellar/varial-sdk` 7.0.0.
- Explorer links: `https://stellar.expert/explorer/testnet/{tx|account|contract}/…`.

### 1.8 Env vars (names only)

`FAUCET_ISSUER_SECRET` (server, faucet), `ATTACKER_SECRET` (server, local only), `VERCEL` (set by Vercel; disables the operator). No `NEXT_PUBLIC_*` vars. No `next.config.*` and no `basePath`.

### 1.9 Hosted demo dependencies

- Host: `https://vigilis-demo.vercel.app`, project root `apps/demo`, workspace files outside root included.
- Published links (README, `docs/HACKATHON.md`, `docs/MARKET.md`, `docs/DEMO_SCRIPT.md`, DoraHacks text): `/#compare`, `/faucet`, `/vigilis-demo.webm`.
- `.vercelignore` excludes `docs`, `scripts/*.ts`, `contracts`, etc. Nothing in the app reads `docs/` at runtime, so keep it that way (content is in `site-content.ts`, not parsed from RESULTS.md).
- 3D assets in `apps/demo/public/models/` are deployed as static files; keep each under Vercel's limits and the ~25 MB budget agreed for the statue.

---

## 2. Route structure

| Path | Content |
|---|---|
| `/` | New narrative front page (scroll story + Athena scene). Static, client-rendered 3D. |
| `/demo` | The working app: everything currently in `app/page.tsx`, re-ordered as steps (§4). Anchors `#connect`, `#faucet`, `#compare`, `#guarded`, `#receipts`. |
| `/faucet` | Keep. `redirect("/demo#faucet")`. |
| `/api/faucet`, `/api/attack` | Unchanged. |
| `/vigilis-demo.webm` | Unchanged. |

**Why `/demo` and not keep the app at `/`:** the user asked for a front page at `/`. The cost is that published links use `/#compare`. URL hashes never reach the server, so `next.config` redirects cannot catch them. Fix on the client: the front page runs, on mount, `if (location.hash in legacyHashRedirects) router.replace(legacyHashRedirects[hash])` (`#compare`, `#guarded`, `#faucet` → `/demo#…`). This keeps every submitted link working without editing README or the DoraHacks text. `/faucet` is a real route and just changes its redirect target.

Redirects needed:
1. Client hash forward on `/`: `#compare` → `/demo#compare`, `#guarded` → `/demo#guarded`, `#faucet` → `/demo#faucet` (`legacyHashRedirects`).
2. `app/faucet/page.tsx`: `/#faucet` → `/demo#faucet`.
3. Optional: none for `/demo` itself.

---

## 3. Front-page scroll script

`AthenaScene` props: `progress` (0..1 over the whole page) and `state` (`idle | guarded | reverted`). Copy for each beat is in `site-content.ts` (`hero`, `threatsIntro`, `beats[]`, `flow`, `costTable`, `codeSnippet`, `cta`, `footer`). Numbers below are the ones the copy uses; every one has a `sources` entry in the module.

| # | id | Headline | Scene state · progress | Visual on scroll |
|---|---|---|---|---|
| 1 | `hero` | Your limits, enforced by the chain. | idle · 0–0.10 | Athena three-quarter view, low key light, slow dolly in. Headline lines rise one at a time. |
| 2 | `front-run` (under `threatsIntro`: "The preview is not the outcome.") | Front-run after you signed. | reverted · 0.10–0.22 | Two ledger cards; unguarded counts 99.01 → 68.88 vEURC; guarded hits 98.11 floor, red pulse through the Aegis ring. |
| 3 | `hidden-drain` | A second token leaves quietly. | reverted · 0.22–0.34 | vGOLD coin drifts out; auth tree draws, vGOLD branch lights; ring segment locks, coin snaps back, red pulse. |
| 4 | `lying-contract` | The contract lied about payment. | reverted · 0.34–0.46 | "9.9" return value floats up; real balance read shows +0; statue turns to the balance; red pulse. |
| 5 | `how` | Sign the bounds. The chain checks them. | guarded · 0.46–0.60 | Pinned. Statue turns to profile; ring assembles in 5 segments (Sign, Snapshot, Execute, Re-read, Commit or revert) and closes. |
| 6 | `proof` | Every claim has a transaction hash. | guarded · 0.60–0.72 | Statue dims; receipts table types in, SUCCESS/FAILED chips; counter to 24. |
| 7 | `cost` | About 4,500 stroops more per swap. | guarded · 0.72–0.80 | Bars 16,602 vs 21,331 stroops (Soroswap); difference glows. |
| 8 | `any-contract` | Works with Soroswap, unmodified. | guarded · 0.80–0.88 (brief reverted pulse) | Router ID under the shield; price line drops at the 3,000 vUSDC swap; single red pulse, back to guarded. |
| 9 | `sdk` | Drop it into a wallet or agent. | guarded · 0.88–0.95 | Code types in; each builder call highlights its ring segment. |
| — | `try` (CTA) | Run it yourself on testnet. | idle · 0.95–1.00 | Statue centred, ring closed, light rises, buttons fade in. |
| — | footer | "The wallet sets the bounds. The chain enforces them." | — | Static. Disclaimer, non-claims, links, guard contract link. |

Labels: beats 2–4 must show `fixtureLabel` ("TEST FIXTURE: fixture_amm" etc.) next to the numbers, and `threatsIntro.sub` states that none is a real protocol exploit. Beat 8 is the only real third-party protocol.

Notes for the stitcher:
- Each failed tx shows "fee only": the guard reverts token movements, the network fee is still paid (THREAT_MODEL). Copy already says this; don't shorten it to "nothing was lost".
- `costTable.footnote` must render with the cost beat (testnet rent changed after the measurement).
- `prefers-reduced-motion`: show each beat's end state, no counting, no pulses.

---

## 4. Demo page arrangement (`/demo`)

Order for a first-time judge. Copy: `demoIntro`, `demoSteps`, `walletStates`, `demoLabelUpdates`, `demoReceipts`.

Top: `demoIntro.headline` "Run VIGILIS on Stellar Testnet." + `demoIntro.noWallet` with a jump link to step 3. Sticky step rail (1–5) with the wallet status pill (Connected / Wrong network / Not connected) on the right.

| Step | Anchor | Title | Contains | Notes |
|---|---|---|---|---|
| 1 | `#connect` | Connect Varial | Wallet panel (all states in §1.2) | Collapse to a one-line summary once connected on testnet. |
| 2 | `#faucet` | Get test funds | `TestnetAccountPanel`: Friendbot → trustlines → faucet claim, balance table, account link | Move up from the bottom of the page. When not `ready`, render a locked placeholder ("Connect Varial on Testnet first") instead of hiding it, so `#faucet` always resolves. |
| 3 | `#compare` | Compare guarded and unguarded | `ScenarioComparison` incl. fixture operator | Read-only notice when no wallet. Operator copy explains it is off on the hosted demo and points to step 5. |
| 4 | `#guarded` | Review and sign a guarded call | `GuardedSigning` incl. preview toggle | The preview toggle currently lives here; keep it, and mirror it in the step rail. |
| 5 | `#receipts` | Check the recorded receipts | New static list from `demoReceipts` (8 txs) with stellar.expert links | Each row shows outcome, guarded/unguarded and TEST FIXTURE tag. |

Footer: "VIGILIS uses your wallet to request transaction signatures on Stellar Testnet." plus `footer.disclaimer`.

Why compare (3) before guarded signing (4): the comparison is the story (same swap, two ledger outcomes) and is the anchor every published link points to. The signing review is the deeper inspection.

---

## 5. Risks

1. **Published `/#compare` links**: handled only by the client-side hash forward on `/`. If the front page is a server component, put the forwarder in a small client component; test it on the Vercel preview.
2. **Relative JSON imports**: `page.tsx`, `scenario-comparison.tsx`, `guarded-signing.tsx` import `../../../deployments/testnet.json` and `../lib/*`. Moving them into `app/demo/` needs `../../../../deployments/testnet.json` and `../../lib/*`. Simplest: move only `page.tsx` to `app/demo/page.tsx` and import the two components from `../scenario-comparison` / `../guarded-signing`, or move them under `components/` and fix paths.
3. **Tests import `app/api/faucet/*` by path**: do not move or rename the API folders.
4. **`"use client"` page**: `app/page.tsx` is a client component with no metadata. The new `/demo` route needs its own `metadata` via a server wrapper or layout if a title is wanted.
5. **Operator off on Vercel**: the hosted demo cannot show a live front-run. The page must say so and link the recorded receipts, never fake a live attack.
6. **Testnet rent**: each swap can cost several testnet XLM right now (RESULTS fee note); a judge with only Friendbot XLM can still sign, but step 2 copy warns.
7. **TTL**: demo contract entries live until about 22 Feb 2027 (RESULTS A10). After that the hosted demo breaks without `pnpm --dir scripts ttl`.
8. **Repo visibility**: HACKATHON.md says the repo is private by team choice. The front page links GitHub; confirm it is public before shipping, or the "Read the code" button 404s for judges.
9. **Numbers outside RESULTS.md**: `docs/DEMO_SCRIPT.md` quotes 98.2064059 / 97.8186625 vEURC (B7 wallet swaps) and 0.9762334 vEURC (agent run) from `docs/TEAM_SPLIT.md`, with tx links. They are real but not in RESULTS.md, so they are left out of `site-content.ts`. Add them to RESULTS.md first if the site should show them.
10. **3D and build**: `vercel.json` builds with `pnpm --filter @vigilis/sdk build && pnpm build`; new deps (three / R3F) must be in `apps/demo/package.json` and the lockfile, and model files must stay within Vercel's static file limits.
11. **Class names**: replacing `globals.css` removes classes the five functional components rely on (`notice`, `primary-button`, `compare-*`, `signed-bound`, `auth-tree`, …). Restyle these selectors or re-class the components; don't drop states while doing it.
