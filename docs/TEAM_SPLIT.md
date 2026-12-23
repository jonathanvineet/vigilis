# Team split

Two people, split by layer, with a thin frozen interface between them (INTERFACES.md).

| | **Dev A: Chain** | **Dev B: Product** |
|---|---|---|
| Owns | `contracts/`, `scripts/deploy-testnet.sh`, `scripts/attacker.ts`, `scripts/bench.ts`, `tests/integration/` (contract side), `deployments/`, THREAT_MODEL.md, RESULTS.md numbers | `packages/sdk/`, `apps/demo/`, CI, hosting, README polish, DEMO_SCRIPT.md, video, MARKET.md feedback outreach, DoraHacks submission |
| Skills | Rust, Soroban auth, Stellar CLI | TypeScript, stellar-sdk, Varial, Next.js, design |
| Judging lever | Working product + code quality | Working product (visible) + market fit + innovation story |

Assign names here: **A = Jonathan**, **B = ________**

## Task list

Status values: `todo` / `doing` / `done` / `cut`. Update in-place via PR.

### Dev A: Chain

| ID | Task | Day | Depends | Done when |
|---|---|---|---|---|
| A1 ✅ done 18 Dec | Toolchain + workspace: `Cargo.toml` workspace, `rust-toolchain.toml`, `stellar` CLI pinned, testnet identity funded via friendbot | 1 | – | `cargo build` + `stellar contract build` succeed |
| A2 ✅ done 19 Dec | Guard contract v0: types, `execute`, constructor, allowlist, errors | 1–2 | A1 | unit tests pass with real SAC test tokens (`register_stellar_asset_contract_v2`) |
| A3 ✅ done 19 Dec | **Auth spike / gate:** fixture AMM + guard on testnet; guarded swap succeeds with user signature only; forced violation reverts; prove balances unchanged by RPC read | 2 | A2 | Two tx hashes in RESULTS.md (success + revert) |
| A4 ✅ done 19 Dec | Deploy script writes `deployments/testnet.json`; issue vUSDC/vEURC/vGOLD + SACs; seed liquidity | 2–3 | A3 | B can run it from scratch |
| A5 ✅ done 19 Dec (in A2) | Adversarial unit tests (TESTING.md T1–T12), auth tests **without** `mock_all_auths` using `env.set_auths` / signed entries | 3–4 | A2 | `cargo test` green; coverage list in TESTING.md ticked |
| A6 ✅ done 19 Dec | `skimming_vault` fixture (third-token drain) + tests | 4 | A2 | Guarded deposit with `preserve(vGOLD)` reverts |
| A7 ✅ done 19 Dec | **Soroswap testnet spike:** find router ID + pairs, try guarded `swap_exact_tokens_for_tokens` | 4–5 | A4 | Either tx hash of guarded Soroswap swap, or written explanation why not + fallback |
| A8 ↪ covered by B's `/api/attack` (fixture AMM); no separate script | `attacker.ts` (front-run on fixture AMM; toggle) callable from demo API route | 5 | A4 | B's attacker console button works |
| A9 ✅ done 21 Dec | `bench.ts`: resource fee / CPU instr / footprint for unguarded vs guarded, 1..8 bounds | 6–7 | A4 | Table in RESULTS.md with raw outputs |
| A10 ✅ done 24 Dec (no redeploy; TTLs extended) | Final redeploy, freeze IDs, fill RESULTS.md hashes | 10 | all | Submission links verified |
| A11 (stretch) ✅ relayer 21 Dec, evil_router 22 Dec | `evil_router` fixture; relayer/fee-bump path with `signAuthEntry` | 8+ | – | – |

### Dev B: Product

| ID | Task | Day | Depends | Done when |
|---|---|---|---|---|
| B1 | pnpm monorepo, `packages/sdk` + `apps/demo` (Next.js), ESLint/Prettier, Vitest, GitHub Actions running `cargo test` + `pnpm test` | 1 | – | CI green on empty skeleton |
| B2 | SDK core: builder, amount/decimals conversion, bound encoding to ScVal, assemble + send + poll | 1–3 | INTERFACES v0.1 | Vitest unit tests; works against A's local/testnet deploy |
| B3 | SDK simulate + **auth-tree parser + auto-bounds + MissingBoundError** | 3–4 | B2, A3 | Test with recorded simulation fixtures (save real RPC JSON into `packages/sdk/test/fixtures/`) |
| B4 | Error decoder (`1000+i` → bound, codes table, target failure) | 4 | B2 | Unit tests for each code |
| B5 🟡 implemented; issuer configuration pending | Demo: Varial connect, testnet XLM activation, trustlines and vUSDC/vGOLD claim faucet | 3–4 | A4 | New wallet can get funds in < 1 min |
| B6 🟡 implemented; live wallet signing pending | Demo: **Signing view** (bounds decoded from the unsigned transaction) + auth tree visual | 5 | B3 | – |
| B7 🟡 implemented; fixture operator key pending | Demo: Scenario runner — Unguarded vs Guarded side-by-side, attacker console, ledger diff, stellar.expert links | 5–6 | A8, B6 | Read-only lane verified; wallet-signed lane is wired; optional fixture operator action needs `ATTACKER_SECRET` |
| B8 | Agent example script `scripts/agent-example.ts` (bot trades with hard bounds) | 7 | B2 | Runs from CLI |
| B9 | Host demo (Vercel) + README quick start verified on a clean machine | 8 | B7 | Live link works in incognito |
| B10 | Outreach: post in Stellar dev Discord / X asking wallet & dApp devs for feedback; collect 2–3 quotes into MARKET.md | 3–9 | B7 screenshots | Quotes with permission, or honest "no responses" |
| B11 | Video (3 min) + DoraHacks BUIDL page | 9–10 | B7, A10 | Submitted by 29 Dec 12:00 UTC |

### Shared
| ID | Task | Owner |
|---|---|---|
| S1 | Daily 15-min sync (see PLAN.md) | both |
| S2 | Review each other's PRs | both |
| S3 | Day-7 dry run of the full demo | both |
| S4 | Final proofread of README, RESULTS, THREAT_MODEL | both |

## Rules of engagement
- A is unblocked by B never; B is unblocked by A at **A3/A4** (Day 2–3). Until then B builds against a **local** `stellar container start` / quickstart node or mocks the RPC with recorded fixtures.
- If A3 fails by end of Day 2 → both swarm on it Day 3 morning. That's the only time we re-plan.
- Anything not in this table needs a line here before work starts.
