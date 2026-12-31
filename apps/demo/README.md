# VIGILIS demo

Run `pnpm dev` from the repository root, then open `http://localhost:3000` in a browser with the [Varial extension](https://varialwallet.com/) installed. Varial was previously called Freighter.

### Routes

| Path | What it is |
|---|---|
| `/` | Front page: a scroll narrative around a 3D scan of Athena (`components/front`, `components/three`). Old links such as `/#compare`, `/#guarded` and `/#faucet` are forwarded on the client to `/demo#…`. |
| `/demo` | The working demo, in five steps: `#connect`, `#faucet`, `#compare`, `#guarded`, `#receipts`. |
| `/faucet` | Redirects to `/demo#faucet`. |
| `/api/faucet`, `/api/attack` | Server routes (unchanged). |

All page copy, numbers and transaction links live in `content/site-content.ts`. The front page uses GSAP ScrollTrigger and Lenis; with `prefers-reduced-motion` it shows static content and a still image of the statue.

Open `http://localhost:3000/demo` for the steps below.

1. Connect Varial and select Stellar Testnet in the wallet.
2. If the account is unfunded, use **Get test XLM** to activate it through Friendbot.
3. Review the account balances and use **Add trustlines** to approve the missing demo asset trustlines in Varial.

The demo reads the active wallet and network and retrieves balances from Stellar Testnet Horizon. Trustline creation uses the exact asset issuers in `deployments/testnet.json`.

### Guarded transaction review

Choose Soroswap, the AMM test fixture or the skimming vault test fixture. Set the maximum spend, minimum receive (for swaps), and optional vGOLD protection, then select **Review transaction**. The review shows the actual assembled transaction's decoded bounds, source-account authorization tree, expiry, transaction hash and simulated deltas. Missing bounds block assembly and signing. Once reviewed, **Sign and submit with Varial** submits that same transaction and displays the ledger result. An unauthenticated read-only preview uses the public testnet demo account and cannot submit a transaction.

`lib/varial.ts` exposes `createVarialSigner(address)`, a signing callback compatible with the SDK's guarded and unguarded calls. It checks the wallet's active account and network, requests an explicit wallet signature, verifies the returned transaction and signature, and rechecks the wallet before returning signed XDR.

```ts
const result = await guarded.send({ sign: createVarialSigner(address) });
```

### Test token faucet

Open `/faucet` (it redirects to `/demo#faucet`), connect Varial on Testnet, activate the account and add the demo trustlines. Claim the preset grant of 1,000 vUSDC and 50 vGOLD once per account.

To enable claims, configure `FAUCET_ISSUER_SECRET` in `apps/demo/.env.local` with the testnet secret matching the vUSDC/vGOLD issuer in `deployments/testnet.json` and restart Next.js. The secret stays on the server. The faucet adds an account-data claim marker on the issuer in the same transaction as both payments, so repeated claims cannot issue duplicate grants. Each marker requires an additional Stellar testnet account reserve from the issuer.

Run `pnpm --filter demo test` for wallet lifecycle, signature verification and trustline preparation tests. These tests mock wallet and Horizon responses and use locally generated test keys.
