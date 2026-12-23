// A10: keep the demo deployment alive through judging.
//
// Collects every Soroban ledger entry the demo flows touch (the union of the
// simulated footprints of: guarded fixture-AMM swap, guarded Soroswap swap,
// guarded vault deposit, evil_router swap), prints how long each one lives,
// and can extend them all with ExtendFootprintTTL.
//
// Run: pnpm --dir scripts ttl                     report only
//      pnpm --dir scripts ttl --days 60           also simulate the cost of extending to 60 days
//      pnpm --dir scripts ttl --days 60 --send    extend for real (deployer pays)

import {
  Contract, nativeToScVal, Operation, rpc, SorobanDataBuilder, TransactionBuilder, xdr,
} from "@stellar/stellar-sdk";
import {
  addr, build, dep, guardedCall, i128, identity, I128_MAX, latestLedger, send, server, UNIT, explorer,
} from "./lib/chain.js";

const LEDGERS_PER_DAY = 17_280;
const daysArg = process.argv.indexOf("--days");
const DAYS = daysArg > 0 ? Number(process.argv[daysArg + 1]) : 0;
const SEND = process.argv.includes("--send");

const U = dep.demoAccounts.user;
const USDC = dep.tokens.vUSDC.sac;
const EURC = dep.tokens.vEURC.sac;
const GOLD = dep.tokens.vGOLD.sac;
const fixtures = dep.fixtures as { fixtureAmm: string; skimmingVault: string; evilRouter?: string };
const ROUTER = (dep as unknown as { integrations: { soroswapRouter: string } }).integrations.soroswapRouter;
const IN = 1n * UNIT;
const path = xdr.ScVal.scvVec([addr(USDC), addr(EURC)]);
const deadline = () => nativeToScVal(BigInt(Math.floor(Date.now() / 1000) + 600), { type: "u64" });
const loose = (token: string) => ({ token, subject: U, min: -I128_MAX, max: I128_MAX });

async function flows(exp: number): Promise<[string, xdr.Operation][]> {
  const g = (target: string, func: string, args: xdr.ScVal[], tokens: string[]) =>
    guardedCall({ user: U, target, func, args, bounds: tokens.map(loose), expiresLedger: exp });
  const out: [string, xdr.Operation][] = [
    ["guarded fixture AMM swap", g(fixtures.fixtureAmm, "swap", [addr(U), addr(USDC), i128(IN), i128(0n)], [USDC, EURC])],
    ["guarded Soroswap swap", g(ROUTER, "swap_exact_tokens_for_tokens", [i128(IN), i128(0n), path, addr(U), deadline()], [USDC, EURC])],
    ["guarded vault deposit", g(fixtures.skimmingVault, "deposit", [addr(U), i128(IN)], [USDC, GOLD])],
  ];
  if (fixtures.evilRouter) {
    out.push(["evil_router swap", new Contract(fixtures.evilRouter).call("swap_exact_tokens_for_tokens", i128(IN), i128(0n), path, addr(U), deadline())]);
  }
  return out;
}

function label(k: xdr.LedgerKey): string {
  // stellar-sdk 17: plain-object XDR; JSON-ish summary for the report.
  const s = JSON.stringify(k, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
  return s.length > 140 ? s.slice(0, 137) + "..." : s;
}

async function main() {
  const now = await latestLedger();
  const keys = new Map<string, xdr.LedgerKey>();
  for (const [name, op] of await flows(now + 60)) {
    const sim = await server.simulateTransaction(await build(U, op));
    if (rpc.Api.isSimulationError(sim)) {
      console.log(`! ${name}: simulation failed (${sim.error.slice(0, 120)})`);
      continue;
    }
    const fp = (sim.transactionData.build().resources as unknown as { footprint: { readOnly: xdr.LedgerKey[]; readWrite: xdr.LedgerKey[] } }).footprint;
    for (const k of [...fp.readOnly, ...fp.readWrite]) {
      const l = label(k);
      if (l.startsWith('{"account"') || l.startsWith('{"trustline"')) continue; // classic entries never expire
      keys.set(label(k), k);
    }
    console.log(`  ${name}: ok`);
  }

  const list = [...keys.values()];
  const res = await server.getLedgerEntries(...list);
  const live = new Map(res.entries.map((e) => [label(e.key), e.liveUntilLedgerSeq ?? 0]));
  console.log(`\nledger now ${now}. ${list.length} Soroban entries:`);
  const rows = list.map((k) => ({ k: label(k), until: live.get(label(k)) ?? 0 }));
  rows.sort((a, b) => a.until - b.until);
  for (const r of rows) {
    const days = ((r.until - now) / LEDGERS_PER_DAY).toFixed(1);
    console.log(`  ${r.until ? `${days.padStart(6)} d` : " MISSING"}  ${r.k}`);
  }
  const min = Math.min(...rows.map((r) => r.until));
  console.log(`\nshortest-lived entry expires in ${((min - now) / LEDGERS_PER_DAY).toFixed(1)} days (ledger ${min})`);

  if (!DAYS) return;
  const deployer = identity("vigilis-deployer");
  const extendTo = DAYS * LEDGERS_PER_DAY;
  const data = new SorobanDataBuilder().setReadOnly(list).build();
  const base = await build(deployer.publicKey(), Operation.extendFootprintTtl({ extendTo }));
  const tx = TransactionBuilder.cloneFrom(base, { sorobanData: data, fee: base.fee }).build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(`extend sim: ${sim.error}`);
  const xlm = Number(sim.minResourceFee) / 1e7;
  console.log(`\nextend all ${list.length} entries to ${DAYS} days: resource fee ${sim.minResourceFee} stroops (${xlm.toFixed(2)} XLM)`);
  if (!SEND) return;
  const prepared = rpc.assembleTransaction(tx, sim).build();
  prepared.sign(deployer);
  const r = await send(prepared);
  console.log(`extend -> ${r.status} ${explorer(r.hash)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
