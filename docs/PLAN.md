# Plan: 18 → 29 Dec 2026

Hard deadline **29 Dec 20:00 UTC**. Internal deadline **29 Dec 12:00 UTC**. Days below are calendar days (dates in UTC; IST = UTC+5:30).

## Milestones and gates

| Gate | When | Pass condition | If it fails |
|---|---|---|---|
| **G1 Feasibility** | End of Day 2 (19 Dec) | Guarded call on **testnet** with real user auth: one success tx, one violation tx that reverts, balances proven unchanged | Day 3 both swarm. If still failing by 20 Dec night: narrow to fixture-only targets and say so |
| **G2 Interface freeze** | End of Day 2 | INTERFACES.md v0.1 merged, `deployments/testnet.json` exists | B keeps mocking; A prioritizes deploy script |
| **G3 End-to-end** | End of Day 6 (23 Dec) | Demo app runs Unguarded vs Guarded on testnet via Varial | Cut B8, A9 scope to 1/4/8 bounds only |
| **G4 Feature freeze** | End of Day 8 (25 Dec) | No new features; only bugs, docs, video | – |
| **G5 Submitted** | 29 Dec 12:00 UTC | BUIDL page live with repo, demo, video, hashes | – |

## Day by day

| Day | Date | Dev A (Chain) | Dev B (Product) | Sync output |
|---|---|---|---|---|
| 1 | Thu 18 Dec | A1, start A2 | B1, start B2 | Names filled in TEAM_SPLIT; repo skeleton |
| 2 | Fri 19 Dec | A2 → **A3 gate**, A4 start | B2 vs local node / mocks | **G1, G2** |
| 3 | Sat 20 Dec | A4 done, A5 | B2 done, B3 start, B5 | B can deploy + call from SDK |
| 4 | Sun 21 Dec | A5, A6 | B3, B4, B5 | Auto-bounds catch vGOLD in skimming vault |
| 5 | Mon 22 Dec | A7 Soroswap spike, A8 | B6, B7 start; B10 outreach post | Decision: Soroswap in or out |
| 6 | Tue 23 Dec | A7/A8 finish, A9 start | B7 | **G3** end-to-end |
| 7 | Wed 24 Dec | A9, bug fixes from dry run | B8, polish | **S3 dry run** of DEMO_SCRIPT |
| 8 | Thu 25 Dec | Light day: THREAT_MODEL review, A11 only if all green | B9 hosting | **G4** feature freeze |
| 9 | Fri 26 Dec | RESULTS.md draft, test gaps | Video storyboard, B10 quotes | – |
| 10 | Sat 27 Dec | A10 final redeploy, hashes | B11 record video, BUIDL draft | All links in one place |
| 11 | Sun 28 Dec | Clean-machine reproduction test | Edit video, README polish | S4 proofread |
| 12 | Mon 29 Dec | **Submit by 12:00 UTC**, then only typo fixes | same | **G5** |

## Daily sync (15 min, same time daily)
1. Yesterday's done (task IDs) · 2. Today's IDs · 3. Blockers on the interface · 4. Anything that changes INTERFACES.md?

Log it as a line at the bottom of this file:

## Sync log
- 18 Dec: plan created.
- 18 Dec: A1 done — Rust 1.100.1 + wasm32v1-none, stellar-cli 30.1.0, soroban-sdk 30.1.0 workspace; `cargo test` + `stellar contract build` green; testnet identity `vigilis-deployer` funded.
- 19 Dec: A2 done: guard contract (execute, allowlist, errors, `vigilis/ok` event), 25 unit tests with exact `mock_auths` trees, 0 clippy warnings, wasm 5.5 KB. Next: A3 testnet gate.
- 19 Dec: **G1 PASSED** on testnet (scripts/gate.ts): guarded success, guarded on-chain revert after front-run with balances unchanged, unguarded baseline lost ~30%. G2: deployments/testnet.json written, INTERFACES v0.1 frozen. B can start against testnet now.
- 19 Dec: A6 done: skimming_vault deployed (added via `deploy-testnet.sh --add-vault`, existing IDs unchanged). Guarded preserve(vGOLD) is rejected at simulation and also FAILS when forced on-chain (event `contract: 1001`). Unguarded loses 10 vGOLD. Recorded 3 simulation fixtures for SDK auto-bounds. Gate revert also confirmed on-chain as 1001. Renamed the brand to VIGILIS in prose/UI (code identifiers unchanged). Next: A7 Soroswap spike.
- 19 Dec: A7 done in well under the timebox: Soroswap testnet router (unmodified) works behind the guard. Created a vUSDC/vEURC Soroswap pair with our liquidity. Guarded swap succeeds; front-run through Soroswap reverts on-chain with 1001. IDs added to deployments.integrations. Ahead of plan by ~3 days on the chain side.
- 21 Dec: A8 folded into B's demo `/api/attack` route (fixture move-price/unwind with `ATTACKER_SECRET`), so no separate attacker script. A9 done: `scripts/bench.ts` measured on testnet. A guarded swap with 2 bounds costs ~+4.5k stroops (~0.00047 XLM, +28–33%) vs unguarded; each extra bound adds ~1.5k. No added read-write entries. Cold run showed TTL rent noise, so RESULTS uses the warm run. Next: A10 final redeploy/freeze (Day 10), A11 stretch.
- 21 Dec: A11a done: relayer path (`scripts/relayer.ts`). The user signs only the auth entry and the deployer relays and pays. The swap succeeds with the user's XLM untouched; a relayer loosening the bounds fails on-chain (`auth: invalid_action`) and replay fails (`auth: existing_value`). Next: A11b evil_router fixture.
- 22 Dec: A11b done: `evil_router` fixture (Soroswap-shaped, takes input to attacker, pays nothing, lies in return value). Guarded FAILED on-chain with 1001; unguarded lost 10 vUSDC while the router reported 9.9 vEURC out. A11 complete. Found testnet rent spike (~5–8 XLM per swap, network-wide); noted in RESULTS. Chain side: only A10 (final redeploy/freeze, Day 10) remains.
- 24 Dec: A10 done early. Kept the 18 Dec deployment (no redeploy, so no ID churn for B). Found the vEURC/vGOLD SAC instances 4.8 days from archival; `scripts/ttl.ts` extended all 25 demo entries to 60 days (tx 9cfae308…). Verified all 24 RESULTS tx links on Horizon. Full-deploy JSON now keeps the Soroswap IDs. Chain-side tasks A1–A11 all done.
