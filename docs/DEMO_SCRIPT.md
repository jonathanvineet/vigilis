# Three-minute VIGILIS walkthrough

[Play the captioned demo](https://vigilis-demo.vercel.app/vigilis-demo.webm). The browser frames show the public signing review. Outcome captions use the recorded testnet transactions in [RESULTS.md](RESULTS.md) and [TEAM_SPLIT.md](TEAM_SPLIT.md).

| Time | Show | Demonstration |
|---|---|---|
| 0:00–0:45 | Review and policy | Select the AMM fixture. Set a maximum spend of 100 vUSDC, require at least 95 vEURC and preserve vGOLD. Inspect the decoded bounds. |
| 0:45–1:07 | Wallet receipts | Two consecutive swaps each spent 100 vUSDC. The guarded swap received 98.2064059 vEURC and the direct swap received 97.8186625. Both preserved vGOLD. |
| 1:07–1:30 | Recorded price change | In a separate fixture run the pool would deliver 68.9264337 vEURC against a signed minimum of 98.1147076. The guard reverted and the user's token balances stayed unchanged. Network fees still apply. |
| 1:30–1:52 | Vault fixture | The direct deposit spent 10 vGOLD as well as vUSDC. The recorded guarded deposit reverted when the preserve bound failed. |
| 1:52–2:15 | Soroswap | Show the confirmed 50 vUSDC swap through the unmodified router and its 49.6027303 vEURC output. |
| 2:15–2:37 | Agent | Run `pnpm --dir scripts agent-example`. The recorded signed run spent 1 vUSDC, received 0.9762334 vEURC and preserved vGOLD. |
| 2:37–3:00 | Try it | Open the [public demo](https://vigilis-demo.vercel.app/#compare). A visitor can prepare both reviews before connecting a wallet. |

For a live presentation, prepare both previews in an unsigned browser session. Use a funded Varial testnet wallet for an interactive signature, and use the linked historical receipts to demonstrate violations.
