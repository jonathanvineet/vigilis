// A7: VIGILIS around a real, independently maintained protocol: the Soroswap
// router on testnet, used exactly as deployed (no changes to its contracts).
//
// Soroswap addresses come from github.com/soroswap/core public/testnet.contracts.json.
// Liquidity is our own test assets (vUSDC/vEURC) in a Soroswap pair that the
// router creates through its factory on first add_liquidity.
//
//   1. Guarded swap_exact_tokens_for_tokens, amount_out_min = 0 (frontend disabled
//      Soroswap's own check), VIGILIS bound: receive >= 95% of quote -> SUCCESS
//   2. Same, user tolerates 1%, attacker front-runs through Soroswap between the
//      user's simulation and inclusion -> FAILED on-chain, balances unchanged
//
// Run: pnpm --dir scripts soroswap

import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { Contract, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import {
  addr, balance, dep, explorer, fmt, guardedCall, i128, identity, I128_MAX,
  latestLedger, prepare, read, send, UNIT, type Bound, type Sent,
} from "./lib/chain.js";

const ROUTER = "CCJUD55AG6W5HAI5LRVNKAE5WDP5XGZBUDS5WNTIVDU7O264UZZE7BRD";
const FACTORY = "CDP3HMUH6SMS3S7NPGNDJLULCOXXEPSHY4JKUKMBNQMATHDHWXRRJTBY";
const USDC = dep.tokens.vUSDC.sac;
const EURC = dep.tokens.vEURC.sac;
const LIQ = 10_000n * UNIT;
const SWAP_IN = 50n * UNIT;
const ATTACK_IN = 3_000n * UNIT;

const deployer = identity("vigilis-deployer");
const user = identity("vigilis-user");
const attacker = identity("vigilis-attacker");
const U = user.publicKey();

const u64 = (n: bigint) => nativeToScVal(n, { type: "u64" });
const deadline = () => u64(BigInt(Math.floor(Date.now() / 1000) + 600));
const path = (a: string, b: string) => xdr.ScVal.scvVec([addr(a), addr(b)]);

const swapArgs = (to: string, amountIn: bigint, from = USDC, toToken = EURC) =>
  [i128(amountIn), i128(0n), path(from, toToken), addr(to), deadline()];

async function quote(amountIn: bigint): Promise<bigint> {
  const out = await read<bigint[]>(ROUTER, "router_get_amounts_out", i128(amountIn), path(USDC, EURC));
  return BigInt(out[out.length - 1]);
}

async function ensurePair(): Promise<string> {
  const exists = await read<boolean>(FACTORY, "pair_exists", addr(USDC), addr(EURC));
  if (!exists) {
    console.log("creating Soroswap pair vUSDC/vEURC with 10,000 / 10,000 (our test assets)");
    const op = new Contract(ROUTER).call(
      "add_liquidity", addr(USDC), addr(EURC), i128(LIQ), i128(LIQ), i128(0n), i128(0n),
      addr(deployer.publicKey()), deadline(),
    );
    const r = await send(await prepare(deployer, op));
    console.log(`   add_liquidity ${r.status} ${explorer(r.hash)}`);
    if (r.status !== "SUCCESS") throw new Error("add_liquidity failed");
  }
  return read<string>(FACTORY, "get_pair", addr(USDC), addr(EURC));
}

function guardedSwap(minEurc: bigint, exp: number) {
  const bounds: Bound[] = [
    { token: USDC, subject: U, min: -SWAP_IN, max: 0n },
    { token: EURC, subject: U, min: minEurc, max: I128_MAX },
  ];
  return guardedCall({
    user: U, target: ROUTER, func: "swap_exact_tokens_for_tokens",
    args: swapArgs(U, SWAP_IN), bounds, expiresLedger: exp,
  });
}

const snap = async () => ({ vUSDC: await balance("vUSDC", U), vEURC: await balance("vEURC", U) });

/** Contract error code from the tx's on-chain events, via the Stellar CLI. */
function onChainError(hash: string): string {
  try {
    const out = execFileSync("stellar", ["tx", "fetch", "events", "--hash", hash, "--network", "testnet", "--output", "json"]).toString();
    return out.match(/"error":\{"contract":(\d+)\}/)?.[1] ?? "none found";
  } catch {
    return "unavailable";
  }
}

async function unwind() {
  const bal = await balance("vEURC", attacker.publicKey());
  if (bal > 0n) await send(await prepare(attacker, new Contract(ROUTER).call("swap_exact_tokens_for_tokens", ...swapArgs(attacker.publicKey(), bal, EURC, USDC))));
}

async function main() {
  const pair = await ensurePair();
  console.log(`router ${ROUTER} (Soroswap, unmodified)\npair   ${pair}\nuser   ${U}\n`);
  const rows: { scenario: string; result: Sent; note: string }[] = [];

  // 1. success
  {
    const q = await quote(SWAP_IN);
    const minEurc = (q * 95n) / 100n;
    const before = await snap();
    const r = await send(await prepare(user, guardedSwap(minEurc, (await latestLedger()) + 60)));
    const after = await snap();
    const got = after.vEURC - before.vEURC;
    console.log(`1. guarded Soroswap swap, quote ${fmt(q)}, bound >= ${fmt(minEurc)} -> ${r.status}, vUSDC ${fmt(after.vUSDC - before.vUSDC)}, vEURC +${fmt(got)} ${explorer(r.hash)}`);
    rows.push({ scenario: "Guarded Soroswap swap within bounds", result: r, note: `-${fmt(SWAP_IN)} vUSDC, +${fmt(got)} vEURC (bound ≥ ${fmt(minEurc)})` });
  }

  // 2. front-run -> revert
  {
    const q = await quote(SWAP_IN);
    const minEurc = (q * 99n) / 100n;
    const before = await snap();
    const tx = await prepare(user, guardedSwap(minEurc, (await latestLedger()) + 60));
    const a = await send(await prepare(attacker, new Contract(ROUTER).call("swap_exact_tokens_for_tokens", ...swapArgs(attacker.publicKey(), ATTACK_IN))));
    const qAfter = await quote(SWAP_IN);
    const r = await send(tx);
    const after = await snap();
    const unchanged = after.vUSDC === before.vUSDC && after.vEURC === before.vEURC;
    const code = r.status === "FAILED" ? onChainError(r.hash) : "-";
    console.log(`2. guarded after Soroswap front-run (${a.status}), quote now ${fmt(qAfter)}, bound >= ${fmt(minEurc)} -> ${r.status}, on-chain error ${code}, unchanged ${unchanged} ${explorer(r.hash)}`);
    rows.push({ scenario: "Guarded Soroswap swap after front-run", result: r, note: `unchanged: ${unchanged}; on-chain error contract ${code}; would get ${fmt(qAfter)} < ${fmt(minEurc)}; attacker tx ${a.hash}` });
    await unwind();
  }

  // persist integration IDs
  const file = "../deployments/testnet.json";
  const d = JSON.parse(readFileSync(file, "utf8"));
  d.integrations = { ...d.integrations, soroswapRouter: ROUTER, soroswapFactory: FACTORY, soroswapPairUsdcEurc: pair };
  writeFileSync(file, JSON.stringify(d, null, 2) + "\n");
  writeFileSync("../deployments/soroswap-results.json", JSON.stringify({ ranAt: new Date().toISOString(), router: ROUTER, pair, rows }, null, 2));

  const pass = rows[0].result.status === "SUCCESS" && rows[1].result.status === "FAILED" && rows[1].note.startsWith("unchanged: true") && rows[1].note.includes("contract 1001");
  console.log(`\nA7 ${pass ? "PASSED" : "FAILED"}`);
  process.exit(pass ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
