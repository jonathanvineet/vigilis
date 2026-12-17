# AfterGuard

**User-authorized economic postconditions for Stellar smart-contract transactions.**

> Full Orbit hackathon proposal — design specification, not deployed software. No contract IDs, test results, or customer commitments exist yet.

## Problem

A transaction preview is not an execution guarantee. State can change between simulation and inclusion, and an authorized application call can produce an economically undesirable result. Existing swap slippage limits address one specific case, not every financial workflow. AfterGuard aims to let a user independently authorize measurable outcomes and make failure of those conditions abort the guarded invocation.

Example: spend at most 100 USDC, receive at least 95 EURC, and preserve a specified third token balance. If the target returns only 60 EURC, the entire guarded contract invocation must fail; network fees and the fee payer's sequence number may still be consumed.

## Research and competitive positioning

| Product | Existing capability | Implication |
|---|---|---|
| Lighthouse / Phantom (Solana) | Runtime assertions inserted by wallets | Direct cross-chain precedent and evidence of adoption; not global novelty |
| Stacks | Protocol-level transaction postconditions | Stronger native integration than a wrapper |
| Safe (Ethereum) | Pre/post-execution account guards | Established account-level precedent |
| Blockaid | Transaction simulation and threat detection | Commercial competition; complementary enforcement |
| Sanctifier (Stellar) | Static analysis and runtime guards | Adjacent competitor; inspected wrapper implements local ping/echo/sum fixtures and its post-check emits a success event, rather than performing user-specified financial checks on arbitrary external calls |
| SoroSentinel Guard | Pre-sign analysis | Complementary to execution-time enforcement |
| Stellar Agent Guard | Smart-account spending policies | Overlap in authorization, not necessarily observed outcome enforcement |
| Soroswap | Minimum output and deadline | Ordinary swaps already protected; a swap-only demo is insufficient |

The source observation about Sanctifier applies only to the inspected main-branch file, not all versions, contracts or deployments. No exhaustive ecosystem-wide absence claim is made.

## Users and commercial case

Primary buyer: wallet or aggregator engineering/security lead. Secondary buyers: treasury platform and programmable wallet teams. End users benefit from independently enforced bounds; integrators benefit from reusable assertion primitives, fewer bespoke safety checks and verifiable execution semantics. Phantom's Lighthouse integration and MetaMask's Blockaid integration demonstrate demand for wallet security, not willingness to pay for this specific product.

Initial distribution: open-source Rust contract and TypeScript SDK, with an integration example and reproducible adversarial benchmark. Possible revenue: paid integration, audited adapter maintenance and enterprise policy administration. A wallet may instead build this internally; no pricing or TAM is validated. Interview at least five wallet/aggregator teams; seek one integration pilot. Ask whether they already enforce equivalent bounds, what incidents they face, what integration cost is tolerable, and who owns the budget. Kill the commercial hypothesis if users see no advantage over existing slippage and authorization controls.

## Scope and architecture

```mermaid
flowchart TD
 U[User / trusted signing UI] --> S[SDK: construct guarded invocation]
 S --> R[RPC simulation and authorization recording]
 R --> U
 U --> T[Signed transaction or explicit auth entry]
 T --> G[AfterGuard executor]
 G --> B[Snapshot trusted token balances]
 B --> A[Invoke supported target adapter]
 A --> P[Read balances and supported allowances again]
 P --> Q{All signed assertions satisfied?}
 Q -->|Yes| C[Commit state and success receipt]
 Q -->|No| X[Abort invocation and roll back state]
```

### Authorization design

**MVP: stateless wrapper, user retains funds.** The wrapper calls `user.require_auth()` with the full guarded invocation arguments (or an explicit complete argument commitment). This binds the target, function, encoded arguments, assertions, deadline and user to the signed authorization. The target and token contracts retain their own `require_auth` checks. Simulate the complete call tree, inspect all authorization entries and sign the correct tree, not a standalone target transaction. A relayer may pay fees separately. Direct calls from a contract and deeper contract-as-invoker authorization are different; `authorize_as_current_contract` cannot impersonate the user. It is only for calls on behalf of the executing contract itself.

