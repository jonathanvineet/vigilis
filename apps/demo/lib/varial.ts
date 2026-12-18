import {
  Keypair,
  StrKey,
  Transaction,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import type { SendOptions } from "@vigilis/sdk";
import deployments from "../../../deployments/testnet.json";

export const TESTNET_PASSPHRASE = deployments.networkPassphrase;

export interface WalletSession {
  address: string;
  network: string;
  networkPassphrase: string;
}

export type WalletState =
  | { status: "checking" | "missing" | "disconnected" }
  | { status: "connected"; session: WalletSession }
  | { status: "error"; message: string };

type VarialApi = typeof import("@stellar/varial-sdk");

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return "An unexpected error occurred. Try again.";
}

function checkError(result: { error?: unknown }) {
  if (result.error) throw new Error(errorMessage(result.error));
}

async function readSession(api: VarialApi): Promise<WalletSession> {
  const [account, network] = await Promise.all([
    api.getAddress(),
    api.getNetwork(),
  ]);
  checkError(account);
  checkError(network);
  if (!StrKey.isValidEd25519PublicKey(account.address)) {
    throw new Error("Unlock Varial and select a Stellar account.");
  }
  if (!network.networkPassphrase)
    throw new Error("Varial did not report a network.");
  return {
    address: account.address,
    network: network.network,
    networkPassphrase: network.networkPassphrase,
  };
}

/** Read an existing wallet permission without opening an approval popup. */
export async function inspectWallet(): Promise<WalletState> {
  const api = await import("@stellar/varial-sdk");
  const installed = await api.isConnected();
  if (!installed.isConnected) return { status: "missing" };
  checkError(installed);
  const allowed = await api.isAllowed();
  checkError(allowed);
  if (!allowed.isAllowed) return { status: "disconnected" };
  return { status: "connected", session: await readSession(api) };
}

/** Invoke only in response to the user's connect action. */
export async function connectWallet(): Promise<WalletState> {
  const api = await import("@stellar/varial-sdk");
  const installed = await api.isConnected();
  if (!installed.isConnected) return { status: "missing" };
  checkError(installed);
  const access = await api.requestAccess();
  checkError(access);
  if (!access.address) throw new Error("Varial access was not granted.");
  const session = await readSession(api);
  if (session.address !== access.address)
    throw new Error("The active Varial account changed. Connect again.");
  return { status: "connected", session };
}

export async function disconnectWallet(): Promise<WalletState> {
  const api = await import("@stellar/varial-sdk");
  checkError(await api.disconnect());
  return { status: "disconnected" };
}

export function isTestnet(session: WalletSession): boolean {
  return session.networkPassphrase === TESTNET_PASSPHRASE;
}

export async function requireTestnetAccount(
  address: string,
): Promise<WalletSession> {
  const state = await inspectWallet();
  if (state.status !== "connected")
    throw new Error("Connect Varial before continuing.");
  if (state.session.address !== address)
    throw new Error(
      "The active Varial account changed. Review the transaction again.",
    );
  if (!isTestnet(state.session))
    throw new Error("Switch Varial to Stellar Testnet before continuing.");
  return state.session;
}

/** Signing callback compatible with GuardedCall.send and UnguardedCall.send. */
export function createVarialSigner(address: string) {
  return (async (unsignedXdr: string) => {
    await requireTestnetAccount(address);
    const unsigned = TransactionBuilder.fromXDR(
      unsignedXdr,
      TESTNET_PASSPHRASE,
    );
    if (!(unsigned instanceof Transaction) || unsigned.source !== address) {
      throw new Error(
        "The transaction source does not match the connected wallet.",
      );
    }

    const api = await import("@stellar/varial-sdk");
    const result = await api.signTransaction(unsignedXdr, {
      address,
      networkPassphrase: TESTNET_PASSPHRASE,
    });
    checkError(result);
    if (!result.signedTxXdr || result.signerAddress !== address) {
      throw new Error("Varial did not sign with the connected account.");
    }

    const signed = TransactionBuilder.fromXDR(
      result.signedTxXdr,
      TESTNET_PASSPHRASE,
    );
    const expectedHash = unsigned.hash();
    if (
      !(signed instanceof Transaction) ||
      !signed.hash().every((byte, index) => byte === expectedHash[index])
    ) {
      throw new Error(
        "The signed transaction differs from the transaction you reviewed.",
      );
    }
    const key = Keypair.fromPublicKey(address);
    if (
      !signed.signatures.some((entry) =>
        key.verify(expectedHash, entry.signature),
      )
    ) {
      throw new Error("Varial returned an invalid transaction signature.");
    }
    await requireTestnetAccount(address);
    return result.signedTxXdr;
  }) satisfies SendOptions["sign"];
}
