# Testing and benchmarks

## Rule zero
**No `mock_all_auths()` in any test whose name or doc claims an auth/security property.** Use `env.mock_auths(&[MockAuth{...}])` with the exact invocation tree, or real signed auth entries in integration tests. `mock_all_auths` is fine for pure arithmetic and fixture setup only, and must be commented as such.

## Contract unit tests (A5): `contracts/vigilis/src/test.rs`

| ID | Scenario | Expected |
|---|---|---|
| T1 | Valid swap, output within bounds | Success, event emitted, deltas correct |
| T2 | Output below `min_delta` | `Error(Contract, #1000+i)`; all balances and reserves unchanged |
| T3 | Spend above max (via skimming vault) | Revert with violated index |
| T4 | Third-token drain (`preserve(vGOLD)`) | Revert |
| T5 | Auth signed for different bounds / args / target / expiry | Auth failure |
| T6 | Expired | `#1` |
| T7 | Empty / >8 / duplicate / min>max | `#2/#3/#4/#5` |
| T8 | Non-allowlisted token | `#6` |
| T9 | Target panics | Propagates the target's error; no guard event |
| T10 | Overflow edge (`i128::MAX` deltas) | `#7`, no wrap |
| T11 | Admin functions without admin auth | Auth failure |
| T12 | Baseline: fixture AMM's own `min_out` stops plain slippage; the same tx with `min_out=0` succeeds badly unguarded and reverts guarded | Demonstrates the "dApp-independent" claim |

## SDK tests (B2–B4): Vitest
- Amount conversion (decimals, negative, max i128, rejects floats).
- Bound → ScVal encoding round-trip against generated bindings.
- Auth-tree parser on **recorded real simulation JSON** from testnet (fixtures checked in).
- Auto-bounds: skimming vault tree → finds vGOLD → `MissingBoundError` until `.preserve("vGOLD")`.
- Error decoder: every code in INTERFACES.md §2.

## Integration (testnet): `tests/integration/`
Script runs T1, T2, T4, T12 against deployed contracts with real Freighter-equivalent keypair signing. It writes hashes to `RESULTS.md`.

## Benchmarks (A9): `scripts/bench.ts`
For each scenario: unguarded call vs guarded with 1, 2, 4, 8 bounds. Record from simulation and the final tx meta:
- resource fee (stroops), CPU instructions, memory bytes, read/write ledger entries, tx size.
Output a markdown table + raw JSON in `bench/`. **No numbers in the README unless they come from this output.**

## Definition of done for submission
- [ ] `cargo test` green in CI
- [ ] `pnpm test` green in CI
- [ ] Integration script run on the final deployment; hashes in RESULTS.md
- [ ] Bench table committed
