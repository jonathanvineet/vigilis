// Shared helpers for Dev A scripts (gate, attacker, bench).
// Testnet only. Secrets come from the Stellar CLI keystore and stay in memory.

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  nativeToScVal,
  rpc,
  scValToNative,
  TransactionBuilder,
  xdr,
  type Transaction,
} from "@stellar/stellar-sdk";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export interface Deployments {
  network: string;
  rpcUrl: string;
  networkPassphrase: string;
  guard: string;
  tokens: Record<string, { sac: string; issuer?: string; decimals: number }>;
  fixtures: { fixtureAmm: string; skimmingVault: string | null };
  demoAccounts: { user: string; attacker: string };
}

export const dep: Deployments = JSON.parse(
  readFileSync(join(root, "deployments", "testnet.json"), "utf8"),
);
export const server = new rpc.Server(dep.rpcUrl);
export const UNIT = 10_000_000n;
export const I128_MAX = (1n << 127n) - 1n;

/** Keypair for a Stellar CLI identity (testnet only). Never logged. */
export function identity(name: string): Keypair {
  const secret = execFileSync("stellar", ["keys", "secret", name]).toString().trim();
  return Keypair.fromSecret(secret);
}

export const addr = (a: string) => new Address(a).toScVal();
export const i128 = (n: bigint) => nativeToScVal(n, { type: "i128" });
export const u32 = (n: number) => nativeToScVal(n, { type: "u32" });
export const sym = (s: string) => xdr.ScVal.scvSymbol(s);

export interface Bound {
  token: string;
  subject: string;
  min: bigint;
  max: bigint;
}

/** Bound struct as ScVal map. Keys must be sorted: max_delta, min_delta, subject, token. */
export function boundScVal(b: Bound): xdr.ScVal {
  const e = (k: string, v: xdr.ScVal) => new xdr.ScMapEntry({ key: sym(k), val: v });
  return xdr.ScVal.scvMap([
    e("max_delta", i128(b.max)),
    e("min_delta", i128(b.min)),
    e("subject", addr(b.subject)),
    e("token", addr(b.token)),
  ]);
}

/** Operation: guard.execute(user, target, func, args, bounds, expires_ledger). */
export function guardedCall(p: {
  user: string;
  target: string;
  func: string;
  args: xdr.ScVal[];
  bounds: Bound[];
  expiresLedger: number;
}): xdr.Operation {
  return new Contract(dep.guard).call(
    "execute",
    addr(p.user),
    addr(p.target),
    sym(p.func),
    xdr.ScVal.scvVec(p.args),
    xdr.ScVal.scvVec(p.bounds.map(boundScVal)),
    u32(p.expiresLedger),
  );
}

async function build(source: string, op: xdr.Operation): Promise<Transaction> {
  const account = await server.getAccount(source);
  return new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: dep.networkPassphrase,
  })
    .addOperation(op)
    .setTimeout(300)
    .build();
}

/** Read-only call via simulation. */
export async function read<T = unknown>(contract: string, fn: string, ...args: xdr.ScVal[]): Promise<T> {
  const tx = await build(dep.demoAccounts.user, new Contract(contract).call(fn, ...args));
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(`simulate ${fn}: ${sim.error}`);
  return scValToNative(sim.result!.retval) as T;
}

export async function balance(token: string, who: string): Promise<bigint> {
  return BigInt(await read<bigint>(dep.tokens[token].sac, "balance", addr(who)));
}

/** Simulate, assemble (footprint + auth), and sign. Throws if simulation fails. */
export async function prepare(kp: Keypair, op: xdr.Operation): Promise<Transaction> {
  const tx = await server.prepareTransaction(await build(kp.publicKey(), op));
  tx.sign(kp);
  return tx;
}

/** Simulate only and return the error string, or null if it would succeed. */
export async function simulateError(source: string, op: xdr.Operation): Promise<string | null> {
  const sim = await server.simulateTransaction(await build(source, op));
  return rpc.Api.isSimulationError(sim) ? sim.error : null;
}

export interface Sent {
  hash: string;
  status: "SUCCESS" | "FAILED";
  ledger?: number;
}

/** Submit and wait for the final result. */
export async function send(tx: Transaction): Promise<Sent> {
  const res = await server.sendTransaction(tx);
  if (res.status === "ERROR") {
    throw new Error(`send rejected: ${res.errorResult?.result().switch().name ?? "unknown"}`);
  }
  for (let i = 0; i < 60; i++) {
    const got = await server.getTransaction(res.hash);
    if (got.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      return { hash: res.hash, status: "SUCCESS", ledger: got.ledger };
    }
    if (got.status === rpc.Api.GetTransactionStatus.FAILED) {
      return { hash: res.hash, status: "FAILED", ledger: got.ledger };
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`timeout waiting for ${res.hash}`);
}

export async function latestLedger(): Promise<number> {
  return (await server.getLatestLedger()).sequence;
}

export const fmt = (n: bigint) => {
  const neg = n < 0n;
  const a = neg ? -n : n;
  const s = `${a / UNIT}.${(a % UNIT).toString().padStart(7, "0")}`;
  return (neg ? "-" : "") + s.replace(/\.?0+$/, "");
};

export const explorer = (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`;
