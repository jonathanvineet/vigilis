// A11a: relayed VIGILIS calls. The user signs ONLY their Soroban auth entry
// (what a wallet's signAuthEntry does); a different account (the relayer)
// builds, pays for and submits the transaction. Shows that the bounds are
// bound to the user's signature, not to whoever submits.
//
//   1. Relayed guarded swap: user signs auth entry, relayer pays fee  -> SUCCESS,
//      user's XLM balance unchanged (relayer paid)
//   2. Relayer loosens the bounds after the user signed               -> FAILED on-chain
//   3. Relayer replays the user's signed entry in a new tx            -> FAILED on-chain (nonce used)
//
// Relayer = vigilis-deployer. Target = fixture AMM (TEST FIXTURE).
// Run: pnpm --dir scripts relayer

import { writeFileSync } from "node:fs";
import {
  authorizeEntry, BASE_FEE, Operation, rpc, TransactionBuilder, xdr, type Transaction,
} from "@stellar/stellar-sdk";
import {
  addr, balance, build, dep, explorer, fmt, guardedCall, i128, identity, I128_MAX,
  latestLedger, read, send, server, UNIT, type Bound, type Sent,
} from "./lib/chain.js";

const AMM = dep.fixtures.fixtureAmm;
const USDC = dep.tokens.vUSDC.sac;
const EURC = dep.tokens.vEURC.sac;
const SWAP_IN = 10n * UNIT;

const user = identity("vigilis-user");
const relayer = identity("vigilis-deployer");
const U = user.publicKey();
const R = relayer.publicKey();

function swapOp(minEurc: bigint, exp: number): xdr.Operation {
  const bounds: Bound[] = [
    { token: USDC, subject: U, min: -SWAP_IN, max: 0n },
    { token: EURC, subject: U, min: minEurc, max: I128_MAX },
  ];
  return guardedCall({
    user: U, target: AMM, func: "swap",
    args: [addr(U), addr(USDC), i128(SWAP_IN), i128(0n)], bounds, expiresLedger: exp,
  });
}

/** The host function of a built single-op tx, as an Operation record. */
const hostFn = (tx: Transaction) => (tx.operations[0] as Operation.InvokeHostFunction).func;

/** Relayer-sourced tx carrying a given host function and pre-signed auth. */
async function withAuth(func: xdr.HostFunction, auth: xdr.SorobanAuthorizationEntry[]): Promise<Transaction> {
  const account = await server.getAccount(R);
  return new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: dep.networkPassphrase })
    .addOperation(Operation.invokeHostFunction({ func, auth }))
    .setTimeout(300)
    .build();
}

/** Assemble with resources from an earlier simulation (no re-simulation), sign as relayer. */
function forceAssemble(tx: Transaction, sim: rpc.Api.SimulateTransactionSuccessResponse): Transaction {
  const out = rpc.assembleTransaction(tx, sim).build();
  out.sign(relayer);
  return out;
}

async function quote(amount: bigint) {
  return BigInt(await read<bigint>(AMM, "quote", addr(USDC), i128(amount)));
}

const snap = async () => ({
  vUSDC: await balance("vUSDC", U), vEURC: await balance("vEURC", U), XLM: await balance("XLM", U),
});

type Row = { scenario: string; expected: string; result: Sent | { status: string; hash?: string }; note: string };
const rows: Row[] = [];

