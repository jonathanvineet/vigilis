# Stellar Hacks: Full Orbit — what it is and how we win it

Sources: DoraHacks page (https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail), LumenLoop listing, DevGrants Daily summary (checked against organizer page 15 Dec 2026). **Re-read the official DoraHacks /rules page in a browser before submitting.** The weights below come from an aggregator.

## Event facts

| Item | Value |
|---|---|
| Organizer | Stellar Development Foundation, hosted on DoraHacks |
| Format | Online, worldwide (sanctioned regions excluded), 18+ |
| Submission window | **14 Dec 16:00 UTC → 29 Dec 2026 20:00 UTC** |
| Our internal deadline | **29 Dec 12:00 UTC** (8 h buffer) |
| Theme / tracks | **None.** Any project that runs on Stellar testnet or mainnet |
| Prize pool | $10,000 in XLM: 1st $3,000 · 2nd $2,000 · 3rd $1,250 · 4th $1,000 · 5th $750 · 6th–10th $400 |
| Payout KYC | Didit ID + selfie, W-9/W-8BEN within 14 days |
| Only counts | Work done during the submission period. Our repo starts 18 Dec, so it's clean |

## Required in the submission

- [ ] Public repo with README
- [ ] Runs on **testnet or mainnet**, with **contract IDs and transaction hashes** listed
- [ ] Run instructions **or** a live link (we provide both: `run-demo.sh` + hosted demo)
- [ ] (Not required but expected) demo video. We'll make a 3-minute one, see DEMO_SCRIPT.md

## Judging criteria → our plan

| Criterion (weight) | What judges likely check | How VIGILIS scores |
|---|---|---|
| **Working product (30)** | Does it actually run on-chain? Can I verify it? | Deployed guard on testnet; a RESULTS.md table of **real tx hashes**: guarded success, guarded revert, unguarded bad outcome. Hosted demo with Varial. One-command local reproduction. |
| **Innovation (25)** | Is this new for Stellar, beyond a copy of an existing idea? | Execution-time postconditions are proven elsewhere (Phantom Lighthouse, Stacks). On Soroban they're new and **target-agnostic**. Two novel twists: **dApp-independent bounds** and **auto-bounds derived from the auth tree**. |
| **Market fit (25)** | Who uses it, and why now? | Buyer: wallet and aggregator security teams. Drop-in SDK (`guard(...).spendAtMost().receiveAtLeast()`). Second angle: **hard outcome limits for AI agents and bots** that trade for users. Evidence: feedback quotes from the Stellar dev community, gathered during the hackathon (MARKET.md). |
| **Code quality (20)** | Tests, structure, docs, CI | Rust unit + adversarial tests with **real auth** (no `mock_all_auths` in security tests), TS SDK tests (Vitest), CI on GitHub Actions, typed error codes, threat model, honest limitations. |

## Things that lose points (avoid)

- A swap-only demo. Soroswap already has `amount_out_min`, so we must show what *it can't* do: a third-token drain, a hostile frontend.
- Claims without hashes. Every number in the README must link to a tx or a bench output.
- A dashboard that stands in for the core claim. The contract enforcing the bounds is the product.
- A late submission. DoraHacks uploads can be slow, so submit early and then edit.

## DoraHacks BUIDL submission text (draft; finalize 28 Dec)

**Name:** VIGILIS
**Tagline:** User-signed outcome guarantees for any Stellar smart-contract call.
**Description:**
> Wallets show a simulated preview, but the chain can change before your transaction lands, and the safety parameters are picked by the dApp, not by you. VIGILIS wraps any Soroban call in bounds that you sign: "spend ≤ 100 USDC, receive ≥ 95 EURC, lose nothing else." It re-reads real token balances after the call inside the same transaction. If any bound is broken, everything reverts. The SDK derives the required bounds from the simulated authorization tree automatically, so a hostile frontend can't hide a second drain.

**Submission links**

- [Hosted demo](https://vigilis-demo.vercel.app/#compare) and [three-minute captioned video](https://vigilis-demo.vercel.app/vigilis-demo.webm)
- [Guarded fixture revert](https://stellar.expert/explorer/testnet/tx/6a38e663f02443da295f874aa54e2885f540972500419f3736a689d73a0f573b) and [unguarded fixture outcome](https://stellar.expert/explorer/testnet/tx/35ef894a78f53aefc3e324cb74d0de9ea060b1c45ec8dc97ffb26063202ca5c2)
- [Guarded Soroswap invocation](https://stellar.expert/explorer/testnet/tx/a76297a39bb1eb8e14b43225e5c5bdf19f486f3c16d4ea0554c3bedaeb7a1489)
- [Repository](https://github.com/jonathanvineet/vigilis), [contract IDs](../deployments/testnet.json) and [results](RESULTS.md). Repository visibility remains private by team choice. Confirm public-repo eligibility and access before filing.
**Tech:** Rust, soroban-sdk, Stellar CLI, Stellar RPC, SACs, TypeScript, @stellar/stellar-sdk, Varial, Next.js