Use normal host replay protection and an expiry ledger; if an application-specific nonce is introduced, consume it only within successful execution. The UI must independently display assertions and target identity; a compromised signing UI could trick the user into approving weak bounds. Do not accept arbitrary pre-signed target-only credentials as proof of guarded intent. A user can bypass the wrapper through ordinary wallet transactions, so protection applies only to explicitly guarded paths.

Fallback: user-controlled smart account with a deliberately restricted guarded execution path. This adds migration, authorization context and custody complexity; defer unless necessary. Never claim support for arbitrary existing XDR transactions or classic multi-operation transactions.

### Proposed contract interface (pseudocode)

```rust
struct BalanceBound {
    token: Address,
    subject: Address,
    min_delta: i128,
    max_delta: i128,
}
struct GuardedCall {
    user: Address,
    target: Address,
    function: Symbol,
    args: Vec<Val>,
    bounds: Vec<BalanceBound>,
    expires_ledger: u32,
}
fn execute(env: Env, call: GuardedCall) -> Val {
    // Reject unsupported target/function/token, expired or malformed bounds.
    // Authenticate user against all call fields.
    // Read balances from trusted Stellar Asset Contracts.
    // Invoke supported target and propagate failure.
    // Read balances again; checked subtraction and signed interval checks.
    // Panic / return contract error on any failure; do not swallow errors.
    // Emit success receipt only after all checks pass.
}
```

Use bounded arrays, canonical identifiers, checked i128 arithmetic and explicit signed deltas. In v1, reject duplicate balance bounds, unknown tokens, unsupported targets and empty assertion lists. Read state again after the target returns; never trust its return value as proof of payment. Restrict adapters to known interfaces and reviewed deployments; do not assume a WASM hash remains unchanged if the target is upgradeable. All security-critical checks must execute inside the same top-level transaction. Never rely on a separate post-transaction RPC call for enforcement.

For subject `a` and token `t`, compute `delta = balance_after(a,t) - balance_before(a,t)`. Require `min_delta <= delta <= max_delta` for every signed condition. For a 100 USDC maximum spend use min_delta=-100 units; for 95 EURC minimum receipt use min_delta=95 units. Convert using verified token decimals. Fees are separate from these bounds unless explicitly modeled. Balance bounds constrain net effects, not gross transfers, hidden allowances, liabilities or arbitrary storage.

### Adapters

1. Soroswap router: prove compatible nested authorization for an actual router invocation; its existing min-out is the baseline, not the novelty.
2. Lending/vault withdrawal: independently assert the increase in a trusted payout token and, where supported, position/share change. Select a real protocol interface only after a feasibility spike; use a clearly labelled fixture otherwise.
3. Controlled test fixture: deterministic state-dependent payout and unexpected third-token transfer, requiring user authorization. Use to demonstrate atomic rollback; never present it as an actual deployed protocol vulnerability.

## Threat model and limitations

| Threat | Defense / limitation |
|---|---|
| Changed target state after preview | Execution-time assertions, if explicitly signed |
| Altered target, args or bounds | Full root authorization; wallet independently renders terms |
| Unchecked asset loss | Not protected; user must select relevant assets |
| Persistent allowance or debt changes | Balance-only MVP cannot detect; reject unsupported adapters, add explicit allowance/position checks later |
| Malicious token lies about balance | Accept reviewed SACs only for core guarantees |
| Target attempts extra auth | Inspect and restrict actual authorization tree; host enforces required auth |
| Reentrancy / callback | Avoid callbacks into executing wrapper; verify host constraints and fail closed |
| Resource exhaustion / insufficient footprint | Simulation and bounded lists; failure is safe but availability is not guaranteed |
| Replay or stale intent | Host nonce/sequence mechanisms and ledger deadline |
| Wrapper bypass | Not protected outside guarded invocation |
| Dishonest UI | Trusted display of exact signed constraints; cannot protect a user who signs unsafe terms |

A failed guard cannot emit a committed success/failure event as though it succeeded. UI should use transaction result and diagnostic information for failures. A successful receipt is evidence of checked properties only, not a comprehensive security audit. No universal wallet-drainer protection claim.

## Feasibility gate (first 1–2 days)

