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

## Cost (from scripts/bench.ts)
| Call | Bounds | Resource fee (stroops) | CPU instr | Read/write entries |
|---|---|---|---|---|
| unguarded | 0 | | | |
| guarded | 1 | | | |
| guarded | 4 | | | |
| guarded | 8 | | | |
