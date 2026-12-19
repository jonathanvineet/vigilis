import {
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  Networks,
  NotFoundError,
  Operation,
  StrKey,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { parseAmount } from "@vigilis/sdk";
import deployments from "../../../../../deployments/testnet.json";
import { FAUCET_GRANTS } from "../../../lib/faucet-grants";
import type { FaucetClaim } from "../../../lib/faucet";

const horizon = new Horizon.Server("https://horizon-testnet.stellar.org");
const issuerAddress = deployments.tokens.vUSDC.issuer;

export class FaucetError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export function configuredIssuer(): Keypair | null {
  const secret = process.env.FAUCET_ISSUER_SECRET?.trim();
  if (!secret || deployments.networkPassphrase !== Networks.TESTNET)
    return null;
  if (deployments.tokens.vGOLD.issuer !== issuerAddress) return null;
  try {
    const key = Keypair.fromSecret(secret);
    return key.publicKey() === issuerAddress ? key : null;
  } catch {
    return null;
  }
}

/** The claim marker and both payments commit atomically under the issuer sequence number. */
export async function claimTokens(
  address: string,
  issuer: Keypair,
  server: Pick<Horizon.Server, "loadAccount" | "submitTransaction"> = horizon,
): Promise<FaucetClaim> {
  if (
    !StrKey.isValidEd25519PublicKey(address) ||
    address === issuer.publicKey()
  )
    throw new FaucetError("Enter a valid Stellar account address.", 400);
  const marker = `vf:${address}`;
  const source = await server.loadAccount(issuer.publicKey());
  if (Object.hasOwn(source.data_attr, marker))
    return { status: "already_claimed" };
  let recipient: Horizon.AccountResponse;
  try {
    recipient = await server.loadAccount(address);
  } catch (error) {
    if (error instanceof NotFoundError)
      throw new FaucetError("Activate your account with test XLM first.", 409);
    throw error;
  }
  const grants = Object.entries(FAUCET_GRANTS).map(([code, amount]) => ({
    code,
    amount,
    asset: new Asset(code, issuer.publicKey()),
  }));
  for (const { code, amount } of grants) {
    const line = recipient.balances.find(
      (balance) =>
        "asset_code" in balance &&
        balance.asset_code === code &&
        balance.asset_issuer === issuer.publicKey(),
    );
    if (!line || !("asset_code" in line) || !line.is_authorized)
      throw new FaucetError(
        `Add and authorize the ${code} trustline before claiming.`,
        409,
      );
    const available =
      parseAmount(line.limit, 7) -
      parseAmount(line.balance, 7) -
      parseAmount(line.buying_liabilities, 7);
    if (available < parseAmount(amount, 7))
      throw new FaucetError(
        `Increase the ${code} trustline limit before claiming.`,
        409,
      );
  }
  const builder = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase: Networks.TESTNET,
  });
  for (const { asset, amount } of grants)
    builder.addOperation(
      Operation.payment({ destination: address, asset, amount }),
    );
  builder.addOperation(
    Operation.manageData({ name: marker, value: "claimed" }),
  );
  const transaction = builder.setTimeout(120).build();
  transaction.sign(issuer);
  try {
    const result = await server.submitTransaction(transaction);
    if (!result.successful) throw new Error("Failed transaction");
    return { status: "claimed", hash: result.hash };
  } catch {
    const current = await server
      .loadAccount(issuer.publicKey())
      .catch(() => null);
    if (current && Object.hasOwn(current.data_attr, marker))
      return { status: "already_claimed" };
    throw new FaucetError(
      "Faucet transaction could not be confirmed. Try again shortly.",
      503,
    );
  }
}
