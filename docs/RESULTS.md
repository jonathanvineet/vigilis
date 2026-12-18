# Results (measured only)

Everything here must link to a testnet transaction or a committed bench output. Empty means not yet measured.

## Deployment (testnet, 2026-12-18T18:45:06Z)
| Contract | ID |
|---|---|
| Vigilis guard | [`CBXQFTP47E…`](https://stellar.expert/explorer/testnet/contract/CBXQFTP47EWKFIYVITX5CVAYLQOTR6XX4W6X75YWYTYCR5WXOKO75IC3) `CBXQFTP47EWKFIYVITX5CVAYLQOTR6XX4W6X75YWYTYCR5WXOKO75IC3` |
| fixture_amm (TEST FIXTURE) | [`CCZVHGT3NF…`](https://stellar.expert/explorer/testnet/contract/CCZVHGT3NFEJIEWQ57K6CC633GGH5JZNCFT4W4KFJLNIEGZGIIGWOEIU) `CCZVHGT3NFEJIEWQ57K6CC633GGH5JZNCFT4W4KFJLNIEGZGIIGWOEIU` |
| vUSDC SAC (test asset) | `CAVM423HQ3ZZECGUCZ45SHRNE6KUTODFKGOGSV6EMOFUXIICHLB4BQ43` |
| vEURC SAC (test asset) | `CAGQRT3Y43UUFKOT53OCBA676IY6AACWBMMAHPCWGUD646ICYUUXDA4O` |
| vGOLD SAC (test asset) | `CB34DYG5KOLIX2M4LOMZC4MRUKEXIYMB7SXOOULD4U5JKDIYZQV664L2` |
| skimming_vault | not yet |
| Soroswap router (3rd party) | not yet (A7) |

## G1 feasibility gate: `pnpm --dir scripts gate` (2026-12-18T18:48Z)

The user is the tx source and the only signer in every row. The signature covers the whole auth tree `guard.execute → fixture_amm.swap → vUSDC.transfer`. The pool is a labelled test fixture. The frontend passed `min_out = 0` to it.

| # | Scenario | Guarded? | Outcome | Tx |
|---|---|---|---|---|
| 1 | Swap 100 vUSDC, bound: receive ≥ 95% of quote | yes | **SUCCESS**: -100 vUSDC, +99.5015938 vEURC | [`d2e4b0e30ae2…`](https://stellar.expert/explorer/testnet/tx/d2e4b0e30ae2abe46acfe7eb7c0531da2b05e1a7025c959d2026a322138f2787) |
| 2 | Same, user tolerates 1%; attacker front-runs 10,000 vUSDC ([`4222846867f4…`](https://stellar.expert/explorer/testnet/tx/4222846867f42dfcba945a620a9bb20dc4d492cc00c099ae900cadf2f6bac28d)) after the user simulated and signed | yes | **FAILED on-chain**: would have received 68.93 < 98.11. User vUSDC/vEURC/vGOLD **unchanged** (fee only). Re-simulation reports `Error(Contract, #1001)` (bound index 1) | [`6a38e663f024…`](https://stellar.expert/explorer/testnet/tx/6a38e663f02443da295f874aa54e2885f540972500419f3736a689d73a0f573b) |
| 3 | Same front-run ([`fae6583ba568…`](https://stellar.expert/explorer/testnet/tx/fae6583ba568967ad52298c5af69ec6fb25a9073f36a405dd387d91ef59a349e)), no guard | no | **SUCCESS, bad outcome**: previewed 99.01, received **68.88** vEURC | [`35ef894a78f5…`](https://stellar.expert/explorer/testnet/tx/35ef894a78f53aefc3e324cb74d0de9ea060b1c45ec8dc97ffb26063202ca5c2) |

Raw output: `deployments/gate-results.json`.

## Transactions (demo scenarios, to fill)
| Scenario | Guarded? | Outcome | Tx hash |
|---|---|---|---|
| Skimming vault, preserve(vGOLD) | yes | reverted | |
| Skimming vault | no | vGOLD lost | |
| Soroswap swap | yes | | |

## Cost (from scripts/bench.ts)
| Call | Bounds | Resource fee (stroops) | CPU instr | Read/write entries |
|---|---|---|---|---|
| unguarded | 0 | | | |
| guarded | 1 | | | |
| guarded | 4 | | | |
| guarded | 8 | | | |