- Deploy trusted test assets and a fixture; execute a successful guarded transaction with real auth.
- Change fixture state after simulation; force a guard failure and prove all target/token state changes rolled back, using actual ledger reads.
- Verify altered bounds, target and args fail with the original authorization. Do not use `mock_all_auths` as proof of security.
- Integrate at least one independently maintained protocol without changing its contract; compare actual signed nested auth tree and resource budget.
- If wrapper cannot support a real integration without unsafe custody or excessive permissions, stop or explicitly narrow scope. Do not substitute a dashboard for the core claim.

## MVP and acceptance tests

| Test | Expected result (not yet measured) |
|---|---|
| Valid outcome | Commit |
| Output below bound | Abort; all contract state restored |
| Unexpected monitored asset loss | Abort |
| Modified signed bounds / recipient / args | Reject auth |
| Expired intent | Reject |
| Unknown token / unsupported adapter | Reject |
| Target error | Propagate failure |
| Replay | Reject where applicable |
| Standard min-out baseline | Demonstrate what ordinary protocol already protects |
| Real third-party integration | Successful guarded invocation |

Measure resource fees, CPU/instruction usage where available, ledger footprint, latency, and cost per additional bound. Publish baseline comparison and raw transaction hashes; do not invent savings or performance numbers.

## Hackathon demo

1. Show user-approved independent bounds in a trusted signing view.
2. Execute the same fixture without guard and with guard under a controlled changed-state scenario.
3. Show actual ledger balances and target storage: unguarded succeeds with unwanted outcome, guarded fails and rolls back.
4. Demonstrate an additional monitored-token condition that is not ordinary slippage protection.
5. Execute one genuine protocol integration and show limitations honestly.

## Stack and planned repository

Rust, Soroban SDK, Stellar CLI, Stellar RPC, Stellar Asset Contracts, TypeScript, Stellar JS SDK, React, Vitest, GitHub Actions. No AI, ZK or custom token required.

```text
contracts/afterguard/
contracts/fixtures/
packages/sdk/
packages/adapters/
apps/demo/
tests/integration/
scripts/deploy-testnet.sh
scripts/run-demo.sh
README.md
AGENTS.md
```

## How to run (planned, not available yet)

Install compatible Rust/WASM toolchain, Stellar CLI, Node.js and package manager. Pin SDK and protocol versions and commit lockfiles. Configure `STELLAR_RPC_URL`, `STELLAR_NETWORK_PASSPHRASE`, `GUARD_CONTRACT_ID`, and adapter/token IDs in `.env.example`; use local secret storage and never commit keys. Planned commands: `cargo test`, `stellar contract build`, `npm ci`, `npm run demo`. Scripts and package manifests must be implemented before claiming these commands work. Submission must include contract IDs, successful and failed transaction hashes, and a one-command reproducible demo.

## Schedule

Days 1–2: gate; 3–4: typed assertions and real adapter; 5–6: second integration or labelled fixture, SDK and signing UI; 7–8: adversarial tests and benchmarks; 9–10: dashboard and reproducibility; final days: deploy, review, document. Scope is contingent on the remaining submission window.

## Assessment

Provisional 81/100 (working 25/30, innovation 20/25, market 18/25, engineering 18/20). Source inspection improves confidence in differentiation from one Sanctifier wrapper, but no contract has been compiled or executed. Commercial demand is unvalidated; score is an estimate, not winning odds.

## References

- https://stellar.org/blog/foundation-news/stellars-composable-auth-model
- https://docs.rs/soroban-sdk/latest/soroban_sdk/struct.Env.html
- https://github.com/HyperSafeD/Sanctifier/blob/main/contracts/runtime-guard-wrapper/src/lib.rs
- https://github.com/SoroSentinel/Sorosentinel-guard
- https://github.com/Stellar-Agent-Guard/stellar-agent-guard-contracts
- https://www.lighthouse.voyage/
- https://staging-web.phantom.com/learn/blog/anti-spoofing-security
- https://docs.stacks.co/learn/transactions/post-conditions
- https://github.com/safe-fndn/safe-smart-account/blob/main/contracts/Safe.sol
- https://github.com/safe-fndn/safe-smart-account/blob/main/contracts/base/GuardManager.sol
- https://support.metamask.com/configure/wallet/security-alerts
- https://github.com/soroswap/
