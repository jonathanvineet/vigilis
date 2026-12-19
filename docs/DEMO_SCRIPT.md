# Demo script

## Live demo (5 min, for judges / async video)

**Setup:** demo app open, Varial on testnet with a funded demo wallet (vUSDC 1,000 · vEURC 0 · vGOLD 50). Attacker console in a second panel.

| t | Show | Say |
|---|---|---|
| 0:00 | Title + one-line problem | "Your wallet shows a preview. The chain can change before you land, and the dApp picks your safety limits, not you." |
| 0:30 | **Scenario 1: compromised frontend.** Toggle "frontend compromised" (dApp sets `min_out=0`). Run **Unguarded** swap of 100 vUSDC while the attacker front-runs | Ledger diff: received 60 vEURC. Tx hash → stellar.expert. "The protocol's own check didn't help because the frontend turned it off." |
| 1:30 | Same scenario, **Guarded**. Signing view shows "spend ≤ 100 vUSDC · receive ≥ 95 vEURC · lose no vGOLD" | Tx fails: "Bound #2 violated: vEURC +60, required ≥ +95". Ledger diff: **no balance changed** except the fee. |
| 2:30 | **Scenario 2: hidden drain.** dApp "deposit" into skimming vault. SDK blocks build: *"This call moves vGOLD from your account. Add a bound."* | "VIGILIS reads the authorization tree and won't let you sign without covering every token that can leave." |
| 3:15 | Add `preserve(vGOLD)` → run → revert. Remove the guard → run → 10 vGOLD gone | Contrast the two runs. |
| 3:45 | **Scenario 3: real protocol.** Guarded Soroswap testnet swap succeeds, then the same swap reverts after a front-run through Soroswap (both verified 19 Dec, see RESULTS.md A7) | "Works with any contract, no adapter, and no change to the target contract." |
| 4:15 | RESULTS.md: hashes, bench table (cost per bound) | "Here's what it costs, measured." |
| 4:40 | SDK snippet (5 lines) + agent example | "Wallets add it in five lines. Bots and AI agents get a hard ceiling on what they can lose." |

## 3-minute video cut
1. Hook (0:00–0:15): split screen, same swap, one loses 40%, one reverts.
2. Problem (0:15–0:40).
3. Scenario 1 guarded vs unguarded (0:40–1:30).
4. Scenario 2 auto-bounds (1:30–2:10).
5. Real protocol + numbers (2:10–2:40).
6. Who it's for + links (2:40–3:00).

Recording: 1080p, OBS, browser zoom 125%, voiceover recorded separately. Show tx hashes on screen for 2+ s each.

## Pre-demo checklist
- [ ] Demo wallet funded; trustlines set; attacker account funded
- [ ] Fixture AMM reserves reset (`scripts/run-demo.sh --reset`)
- [ ] RPC healthy; fallback RPC URL in env
- [ ] Recorded backup video ready in case testnet is down
