import {
  Account,
  Asset,
  Horizon,
  Keypair,
  NotFoundError,
  Transaction,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import deployments from "../../../deployments/testnet.json";
import {
  addDemoTrustlines,
  fundTestnetAccount,
  loadTestnetAccount,
} from "../lib/testnet-account";
import { createVarialSigner, requireTestnetAccount } from "../lib/varial";

vi.mock("../lib/varial", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/varial")>()),
  requireTestnetAccount: vi.fn(),
  createVarialSigner: vi.fn(),
}));

const user = Keypair.random();
const address = user.publicKey();
const tokens = deployments.tokens;
const passphrase = deployments.networkPassphrase;

function accountWith(...codes: ("vUSDC" | "vEURC" | "vGOLD")[]) {
  const account = new Account(address, "1");
  return Object.assign(account, {
    balances: [
      { asset_type: "native", balance: "50.1234567" },
      ...codes.map((code) => ({
        asset_type: "credit_alphanum12",
        asset_code: code,
        asset_issuer: tokens[code].issuer,
        balance: "0.0000000",
      })),
      {
        asset_type: "credit_alphanum12",
        asset_code: "vGOLD",
        asset_issuer: Keypair.random().publicKey(),
        balance: "99.0000000",
      },
    ],
  }) as unknown as Horizon.AccountResponse;
}

beforeEach(() => {
  vi.mocked(requireTestnetAccount).mockResolvedValue({
    address,
    network: "TESTNET",
    networkPassphrase: passphrase,
  });
  vi.mocked(createVarialSigner).mockReturnValue(async (xdr) => {
    const transaction = TransactionBuilder.fromXDR(xdr, passphrase);
    transaction.sign(user);
    return transaction.toXDR();
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("testnet account setup", () => {
  it("shows only balances for the deployment's exact asset issuers", async () => {
    vi.spyOn(Horizon.Server.prototype, "loadAccount").mockResolvedValue(
      accountWith("vUSDC"),
    );
    expect(await loadTestnetAccount(address)).toEqual({
      funded: true,
      balances: [
        { code: "XLM", balance: "50.1234567" },
        { code: "vUSDC", balance: "0.0000000" },
        { code: "vEURC", balance: null },
        { code: "vGOLD", balance: null },
      ],
      missingTrustlines: ["vEURC", "vGOLD"],
    });
  });

  it("recognizes an unfunded account and requests Friendbot funding only on demand", async () => {
    vi.spyOn(Horizon.Server.prototype, "loadAccount").mockRejectedValue(
      new NotFoundError("Missing account", { status: 404 }),
    );
    const fetch = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetch);
    expect((await loadTestnetAccount(address)).funded).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
    await fundTestnetAccount(address);
    expect(fetch).toHaveBeenCalledWith(
      `https://friendbot.stellar.org?addr=${address}`,
    );
  });

  it("builds and signs only the missing trustlines using deployed issuer IDs", async () => {
    vi.spyOn(Horizon.Server.prototype, "loadAccount").mockResolvedValue(
      accountWith("vUSDC"),
    );
    const submit = vi
      .spyOn(Horizon.Server.prototype, "submitTransaction")
      .mockImplementation(async (tx) => {
        expect(tx).toBeInstanceOf(Transaction);
        if (!(tx instanceof Transaction))
          throw new Error("Expected classic transaction");
        expect(tx.source).toBe(address);
        expect(
          tx.operations.map((operation) => {
            if (
              operation.type !== "changeTrust" ||
              !(operation.line instanceof Asset)
            )
              throw new Error("Unexpected operation");
            return [operation.line.getCode(), operation.line.getIssuer()];
          }),
        ).toEqual([
          ["vEURC", tokens.vEURC.issuer],
          ["vGOLD", tokens.vGOLD.issuer],
        ]);
        expect(user.verify(tx.hash(), tx.signatures[0].signature)).toBe(true);
        return {
          hash: "test-hash",
          successful: true,
          ledger: 1,
          envelope_xdr: "",
          result_xdr: "",
          result_meta_xdr: "",
          paging_token: "",
        };
      });
    expect(await addDemoTrustlines(address)).toBe("test-hash");
    expect(submit).toHaveBeenCalledOnce();
  });

  it("does not prompt for signing when all trustlines exist", async () => {
    vi.spyOn(Horizon.Server.prototype, "loadAccount").mockResolvedValue(
      accountWith("vUSDC", "vEURC", "vGOLD"),
    );
    expect(await addDemoTrustlines(address)).toBeNull();
    expect(createVarialSigner).not.toHaveBeenCalled();
  });

  it("does not submit a transaction when Varial rejects signing", async () => {
    vi.spyOn(Horizon.Server.prototype, "loadAccount").mockResolvedValue(
      accountWith(),
    );
    vi.mocked(createVarialSigner).mockReturnValue(async () => {
      throw new Error("Signing rejected");
    });
    const submit = vi.spyOn(Horizon.Server.prototype, "submitTransaction");
    await expect(addDemoTrustlines(address)).rejects.toThrow(
      "Signing rejected",
    );
    expect(submit).not.toHaveBeenCalled();
  });
});
