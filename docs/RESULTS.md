# Results (measured only)

Everything here must link to a testnet transaction or a committed bench output. Empty means not yet measured.

## Deployment (testnet, 2026-12-18T18:45:06Z)
| Contract | ID |
|---|---|
| VIGILIS guard | [`CBXQFTP47E…`](https://stellar.expert/explorer/testnet/contract/CBXQFTP47EWKFIYVITX5CVAYLQOTR6XX4W6X75YWYTYCR5WXOKO75IC3) `CBXQFTP47EWKFIYVITX5CVAYLQOTR6XX4W6X75YWYTYCR5WXOKO75IC3` |
| fixture_amm (TEST FIXTURE) | [`CCZVHGT3NF…`](https://stellar.expert/explorer/testnet/contract/CCZVHGT3NFEJIEWQ57K6CC633GGH5JZNCFT4W4KFJLNIEGZGIIGWOEIU) `CCZVHGT3NFEJIEWQ57K6CC633GGH5JZNCFT4W4KFJLNIEGZGIIGWOEIU` |
| vUSDC SAC (test asset) | `CAVM423HQ3ZZECGUCZ45SHRNE6KUTODFKGOGSV6EMOFUXIICHLB4BQ43` |
| vEURC SAC (test asset) | `CAGQRT3Y43UUFKOT53OCBA676IY6AACWBMMAHPCWGUD646ICYUUXDA4O` |
| vGOLD SAC (test asset) | `CB34DYG5KOLIX2M4LOMZC4MRUKEXIYMB7SXOOULD4U5JKDIYZQV664L2` |
| skimming_vault (TEST FIXTURE) | [`CAVGGV2O6Q…`](https://stellar.expert/explorer/testnet/contract/CAVGGV2O6QYSBMZQNXXSZ6YLGX6VV7WHBRGHY5HFEMJ76M3MLKMZ4265) `CAVGGV2O6QYSBMZQNXXSZ6YLGX6VV7WHBRGHY5HFEMJ76M3MLKMZ4265` |
| Soroswap router (3rd party, unmodified) | `CCJUD55AG6W5HAI5LRVNKAE5WDP5XGZBUDS5WNTIVDU7O264UZZE7BRD` (from soroswap/core `public/testnet.contracts.json`) |
| Soroswap pair vUSDC/vEURC (our liquidity) | `CBWKL7IHAEZDTEVYF4EDRZYBGGJDA252V6SSPWQCTBUJE3Y6UFHUKRXX`, created via router `add_liquidity` [`54bc5a7ca3f0…`](https://stellar.expert/explorer/testnet/tx/54bc5a7ca3f0206f964c1256b18e88a3efa6697b72f3d4a2e34efe20233fba83) |

## G1 feasibility gate: `pnpm --dir scripts gate` (2026-12-18T18:48Z)

The user is the tx source and the only signer in every row. The signature covers the whole auth tree `guard.execute → fixture_amm.swap → vUSDC.transfer`. The pool is a labelled test fixture. The frontend passed `min_out = 0` to it.

| # | Scenario | Guarded? | Outcome | Tx |
|---|---|---|---|---|
| 1 | Swap 100 vUSDC, bound: receive ≥ 95% of quote | yes | **SUCCESS**: -100 vUSDC, +99.5015938 vEURC | [`d2e4b0e30ae2…`](https://stellar.expert/explorer/testnet/tx/d2e4b0e30ae2abe46acfe7eb7c0531da2b05e1a7025c959d2026a322138f2787) |
| 2 | Same, user tolerates 1%; attacker front-runs 10,000 vUSDC ([`4222846867f4…`](https://stellar.expert/explorer/testnet/tx/4222846867f42dfcba945a620a9bb20dc4d492cc00c099ae900cadf2f6bac28d)) after the user simulated and signed | yes | **FAILED on-chain**: would have received 68.93 < 98.11. User vUSDC/vEURC/vGOLD **unchanged** (fee only). **On-chain events: `error: {contract: 1001}`** (bound index 1) | [`6a38e663f024…`](https://stellar.expert/explorer/testnet/tx/6a38e663f02443da295f874aa54e2885f540972500419f3736a689d73a0f573b) |
| 3 | Same front-run ([`fae6583ba568…`](https://stellar.expert/explorer/testnet/tx/fae6583ba568967ad52298c5af69ec6fb25a9073f36a405dd387d91ef59a349e)), no guard | no | **SUCCESS, bad outcome**: previewed 99.01, received **68.88** vEURC | [`35ef894a78f5…`](https://stellar.expert/explorer/testnet/tx/35ef894a78f53aefc3e324cb74d0de9ea060b1c45ec8dc97ffb26063202ca5c2) |

Raw output: `deployments/gate-results.json`.

## A6 third-token drain: `pnpm --dir scripts vault` (2026-12-18T20:22Z)

`skimming_vault.deposit(user, 100 vUSDC)` (TEST FIXTURE) also pulls 10 vGOLD from the user.

| # | Scenario | Guarded? | Outcome | Tx |
|---|---|---|---|---|
| 1 | Bounds `vUSDC ≥ −100`, `preserve(vGOLD)`: simulation | yes | **Rejected before signing**: `Error(Contract, #1001)` | n/a (simulation) |
| 2 | Same strict tx **forced on-chain** (footprint and auth from a lenient simulation, strict bounds swapped in, re-signed) to show the contract, not just the simulator, enforces it | yes | **FAILED on-chain**, on-chain events `error: {contract: 1001}`, balances unchanged | [`f4a3b52d4f97…`](https://stellar.expert/explorer/testnet/tx/f4a3b52d4f975e83e857ba115a46d86c25527be252e40b2f0d0ace9470abedc2) |
| 3 | Plain deposit, no guard | no | **SUCCESS**: −100 vUSDC **and −10 vGOLD** | [`d8d90a867b40…`](https://stellar.expert/explorer/testnet/tx/d8d90a867b4018acdcedf9a4ab753cfc5954c9e4b8776543e95a2ab7dc9bff4d) |

SDK auto-bounds check: `findAutoBounds` over the recorded simulations (`packages/sdk/test/fixtures/*vault*.json`) returns `vUSDC ≥ −100, vGOLD ≥ −10`, so the hidden vGOLD pull is visible before signing.

Raw output: `deployments/vault-results.json`.

## A7 real protocol: Soroswap router, `pnpm --dir scripts soroswap` (2026-12-18T21:14Z)

Soroswap's deployed router is called **as is**. The guard is the direct caller and the user is the only signer: one signature covers `guard.execute → router.swap_exact_tokens_for_tokens → vUSDC.transfer(user → pair)`. The frontend passes `amount_out_min = 0`.

| # | Scenario | Outcome | Tx |
|---|---|---|---|
| 1 | Guarded swap 50 vUSDC, bound: receive ≥ 95% of `router_get_amounts_out` | **SUCCESS**: −50 vUSDC, +49.6027303 vEURC | [`a76297a39bb1…`](https://stellar.expert/explorer/testnet/tx/a76297a39bb1eb8e14b43225e5c5bdf19f486f3c16d4ea0554c3bedaeb7a1489) |
| 2 | Same, user tolerates 1%; attacker swaps 3,000 vUSDC through Soroswap ([`30c8d5780a47…`](https://stellar.expert/explorer/testnet/tx/30c8d5780a473f53643fd944e20b20de1053350c77ff63204d48f7e354de0716)) after the user signed | **FAILED on-chain**, events `error: {contract: 1001}`, balances unchanged (would have received 29.18 < 48.62) | [`8eaa7f5fe1da…`](https://stellar.expert/explorer/testnet/tx/8eaa7f5fe1da7d99ec4ab7545c8f7ba137f6e05b8cdf91d90f8c6d6424854924) |

Raw output: `deployments/soroswap-results.json`.

## A11a: relayed calls (scripts/relayer.ts)

Run 21 Dec on testnet against the fixture AMM (TEST FIXTURE). The user signs **only their Soroban auth entry** (what Varial's `signAuthEntry` does), using `authorizeEntry` with an address credential. A different account (`vigilis-deployer` as relayer) builds the tx, signs it as the source and pays the fee. Swap: 10 vUSDC.

| # | Scenario | Result | Tx |
|---|---|---|---|
| 1 | Relayed guarded swap | **SUCCESS**: user −10 vUSDC, +9.8420289 vEURC (bound ≥ 9.3499274); **user's XLM unchanged** (the relayer paid the fee) | [`4b9c4995eacd…`](https://stellar.expert/explorer/testnet/tx/4b9c4995eacdbc4a259ee6fc7a9b3bb94a680749273785f91f444495f3030daa) |
| 2 | Relayer loosens the vEURC bound to 0 and reuses the user's signed entry | **FAILED on-chain**, events `error: {auth: invalid_action}`; user balances unchanged | [`741ba29be926…`](https://stellar.expert/explorer/testnet/tx/741ba29be926b211bec829232af7604156a5bdb45343e34a3a9d271743bf686a) |
| 3 | Relayer replays the user's already-used signed entry in a new tx | **FAILED on-chain**, events `error: {auth: existing_value}` (nonce already consumed); user balances unchanged | [`342e15d159cf…`](https://stellar.expert/explorer/testnet/tx/342e15d159cf917f793661f998d9365ef9bc8f468f5cb6fa3739b22f77806b49) |

Failed txs 2 and 3 were sent with the resources from tx 1's simulation, because simulation itself rejects them (`Error(Auth, InvalidAction)` / `Error(Auth, ExistingValue)`). Raw output: `deployments/relayer-results.json`.

## A11b: malicious target (scripts/evil-router.ts)

Run 22 Dec on testnet. `evil_router` (TEST FIXTURE, `CDJ622GAKJXBR655RITD6VVMVIKEK2LPPX4Z5UBS6YWBQR42XO2V6IMH`) has the same call shape as Soroswap's router. Its quote for 10 vUSDC is a fake 9.9 vEURC. It takes the input, sends it to the attacker account, pays nothing and returns fake "amounts out". Bound: receive ≥ 9.405 vEURC (95% of the quote).

| # | Scenario | Guarded | Result | Tx |
|---|---|---|---|---|
| 1 | Swap through evil_router | yes | Simulation rejects it (`Error(Contract, #1001)`). Forced on-chain: **FAILED**, events `error: {contract: 1001}`, balances unchanged | [`3b527bfde8aa…`](https://stellar.expert/explorer/testnet/tx/3b527bfde8aa9c1dd0f569d4a3ef98ce4dd69a366b73b199290cd6960a17b46a) |
| 2 | Same, no guard, router's own `amount_out_min` = 9.405 | no | **SUCCESS, user robbed**: the router returned "9.9 vEURC out" and its own min-out check passed against that lie. Actual: −10 vUSDC, +0 vEURC | [`2b4516958c59…`](https://stellar.expert/explorer/testnet/tx/2b4516958c5902edef781e30181ef9f8d0c4eeaeee2e3f842f9fa60435df2e1f) |

Row 1 was forced on-chain the same way as A6: prepared with a lenient vEURC bound, then the real bound was put back into both the invocation and the user's auth entry before signing. Raw output: `deployments/evil-router-results.json`.

**Testnet fee note (22 Dec).** Since 21 Dec, testnet resource fees for the same calls are much higher. A simulated unguarded fixture swap needs ~52M stroops (~5 XLM) and an unguarded Soroswap swap ~81M, against ~18k and ~22k in the bench above. Inclusion fees and the protocol (v30) are unchanged. The extra is rent: testnet's rent rate rises steeply once total contract storage on the network grows past a target size, so any call that extends a TTL or creates an entry now pays far more. That's why evil_router doesn't extend its own TTL and sends stolen funds to an existing trustline. The guard's own share is unchanged (2 bounds ≈ +6k stroops on top), but the demo should expect each swap to cost several testnet XLM while this lasts. The cost table above is from 21 Dec and is kept as measured.

## A10: deployment frozen for submission (24 Dec)

Decision: **no redeploy**. The contract IDs in `deployments/testnet.json` (guard `CBXQFTP4…`, deployed 18 Dec) are final, so the demo app, docs and the tx links above all stay valid.

- **Kept alive through judging.** `scripts/ttl.ts` collects every Soroban entry the demo flows touch (25 entries: contract instances and code, guard allowlist, pool and vault balances). On 24 Dec the vEURC and vGOLD token instances had only 4.8 days left, so they would have been archived right around the deadline. All 25 were extended to **60 days** (until about ledger 7,444,588, roughly 22 Feb 2027) in one tx: [`9cfae308030f…`](https://stellar.expert/explorer/testnet/tx/9cfae308030f1504860230b69019a4aaca245646ffcdacd2fbd5ae30f19c21ba), resource fee 11.42 XLM. Check with `pnpm --dir scripts ttl`.
- **Every tx link verified.** All 24 tx hashes linked from this file exist on testnet (checked via Horizon). The 6 marked FAILED are on-chain failures and the other 18 succeeded, as written.

## Cost (from scripts/bench.ts)

Measured 21 Dec on testnet, swap of 10 vUSDC, every row a SUCCESS tx signed by the demo user. "Fee charged" is what the network actually took (stroops; 1 XLM = 10,000,000 stroops), read from the tx result. Resource fee, CPU and footprint come from `simulateTransaction` for the same tx. Bounds 1–2 are the real ones (spend vUSDC, receive vEURC). Bounds 3–8 are wide-open ranges on other allowlisted (token, subject) pairs, so the guard reads and checks them without changing the outcome.

| Target | Call | Bounds | Fee charged (Δ vs unguarded) | Resource fee | CPU instr (Δ) | Entries RO / RW | Read / write bytes | Tx size (B) | Tx |
|---|---|---|---|---|---|---|---|---|---|
| Fixture AMM (TEST FIXTURE) | unguarded | 0 | **13,444** | 18,334 | 1,095,023 | 3 / 5 | 248 / 1036 | 1,316 | [`8d365ac4bf89…`](https://stellar.expert/explorer/testnet/tx/8d365ac4bf89bc37d6bf16a0cc077675641e7f9b7160fb44fc9f1235fbe1c108) |
| Fixture AMM (TEST FIXTURE) | guarded | 1 | **16,638** (+3,194) | 21,629 | 1,822,312 (+66%) | 6 / 5 | 248 / 1036 | 2,372 | [`9a9709948d92…`](https://stellar.expert/explorer/testnet/tx/9a9709948d9279b6974c6c4cf016f045ee035deb3bb5d1f55cf020ea52dec52d) |
| Fixture AMM (TEST FIXTURE) | guarded | 2 | **17,915** (+4,471) | 22,913 | 2,084,983 (+90%) | 7 / 5 | 248 / 1036 | 2,900 | [`9cee5e23501a…`](https://stellar.expert/explorer/testnet/tx/9cee5e23501ad2ccdff31e7fbc68f47238769c6c5582512cdce066835408cc49) |
| Fixture AMM (TEST FIXTURE) | guarded | 4 | **22,625** (+9,181) | 27,830 | 2,728,138 (+149%) | 13 / 5 | 516 / 1036 | 4,184 | [`499548dd9b2c…`](https://stellar.expert/explorer/testnet/tx/499548dd9b2c24caf4c9b325e3ad5a8bb7664bd77c22d0488093f2c9e714a4f2) |
| Fixture AMM (TEST FIXTURE) | guarded | 8 | **27,191** (+13,747) | 32,830 | 3,812,559 (+248%) | 15 / 5 | 516 / 1036 | 6,040 | [`4c7dd5b106d5…`](https://stellar.expert/explorer/testnet/tx/4c7dd5b106d5ce743148a9567590403fd6ca43467a6db7b374b3cdd4c7253a15) |
| Soroswap router | unguarded | 0 | **16,602** | 21,805 | 2,522,604 | 5 / 5 | 248 / 1208 | 1,576 | [`8d9f672b2ce5…`](https://stellar.expert/explorer/testnet/tx/8d9f672b2ce558418cbf20cbc7189bbeede0e31962dca76ecd3ef5f64caad2ad) |
| Soroswap router | guarded | 2 | **21,331** (+4,729) | 26,651 | 3,533,743 (+40%) | 9 / 5 | 248 / 1208 | 3,248 | [`8dad9c225b6e…`](https://stellar.expert/explorer/testnet/tx/8dad9c225b6e5fa58e783e06e5d32f43d020469cc973a16ee14e0d78e36fd9aa) |
| Soroswap router | guarded | 8 | **30,610** (+14,008) | 36,648 | 5,273,483 (+109%) | 17 / 5 | 516 / 1208 | 6,388 | [`9f44178eeeec…`](https://stellar.expert/explorer/testnet/tx/9f44178eeeec9e94083e3f412cf4d3d012f8fe745fd395f2daf3940b767190af) |

**What it means**
- A realistic guarded swap (2 bounds) costs about **+4,500 to +4,700 stroops (~0.00047 XLM)** more than the same swap unguarded: about +33% on the fixture AMM and +28% on Soroswap.
- Each extra bound adds roughly 1,500 stroops and 260k–320k CPU instructions. 8 bounds (the maximum) are still far below network limits.
- The guard never adds read-write entries: it only reads balances. Bounds on classic balances the call doesn't otherwise touch (here the user's vGOLD trustline and XLM account) add disk-read bytes, which is the step at 4 bounds (248 → 516 B).

**Cold vs warm.** The table is the second of two back-to-back runs (`deployments/bench-results.json`). In the first run (`deployments/bench-results-cold.json`), the first tx to touch each contract entry paid one-off rent to extend its TTL: for example, the unguarded fixture swap was charged 525,765 stroops cold vs 13,444 warm. That rent depends on ledger state, not on VIGILIS, so the cold numbers aren't a fair comparison. Run 1 tx hashes are in that file.

Reproduce: `pnpm --dir scripts bench` (simulation only, spends nothing) or `pnpm --dir scripts bench --submit`.
