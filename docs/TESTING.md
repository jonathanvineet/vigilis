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

### Status (19 Dec, A2): 25 tests passing, `cargo test -p vigilis`

| ID | Test fn(s) | Status |
|---|---|---|
| T1 | `t1_valid_swap_commits`, `exact_delta_bound`, `bound_on_other_subject` | ✅ |
| T2 | `t2_output_below_bound_reverts_and_rolls_back`, `t2b_unguarded_baseline_accepts_bad_outcome` | ✅ |
| T3/T4 | `t4_third_token_drain_reverts` | ✅ |
| T5 | `t5_tampered_{bounds,args,expiry,target}_rejected` (each with untampered control), `nested_transfer_needs_signed_subtree` | ✅ |
| T6 | `t6_expired_rejected`, `t6_expiry_inclusive` | ✅ |
| T7 | `t7_{empty,too_many,duplicate,invalid_range}`, `t7_max_bounds_allowed` | ✅ |
| T8 | `t8_token_not_allowed`, `t8_disallow_token` | ✅ |
| T9 | `t9_target_failure_propagates` | ✅ |
| T10 | n/a: SAC balances are non-negative i128, so `after - before` can't overflow. The checked subtraction stays as a defensive guard for future non-SAC sources | documented |
| T11 | `t11_allow_token_requires_admin`, `t11_disallow_token_requires_admin` | ✅ |
| T12 | `fixture_amm::test::quote_swap_and_slippage` (own min_out rejects) + testnet gate rows 2–3 (min_out=0 unguarded loses, guarded reverts) | ✅ |
| extra | `lying_return_value_is_not_trusted` | ✅ |

Notes:
- The target in unit tests is the inline `FixtureTarget` (test-only, configurable payout rate, deposit that skims a 2nd token, lying return value, failing call).
- Auth failures that escape the top frame show up as `Error(Context, InvalidAction)`. That's why each tamper test also runs the untampered call as a control.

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
