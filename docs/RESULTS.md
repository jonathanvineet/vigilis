# Results (measured only)

Everything here must link to a testnet transaction or a committed bench output. Empty means not yet measured.

## Deployment
| Contract | ID | Deployed |
|---|---|---|
| Vigilis guard | | |
| fixture_amm | | |
| skimming_vault | | |
| Soroswap router (3rd party) | | n/a |

## Transactions
| Scenario | Guarded? | Outcome | Tx hash |
|---|---|---|---|
| Swap within bounds | yes | success | |
| Front-run, min_out=0 | no | bad outcome succeeded | |
| Front-run, min_out=0 | yes | reverted, Bound #? | |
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
