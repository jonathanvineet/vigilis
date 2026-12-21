// A9: what VIGILIS costs. Compares the same swap unguarded and guarded with
// 1, 2, 4 and 8 bounds, on the fixture AMM (TEST FIXTURE) and on Soroswap.
//
// Numbers come from testnet simulation (simulateTransaction), which is what
// sets a transaction's resource limits and resource fee. With --submit, each
// case is also sent on-chain and the fee actually charged is recorded with
// its tx hash.
//
// Extra bounds (beyond the 2 real ones) are wide-open ranges on other
// allowlisted (token, subject) pairs, so the guard does the full work of
// reading and checking them without changing the outcome.
//
// Run: pnpm --dir scripts bench            (simulation only, spends nothing)
//      pnpm --dir scripts bench --submit   (also sends each case, ~10 vUSDC per swap)

import { writeFileSync } from "node:fs";
import { Contract, nativeToScVal, rpc, xdr, type Keypair } from "@stellar/stellar-sdk";
import {
  addr, build, dep, explorer, guardedCall, i128, identity, I128_MAX,
  latestLedger, server, UNIT, type Bound,
} from "./lib/chain.js";

const SUBMIT = process.argv.includes("--submit");
const AMM = dep.fixtures.fixtureAmm;
const ROUTER = "CCJUD55AG6W5HAI5LRVNKAE5WDP5XGZBUDS5WNTIVDU7O264UZZE7BRD";
const USDC = dep.tokens.vUSDC.sac;
const EURC = dep.tokens.vEURC.sac;
const SWAP_IN = 10n * UNIT;

const user: Keypair = identity("vigilis-user");
const U = user.publicKey();

const u64 = (n: bigint) => nativeToScVal(n, { type: "u64" });

interface Target {
  name: string;
  contract: string;
  func: string;
  args: () => xdr.ScVal[];
  /** Second subject for padding bounds (the pool or pair). */
  other: string;
}

const targets: Target[] = [
  {
    name: "fixture AMM swap (TEST FIXTURE)",
    contract: AMM,
    func: "swap",
    args: () => [addr(U), addr(USDC), i128(SWAP_IN), i128(0n)],
    other: AMM,
  },
  {
    name: "Soroswap swap_exact_tokens_for_tokens",
    contract: ROUTER,
    func: "swap_exact_tokens_for_tokens",
    args: () => [
      i128(SWAP_IN), i128(0n), xdr.ScVal.scvVec([addr(USDC), addr(EURC)]), addr(U),
      u64(BigInt(Math.floor(Date.now() / 1000) + 600)),
    ],
    other: (dep as unknown as { integrations: { soroswapPairUsdcEurc: string } }).integrations.soroswapPairUsdcEurc,
  },
];

/** n bounds: the 2 real ones first, then wide-open padding on distinct (token, subject) pairs. */
function bounds(n: number, other: string): Bound[] {
  const real: Bound[] = [
    { token: USDC, subject: U, min: -SWAP_IN, max: 0n },
    { token: EURC, subject: U, min: 0n, max: I128_MAX },
  ];
  const pad: Bound[] = [];
  const toks = [dep.tokens.vGOLD.sac, dep.tokens.XLM.sac, USDC, EURC];
  for (const subject of [U, other]) {
    for (const token of toks) {
      if (subject === U && (token === USDC || token === EURC)) continue;
      pad.push({ token, subject, min: -I128_MAX, max: I128_MAX });
    }
  }
  return [...real, ...pad].slice(0, n);
}

interface Row {
  target: string;
  bounds: number; // 0 = unguarded
  resourceFee: number;
  cpuInstructions: number;
  readBytes: number;
  writeBytes: number;
  readOnlyEntries: number;
  readWriteEntries: number;
  txSizeBytes: number;
  submitted?: { hash: string; status: string; feeCharged: number };
}

async function measure(t: Target, n: number): Promise<Row> {
  const op = n === 0
    ? new Contract(t.contract).call(t.func, ...t.args())
    : guardedCall({
        user: U, target: t.contract, func: t.func, args: t.args(),
        bounds: bounds(n, t.other), expiresLedger: (await latestLedger()) + 60,
      });
  const tx = await build(U, op);
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(`${t.name} n=${n}: ${sim.error}`);
  // stellar-sdk 17: XDR values are plain objects (property access, not getters).
  const res = sim.transactionData.build().resources as unknown as {
    instructions: number; diskReadBytes: number; writeBytes: number;
    footprint: { readOnly: unknown[]; readWrite: unknown[] };
  };
  const prepared = rpc.assembleTransaction(tx, sim).build();
  prepared.sign(user);
  const row: Row = {
    target: t.name,
    bounds: n,
    resourceFee: Number(sim.minResourceFee),
    cpuInstructions: res.instructions,
    readBytes: res.diskReadBytes,
    writeBytes: res.writeBytes,
    readOnlyEntries: res.footprint.readOnly.length,
    readWriteEntries: res.footprint.readWrite.length,
    txSizeBytes: Buffer.from(prepared.toXDR(), "base64").length,
  };
  if (SUBMIT) {
    const sent = await server.sendTransaction(prepared);
    if (sent.status === "ERROR") throw new Error(`${t.name} n=${n}: send rejected`);
    let got = await server.getTransaction(sent.hash);
    for (let i = 0; got.status === rpc.Api.GetTransactionStatus.NOT_FOUND && i < 60; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      got = await server.getTransaction(sent.hash);
    }
    if (got.status === rpc.Api.GetTransactionStatus.NOT_FOUND) throw new Error(`timeout ${sent.hash}`);
    row.submitted = { hash: sent.hash, status: got.status, feeCharged: Number((got.resultXdr as unknown as { feeCharged: bigint }).feeCharged) };
  }
  return row;
}

async function main() {
  console.log(`guard ${dep.guard}\nuser  ${U}\nmode  ${SUBMIT ? "simulate + submit" : "simulate only"}\n`);
  const rows: Row[] = [];
  const plan: [Target, number[]][] = [
    [targets[0], [0, 1, 2, 4, 8]],
    [targets[1], [0, 2, 8]],
  ];
  for (const [t, ns] of plan) {
    console.log(t.name);
    for (const n of ns) {
      const r = await measure(t, n);
      rows.push(r);
      console.log(
        `  ${n === 0 ? "unguarded" : `guarded, ${n} bound${n > 1 ? "s" : ""}`}`.padEnd(22),
        `fee ${r.resourceFee}`.padEnd(12), `cpu ${r.cpuInstructions}`.padEnd(16),
        `entries ro ${r.readOnlyEntries} rw ${r.readWriteEntries}`.padEnd(22),
        `read ${r.readBytes}B write ${r.writeBytes}B size ${r.txSizeBytes}B`,
        r.submitted ? `| ${r.submitted.status} charged ${r.submitted.feeCharged} ${explorer(r.submitted.hash)}` : "",
      );
    }
  }
  writeFileSync("../deployments/bench-results.json", JSON.stringify({
    ranAt: new Date().toISOString(), guard: dep.guard, mode: SUBMIT ? "simulate+submit" : "simulate",
    swapIn: SWAP_IN.toString(), units: { resourceFee: "stroops", readBytes: "bytes", writeBytes: "bytes" }, rows,
  }, null, 2));
  console.log("\nwrote deployments/bench-results.json");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
