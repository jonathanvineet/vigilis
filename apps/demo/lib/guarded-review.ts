import {
  Address,
  nativeToScVal,
  scValToNative,
  Transaction,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import {
  findAutoBounds,
  I128_MAX,
  parseAmount,
  parseAuthTree,
  Vigilis,
  type Bound,
  type SimulationPlan,
} from "@vigilis/sdk";
import deployments from "../../../deployments/testnet.json";
import { createVarialSigner, TESTNET_PASSPHRASE } from "./varial";

export type Scenario = "soroswap" | "fixture" | "vault";
export interface GuardDraft {
  scenario: Scenario;
  amount: string;
  minimum: string;
  goldProtection: boolean;
  compromised?: boolean;
}

export const scenarios = [
  {
    id: "soroswap",
    label: "Soroswap",
    target: deployments.integrations.soroswapRouter,
  },
  {
    id: "fixture",
    label: "AMM test fixture",
    target: deployments.fixtures.fixtureAmm,
  },
  {
    id: "vault",
    label: "Skimming vault test fixture",
    target: deployments.fixtures.skimmingVault,
  },
] as const;

export function tokenName(address: string) {
  return (
    Object.entries(deployments.tokens).find(
      ([, token]) => token.sac === address,
    )?.[0] ?? address
  );
}

export function contractName(address: string | null) {
  if (address === deployments.guard) return "VIGILIS guard";
  return (
    scenarios.find((scenario) => scenario.target === address)?.label ??
    (address ? tokenName(address) : "Host function")
  );
}

export function formatUnits(value: bigint, token: string, signed = false) {
  const decimals =
    Object.values(deployments.tokens).find((item) => item.sac === token)
      ?.decimals ?? 0;
  const negative = value < 0n;
  const digits = (negative ? -value : value)
    .toString()
    .padStart(decimals + 1, "0");
  const fraction = decimals ? digits.slice(-decimals).replace(/0+$/, "") : "";
  const whole = decimals ? digits.slice(0, -decimals) : digits;
  return `${negative ? "−" : signed && value > 0n ? "+" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

export function boundLabel(bound: Bound) {
  const token = tokenName(bound.token);
  if (bound.min === 0n && bound.max === I128_MAX) return `Preserve ${token}`;
  if (bound.min <= 0n && bound.max === 0n)
    return `Spend at most ${formatUnits(-bound.min, bound.token)} ${token}`;
  if (bound.min >= 0n && bound.max === I128_MAX)
    return `Receive at least ${formatUnits(bound.min, bound.token)} ${token}`;
  return `${token} change: ${formatUnits(bound.min, bound.token, true)} to ${formatUnits(bound.max, bound.token, true)}`;
}

export function buildTargetCall(user: string, draft: GuardDraft) {
  const amount = parseAmount(draft.amount, deployments.tokens.vUSDC.decimals);
  if (amount <= 0n) throw new Error("Enter a positive vUSDC amount.");
  const scenario = scenarios.find((entry) => entry.id === draft.scenario);
  if (!scenario?.target) throw new Error("This target is not deployed.");
  const usdc = deployments.tokens.vUSDC.sac;
  const eurc = deployments.tokens.vEURC.sac;
  const minOut =
    draft.scenario === "vault" || draft.compromised !== false
      ? 0n
      : parseAmount(draft.minimum, deployments.tokens.vEURC.decimals);
  if (minOut < 0n) throw new Error("Minimum output must be non-negative.");
  const call =
    draft.scenario === "soroswap"
      ? {
          func: "swap_exact_tokens_for_tokens",
          args: [
            amount,
            minOut,
            xdr.ScVal.scvVec([
              new Address(usdc).toScVal(),
              new Address(eurc).toScVal(),
            ]),
            user,
            nativeToScVal(BigInt(Math.floor(Date.now() / 1000) + 600), {
              type: "u64",
            }),
          ],
        }
      : draft.scenario === "fixture"
        ? { func: "swap", args: [user, usdc, amount, minOut] }
        : { func: "deposit", args: [user, amount] };
  return { user, target: scenario.target, ...call };
}

export function buildGuardedCall(
  client: Vigilis,
  user: string,
  draft: GuardDraft,
) {
  const guarded = client
    .guard(buildTargetCall(user, draft))
    .spendAtMost("vUSDC", draft.amount)
    .expiresIn(60);
  if (draft.scenario !== "vault")
    guarded.receiveAtLeast("vEURC", draft.minimum);
  if (draft.goldProtection) guarded.preserve("vGOLD");
  return guarded;
}

/** Parse the one-operation guard envelope, rather than echoing the form values. */
export function decodeReview(unsignedXdr: string, user: string) {
  const tx = TransactionBuilder.fromXDR(unsignedXdr, TESTNET_PASSPHRASE);
  if (
    !(tx instanceof Transaction) ||
    tx.source !== user ||
    tx.operations.length !== 1 ||
    tx.signatures.length
  )
    throw new Error(
      "Expected one unsigned transaction from the connected account.",
    );
  const operation = tx.operations[0];
  if (
    operation.type !== "invokeHostFunction" ||
    (operation.source && operation.source !== user) ||
    operation.func.type !== "hostFunctionTypeInvokeContract"
  )
    throw new Error("Expected a guarded contract invocation.");
  const invocation = operation.func.invokeContract;
  if (
    Address.fromScAddress(invocation.contractAddress).toString() !==
      deployments.guard ||
    invocation.functionName.toString() !== "execute"
  )
    throw new Error(
      "The transaction does not invoke the deployed VIGILIS guard.",
    );
  const [signedUser, target, func, args, encodedBounds, expiry] =
    invocation.args;
  if (
    invocation.args.length !== 6 ||
    signedUser.type !== "scvAddress" ||
    scValToNative(signedUser) !== user ||
    target.type !== "scvAddress" ||
    func.type !== "scvSymbol" ||
    args.type !== "scvVec" ||
    encodedBounds.type !== "scvVec" ||
    expiry.type !== "scvU32"
  )
    throw new Error("Invalid guard invocation arguments.");
  const bounds: Bound[] = (encodedBounds.vec ?? []).map((value) => {
    if (value.type !== "scvMap") throw new Error("Invalid encoded bound.");
    const native = scValToNative(value);
    if (
      typeof native.token !== "string" ||
      typeof native.subject !== "string" ||
      typeof native.min_delta !== "bigint" ||
      typeof native.max_delta !== "bigint" ||
      native.min_delta > native.max_delta
    )
      throw new Error("Invalid encoded bound fields.");
    return {
      token: native.token,
      subject: native.subject,
      min: native.min_delta,
      max: native.max_delta,
    };
  });
  if (
    !bounds.length ||
    bounds.length > 8 ||
    new Set(bounds.map((bound) => `${bound.token}:${bound.subject}`)).size !==
      bounds.length
  )
    throw new Error("Invalid guard bounds.");
  const auth = operation.auth ?? [];
  const hasGuardAuthorization = auth.some((entry) => {
    const root = entry.rootInvocation.function;
    return (
      entry.credentials.type === "sorobanCredentialsSourceAccount" &&
      root.type === "sorobanAuthorizedFunctionTypeContractFn" &&
      root.contractFn.toXdr("base64") === invocation.toXdr("base64")
    );
  });
  if (
    !hasGuardAuthorization ||
    auth.some(
      (entry) => entry.credentials.type !== "sorobanCredentialsSourceAccount",
    )
  )
    throw new Error(
      "The transaction requires authorization beyond the connected source account, or the guard authorization differs from the invocation.",
    );
  const authTree = parseAuthTree(auth);
  const missing = findAutoBounds(authTree, user, deployments).filter(
    (suggestion) =>
      !bounds.some(
        (bound) =>
          bound.token === suggestion.token &&
          bound.subject === suggestion.subject,
      ),
  );
  if (missing.length)
    throw new Error(
      "The unsigned transaction contains uncovered token movements.",
    );
  return {
    tx,
    bounds,
    authTree,
    user,
    target: scValToNative(target) as string,
    func: func.sym.toString(),
    args: args.vec ?? [],
    expiresLedger: expiry.u32,
    hash: Array.from(tx.hash(), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join(""),
    fee: tx.fee,
  };
}

export type PreparedReview = {
  plan: SimulationPlan;
  unsignedXdr: string | null;
};

export async function prepareGuardedReview(
  client: Vigilis,
  user: string,
  draft: GuardDraft,
): Promise<PreparedReview> {
  const { plan, transaction } = await buildGuardedCall(
    client,
    user,
    draft,
  ).review();
  return { plan, unsignedXdr: transaction?.toXDR() ?? null };
}

export async function submitReviewed(
  client: Vigilis,
  user: string,
  unsignedXdr: string,
) {
  const review = decodeReview(unsignedXdr, user);
  return client.submit(
    review.tx,
    { sign: createVarialSigner(user) },
    review.bounds,
  );
}
