import {
  Account,
  BASE_FEE,
  Contract,
  Operation,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import { Vigilis } from "@vigilis/sdk";
import deployments from "../../../deployments/testnet.json";
import swapFixture from "../../../packages/sdk/test/fixtures/guarded-swap.json";
import vaultFixture from "../../../packages/sdk/test/fixtures/guarded-vault-deposit-usdc-only.json";
import {
  boundLabel,
  decodeReview,
  submitReviewed,
} from "../lib/guarded-review";

const user = deployments.demoAccounts.user;
const passphrase = deployments.networkPassphrase;

function envelope(
  auth: string[],
  change?: (args: xdr.InvokeContractArgs) => xdr.InvokeContractArgs,
) {
  const entries = auth.map((entry) =>
    xdr.SorobanAuthorizationEntry.fromXdr(entry, "base64"),
  );
  const root = entries[0].rootInvocation.function;
  if (root.type !== "sorobanAuthorizedFunctionTypeContractFn")
    throw new Error("Expected contract invocation");
  const invocation = change ? change(root.contractFn) : root.contractFn;
  const op = Operation.invokeHostFunction({
    func: xdr.HostFunction.hostFunctionTypeInvokeContract(invocation),
    auth: entries,
  });
  return new TransactionBuilder(new Account(user, "1"), {
    fee: BASE_FEE,
    networkPassphrase: passphrase,
  })
    .addOperation(op)
    .setTimeout(300)
    .build()
    .toXDR();
}

describe("guarded signing review", () => {
  it("submits the reviewed XDR without rebuilding or simulating a new transaction", async () => {
    const unsigned = envelope(swapFixture.result.results[0].auth);
    const client = new Vigilis({ deployments });
    const submit = vi
      .spyOn(client, "submit")
      .mockResolvedValue({ status: "SUCCESS", hash: "test", deltas: [] });
    await submitReviewed(client, user, unsigned);
    expect(submit).toHaveBeenCalledOnce();
    expect(submit.mock.calls[0][0].toXDR()).toBe(unsigned);
    expect(submit.mock.calls[0][2]).toEqual(
      decodeReview(unsigned, user).bounds,
    );
  });
  it("decodes the exact signed parameters and authorization tree from a recorded testnet invocation", () => {
    const review = decodeReview(
      envelope(swapFixture.result.results[0].auth),
      user,
    );
    expect(review.user).toBe(user);
    expect(review.target).toBe(deployments.fixtures.fixtureAmm);
    expect(review.func).toBe("swap");
    expect(review.bounds.map(boundLabel)).toEqual([
      "Spend at most 1 vUSDC",
      "Preserve vEURC",
      "Preserve vGOLD",
    ]);
    expect(review.authTree[0].contract).toBe(deployments.guard);
    expect(review.authTree[0].children.length).toBeGreaterThan(0);
  });

  it("rejects an envelope where the authorization does not match the guard arguments", () => {
    const changed = envelope(
      swapFixture.result.results[0].auth,
      (original) =>
        new xdr.InvokeContractArgs({
          contractAddress: original.contractAddress,
          functionName: original.functionName,
          args: [...original.args.slice(0, 5), xdr.ScVal.scvU32(123)],
        }),
    );
    expect(() => decodeReview(changed, user)).toThrow("authorization differs");
  });

  it("refuses signing when a recorded vault invocation can move an uncovered token", () => {
    expect(() =>
      decodeReview(envelope(vaultFixture.result.results[0].auth), user),
    ).toThrow("uncovered token movements");
  });

  it("rejects a transaction from another account or an unguarded contract", () => {
    expect(() =>
      decodeReview(
        envelope(swapFixture.result.results[0].auth),
        deployments.demoAccounts.attacker,
      ),
    ).toThrow("connected account");
    const tx = new TransactionBuilder(new Account(user, "1"), {
      fee: BASE_FEE,
      networkPassphrase: passphrase,
    })
      .addOperation(
        new Contract(deployments.fixtures.fixtureAmm).call("reserves"),
      )
      .setTimeout(300)
      .build();
    expect(() => decodeReview(tx.toXDR(), user)).toThrow(
      "does not invoke the deployed VIGILIS guard",
    );
  });
});