async function main() {
  console.log(`guard   ${dep.guard}\namm     ${AMM} (TEST FIXTURE)\nuser    ${U} (signs auth entry only)\nrelayer ${R} (tx source, pays fee)\n`);

  const q = await quote(SWAP_IN);
  const minEurc = (q * 95n) / 100n;
  const exp = (await latestLedger()) + 60;

  // Simulate as the relayer: the user's auth comes back as an unsigned address-credential entry.
  const draft = await build(R, swapOp(minEurc, exp));
  const sim1 = await server.simulateTransaction(draft);
  if (rpc.Api.isSimulationError(sim1)) throw new Error(sim1.error);
  const unsigned = sim1.result!.auth;
  console.log(`simulation returned ${unsigned.length} auth entr${unsigned.length === 1 ? "y" : "ies"} for the user to sign`);

  // The user signs only the auth entry (signAuthEntry equivalent). No tx signature from the user.
  const signed = await Promise.all(unsigned.map((e) => authorizeEntry(e, user, exp, dep.networkPassphrase)));

  // 1. Relayed success. Re-simulate with the signed entry so resources include signature checks.
  let sim2: rpc.Api.SimulateTransactionSuccessResponse;
  {
    const tx = await withAuth(hostFn(draft), signed);
    const s = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(s)) throw new Error(`signed sim: ${s.error}`);
    sim2 = s;
    const before = await snap();
    const r = await send(forceAssemble(tx, sim2));
    const after = await snap();
    const xlmUnchanged = after.XLM === before.XLM;
    console.log(`1. relayed guarded swap -> ${r.status} ${explorer(r.hash)}`);
    console.log(`   user vUSDC ${fmt(after.vUSDC - before.vUSDC)}, vEURC +${fmt(after.vEURC - before.vEURC)} (bound >= ${fmt(minEurc)}), user XLM unchanged: ${xlmUnchanged}`);
    rows.push({ scenario: "Relayed guarded swap (user signs auth entry only)", expected: "SUCCESS, relayer pays fee", result: r, note: `user vEURC +${fmt(after.vEURC - before.vEURC)}, bound ≥ ${fmt(minEurc)}; user XLM unchanged: ${xlmUnchanged}` });
  }

  // 2. Relayer loosens the bound (min vEURC = 0) but reuses the user's signed entry.
  {
    const looseDraft = await build(R, swapOp(0n, exp));
    const tx = await withAuth(hostFn(looseDraft), signed);
    const simErr = await server.simulateTransaction(tx);
    const simReason = rpc.Api.isSimulationError(simErr) ? simErr.error.match(/Error\([A-Za-z]+, [#A-Za-z0-9]+\)/)?.[0] ?? "error" : "simulation passed (unexpected)";
    const before = await snap();
    const r = await send(forceAssemble(tx, sim2));
    const after = await snap();
    const unchanged = after.vUSDC === before.vUSDC && after.vEURC === before.vEURC && after.XLM === before.XLM;
    console.log(`2. relayer loosened bounds -> ${r.status} ${explorer(r.hash)} | simulation: ${simReason} | user balances unchanged: ${unchanged}`);
    rows.push({ scenario: "Relayer loosens bounds after user signed", expected: "FAILED on-chain", result: r, note: `simulation: ${simReason}; user balances unchanged: ${unchanged}` });
  }

  // 3. Replay the already-used signed entry, unchanged, in a fresh tx.
  {
    const tx = await withAuth(hostFn(draft), signed);
    const simErr = await server.simulateTransaction(tx);
    const simReason = rpc.Api.isSimulationError(simErr) ? simErr.error.match(/Error\([A-Za-z]+, [#A-Za-z0-9]+\)/)?.[0] ?? "error" : "simulation passed (unexpected)";
    const before = await snap();
    const r = await send(forceAssemble(tx, sim2));
    const after = await snap();
    const unchanged = after.vUSDC === before.vUSDC && after.vEURC === before.vEURC && after.XLM === before.XLM;
    console.log(`3. replay of signed entry -> ${r.status} ${explorer(r.hash)} | simulation: ${simReason} | user balances unchanged: ${unchanged}`);
    rows.push({ scenario: "Relayer replays the user's signed entry", expected: "FAILED on-chain (nonce already used)", result: r, note: `simulation: ${simReason}; user balances unchanged: ${unchanged}` });
  }

  writeFileSync("../deployments/relayer-results.json", JSON.stringify({ ranAt: new Date().toISOString(), guard: dep.guard, relayer: R, rows }, null, 2));
  const pass = rows[0].result.status === "SUCCESS" && rows[0].note.includes("XLM unchanged: true")
    && rows[1].result.status === "FAILED" && rows[1].note.includes("unchanged: true")
    && rows[2].result.status === "FAILED" && rows[2].note.includes("unchanged: true");
  console.log(`\nA11a ${pass ? "PASSED" : "FAILED"}`);
  process.exit(pass ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
