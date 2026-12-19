import {
  Account,
  Address,
  nativeToScVal,
  rpc,
  scValToNative,
  SorobanDataBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import deployments from "../../../deployments/testnet.json";
import recordedSwap from "./fixtures/guarded-swap.json";
import {
  boundScVal,
  decodeVigilisError,
  encodeGuardCall,
  findAutoBounds,
  I128_MAX,
  I128_MIN,
  MissingBoundError,
  parseAmount,
  parseAuthTree,
  Vigilis,
} from "../src";

const user = deployments.demoAccounts.user;
const token = deployments.tokens.vUSDC.sac;
const target = deployments.fixtures.fixtureAmm;

describe("amount conversion", () => {
  it("converts decimal strings exactly", () => {
    expect(parseAmount("100.0000001", 7)).toBe(1_000_000_001n);
    expect(parseAmount("-0.0000001", 7)).toBe(-1n);
    expect(parseAmount(I128_MAX.toString(), 0)).toBe(I128_MAX);
    expect(parseAmount(I128_MIN.toString(), 0)).toBe(I128_MIN);
  });
  it.each(["1.00000001", "1e3", "NaN", "", " 1", (I128_MAX + 1n).toString()])(
    "rejects invalid amount %s",
    (value) => {
      expect(() => parseAmount(value, 7)).toThrow();
    },
  );
});

describe("guard ABI", () => {
  it("encodes the exact Soroban bound map", () => {
    const encoded = boundScVal({
      token,
      subject: user,
      min: -100n,
      max: I128_MAX,
    });
    expect(encoded.type).toBe("scvMap");
    if (encoded.type !== "scvMap") throw new Error("Expected map");
    expect(encoded.map?.map((entry) => scValToNative(entry.key))).toEqual([
      "max_delta",
      "min_delta",
      "subject",
      "token",
    ]);
    expect(
      scValToNative(xdr.ScVal.fromXdr(encoded.toXdr("base64"), "base64")),
    ).toEqual({ max_delta: I128_MAX, min_delta: -100n, subject: user, token });
  });
  it("encodes flat execute arguments", () => {
    const args = encodeGuardCall(
      { user, target, func: "swap", args: [user, token, 100n, 0n] },
      [{ token, subject: user, min: -100n, max: 0n }],
      123,
    );
    expect(args.map((arg) => arg.type)).toEqual([
      "scvAddress",
      "scvAddress",
      "scvSymbol",
      "scvVec",
      "scvVec",
      "scvU32",
    ]);
  });
  it("rejects invalid and duplicate bounds", () => {
    const call = new Vigilis({ deployments }).guard({
      user,
      target,
      func: "swap",
      args: [],
    });
    expect(() => call.spendAtMost("vUSDC", "-1")).toThrow();
    call.spendAtMost("vUSDC", "100");
    expect(() => call.preserve(token)).toThrow("Duplicate");
    expect(() =>
      call.bound({ token: "vEURC", subject: user, min: 2n, max: 1n }),
    ).toThrow("Invalid");
  });
});

describe("authorization trees", () => {
  it("parses a recorded testnet simulation response", () => {
    const sim = rpc.parseRawSimulation({
      id: String(recordedSwap.id),
      latestLedger: recordedSwap.result.latestLedger,
      transactionData: recordedSwap.result.transactionData,
      events: recordedSwap.result.events,
      minResourceFee: recordedSwap.result.minResourceFee,
      results: recordedSwap.result.results,
    });
    if (rpc.Api.isSimulationError(sim) || !sim.result)
      throw new Error("Expected successful simulation fixture");
    const tree = parseAuthTree(sim.result.auth);
    expect(tree[0].contract).toBe(deployments.guard);
    expect(findAutoBounds(tree, user, deployments)).toEqual([
      { token, subject: user, min: -10_000_000n, max: I128_MAX },
    ]);
  });
  it("finds nested token movements and uses the correct transfer_from owner", () => {
    const addr = (value: string) => new Address(value).toScVal();
    const amount = nativeToScVal(10n, { type: "i128" });
    const invoke = (
      contract: string,
      func: string,
      args: xdr.ScVal[],
      children: xdr.SorobanAuthorizedInvocation[] = [],
    ) =>
      new xdr.SorobanAuthorizedInvocation({
        function:
          xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
            new xdr.InvokeContractArgs({
              contractAddress: new Address(contract).toScAddress(),
              functionName: func,
              args,
            }),
          ),
        subInvocations: children,
      });
    const root = invoke(
      deployments.guard,
      "execute",
      [],
      [
        invoke(
          target,
          "swap",
          [],
          [
            invoke(token, "transfer", [addr(user), addr(target), amount]),
            invoke(deployments.tokens.vGOLD.sac, "transfer_from", [
              addr(target),
              addr(user),
              addr(target),
              amount,
            ]),
            invoke(token, "transfer", [addr(target), addr(user), amount]),
          ],
        ),
      ],
    );
    const entry = new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
      rootInvocation: root,
    });
    const tree = parseAuthTree([
      xdr.SorobanAuthorizationEntry.fromXdr(entry.toXdr("base64"), "base64"),
    ]);
    expect(findAutoBounds(tree, user, deployments)).toEqual([
      { token, subject: user, min: -10n, max: I128_MAX },
      {
        token: deployments.tokens.vGOLD.sac,
        subject: user,
        min: -10n,
        max: I128_MAX,
      },
    ]);
  });
});

