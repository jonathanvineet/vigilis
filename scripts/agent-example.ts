import { Keypair, Networks, TransactionBuilder } from "@stellar/stellar-sdk";
import { parseAmount, Vigilis } from "@vigilis/sdk";
import { dep, explorer, fmt } from "./lib/chain.js";

// One testnet fixture swap per invocation. The policy lives with the agent.
const spend = "1";
const minimum = "0.9";

async function main() {
  const args = process.argv.slice(2);
  const submit = args.length === 1 && args[0] === "--submit";
  if (args.length && !submit)
    throw new Error("Usage: agent-example [--submit]");
  if (dep.networkPassphrase !== Networks.TESTNET || dep.network !== "testnet")
    throw new Error("Expected Stellar Testnet deployments.");

  let signer: Keypair | undefined;
  if (submit) {
    const secret = process.env.AGENT_TESTNET_SECRET;
    if (!secret)
      throw new Error(
        "Set AGENT_TESTNET_SECRET to a funded testnet agent key.",
      );
    signer = Keypair.fromSecret(secret);
  }
  const user = signer?.publicKey() ?? dep.demoAccounts.user;
  const input = dep.tokens.vUSDC;
  const client = new Vigilis({ deployments: dep });
  const call = client
    .guard({
      user,
      target: dep.fixtures.fixtureAmm,
      func: "swap",
      args: [
        user,
        input.sac,
        parseAmount(spend, input.decimals),
        parseAmount(minimum, dep.tokens.vEURC.decimals),
      ],
    })
    .spendAtMost("vUSDC", spend)
    .receiveAtLeast("vEURC", minimum)
    .preserve("vGOLD")
    .expiresIn(60);

  console.log(
    "Testnet AMM fixture | spend at most 1 vUSDC | receive at least 0.9 vEURC | preserve vGOLD | expires in 60 ledgers",
  );
  if (!signer) {
    const { plan, transaction } = await call.review();
    if (!transaction)
      throw new Error("Simulation found uncovered token movements.");
    console.log(
      "Preview (vUSDC, vEURC, vGOLD):",
      plan.expectedDeltas.map(fmt).join(", "),
    );
    return;
  }
  const key = signer;
  const result = await call.send({
    sign: async (unsigned) => {
      const tx = TransactionBuilder.fromXDR(unsigned, Networks.TESTNET);
      tx.sign(key);
      return tx.toXDR();
    },
  });
  if (result.hash) console.log(explorer(result.hash));
  if (result.status !== "SUCCESS") throw new Error(result.status);
  console.log(
    "Confirmed changes (vUSDC, vEURC, vGOLD):",
    result.deltas.map(fmt).join(", "),
  );
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
