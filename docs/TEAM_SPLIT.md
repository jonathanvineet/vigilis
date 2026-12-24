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
| B1 ✅ done | pnpm monorepo, `packages/sdk` + `apps/demo` (Next.js), ESLint/Prettier, Vitest, GitHub Actions running `cargo test` + `pnpm test` | 1 | – | [Skeleton CI passed](https://github.com/jonathanvineet/vigilis/actions/runs/50373116685). [Current main CI passed](https://github.com/jonathanvineet/vigilis/actions/runs/51453096897) at `a9c017c`. |
| B2 ✅ done | SDK core: builder, amount/decimals conversion, bound encoding to ScVal, assemble + send + poll | 1–3 | INTERFACES v0.1 | Unit tests passed and SDK submission and polling confirmed a [testnet transaction](https://stellar.expert/explorer/testnet/tx/e7ad692f69ead2be69a23a318dd233fba1e322dd8af56e54b74ee9b9f6267044). |
| B3 ✅ done | SDK simulate + **auth-tree parser + auto-bounds + MissingBoundError** | 3–4 | B2, A3 | Test with recorded simulation fixtures (save real RPC JSON into `packages/sdk/test/fixtures/`) |
| B4 ✅ done | Error decoder (`1000+i` → bound, codes table, target failure) | 4 | B2 | Unit tests for each code |
| B5 ✅ faucet claim verified | Varial connect, testnet XLM activation, trustlines and vUSDC/vGOLD claim faucet | 3–4 | A4 | [Browser claim](https://stellar.expert/explorer/testnet/tx/4f3054b6841ac4af0dfbf3c7e5aac419cd7495d962c2d75458b11ff3e3a51e9a) paid 1,000 vUSDC and 50 vGOLD. User timed trustline setup at under 30 s. Full browser duration was not recorded. |
| B6 ✅ done | Signing view with decoded bounds and authorization tree | 5 | B3 | [Wallet-signed guarded swap](https://stellar.expert/explorer/testnet/tx/3304069d3eabdd7ec8ace7dda0092685c95972970e209527a309928756911e1b) succeeded at ledger 6408442. |
| B7 ✅ side-by-side baseline verified | Demo: guarded and direct invocation, ledger balance differences, Stellar Expert links and fixture console | 5–6 | A8, B6 | Both wallet-signed swaps spent 100 vUSDC. The [guarded swap](https://stellar.expert/explorer/testnet/tx/3304069d3eabdd7ec8ace7dda0092685c95972970e209527a309928756911e1b) received 98.2064059 vEURC and the subsequent [direct swap](https://stellar.expert/explorer/testnet/tx/2a0ac375f0ab35fe68301a2df69ca2bb29ee46d3af043d3807e096f8617e45f9) received 97.8186625 vEURC. Both balance tables showed 50 vGOLD before and after. Optional fixture operator control still awaits live verification under A8. |
| B8 ✅ done | Agent example script `scripts/agent-example.ts` (bot trades with hard bounds) | 7 | B2 | Keyless CLI preview and [signed testnet fixture swap](https://stellar.expert/explorer/testnet/tx/cfedc0ddac1d6f8dfc646eee459e774b9d4374ee3c824fa43f18b4d2b18876b9) verified. Spent 1 vUSDC, received 0.9762334 vEURC against a 0.9 minimum, and preserved vGOLD. |
| B9 ✅ hosted demo and clean-checkout quick start verified | Publish demo on Vercel and verify README instructions | 8 | B7 | [Public demo](https://vigilis-demo.vercel.app/#compare) opened in a fresh signed-out browser and prepared a guarded review. Clean checkout passed install, build, 50 tests, typecheck and production startup. [Hosted faucet claim](https://stellar.expert/explorer/testnet/tx/b8074e045d4dceabf96e645a30d636353b9bf0f2c0c4e217792d2bd1c4a0194f) and [subsequent CLI-signed swap](https://stellar.expert/explorer/testnet/tx/802084d895aa782d141eee53aa921efae0bb13b77a9fa15254aaabc9119f80ae) passed. Hosted Varial approval remains a manual check. |
| B10 doing — outreach drafted | Outreach: post in Stellar dev Discord / X asking wallet & dApp devs for feedback; collect 2–3 quotes into MARKET.md | 3–9 | B7 screenshots | Quotes with permission, or honest "no responses" |
| B11 doing — captioned video and submission copy ready, filing pending | Video (3 min) + DoraHacks BUIDL page | 9–10 | B7, A10 | Submitted by 29 Dec 12:00 UTC |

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
