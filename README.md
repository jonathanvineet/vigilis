# VIGILIS

**The wallet sets the bounds. The chain enforces them.**

VIGILIS is a Soroban contract and a TypeScript SDK that wrap any Stellar smart-contract call in **user-signed outcome guarantees** (postconditions). For example: *"spend at most 100 USDC, receive at least 95 EURC, and lose nothing else."* If the real on-chain result breaks any bound, the whole invocation reverts. That covers stale previews, front-running, and dApp frontends that are malicious or compromised.

> *VIGILIS* (Latin): watchful, the one on lookout. It was earlier drafted as "AfterGuard"; see [docs/REFINEMENT.md](docs/REFINEMENT.md).

> **Status:** in development for Stellar Hacks: Full Orbit (closes 29 Dec 2026, 20:00 UTC). Nothing below is a measured claim until it appears in [docs/RESULTS.md](docs/RESULTS.md) with transaction hashes.

---

## The problem in one paragraph

On Stellar a wallet shows a *simulated* preview, but the ledger can change between simulation and inclusion. The parameters that protect the user, such as `amount_out_min`, are also chosen by the **dApp frontend**, not by the user or the wallet. If a frontend is compromised, it can set `min_out = 0`, send the payout to the wrong place, or bundle a call that drains a second token, and the user signs it because the preview looked fine. Protocol-level slippage checks only cover the cases their authors anticipated.

## What VIGILIS does

```
User / wallet ──sets bounds──▶ VIGILIS SDK ──simulate──▶ auth tree + auto-bounds
                                                              │
                                    user signs ONE auth tree ◀┘
                                                              ▼
                     VIGILIS.execute(user, target, fn, args, bounds, expiry)
                        1. require_auth(user) over ALL fields
                        2. snapshot SAC balances
                        3. invoke target (any contract)
                        4. re-read balances, check min ≤ Δ ≤ max for every bound
                        5. any violation → panic → whole tx rolls back
```

- **Target-agnostic:** the targets are any contracts. VIGILIS trusts only the *token* balance reads (allowlisted Stellar Asset Contracts), not the target.
- **Independent of the dApp:** the bounds come from the user or wallet, so a hostile frontend cannot weaken them without the change showing up in what the user signs.
- **Auto-bounds:** the SDK reads the simulated auth tree, finds every token the call can move out of your account, and refuses to build the transaction until each of those tokens has a bound.
- **Atomic:** the guarantee is checked inside the same transaction. No off-chain monitor is involved.

## Repository layout

```text
contracts/vigilis/        Guard contract (Rust, soroban-sdk)
contracts/fixtures/       Demo targets: fixture AMM, skimming vault (labelled as fixtures)
packages/sdk/             @vigilis/sdk: build, simulate, auto-bound, sign, decode errors
apps/demo/                Next.js demo: wallet signing view, attacker console, ledger diff
scripts/                  deploy-testnet.sh, run-demo.sh, bench.ts
deployments/testnet.json  Contract IDs (written by deploy script, read by SDK/app)
tests/integration/        Testnet end-to-end tests (real auth, no mock_all_auths)
docs/                     Planning, architecture, interfaces, threat model, handoff
```

## Toolchain (pinned)

| Tool | Version |
|---|---|
| Rust | 1.100.1 (`rust-toolchain.toml`, target `wasm32v1-none`) |
| soroban-sdk | 30.1.0 |
| Stellar CLI | 30.1.0 (`brew install stellar-cli`) |
| Node / pnpm | ≥ 20 / any recent |

Homebrew's `rustup` doesn't put `cargo` on your PATH. Run `export PATH="/opt/homebrew/opt/rustup/bin:$PATH"` in your shell profile.

## Watch the demo

[Three-minute captioned walkthrough](https://vigilis-demo.vercel.app/vigilis-demo.webm) covering the signing review, measured testnet outcomes, Soroswap integration and CLI agent. Transaction receipts are in [RESULTS.md](docs/RESULTS.md).

## Run the testnet demo locally

Try the [hosted testnet demo](https://vigilis-demo.vercel.app/#compare) for a wallet-free guarded review. Connect Varial on Stellar Testnet to claim demo tokens from the [hosted faucet](https://vigilis-demo.vercel.app/faucet) and sign a swap.

Use Node 22 and pnpm 10.13.1. From the repository root:

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm --filter demo start
```

Open [the local demo](http://localhost:3000/#compare) and choose **Prepare guarded review** to preview a swap using the public testnet account. To sign a transaction, connect Varial on Stellar Testnet. To develop with hot reload, run `pnpm dev` instead of the production start command.

The demo uses the contracts in `deployments/testnet.json`. To enable local faucet claims, set `FAUCET_ISSUER_SECRET` in `apps/demo/.env.local` to the configured testnet issuer key. For Vercel, select `apps/demo` as the project root, include workspace files outside the root, and configure the faucet key as a sensitive server-side environment variable. The fixture operator is disabled on Vercel.

## Bounded agent example

From the repository root, run `pnpm install --frozen-lockfile`, then `pnpm --filter @vigilis/sdk build`.
Run `pnpm --dir scripts agent-example` for a keyless testnet preview using the public demo account.
To submit one swap, set `AGENT_TESTNET_SECRET` in your shell environment for a dedicated testnet account with demo trustlines, at least 1 vUSDC and XLM for fees.
Run `pnpm --dir scripts agent-example --submit`. The guard caps spending at 1 vUSDC, requires at least 0.9 vEURC, and preserves vGOLD. The CLI prints the transaction link and confirmed balance changes.

## Docs

| Doc | What it is |
|---|---|
| [docs/HACKATHON.md](docs/HACKATHON.md) | Event facts, how we score against each judging criterion, submission checklist |
| [docs/REFINEMENT.md](docs/REFINEMENT.md) | What changed from the original AfterGuard proposal and why |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Contract design, auth flow, algorithms |
| [docs/INTERFACES.md](docs/INTERFACES.md) | **The A↔B contract**: ABI, error codes, deployments file, SDK API |
| [docs/TEAM_SPLIT.md](docs/TEAM_SPLIT.md) | Who owns what, task IDs |
| [docs/PLAN.md](docs/PLAN.md) | Day-by-day schedule 18–29 Dec with gates |
| [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) | What we defend, what we explicitly don't |
| [docs/TESTING.md](docs/TESTING.md) | Acceptance tests and benchmark method |
| [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) | Live demo + 3-minute video script |
| [docs/MARKET.md](docs/MARKET.md) | Competitors, buyers, validation plan |
| [docs/HANDOFF.md](docs/HANDOFF.md) | Start-here brief for each developer |
| [AGENTS.md](AGENTS.md) | Rules for AI coding agents working in this repo |

## License

MIT (to be confirmed by the team before submission).
