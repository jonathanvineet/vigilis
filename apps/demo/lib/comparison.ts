import {
  Address,
  Asset,
  Contract,
  Keypair,
  nativeToScVal,
  rpc,
  scValToNative,
  Transaction,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import {
  parseAmount,
  Vigilis,
  type Bound,
  type SendResult,
} from "@vigilis/sdk";
import deployments from "../../../deployments/testnet.json";
import {
  buildTargetCall,
  decodeReview,
  prepareGuardedReview,
  type GuardDraft,
  type Scenario,
} from "./guarded-review";
import {
  TESTNET_PASSPHRASE,
  requireTestnetAccount,
  createVarialSigner,
} from "./varial";

export const balanceCodes = ["vUSDC", "vEURC", "vGOLD", "XLM"] as const;
export type BalanceCode = (typeof balanceCodes)[number];
export type Snapshot = {
  ledger: number;
  balances: Record<BalanceCode, bigint>;
};
export type Lane = "unguarded" | "guarded";
export type ComparisonReview = {
  unsignedXdr: string | null;
  missingBounds: Bound[];
  bounds: Bound[];
  quotedOut: bigint | null;
  error?: string;
};
export type ComparisonRun = {
  result: SendResult;
  before: Snapshot;
  after: Snapshot | null;
  quotedOut: bigint | null;
  changedQuote: bigint | null;
  attackHash: string | null;
  snapshotError?: string;
};

export async function snapshotBalances(
  client: Vigilis,
  address: string,
): Promise<Snapshot> {
  const accountId = Keypair.fromPublicKey(address).xdrAccountId();
  const keys = balanceCodes.map((code) =>
    code === "XLM"
      ? xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId }))
      : xdr.LedgerKey.trustline(
          new xdr.LedgerKeyTrustLine({
            accountId,
            asset: new Asset(
              code,
              deployments.tokens[code].issuer,
            ).toTrustLineXDRObject(),
          }),
        ),
  );
  const response = await client.server.getLedgerEntries(...keys);
  const balances = {} as Record<BalanceCode, bigint>;
  for (const [index, code] of balanceCodes.entries()) {
    const entry = response.entries.find(
      (item) => item.key.toXdr("base64") === keys[index].toXdr("base64"),
    );
    if (
      !entry ||
      (entry.val.type !== "account" && entry.val.type !== "trustline")
    )
      throw new Error(`Missing ${code} account balance or trustline.`);
    balances[code] = entry.val.value.balance;
  }
  return { ledger: response.latestLedger, balances };
}

export function balanceDiff(before: Snapshot, after: Snapshot) {
  return Object.fromEntries(
    balanceCodes.map((code) => [
      code,
      after.balances[code] - before.balances[code],
    ]),
  ) as Record<BalanceCode, bigint>;
}

/** Quotes are previews only. Actual outcomes are measured from ledger entries. */
export async function quoteSwap(
  client: Vigilis,
  user: string,
  scenario: Scenario,
  amount: string,
): Promise<bigint | null> {
  if (scenario === "vault") return null;
  const value = nativeToScVal(
    parseAmount(amount, deployments.tokens.vUSDC.decimals),
    { type: "i128" },
  );
  const usdc = new Address(deployments.tokens.vUSDC.sac).toScVal();
  const eurc = new Address(deployments.tokens.vEURC.sac).toScVal();
  const op =
    scenario === "fixture"
      ? new Contract(deployments.fixtures.fixtureAmm).call("quote", usdc, value)
      : new Contract(deployments.integrations.soroswapRouter).call(
          "router_get_amounts_out",
          value,
          xdr.ScVal.scvVec([usdc, eurc]),
        );
  const sim = await client.server.simulateTransaction(
    await client.transaction(user, op),
  );
  if (rpc.Api.isSimulationError(sim) || !sim.result)
    throw new Error("Unable to fetch the current pool quote.");
  const native = scValToNative(sim.result.retval);
  const amountOut = Array.isArray(native) ? native.at(-1) : native;
  if (typeof amountOut !== "bigint") throw new Error("Invalid quote response.");
  return amountOut;
}

export async function prepareComparison(
  client: Vigilis,
  user: string,
  draft: GuardDraft,
  lane: Lane,
): Promise<ComparisonReview> {
  const quotedOut = await quoteSwap(client, user, draft.scenario, draft.amount);
  if (lane === "guarded") {
    try {
      const review = await prepareGuardedReview(client, user, draft);
      return {
        unsignedXdr: review.unsignedXdr,
        missingBounds: review.plan.missingBounds,
        bounds: review.unsignedXdr
          ? decodeReview(review.unsignedXdr, user).bounds
          : [],
        quotedOut,
      };
    } catch (error) {
      return {
        unsignedXdr: null,
        missingBounds: [],
        bounds: [],
        quotedOut,
        error:
          error instanceof Error ? error.message : "Guarded simulation failed.",
      };
    }
  }
  try {
    const transaction = await client
      .unguarded(buildTargetCall(user, draft))
      .build();
    return {
      unsignedXdr: transaction.toXDR(),
      missingBounds: [],
      bounds: [],
      quotedOut,
    };
  } catch (error) {
    return {
      unsignedXdr: null,
      missingBounds: [],
      bounds: [],
      quotedOut,
      error:
        error instanceof Error ? error.message : "Unguarded simulation failed.",
    };
  }
}

export async function signComparison(
  address: string,
  review: ComparisonReview,
) {
  if (!review.unsignedXdr) throw new Error("Review must pass before signing.");
  return createVarialSigner(address)(review.unsignedXdr);
}

/** Submit the exact reviewed and signed envelope, without another simulation. */
export async function runComparison(
  client: Vigilis,
  user: string,
  lane: Lane,
  review: ComparisonReview,
  signedXdr: string,
  changedQuote: bigint | null,
  attackHash: string | null,
): Promise<ComparisonRun> {
  await requireTestnetAccount(user);
  if (!review.unsignedXdr) throw new Error("No reviewed transaction.");
  const transaction = TransactionBuilder.fromXDR(
    review.unsignedXdr,
    TESTNET_PASSPHRASE,
  );
  const signed = TransactionBuilder.fromXDR(signedXdr, TESTNET_PASSPHRASE);
  if (
    !(transaction instanceof Transaction) ||
    !(signed instanceof Transaction) ||
    transaction.source !== user ||
    !signed.hash().every((byte, index) => byte === transaction.hash()[index]) ||
    !signed.signatures.some((entry) =>
      Keypair.fromPublicKey(user).verify(transaction.hash(), entry.signature),
    )
  )
    throw new Error(
      "The signed transaction no longer matches the reviewed transaction.",
    );
  const bounds =
    lane === "guarded" ? decodeReview(review.unsignedXdr, user).bounds : [];
  const before = await snapshotBalances(client, user);
  const result = await client.submit(
    transaction,
    { sign: async () => signedXdr },
    bounds,
  );
  try {
    const after = await snapshotBalances(client, user);
    return {
      result,
      before,
      after,
      quotedOut: review.quotedOut,
      changedQuote,
      attackHash,
    };
  } catch (error) {
    return {
      result,
      before,
      after: null,
      quotedOut: review.quotedOut,
      changedQuote,
      attackHash,
      snapshotError:
        error instanceof Error
          ? error.message
          : "Post-transaction balance read failed.",
    };
  }
}
