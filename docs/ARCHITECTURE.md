# Architecture

## Components

```mermaid
flowchart LR
  subgraph Browser
    APP[apps/demo Next.js] --> SDK[@vigilis/sdk]
    APP --> FR[Varial wallet]
  end
  SDK -->|simulate / send| RPC[Stellar RPC testnet]
  RPC --> G[VIGILIS guard contract]
  G -->|balance| SAC[(Allowlisted SACs: USDC*, EURC*, XLM)]
  G -->|invoke_contract| T[Any target: Soroswap router / fixture AMM / skimming vault]
  T -->|transfer from user| SAC
  BOT[scripts/attacker.ts] -->|front-run / mutate state| T
```
\* Test assets we issue on testnet (`vUSDC`, `vEURC`, `vGOLD`) wrapped as SACs.

## Guard contract (`contracts/vigilis`)

### Storage
| Key | Type | Notes |
|---|---|---|
| `Admin` | `Address` | Set in `__constructor`. Only manages the token allowlist. |
| `Token(Address)` | `bool` (persistent) | Allowlisted SAC. Extend TTL on write. |

The guard holds **no user funds** and **no per-call state**.

### Types
```rust
#[contracttype]
pub struct Bound {
    pub token: Address,     // must be allowlisted
    pub subject: Address,   // whose balance; usually == user
    pub min_delta: i128,    // inclusive
    pub max_delta: i128,    // inclusive
}
```

### `execute`
```rust
pub fn execute(
    env: Env,
    user: Address,
    target: Address,
    func: Symbol,
    args: Vec<Val>,
    bounds: Vec<Bound>,
    expires_ledger: u32,
) -> Val
```
The parameters are flat rather than a struct so that `user.require_auth()` covers all of them automatically: the host records every argument of the root invocation in the auth payload.

Algorithm:
1. `user.require_auth()`: binds target, func, args, bounds, expiry.
2. `env.ledger().sequence() > expires_ledger` → `Expired`.
3. Validate bounds: `1 ≤ len ≤ 8`; no duplicate `(token, subject)`; `min ≤ max`; token allowlisted.
4. `before[i] = TokenClient(token).balance(subject)` for each bound.
5. `ret = env.invoke_contract::<Val>(&target, &func, args)`. A failure in the target panics and propagates (we never use `try_invoke_contract`).
6. `after[i]`, `delta = after.checked_sub(before)` (overflow → `Overflow`).
7. If `delta < min || delta > max` → `panic_with_error!(env, Error::from_contract_error(1000 + i))`.
8. Emit event `("vigilis", "ok")` with `(user, target, func, deltas)`. Return `ret`.

### Admin
`allow_token(token)`, `disallow_token(token)`, `is_allowed(token) -> bool`, `admin() -> Address`. Each requires `admin.require_auth()`.

## Authorization flow (the part to get right on day 2)

1. The SDK builds `InvokeHostFunction(guard.execute(...))` with **user as tx source**.
2. It simulates in recording mode. The RPC returns the auth tree:
   ```
   guard.execute(user, target, func, args, bounds, exp)     ← root, user credential
     └─ target.func(...)
          └─ vUSDC.transfer(user, pool, 100)                ← user.require_auth inside token
   ```
   A nested `require_auth` for `user` is satisfied because it sits inside the tree the user authorized.
3. With source-account credentials, the user's **transaction signature** (Varial `signTransaction`) covers the whole tree. If user ≠ source (relayer), the user signs only the auth entry (`signAuthEntry`). Verified 21 Dec (RESULTS A11a): the relayer pays the fee and cannot change the bounds or replay the entry.
4. The SDK also inspects the tree for auto-bounds (see INTERFACES.md §SDK).

**Verified 19 Dec (A3/A7):** nested `require_auth` works with the guard as invoker, for both the fixture AMM and Soroswap's unmodified router (see RESULTS.md). Original question: does Soroswap's router `require_auth` on `to`/caller in a way that works with the guard as the invoker? Does the fixture's pool pull via `transfer(from=user)`? If the router requires that the *direct* caller be the user, the integration fails and we document that honestly, falling back to the fixture AMM.

## Fixtures (`contracts/fixtures`), all clearly labelled as test contracts

| Fixture | Purpose |
|---|---|
| `fixture_amm` | Constant-product pool vUSDC/vEURC. `swap(user, token_in, amount_in, min_out)`. Anyone can call `swap` to move the price (the attacker). |
| `skimming_vault` | `deposit(user, amount)` looks normal but also pulls `vGOLD` from the user, simulating a malicious or compromised target. Shows the third-token bound. |
| `evil_router` (stretch) | Accepts `min_out` but ignores it. Shows why a protocol's own check isn't a guarantee. |

## SDK (`packages/sdk`)
Pure TS, depends only on `@stellar/stellar-sdk`. Builder → simulate → auto-bound → assemble → sign callback → send → poll → decode. See INTERFACES.md.

## Demo app (`apps/demo`)
Next.js (App Router). Screens:
1. **Signing view:** the bounds rendered independently of the dApp ("You will spend at most… receive at least… lose no vGOLD"), plus the auth tree visualized.
2. **Attacker console:** a button that front-runs (big swap on the fixture AMM) or toggles "compromised frontend" (min_out = 0).
3. **Ledger diff:** before/after balances read from the chain, with the tx hash linked to stellar.expert.
4. **Side-by-side:** Unguarded vs Guarded run of the same scenario.

## Deployment
`scripts/deploy-testnet.sh`: build wasm → issue test assets + deploy SACs → deploy guard (constructor admin) → allow tokens → deploy fixtures + seed liquidity → write `deployments/testnet.json`.
