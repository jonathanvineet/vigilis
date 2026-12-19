// A6: third-token drain scenarios on testnet with the skimming_vault TEST FIXTURE.
//
// The vault's deposit(user, 100 vUSDC) also pulls 10 vGOLD from the user.
//
//   0. Record raw simulateTransaction responses into packages/sdk/test/fixtures/
//      for the SDK's auto-bounds tests (Dev B).
//   1. Guarded deposit with bounds [vUSDC >= -100, vGOLD >= 0]:
//      simulation already fails with Error(Contract, #1001), so a wallet using
//      the SDK would never sign it.
//   2. The same strict transaction is forced on-chain anyway (footprint and auth
//      taken from a lenient simulation, strict bounds swapped in, re-signed) to
//      prove the contract, not just the simulator, enforces the bound -> FAILED.
//   3. Unguarded deposit -> SUCCESS, user loses 10 vGOLD (baseline).
//
// Run: pnpm --dir scripts vault

import { writeFileSync } from "node:fs";
import { Contract, Transaction, xdr } from "@stellar/stellar-sdk";
import {
  addr, balance, boundScVal, build, dep, explorer, fmt, guardedCall, i128, identity,
  I128_MAX, latestLedger, send, server, simulateError, UNIT, type Bound, type Sent,
} from "./lib/chain.js";

const VAULT = dep.fixtures.skimmingVault;
if (!VAULT) throw new Error("No skimmingVault in deployments/testnet.json; run deploy-testnet.sh --add-vault");
const USDC = dep.tokens.vUSDC.sac;
const GOLD = dep.tokens.vGOLD.sac;
const DEPOSIT = 100n * UNIT;

const user = identity("vigilis-user");
const U = user.publicKey();
const FIXTURES = "../packages/sdk/test/fixtures";

const depositArgs = [addr(U), i128(DEPOSIT)];
const strictBounds: Bound[] = [
  { token: USDC, subject: U, min: -DEPOSIT, max: 0n },
  { token: GOLD, subject: U, min: 0n, max: I128_MAX }, // preserve(vGOLD)
];
const lenientBounds: Bound[] = [
  { token: USDC, subject: U, min: -DEPOSIT, max: 0n },
  { token: GOLD, subject: U, min: -10n * UNIT, max: I128_MAX },
];
const guarded = (bounds: Bound[], exp: number) =>
  guardedCall({ user: U, target: VAULT, func: "deposit", args: depositArgs, bounds, expiresLedger: exp });

/** Raw JSON-RPC simulateTransaction response, same shape as guarded-swap.json. */
async function recordSimulation(name: string, op: xdr.Operation) {
  const tx = await build(U, op);
  const res = await fetch(dep.rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "simulateTransaction", params: { transaction: tx.toXDR() } }),
  });
  const json = await res.json();
  writeFileSync(`${FIXTURES}/${name}.json`, JSON.stringify(json, null, 2) + "\n");
  console.log(`   recorded ${FIXTURES}/${name}.json${json.result?.error ? " (simulation error, as expected)" : ""}`);
}

const snap = async () => ({ vUSDC: await balance("vUSDC", U), vGOLD: await balance("vGOLD", U) });

async function main() {
  console.log(`vault ${VAULT} (TEST FIXTURE)\nuser  ${U}\n`);
  const rows: { scenario: string; guarded: boolean; result: Sent | null; note: string }[] = [];

  // 0. Fixtures for the SDK
  console.log("0. recording simulations");
  const exp = (await latestLedger()) + 500;
  await recordSimulation("unguarded-vault-deposit", new Contract(VAULT).call("deposit", ...depositArgs));
  await recordSimulation("guarded-vault-deposit-usdc-only", guardedCall({
    user: U, target: VAULT, func: "deposit", args: depositArgs, expiresLedger: exp,
    bounds: [{ token: USDC, subject: U, min: -DEPOSIT, max: 0n }],
  }));
  await recordSimulation("guarded-vault-deposit-preserve-gold", guarded(strictBounds, exp));

  // 1. Pre-sign: simulation rejects the strict guarded deposit.
  const simErr = await simulateError(U, guarded(strictBounds, exp));
  const code = simErr?.match(/Error\(Contract, #\d+\)/)?.[0] ?? simErr ?? "no error (unexpected)";
  console.log(`1. guarded + preserve(vGOLD), simulation -> ${code}`);
  rows.push({ scenario: "Guarded deposit, preserve(vGOLD): simulation", guarded: true, result: null, note: code });

  // 2. Force the strict tx on-chain.
  {
    const before = await snap();
    const prepared = await server.prepareTransaction(await build(U, guarded(lenientBounds, exp)));
    // stellar-sdk 17 XDR values are plain objects: swap the bounds arg (index 4)
    // in both the invocation and the source-account auth entry.
    const env = prepared.toEnvelope();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ihf = (env as any).v1.tx.operations[0].body.invokeHostFunctionOp;
    const strict = xdr.ScVal.scvVec(strictBounds.map(boundScVal));
    ihf.hostFunction.invokeContract.args[4] = strict;
    ihf.auth[0].rootInvocation.function.contractFn.args[4] = strict;

    const tx = new Transaction(env, dep.networkPassphrase);
    tx.sign(user);
    const r = await send(tx);
    const after = await snap();
    const unchanged = after.vUSDC === before.vUSDC && after.vGOLD === before.vGOLD;
    console.log(`2. forced on-chain -> ${r.status}, balances unchanged: ${unchanged} ${explorer(r.hash)}`);
    rows.push({ scenario: "Guarded deposit, preserve(vGOLD): forced on-chain", guarded: true, result: r, note: `balances unchanged: ${unchanged}` });
  }

  // 3. Unguarded baseline.
  {
    const before = await snap();
    const prepared = await server.prepareTransaction(await build(U, new Contract(VAULT).call("deposit", ...depositArgs)));
    prepared.sign(user);
    const r = await send(prepared);
    const after = await snap();
    const lost = before.vGOLD - after.vGOLD;
    console.log(`3. unguarded -> ${r.status}, vUSDC ${fmt(after.vUSDC - before.vUSDC)}, vGOLD lost ${fmt(lost)} ${explorer(r.hash)}`);
    rows.push({ scenario: "Unguarded deposit", guarded: false, result: r, note: `vGOLD lost: ${fmt(lost)}` });
  }

  writeFileSync("../deployments/vault-results.json", JSON.stringify({ ranAt: new Date().toISOString(), vault: VAULT, rows }, null, 2));
  const pass = code.includes("#1001") && rows[1].result?.status === "FAILED" && rows[1].note.endsWith("true") && rows[2].result?.status === "SUCCESS";
  console.log(`\nA6 ${pass ? "PASSED" : "FAILED"}`);
  process.exit(pass ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
