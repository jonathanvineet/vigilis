import {
  Account,
  Horizon,
  Keypair,
  Networks,
  Transaction,
} from "@stellar/stellar-sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import { claimTokens, configuredIssuer } from "../app/api/faucet/service";
import { GET, POST } from "../app/api/faucet/route";

const issuer = Keypair.random();
const recipient = Keypair.random().publicKey();
const marker = `vf:${recipient}`;

function account(
  address: string,
  data: Record<string, string> = {},
  balances: object[] = [],
) {
  return Object.assign(new Account(address, "1"), {
    data_attr: data,
    balances,
  }) as unknown as Horizon.AccountResponse;
}
function trustline(code: string, limit = "10000") {
  return {
    asset_code: code,
    asset_issuer: issuer.publicKey(),
    is_authorized: true,
    limit,
    balance: "0",
    buying_liabilities: "0",
  };
}
function server(balances = [trustline("vUSDC"), trustline("vGOLD")]) {
  return {
    loadAccount: vi
      .fn()
      .mockImplementation(async (address: string) =>
        address === issuer.publicKey()
          ? account(address)
          : account(address, {}, balances),
      ),
    submitTransaction: vi
      .fn()
      .mockResolvedValue({ successful: true, hash: "test-hash" }),
  };
}
afterEach(() => vi.unstubAllEnvs());

describe("test token faucet", () => {
  it("requires the deployed issuer key and disables claims without it", async () => {
    vi.stubEnv("FAUCET_ISSUER_SECRET", issuer.secret());
    expect(configuredIssuer()).toBeNull();
    expect(await GET().json()).toEqual({
      available: false,
      grants: { vUSDC: "1000", vGOLD: "50" },
    });
    const result = await POST(
      new Request("http://localhost/api/faucet", {
        method: "POST",
        body: JSON.stringify({ address: recipient }),
      }),
    );
    expect(result.status).toBe(503);
  });

  it("signs two fixed payments and the claim marker in a single testnet transaction", async () => {
    const mock = server();
    expect(await claimTokens(recipient, issuer, mock)).toEqual({
      status: "claimed",
      hash: "test-hash",
    });
    const tx = mock.submitTransaction.mock.calls[0][0] as Transaction;
    expect(tx.source).toBe(issuer.publicKey());
    expect(tx.networkPassphrase).toBe(Networks.TESTNET);
    expect(tx.operations).toMatchObject([
      { type: "payment", destination: recipient, amount: "1000.0000000" },
      { type: "payment", destination: recipient, amount: "50.0000000" },
      { type: "manageData", name: marker },
    ]);
    expect(issuer.verify(tx.hash(), tx.signatures[0].signature)).toBe(true);
  });

  it("rejects missing trustlines and insufficient limits before paying", async () => {
    const missing = server([trustline("vUSDC")]);
    await expect(claimTokens(recipient, issuer, missing)).rejects.toThrow(
      "vGOLD trustline",
    );
    expect(missing.submitTransaction).not.toHaveBeenCalled();
    const small = server([trustline("vUSDC", "1"), trustline("vGOLD")]);
    await expect(claimTokens(recipient, issuer, small)).rejects.toThrow(
      "trustline limit",
    );
    expect(small.submitTransaction).not.toHaveBeenCalled();
  });

  it("returns already claimed for an existing marker without submitting", async () => {
    const mock = server();
    mock.loadAccount.mockResolvedValueOnce(
      account(issuer.publicKey(), { [marker]: "Y2xhaW1lZA==" }),
    );
    expect(await claimTokens(recipient, issuer, mock)).toEqual({
      status: "already_claimed",
    });
    expect(mock.submitTransaction).not.toHaveBeenCalled();
  });

  it("recognizes a confirmed claim when the submission response is lost", async () => {
    const mock = server();
    mock.loadAccount
      .mockResolvedValueOnce(account(issuer.publicKey()))
      .mockResolvedValueOnce(
        account(recipient, {}, [trustline("vUSDC"), trustline("vGOLD")]),
      )
      .mockResolvedValueOnce(
        account(issuer.publicKey(), { [marker]: "Y2xhaW1lZA==" }),
      );
    mock.submitTransaction.mockRejectedValueOnce(new Error("Network timeout"));
    expect(await claimTokens(recipient, issuer, mock)).toEqual({
      status: "already_claimed",
    });
  });
});
