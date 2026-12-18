import {
  Asset,
  BASE_FEE,
  Horizon,
  NotFoundError,
  Operation,
  Transaction,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import deployments from "../../../deployments/testnet.json";
import {
  createVarialSigner,
  requireTestnetAccount,
  TESTNET_PASSPHRASE,
} from "./varial";

const horizon = new Horizon.Server("https://horizon-testnet.stellar.org");
const demoAssets = Object.entries(deployments.tokens).flatMap(
  ([code, token]) => ("issuer" in token ? [new Asset(code, token.issuer)] : []),
);

export interface AccountBalance {
  code: string;
  balance: string | null;
}

export interface TestnetAccount {
  funded: boolean;
  balances: AccountBalance[];
  missingTrustlines: string[];
}

function hasTrustline(account: Horizon.AccountResponse, asset: Asset) {
  return account.balances.find(
    (line) =>
      "asset_code" in line &&
      line.asset_code === asset.getCode() &&
      line.asset_issuer === asset.getIssuer(),
  );
}

export async function loadTestnetAccount(
  address: string,
): Promise<TestnetAccount> {
  try {
    const account = await horizon.loadAccount(address);
    const xlm = account.balances.find((line) => line.asset_type === "native");
    const balances = demoAssets.map((asset) => ({
      code: asset.getCode(),
      balance: hasTrustline(account, asset)?.balance ?? null,
    }));
    return {
      funded: true,
      balances: [{ code: "XLM", balance: xlm?.balance ?? "0" }, ...balances],
      missingTrustlines: balances
        .filter((balance) => balance.balance === null)
        .map((balance) => balance.code),
    };
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    return {
      funded: false,
      balances: [],
      missingTrustlines: demoAssets.map((asset) => asset.getCode()),
    };
  }
}

/** Friendbot creates an unfunded testnet account. */
export async function fundTestnetAccount(address: string): Promise<void> {
  await requireTestnetAccount(address);
  if ((await loadTestnetAccount(address)).funded) return;
  const response = await fetch(
    `https://friendbot.stellar.org?addr=${encodeURIComponent(address)}`,
  );
  if (!response.ok && !(await loadTestnetAccount(address)).funded) {
    throw new Error(
      "Friendbot could not fund this account. Try again shortly.",
    );
  }
}

/** Create only missing trustlines for the deployed test assets using Varial. */
export async function addDemoTrustlines(
  address: string,
): Promise<string | null> {
  await requireTestnetAccount(address);
  const account = await horizon.loadAccount(address);
  const missing = demoAssets.filter((asset) => !hasTrustline(account, asset));
  if (missing.length === 0) return null;
  const builder = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: TESTNET_PASSPHRASE,
  });
  for (const asset of missing)
    builder.addOperation(Operation.changeTrust({ asset }));
  const tx = builder.setTimeout(120).build();
  const signedXdr = await createVarialSigner(address)(tx.toXDR());
  const signed = TransactionBuilder.fromXDR(signedXdr, TESTNET_PASSPHRASE);
  if (!(signed instanceof Transaction))
    throw new Error("Expected a signed trustline transaction.");
  const response = await horizon.submitTransaction(signed);
  return response.hash;
}
