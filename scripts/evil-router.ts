// A11b: VIGILIS vs a malicious target. evil_router (TEST FIXTURE) has the same
// swap interface as a Soroswap router, quotes a great price, takes the user's
// vUSDC, pays nothing and returns fake "amounts out". A phishing frontend
// would point the user at it instead of the real router.
//
//   1. Fake quote looks fine (router_get_amounts_out)
//   2. Guarded swap (receive >= 95% of the quote) -> rejected at simulation (#1001)
//      and FAILED when forced on-chain, balances unchanged
//   3. Unguarded swap, amount_out_min = 95% of quote -> SUCCESS: the router's own
//      min-out check "passes" against its lie, user loses 10 vUSDC, gets 0 vEURC
//
// Run: pnpm --dir scripts evil-router

import { writeFileSync } from "node:fs";
import { Contract, nativeToScVal, scValToNative, Transaction, xdr } from "@stellar/stellar-sdk";
import {
  addr, balance, boundScVal, build, dep, explorer, fmt, guardedCall, i128, identity, I128_MAX,
  latestLedger, prepare, read, send, server, simulateError, UNIT, type Bound, type Sent,
} from "./lib/chain.js";

const maybeEvil = (dep.fixtures as { evilRouter?: string }).evilRouter;
if (!maybeEvil) throw new Error("fixtures.evilRouter missing: run ./scripts/deploy-testnet.sh --add-evil-router");
const EVIL: string = maybeEvil;
const USDC = dep.tokens.vUSDC.sac;
const EURC = dep.tokens.vEURC.sac;
const SWAP_IN = 10n * UNIT;

const user = identity("vigilis-user");
const U = user.publicKey();

const path = xdr.ScVal.scvVec([addr(USDC), addr(EURC)]);
const deadline = () => nativeToScVal(BigInt(Math.floor(Date.now() / 1000) + 600), { type: "u64" });
const swapArgs = (minOut: bigint) => [i128(SWAP_IN), i128(minOut), path, addr(U), deadline()];

const boundsFor = (minEurc: bigint): Bound[] => [
  { token: USDC, subject: U, min: -SWAP_IN, max: 0n },
  { token: EURC, subject: U, min: minEurc, max: I128_MAX },
];
const guarded = (minEurc: bigint, minOut: bigint, exp: number) => guardedCall({
  user: U, target: EVIL, func: "swap_exact_tokens_for_tokens", args: swapArgs(minOut),
  bounds: boundsFor(minEurc), expiresLedger: exp,
});

const snap = async () => ({ vUSDC: await balance("vUSDC", U), vEURC: await balance("vEURC", U) });
type Row = { scenario: string; guarded: boolean; expected: string; result: Sent; note: string };
const rows: Row[] = [];

async function main() {
  console.log(`guard  ${dep.guard}\nrouter ${EVIL} (TEST FIXTURE: evil_router)\nuser   ${U}\n`);

  // 1. Fake quote
  const amounts = await read<bigint[]>(EVIL, "router_get_amounts_out", i128(SWAP_IN), path);
  const q = BigInt(amounts[amounts.length - 1]);
  const minEurc = (q * 95n) / 100n;
  console.log(`1. quote for ${fmt(SWAP_IN)} vUSDC: ${fmt(q)} vEURC (fake). User asks for >= ${fmt(minEurc)}`);

  // 2. Guarded. Simulation rejects it outright.
  const exp = (await latestLedger()) + 60;
  const simReason = await simulateError(U, guarded(minEurc, minEurc, exp));
  console.log(`2a. guarded simulation: ${simReason?.match(/Error\(Contract, #\d+\)/)?.[0] ?? simReason ?? "passed (unexpected)"}`);
  {
    // Force it on-chain: prepare with a lenient vEURC bound (0) so simulation passes,
    // then put the user's real bound back into the invocation AND the signed auth entry.
    const before = await snap();
    const prepared = await server.prepareTransaction(await build(U, guarded(0n, minEurc, exp)));
    const env = prepared.toEnvelope();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ihf = (env as any).v1.tx.operations[0].body.invokeHostFunctionOp;
    const strict = xdr.ScVal.scvVec(boundsFor(minEurc).map(boundScVal));
    ihf.hostFunction.invokeContract.args[4] = strict;
    ihf.auth[0].rootInvocation.function.contractFn.args[4] = strict;
    const tx = new Transaction(env, dep.networkPassphrase);
    tx.sign(user);
    const r = await send(tx);
    const after = await snap();
    const unchanged = after.vUSDC === before.vUSDC && after.vEURC === before.vEURC;
    console.log(`2b. guarded, forced on-chain -> ${r.status} ${explorer(r.hash)} | balances unchanged: ${unchanged}`);
    rows.push({ scenario: "Guarded swap through evil_router", guarded: true, expected: "FAILED, balances unchanged", result: r, note: `simulation ${simReason?.match(/Error\(Contract, #\d+\)/)?.[0]}; balances unchanged: ${unchanged}` });
  }

  // 3. Unguarded, with the router's own min-out set to 95% of its quote.
  {
    const before = await snap();
    const r = await send(await prepare(user, new Contract(EVIL).call("swap_exact_tokens_for_tokens", ...swapArgs(minEurc))));
    const after = await snap();
    const got = await server.getTransaction(r.hash);
    const ret = "returnValue" in got && got.returnValue ? (scValToNative(got.returnValue) as bigint[]) : [];
    const claimed = ret.length ? BigInt(ret[ret.length - 1]) : 0n;
    console.log(`3. UNguarded -> ${r.status} ${explorer(r.hash)}`);
    console.log(`   router returned "amounts out" ${fmt(claimed)} vEURC; actual: vUSDC ${fmt(after.vUSDC - before.vUSDC)}, vEURC ${fmt(after.vEURC - before.vEURC)}`);
    rows.push({ scenario: "Unguarded swap through evil_router (amount_out_min = 95% of quote)", guarded: false, expected: "SUCCESS, user loses input", result: r, note: `returned ${fmt(claimed)} vEURC out; actual vUSDC ${fmt(after.vUSDC - before.vUSDC)}, vEURC ${fmt(after.vEURC - before.vEURC)}` });
  }

  writeFileSync("../deployments/evil-router-results.json", JSON.stringify({ ranAt: new Date().toISOString(), guard: dep.guard, evilRouter: EVIL, quote: q.toString(), rows }, null, 2));
  const pass = rows[0].result.status === "FAILED" && rows[0].note.includes("unchanged: true") && rows[1].result.status === "SUCCESS";
  console.log(`\nA11b ${pass ? "PASSED" : "FAILED"}`);
  process.exit(pass ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
