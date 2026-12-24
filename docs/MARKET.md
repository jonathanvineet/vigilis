# Market and positioning

## One-liner for judges
Phantom added runtime assertions on Solana (Lighthouse) and Stacks has protocol post-conditions. **Stellar has no target-agnostic, user-signed outcome guarantee.** VIGILIS is that layer, delivered as a contract plus a five-line SDK for wallets.

## Competitive landscape

| Product | What it does | VIGILIS vs it |
|---|---|---|
| Lighthouse / Phantom (Solana) | Wallet-inserted runtime assertions | Same idea, different chain. Proves the pattern gets adopted |
| Stacks post-conditions | Protocol-native | Stronger integration; shows the value. Soroban has no native equivalent |
| Safe guards (Ethereum) | Account-level pre/post hooks | Requires a smart account. VIGILIS works with plain G-accounts |
| Blockaid / SoroSentinel | Pre-sign simulation + threat detection | Complementary: they *warn*, we *enforce* |
| Sanctifier (Stellar) | Static analysis + runtime guard wrapper | Its wrapper (main branch, inspected) checks fixed fixtures, not user-specified balance bounds on arbitrary calls |
| Stellar Agent Guard | Smart-account spending policies | Limits *inputs* (spend); we bound *observed outcomes*, including received amounts |
| Soroswap min-out | Per-protocol slippage | Chosen by the frontend, swap-only. We're user-chosen and any-contract |

(The claims about each project describe what we inspected, not every version.)

## Buyers / users
1. **Wallet security teams** (Varial, xBull, Lobstr, Hana): default-on guarding for contract calls. They integrate the SDK.
2. **Aggregators / routers:** offer "guaranteed outcome" mode.
3. **Treasury and payroll platforms:** bounded batch operations.
4. **Agent / bot platforms:** hard on-chain loss limits for autonomous signers.

## Business model (hypothesis, not validated)
Open-source contract + SDK. Revenue options: paid integration support, audited deployments, enterprise policy tooling (org-wide default bounds). Risk: wallets build it in-house. Mitigation: be the reference implementation and the audited contract.

## Validation during the hackathon (B10)
- Post a short demo clip + question in the Stellar Dev Discord and on X: *"Would you default-guard contract calls in your wallet? What would stop you?"*
- Goal: 2–3 written responses, quoted with permission below. If there are none, we say so.
- Questions: do you already enforce equivalent bounds? Incidents seen? Acceptable added fee? Who owns the decision?

## Feedback log

**Outreach copy:** We built VIGILIS for Stellar wallets. You can sign a maximum spend, minimum receive and a balance to preserve, then see the outcome on testnet. Try the [demo](https://vigilis-demo.vercel.app/#compare) or watch the [three-minute walkthrough](https://vigilis-demo.vercel.app/vigilis-demo.webm). Which limit would you expose in your wallet, and what would block integration? May we quote your response in our hackathon submission?

Publication and replies are pending. Record the post URL, date, respondent's role and permission before adding a quote.
| Date | Who (role, with permission) | Quote / summary |
|---|---|---|
| | | |
