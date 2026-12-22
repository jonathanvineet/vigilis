# Threat model

## What VIGILIS guarantees

For a transaction that calls `Vigilis.execute` and **succeeds**: for every signed bound `i`, the net change in `balance(subject_i)` on allowlisted SAC `token_i`, measured inside that transaction before and after the target call, satisfied `min_i ≤ Δ ≤ max_i`. If it didn't, the transaction failed and all contract state changes rolled back. Network fees and the source account's sequence number are still consumed.

That is the whole claim. Everything else below is a limitation.

## Threats

| # | Threat | Defense | Residual risk |
|---|---|---|---|
| 1 | State changes between preview and inclusion (front-run, sandwich) | Bounds checked at execution time | Tx fails; the user pays the fee and may retry. No price-improvement guarantee |
| 2 | Compromised dApp frontend sets weak protocol params (`min_out=0`) | Bounds come from user or wallet, independent of target args | If the **wallet UI** itself is compromised, nothing helps |
| 3 | Frontend bundles a hidden drain of another token | SDK auto-bounds: every token the auth tree moves from the user must be bounded | Movements not visible in the auth tree (e.g. pre-existing allowance spent by a 3rd party) are only caught if the user bounds that token |
| 4 | Target, func, args, bounds or expiry altered after signing | `user.require_auth()` on root covers all args. Any change invalidates the signature | – |
| 5 | Malicious target lies about what it paid | We never use the target's return value. We re-read SAC balances | Shown on-chain with `evil_router` (TEST FIXTURE): guarded FAILED with 1001, unguarded lost 10 vUSDC while the router reported 9.9 out (RESULTS A11b) |
| 6 | Malicious token lies about balances | Allowlist of reviewed SACs only (`TokenNotAllowed`) | The admin key is a trust point. Future work: SAC verification or a governance-held admin |
| 7 | Target asks for extra authorization | Host only allows what's in the signed tree. The SDK shows the tree | User can still sign a bad tree. The UI must render it clearly |
| 8 | Reentrancy into the guard | Guard is stateless and keeps no per-call storage; reentry is just another independently authorized call | – |
| 9 | Allowance / debt / position changes | **Not covered** (balance-only MVP) | Documented as a limitation and future work |
| 10 | Replay / stale intent | Host nonce + `expires_ledger` | Replay of a signed auth entry FAILED on-chain (`auth: existing_value`), RESULTS A11a |
| 11 | User bypasses the guard (signs a normal tx) | Not protected. Protection only applies on the guarded path | Wallet integration has to make guarding the default |
| 12 | Resource exhaustion | `MAX_BOUNDS=8`, simulation sets footprint | Too large a call fails safely; availability isn't guaranteed |
| 13 | Subject ≠ user (bounds on someone else's balance) | Allowed on purpose (e.g. assert pool reserves) | Nothing extra is authorized for that subject; it's read only |

## Explicit non-claims
- No universal "wallet drainer" protection.
- No claim to guard arbitrary pre-existing XDR or classic multi-op transactions.
- A success event is evidence of the checked properties only, not a security audit of the target.
- Unaudited hackathon code. Testnet only.
