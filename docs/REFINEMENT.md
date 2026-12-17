# Refinement: AfterGuard → Vigilis

The original proposal (AfterGuard_README.md) is careful and honest about security. It was written for an open-ended schedule, though, and some of its scope fights the 11 days we actually have and the way this hackathon is judged. These are the changes and the reasons for each.

## 1. The core claim gets sharper: "the dApp doesn't pick your safety limits"

**Before:** "Postconditions for transactions", which reads as generic slippage++. Judges will ask "Soroswap already has min-out?"
**After:** Protocol safety parameters (`amount_out_min`, `to`, deadlines) are set **by the frontend**. Vigilis bounds are set **by the user or wallet** and enforced on-chain no matter what the frontend encoded. The headline demo is a *compromised dApp frontend*, not a plain slippage case.
**Why:** this differentiates us from Soroswap min-out in one sentence and maps directly onto real incidents (frontend and supply-chain hijacks are a known attack class in DeFi).

## 2. Drop the target allowlist; trust only token balances

**Before:** "Restrict adapters to known interfaces and reviewed deployments"; per-protocol adapters.
**After:** The guard is **target-agnostic**: `invoke_contract(target, fn, args)` for any target. Security rests on (a) the user's signed auth tree, which the host enforces and which limits what the target can move, and (b) **honest balance reads from allowlisted SACs**. A malicious target can't fake a SAC balance.
**Why:** adapters were the biggest scope risk, and they don't add security for balance postconditions. "Works with any contract" is also a stronger story for judges. Per-protocol logic stays only in the SDK, as convenience builders.

## 3. New: auto-bounds from the auth tree (SDK)

The SDK simulates the guarded call in recording mode, walks the returned `SorobanAuthorizedInvocation` tree, and collects every `transfer`/`burn`/`approve`-like sub-invocation where `from == user` on a token contract. **Every token found must have a bound**, or `build()` throws `MissingBoundError`. The default it suggests is "Δ ≥ −(amount shown in the tree)".
**Why:** this closes the "user forgot to monitor asset X" gap from the threat model, at least for movements visible in the auth tree, and it's a real innovation point.

## 4. Failure reasons survive the rollback

Events from a reverted tx are discarded, so the guard panics with **contract error `1000 + bound_index`**. The SDK decodes it into "Bound #2 violated: EURC Δ = +60, required ≥ +95" using the pre-simulation and diagnostic events.
**Why:** a UX that says *which* promise was broken looks finished.

## 5. Scope cuts for an 11-day window

| Cut / deferred | Reason |
|---|---|
| Allowance, debt and position checks | Balance deltas alone prove the concept. These are listed as future work. |
| Smart-account fallback | Custody and migration complexity. Out of scope. |
| Lending/vault adapter on a real protocol | Replaced by a **labelled fixture** "skimming vault" (third-token drain). |
| Five wallet-team interviews | Not realistic by 29 Dec. We'll get 2–3 written feedback quotes from Stellar dev Discord / X instead, and say honestly that this is early signal. |
| Relayer / fee-bump | Stretch. MVP uses the user as tx source (source-account credentials cover the whole auth tree). |
| Application nonce | Not needed: host replay protection + `expires_ledger`. |

## 6. Kept from the original (non-negotiable)

- `require_auth` binds **all** call fields (target, fn, args, bounds, expiry).
- Checked i128 math, bounded list (≤ 8 bounds), duplicates rejected, empty rejected.
- **No `mock_all_auths` in any test that claims security.**
- One genuine third-party integration (**Soroswap testnet router**) behind a feasibility spike, with the fixture AMM as fallback.
- Honest limitations section and no invented numbers.

## 7. Added market angle: guardrails for agents

AI agents and trading bots increasingly sign transactions for users. Vigilis gives them a hard, on-chain outcome ceiling ("this agent may never leave me with less than X"). It's the same contract with a different buyer. We pitch it and show it as one CLI example (`scripts/agent-example.ts`); it isn't a separate product.

## 8. Rename

AfterGuard → **Vigilis** (Latin *vigil*, "watchful"), the lookout that stays awake while you sign.
