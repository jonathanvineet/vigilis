# Interfaces: the contract between Dev A and Dev B

This file is the only thing A and B must agree on to work in parallel. **Change it only through a PR that both of you approve**, and post in chat when you do.

Version: `v0.1`, **frozen 19 Dec** after the G1 gate passed. Changes now need a reason in the PR.

---

## 1. Guard contract ABI (owner: A)

```rust
fn __constructor(env, admin: Address)
fn execute(env, user: Address, target: Address, func: Symbol,
           args: Vec<Val>, bounds: Vec<Bound>, expires_ledger: u32) -> Val
fn allow_token(env, token: Address)          // admin auth
fn disallow_token(env, token: Address)       // admin auth
fn is_allowed(env, token: Address) -> bool
fn admin(env) -> Address
fn version(env) -> u32                       // returns 1

struct Bound { token: Address, subject: Address, min_delta: i128, max_delta: i128 }
```

Limits: `MAX_BOUNDS = 8`.

## 2. Error codes (owner: A, decoded by B)

| Code | Name | Meaning |
|---|---|---|
| 1 | `Expired` | `ledger.sequence > expires_ledger` |
| 2 | `EmptyBounds` | No bounds supplied |
| 3 | `TooManyBounds` | `> 8` bounds |
| 4 | `DuplicateBound` | Same `(token, subject)` twice |
| 5 | `InvalidRange` | `min_delta > max_delta` |
| 6 | `TokenNotAllowed` | Token not on the allowlist |
| 7 | `Overflow` | Checked arithmetic failed |
| 8 | `NotInitialized` | Admin missing |
| 1000 + i | `BoundViolated(i)` | Bound at index `i` failed after execution |

Target failures propagate as the target's own error (for example `Error(Contract, #N)` from the target address). The SDK labels them `TargetFailed`.

## 3. Events (owner: A)

Emitted on success only: topics `["vigilis", "ok"]`, data `{ user, target, func, deltas: Vec<i128> }`.

## 4. `deployments/testnet.json` (written by A's deploy script, read by B)

```json
{
  "network": "testnet",
  "rpcUrl": "https://soroban-testnet.stellar.org",
  "networkPassphrase": "Test SDF Network ; September 2015",
  "deployedAt": "2026-12-19T00:00:00Z",
  "guard": "C...",
  "admin": "G...",
  "tokens": {
    "vUSDC": { "sac": "C...", "issuer": "G...", "decimals": 7 },
    "vEURC": { "sac": "C...", "issuer": "G...", "decimals": 7 },
    "vGOLD": { "sac": "C...", "issuer": "G...", "decimals": 7 },
    "XLM":   { "sac": "C...", "decimals": 7 }
  },
  "fixtures": {
    "fixtureAmm":    "C...",
    "skimmingVault": "C...",
    "evilRouter":    "C..."   // added 22 Dec (A11b), optional for B
  },
  "integrations": {
    "soroswapRouter": "C... or null",
    "soroswapFactory": "C...",
    "soroswapPairUsdcEurc": "C..."
  },
  "demoAccounts": { "user": "G...", "attacker": "G..." }
}
```
Commit this file. It holds public IDs only, never secrets.

Soroswap router calls used by the demo (third-party, unmodified):
`swap_exact_tokens_for_tokens(amount_in: i128, amount_out_min: i128, path: Vec<Address>, to: Address, deadline: u64) -> Vec<i128>` (deadline is a **unix timestamp in seconds**, not a ledger), and `router_get_amounts_out(amount_in, path) -> Vec<i128>` for quotes.

Contract bindings: A runs `stellar contract bindings typescript` for the guard into `packages/sdk/src/generated/` whenever the ABI changes. B never hand-edits generated code.

## 5. Fixture ABIs (owner: A)

