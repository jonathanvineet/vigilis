import { NextResponse } from "next/server";
import {
  BASE_FEE,
  Contract,
  Keypair,
  nativeToScVal,
  rpc,
  TransactionBuilder,
  Address,
  scValToNative,
} from "@stellar/stellar-sdk";
import deployments from "../../../../../deployments/testnet.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fixedMove = 10_000n * 10_000_000n;
const server = new rpc.Server(deployments.rpcUrl);
let busy = false;
let active: { hash: string; action: string } | null = null;

function status() {
  return {
    available: !process.env.VERCEL && Boolean(process.env.ATTACKER_SECRET),
    scenario: "fixture" as const,
    fixedMoveAmount: "10000 vUSDC",
    active,
  };
}

function unavailable() {
  return NextResponse.json(
    {
      ...status(),
      error: "The fixture operator is not configured on this server.",
    },
    { status: 409 },
  );
}

async function sendFixtureAction(action: "move-price" | "unwind") {
  const secret = process.env.ATTACKER_SECRET;
  if (process.env.VERCEL || !secret) return unavailable();
  const keypair = Keypair.fromSecret(secret);
  if (keypair.publicKey() !== deployments.demoAccounts.attacker)
    throw new Error(
      "The configured fixture operator does not match the deployed test account.",
    );
  const user = keypair.publicKey();
  let amount = fixedMove;
  let token = deployments.tokens.vUSDC.sac;
  if (action === "unwind") {
    const account = await server.getAccount(user);
    const read = await server.simulateTransaction(
      new TransactionBuilder(account, {
        fee: BASE_FEE,
        networkPassphrase: deployments.networkPassphrase,
      })
        .addOperation(
          new Contract(deployments.tokens.vEURC.sac).call(
            "balance",
            new Address(user).toScVal(),
          ),
        )
        .setTimeout(60)
        .build(),
    );
    if (rpc.Api.isSimulationError(read) || !read.result)
      throw new Error("Unable to read the fixture operator balance.");
    amount = BigInt(scValToNative(read.result.retval));
    token = deployments.tokens.vEURC.sac;
    if (amount <= 0n)
      return NextResponse.json({
        ...status(),
        message: "The fixture operator has no vEURC to unwind.",
      });
  }
  const account = await server.getAccount(user);
  const operation = new Contract(deployments.fixtures.fixtureAmm).call(
    "swap",
    new Address(user).toScVal(),
    new Address(token).toScVal(),
    nativeToScVal(amount, { type: "i128" }),
    nativeToScVal(0n, { type: "i128" }),
  );
  const tx = await server.prepareTransaction(
    new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: deployments.networkPassphrase,
    })
      .addOperation(operation)
      .setTimeout(300)
      .build(),
  );
  tx.sign(keypair);
  const submitted = await server.sendTransaction(tx);
  if (submitted.status === "ERROR")
    throw new Error("The fixture transaction was rejected by testnet.");
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const result = await server.getTransaction(submitted.hash);
    if (
      result.status === rpc.Api.GetTransactionStatus.SUCCESS ||
      result.status === rpc.Api.GetTransactionStatus.FAILED
    ) {
      active =
        action === "move-price" &&
        result.status === rpc.Api.GetTransactionStatus.SUCCESS
          ? { hash: submitted.hash, action }
          : null;
      return NextResponse.json({
        ...status(),
        hash: submitted.hash,
        transactionStatus: result.status,
      });
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(
    "The fixture transaction did not settle before the operator timeout.",
  );
}

export async function GET() {
  return NextResponse.json(status());
}

export async function POST(request: Request) {
  if (busy)
    return NextResponse.json(
      { ...status(), error: "Another fixture action is already settling." },
      { status: 409 },
    );
  let action: unknown;
  try {
    action = (await request.json()).action;
  } catch {
    return NextResponse.json(
      { ...status(), error: "Expected a JSON action." },
      { status: 400 },
    );
  }
  if (action !== "move-price" && action !== "unwind")
    return NextResponse.json(
      {
        ...status(),
        error: "Only the fixed fixture price move or its reset are available.",
      },
      { status: 400 },
    );
  busy = true;
  try {
    return await sendFixtureAction(action);
  } catch {
    return NextResponse.json(
      {
        ...status(),
        error: "Fixture action failed; inspect testnet before retrying.",
      },
      { status: 502 },
    );
  } finally {
    busy = false;
  }
}