describe("guard errors", () => {
  it.each(
    [
      "Expired",
      "EmptyBounds",
      "TooManyBounds",
      "DuplicateBound",
      "InvalidRange",
      "TokenNotAllowed",
      "Overflow",
      "NotInitialized",
    ].map((name, index) => [index + 1, name]),
  )("decodes %s", (code, name) => {
    expect(decodeVigilisError(code)).toEqual({ code, name });
  });
  it("decodes a violated bound index", () => {
    expect(decodeVigilisError("Error(Contract, #1001)")).toEqual({
      code: 1001,
      name: "BoundViolated",
      boundIndex: 1,
    });
  });
});

describe("guarded transaction preparation", () => {
  it("reads simulated deltas and refuses to assemble a transaction with missing bounds", async () => {
    const sdk = new Vigilis({ deployments });
    const call = sdk
      .guard({ user, target, func: "swap", args: [user, token, 10n, 0n] })
      .spendAtMost("vUSDC", "100");
    vi.spyOn(sdk.server, "getAccount").mockResolvedValue(
      new Account(user, "1"),
    );
    vi.spyOn(sdk.server, "getLatestLedger").mockResolvedValue({
      sequence: 100,
    } as Awaited<ReturnType<typeof sdk.server.getLatestLedger>>);
    const auth = new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
      rootInvocation: new xdr.SorobanAuthorizedInvocation({
        function:
          xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
            new xdr.InvokeContractArgs({
              contractAddress: new Address(
                deployments.tokens.vGOLD.sac,
              ).toScAddress(),
              functionName: "transfer",
              args: [
                new Address(user).toScVal(),
                new Address(target).toScVal(),
                nativeToScVal(2n, { type: "i128" }),
              ],
            }),
          ),
        subInvocations: [],
      }),
    });
    const event = new xdr.DiagnosticEvent({
      inSuccessfulContractCall: true,
      event: new xdr.ContractEvent({
        ext: xdr.ExtensionPoint.v0(),
        contractId: new xdr.ContractId(
          new Address(deployments.guard).toBuffer(),
        ),
        type: xdr.ContractEventType.contract,
        body: xdr.ContractEventBody.v0(
          new xdr.ContractEventV0({
            topics: [xdr.ScVal.scvSymbol("vigilis"), xdr.ScVal.scvSymbol("ok")],
            data: xdr.ScVal.scvMap([
              new xdr.ScMapEntry({
                key: xdr.ScVal.scvSymbol("deltas"),
                val: xdr.ScVal.scvVec([nativeToScVal(-10n, { type: "i128" })]),
              }),
            ]),
          }),
        ),
      }),
    });
    vi.spyOn(sdk.server, "simulateTransaction").mockResolvedValue({
      id: "test",
      latestLedger: 100,
      _parsed: true,
      events: [event],
      transactionData: new SorobanDataBuilder(),
      minResourceFee: "100",
      result: { auth: [auth], retval: nativeToScVal(10n, { type: "i128" }) },
    });
    const plan = await call.simulate();
    expect(plan.expectedDeltas).toEqual([-10n]);
    expect(plan.missingBounds).toEqual([
      {
        token: deployments.tokens.vGOLD.sac,
        subject: user,
        min: -2n,
        max: I128_MAX,
      },
    ]);
    const sign = vi.fn();
    const review = await call.review();
    expect(review.transaction).toBeNull();
    expect(review.plan.missingBounds).toEqual(plan.missingBounds);
    await expect(call.send({ sign })).rejects.toBeInstanceOf(MissingBoundError);
    expect(sign).not.toHaveBeenCalled();
  });
});
