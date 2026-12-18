// A3 feasibility gate (G1) on Stellar testnet.
//
//   1. Guarded swap within bounds                 -> SUCCESS
//   2. Guarded swap, attacker front-runs between
//      user's simulation and submission           -> FAILED on-chain, balances unchanged
//   3. Same front-run, unguarded, min_out = 0
//      ("compromised frontend")                   -> SUCCESS with a bad outcome (baseline)
//
// In every case the user is the tx source and the only signer, so their
// transaction signature covers the whole auth tree (guard -> amm -> token).
// The pool is a TEST FIXTURE (contracts/fixtures/fixture_amm).
//
// Run: pnpm --dir scripts gate

import { writeFileSync, mkdirSync } from "node:fs";
import { Contract } from "@stellar/stellar-sdk";
import {
  addr, balance, dep, explorer, fmt, guardedCall, i128, identity, I128_MAX,
  latestLedger, prepare, read, send, simulateError, UNIT, type Bound, type Sent,
} from "./lib/chain.js";

const AMM = dep.fixtures.fixtureAmm;
const USDC = dep.tokens.vUSDC.sac;
const EURC = dep.tokens.vEURC.sac;
const SWAP_IN = 100n * UNIT;
const ATTACK_IN = 10_000n * UNIT;

const user = identity("vigilis-user");
const attacker = identity("vigilis-attacker");
const U = user.publicKey();

type Row = { scenario: string; guarded: boolean; expected: string; result: Sent; note: string };
const rows: Row[] = [];

async function snapshot() {
  return {
    vUSDC: await balance("vUSDC", U),
    vEURC: await balance("vEURC", U),
    vGOLD: await balance("vGOLD", U),
  };
}
type Snap = Awaited<ReturnType<typeof snapshot>>;
const diff = (a: Snap, b: Snap) =>
  Object.fromEntries(Object.keys(a).map((k) => [k, fmt(b[k as keyof Snap] - a[k as keyof Snap])]));

const quote = async (amount: bigint) => BigInt(await read<bigint>(AMM, "quote", addr(USDC), i128(amount)));

const swapArgs = (who: string, tokenIn: string, amount: bigint, minOut: bigint) =>
  [addr(who), addr(tokenIn), i128(amount), i128(minOut)];

function guardedSwap(minEurc: bigint, expiresLedger: number) {
  const bounds: Bound[] = [
    { token: USDC, subject: U, min: -SWAP_IN, max: 0n },
    { token: EURC, subject: U, min: minEurc, max: I128_MAX },
  ];
  // min_out = 0: the frontend disabled the pool's own slippage check.
  return guardedCall({ user: U, target: AMM, func: "swap", args: swapArgs(U, USDC, SWAP_IN, 0n), bounds, expiresLedger });
}

async function attack(): Promise<Sent> {
  const op = new Contract(AMM).call("swap", ...swapArgs(attacker.publicKey(), USDC, ATTACK_IN, 0n));
  return send(await prepare(attacker, op));
}

/** Attacker sells its vEURC back so the pool returns close to its old price. */
async function unwind() {
  const bal = await balance("vEURC", attacker.publicKey());
  if (bal <= 0n) return;
  const op = new Contract(AMM).call("swap", ...swapArgs(attacker.publicKey(), EURC, bal, 0n));
  await send(await prepare(attacker, op));
}

async function main() {
  console.log(`guard ${dep.guard}\namm   ${AMM} (TEST FIXTURE)\nuser  ${U}\n`);

  // 1. Guarded success
  {
    const q = await quote(SWAP_IN);
    const minEurc = (q * 95n) / 100n;
    const before = await snapshot();
    const tx = await prepare(user, guardedSwap(minEurc, (await latestLedger()) + 60));
    const r = await send(tx);
    const after = await snapshot();
    console.log(`1. guarded, quote ${fmt(q)} vEURC, bound >= ${fmt(minEurc)} -> ${r.status} ${explorer(r.hash)}`);
    console.log("   delta", diff(before, after));
    rows.push({ scenario: "Swap within bounds", guarded: true, expected: "SUCCESS", result: r, note: `received ${fmt(after.vEURC - before.vEURC)} vEURC, bound ≥ ${fmt(minEurc)}` });
  }

  // 2. Guarded + front-run between simulation and submission
  {
    const q = await quote(SWAP_IN);
    const minEurc = (q * 99n) / 100n; // user tolerates 1%
    const before = await snapshot();
    const op = guardedSwap(minEurc, (await latestLedger()) + 60);
    const tx = await prepare(user, op); // simulation passes here: preview looks fine
    const a = await attack(); // state changes before inclusion
    const qAfter = await quote(SWAP_IN);
    const r = await send(tx);
    const after = await snapshot();
    const reason = await simulateError(U, op);
    console.log(`2. guarded after front-run (${a.hash.slice(0, 8)}…), quote now ${fmt(qAfter)}, bound >= ${fmt(minEurc)} -> ${r.status} ${explorer(r.hash)}`);
    console.log("   delta", diff(before, after), "| re-simulated reason:", reason?.match(/Error\(Contract, #\d+\)/)?.[0] ?? reason);
    const unchanged = after.vUSDC === before.vUSDC && after.vEURC === before.vEURC && after.vGOLD === before.vGOLD;
    rows.push({ scenario: "Front-run, frontend min_out=0", guarded: true, expected: "FAILED, balances unchanged", result: r, note: `balances unchanged: ${unchanged}; would have received ${fmt(qAfter)} < ${fmt(minEurc)}; attacker tx ${a.hash}` });
    await unwind();
  }

  // 3. Unguarded baseline, same attack
  {
    const q = await quote(SWAP_IN);
    const before = await snapshot();
    const op = new Contract(AMM).call("swap", ...swapArgs(U, USDC, SWAP_IN, 0n));
    const tx = await prepare(user, op);
    const a = await attack();
    const r = await send(tx);
    const after = await snapshot();
    const got = after.vEURC - before.vEURC;
    console.log(`3. UNguarded after front-run, preview ${fmt(q)} -> ${r.status}, received ${fmt(got)} ${explorer(r.hash)}`);
    rows.push({ scenario: "Front-run, frontend min_out=0", guarded: false, expected: "SUCCESS with bad outcome", result: r, note: `previewed ${fmt(q)}, received ${fmt(got)} vEURC; attacker tx ${a.hash}` });
    await unwind();
  }

  mkdirSync("../deployments", { recursive: true });
  writeFileSync("../deployments/gate-results.json", JSON.stringify({ ranAt: new Date().toISOString(), guard: dep.guard, rows }, null, 2));

  const pass =
    rows[0].result.status === "SUCCESS" &&
    rows[1].result.status === "FAILED" && rows[1].note.includes("unchanged: true") &&
    rows[2].result.status === "SUCCESS";
  console.log(`\nG1 ${pass ? "PASSED" : "FAILED"}`);
  process.exit(pass ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
