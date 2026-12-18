import {
  Account,
  Asset,
  BASE_FEE,
  Keypair,
  Networks,
  Operation,
  Transaction,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  connectWallet,
  createVarialSigner,
  disconnectWallet,
  inspectWallet,
  isTestnet,
  TESTNET_PASSPHRASE,
} from "../lib/varial";

const api = vi.hoisted(() => ({
  isConnected: vi.fn(),
  isAllowed: vi.fn(),
  requestAccess: vi.fn(),
  getAddress: vi.fn(),
  getNetwork: vi.fn(),
  disconnect: vi.fn(),
  signTransaction: vi.fn(),
}));

vi.mock("@stellar/varial-sdk", () => api);

const user = Keypair.random();
const other = Keypair.random();
const address = user.publicKey();

function unsignedTransaction(source = address, amount = "1") {
  return new TransactionBuilder(new Account(source, "1"), {
    fee: BASE_FEE,
    networkPassphrase: TESTNET_PASSPHRASE,
  })
    .addOperation(
      Operation.payment({
        destination: other.publicKey(),
        asset: Asset.native(),
        amount,
      }),
    )
    .setTimeout(60)
    .build();
}

function signXdr(xdr: string, signer = user, passphrase = TESTNET_PASSPHRASE) {
  const transaction = TransactionBuilder.fromXDR(xdr, passphrase);
  transaction.sign(signer);
  return {
    signedTxXdr: transaction.toXDR(),
    signerAddress: signer.publicKey(),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  api.isConnected.mockResolvedValue({ isConnected: true });
  api.isAllowed.mockResolvedValue({ isAllowed: true });
  api.requestAccess.mockResolvedValue({ address });
  api.getAddress.mockResolvedValue({ address });
  api.getNetwork.mockResolvedValue({
    network: "TESTNET",
    networkPassphrase: TESTNET_PASSPHRASE,
  });
  api.disconnect.mockResolvedValue({});
  api.signTransaction.mockImplementation((xdr: string) =>
    Promise.resolve(signXdr(xdr)),
  );
});

describe("Varial permission lifecycle", () => {
  it("detects a missing extension without requesting access", async () => {
    api.isConnected.mockResolvedValue({ isConnected: false });
    expect(await inspectWallet()).toEqual({ status: "missing" });
    expect(await connectWallet()).toEqual({ status: "missing" });
    expect(api.requestAccess).not.toHaveBeenCalled();
  });

  it("distinguishes installed and authorized wallets", async () => {
    api.isAllowed.mockResolvedValue({ isAllowed: false });
    expect(await inspectWallet()).toEqual({ status: "disconnected" });
    expect(api.requestAccess).not.toHaveBeenCalled();
    expect(api.getAddress).not.toHaveBeenCalled();
  });

  it("connects only on request and revokes access on disconnect", async () => {
    const connected = await connectWallet();
    expect(connected).toEqual({
      status: "connected",
      session: {
        address,
        network: "TESTNET",
        networkPassphrase: TESTNET_PASSPHRASE,
      },
    });
    expect(api.requestAccess).toHaveBeenCalledOnce();
    expect(await disconnectWallet()).toEqual({ status: "disconnected" });
    expect(api.disconnect).toHaveBeenCalledOnce();
  });

  it("surfaces rejected connection permissions", async () => {
    api.requestAccess.mockResolvedValue({
      address: "",
      error: { message: "User declined" },
    });
    await expect(connectWallet()).rejects.toThrow("User declined");
  });

  it("checks the network passphrase, even if the display name says testnet", async () => {
    api.getNetwork.mockResolvedValue({
      network: "TESTNET",
      networkPassphrase: Networks.PUBLIC,
    });
    const current = await inspectWallet();
    expect(current.status).toBe("connected");
    if (current.status === "connected")
      expect(isTestnet(current.session)).toBe(false);
  });
});

describe("Varial transaction signing", () => {
  it("signs the unchanged testnet envelope with the requested account", async () => {
    const tx = unsignedTransaction();
    const signedXdr = await createVarialSigner(address)(tx.toXDR());
    expect(api.signTransaction).toHaveBeenCalledWith(tx.toXDR(), {
      address,
      networkPassphrase: TESTNET_PASSPHRASE,
    });
    const signed = TransactionBuilder.fromXDR(signedXdr, TESTNET_PASSPHRASE);
    expect(signed).toBeInstanceOf(Transaction);
    expect(signed.hash()).toEqual(tx.hash());
    expect(user.verify(tx.hash(), signed.signatures[0].signature)).toBe(true);
  });

  it("blocks signing on mainnet before opening the popup", async () => {
    api.getNetwork.mockResolvedValue({
      network: "PUBLIC",
      networkPassphrase: Networks.PUBLIC,
    });
    await expect(
      createVarialSigner(address)(unsignedTransaction().toXDR()),
    ).rejects.toThrow("Switch Varial to Stellar Testnet");
    expect(api.signTransaction).not.toHaveBeenCalled();
  });

  it("blocks a transaction whose source differs from the connected account", async () => {
    await expect(
      createVarialSigner(address)(
        unsignedTransaction(other.publicKey()).toXDR(),
      ),
    ).rejects.toThrow("source does not match");
    expect(api.signTransaction).not.toHaveBeenCalled();
  });

  it("rejects a different transaction even when signed by the correct account", async () => {
    api.signTransaction.mockResolvedValue(
      signXdr(unsignedTransaction(address, "2").toXDR()),
    );
    await expect(
      createVarialSigner(address)(unsignedTransaction().toXDR()),
    ).rejects.toThrow("signed transaction differs");
  });

  it("rejects a signature made for another network", async () => {
    api.signTransaction.mockImplementation((xdr: string) =>
      Promise.resolve(signXdr(xdr, user, Networks.PUBLIC)),
    );
    await expect(
      createVarialSigner(address)(unsignedTransaction().toXDR()),
    ).rejects.toThrow("invalid transaction signature");
  });

  it("rejects a wallet result signed by a different key", async () => {
    api.signTransaction.mockImplementation((xdr: string) =>
      Promise.resolve({ ...signXdr(xdr, other), signerAddress: address }),
    );
    await expect(
      createVarialSigner(address)(unsignedTransaction().toXDR()),
    ).rejects.toThrow("invalid transaction signature");
  });

  it("rejects a valid signature when the active account changes during approval", async () => {
    api.getAddress
      .mockResolvedValueOnce({ address })
      .mockResolvedValueOnce({ address: other.publicKey() });
    await expect(
      createVarialSigner(address)(unsignedTransaction().toXDR()),
    ).rejects.toThrow("active Varial account changed");
    expect(api.signTransaction).toHaveBeenCalledOnce();
  });

  it("handles wallet cancellation without producing a signed envelope", async () => {
    api.signTransaction.mockResolvedValue({
      signedTxXdr: "",
      signerAddress: "",
      error: { message: "Signing cancelled" },
    });
    await expect(
      createVarialSigner(address)(unsignedTransaction().toXDR()),
    ).rejects.toThrow("Signing cancelled");
  });
});
