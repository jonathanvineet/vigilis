# VIGILIS demo

Run `pnpm dev` from the repository root, then open `http://localhost:3000` in a browser with the [Varial extension](https://varialwallet.com/) installed. Varial was previously called Freighter.

1. Connect Varial and select Stellar Testnet in the wallet.
2. If the account is unfunded, use **Get test XLM** to activate it through Friendbot.
3. Review the account balances and use **Add trustlines** to approve the missing demo asset trustlines in Varial.

The demo reads the active wallet and network and retrieves balances from Stellar Testnet Horizon. Trustline creation uses the exact asset issuers in `deployments/testnet.json`.

`lib/varial.ts` exposes `createVarialSigner(address)`, a signing callback compatible with the SDK's guarded and unguarded calls. It checks the wallet's active account and network, requests an explicit wallet signature, verifies the returned transaction and signature, and rechecks the wallet before returning signed XDR.

```ts
const result = await guarded.send({ sign: createVarialSigner(address) });
```

The issuer-funded vUSDC/vGOLD faucet route is a separate remaining task. Testnet XLM activation and demo trustline preparation are available now.

Run `pnpm --filter demo test` for wallet lifecycle, signature verification and trustline preparation tests. These tests mock wallet and Horizon responses and use locally generated test keys.