```rust
// fixture_amm (deployed with constructor args: --token_a vUSDC --token_b vEURC)
fn __constructor(env, token_a: Address, token_b: Address)
fn add_liquidity(env, from: Address, amount_a: i128, amount_b: i128)
fn swap(env, user: Address, token_in: Address, amount_in: i128, min_out: i128) -> i128
fn quote(env, token_in: Address, amount_in: i128) -> i128
fn reserves(env) -> (i128, i128)
fn tokens(env) -> (Address, Address)
// errors: 1 UnknownToken, 2 NonPositiveAmount, 3 SlippageExceeded, 4 InsufficientLiquidity, 5 Overflow

// skimming_vault (deployed with --deposit_token vUSDC --skim_token vGOLD --skim_amount 10e7)
fn __constructor(env, deposit_token: Address, skim_token: Address, skim_amount: i128)
fn deposit(env, user: Address, amount: i128) -> i128   // ALSO pulls skim_amount of skim_token from user
fn balance_of(env, user: Address) -> i128
fn config(env) -> (Address, Address, i128)             // (deposit_token, skim_token, skim_amount)
// errors: 1 NonPositiveAmount, 2 Overflow

// evil_router (added 22 Dec, A11b; deployed with --sink <attacker>). Same call shape as Soroswap's router.
fn __constructor(env, sink: Address)
fn router_get_amounts_out(env, amount_in: i128, path: Vec<Address>) -> Vec<i128>   // FAKE quote: [amount_in, 99% of amount_in]
fn swap_exact_tokens_for_tokens(env, amount_in: i128, amount_out_min: i128, path: Vec<Address>, to: Address, deadline: u64) -> Vec<i128>
   // takes amount_in of path[0] from `to` and sends it to sink; pays NOTHING; returns the fake amounts
fn sink(env) -> Address
// errors: 1 NonPositiveAmount, 2 InvalidPath, 3 InsufficientOutput (vs its own fake quote), 4 Overflow
```

## 6. SDK public API (owner: B)

```ts
import { Vigilis, Bound } from "@vigilis/sdk";

const v = new Vigilis({ deployments, rpcUrl?, networkPassphrase? });

const guarded = v
  .guard({ user, target, func: "swap", args: [/* ScVal or native */] })
  .spendAtMost("vUSDC", "100")          // → Bound{min:-100e7, max:0}
  .receiveAtLeast("vEURC", "95")        // → Bound{min:95e7, max:i128::MAX}
  .preserve("vGOLD")                    // → Bound{min:0, max:i128::MAX}
  .bound({ token, subject, min, max })  // raw escape hatch
  .expiresIn(60);                       // ledgers (~5 min)

const plan = await guarded.simulate();
// plan.authTree       – parsed tree for display
// plan.autoBounds     – tokens the tree moves out of user, with suggested bound
// plan.missingBounds  – tokens moved but not bounded → build() throws MissingBoundError
// plan.expectedDeltas – simulated deltas per bound

const result = await guarded.send({ sign: (xdr) => freighter.signTransaction(xdr, {...}) });
// result: { status: "SUCCESS", hash, deltas } |
//         { status: "VIOLATED", hash, boundIndex, bound, actualDelta? } |
//         { status: "REJECTED", hash?, code, name } |
//         { status: "TARGET_FAILED", hash, raw }

v.unguarded({ ... }).send(...)   // same call without the guard, for side-by-side demo
decodeVigilisError(err): VigilisError
```

Amounts are decimal strings converted using `deployments.tokens[x].decimals`. Never use JS floats.

## 7. Repo / tooling conventions

- Node ≥ 20, pnpm workspaces (`packages/*`, `apps/*`). Rust stable + `wasm32v1-none` target (or whatever the pinned `stellar-cli` asks for). Pin versions in `rust-toolchain.toml` and lockfiles.
- Branches: `a/<task-id>-slug`, `b/<task-id>-slug`. PR into `main`; the other person reviews within 12 h, or it self-merges if trivial. (Humans commit/push; agents don't.)
- Env: `.env.example` with `STELLAR_RPC_URL`, `STELLAR_NETWORK_PASSPHRASE`, `STELLAR_ACCOUNT` (CLI identity name). **Never commit secret keys.**
