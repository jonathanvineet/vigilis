# @vigilis/sdk

Build guarded Soroban invocations using the deployment manifest and a wallet signing callback.

```ts
import { Vigilis } from "@vigilis/sdk";
import deployments from "../../deployments/testnet.json";

const v = new Vigilis({ deployments });
const user = deployments.demoAccounts.user;
const guarded = v.guard({
  user,
  target: deployments.fixtures.fixtureAmm,
  func: "swap",
  args: [user, deployments.tokens.vUSDC.sac, 1_000_000_000n, 0n],
})
  .spendAtMost("vUSDC", "100")
  .receiveAtLeast("vEURC", "95")
  .preserve("vGOLD")
  .expiresIn(60);

const plan = await guarded.simulate();
console.log(plan.autoBounds, plan.missingBounds, plan.expectedDeltas);
// Supply a wallet callback that signs for `user`:
// const result = await guarded.send({ sign: (xdr) => wallet.signTransaction(xdr) });
```

The builder converts decimal strings to integer token units. Native `bigint` arguments are encoded as i128, address strings as addresses, and other native strings as string values. Use explicit `ScVal` arguments for other Soroban types, such as u32 and symbols.

`build()` simulates the actual guard invocation, checks for missing bounds on known token movements in its authorization tree, and returns the assembled unsigned transaction. `send()` performs this check before requesting a signature and returns the final transaction result. The wallet must sign for the transaction source account; the MVP uses source-account authorization.

Simulation without bounds can discover suggested bounds, but building requires at least one explicit bound. Suggestions cover recognized token operations on the tokens in the deployment manifest. See `docs/THREAT_MODEL.md` for coverage limitations.

Run `pnpm --filter @vigilis/sdk test` from the repository root to run the SDK unit tests.
