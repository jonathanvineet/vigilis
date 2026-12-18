import { Address, nativeToScVal, StrKey, xdr } from "@stellar/stellar-sdk";
import { checkedI128 } from "./amounts";
import type { Bound, Call } from "./types";

export function boundScVal(bound: Bound): xdr.ScVal {
  const entry = (key: string, val: xdr.ScVal) =>
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val });
  return xdr.ScVal.scvMap([
    entry("max_delta", nativeToScVal(checkedI128(bound.max), { type: "i128" })),
    entry("min_delta", nativeToScVal(checkedI128(bound.min), { type: "i128" })),
    entry("subject", new Address(bound.subject).toScVal()),
    entry("token", new Address(bound.token).toScVal()),
  ]);
}

export function encodeArgs(args: Call["args"]): xdr.ScVal[] {
  return args.map((arg) => {
    if (arg instanceof xdr.ScVal) return arg;
    if (typeof arg === "bigint")
      return nativeToScVal(checkedI128(arg), { type: "i128" });
    if (
      typeof arg === "string" &&
      (StrKey.isValidEd25519PublicKey(arg) || StrKey.isValidContract(arg))
    ) {
      return new Address(arg).toScVal();
    }
    if (typeof arg === "number")
      throw new TypeError(
        "Use bigint or an explicitly typed ScVal for numeric arguments",
      );
    return nativeToScVal(arg);
  });
}

export function encodeGuardCall(
  call: Call,
  bounds: Bound[],
  expiresLedger: number,
): xdr.ScVal[] {
  return [
    new Address(call.user).toScVal(),
    new Address(call.target).toScVal(),
    xdr.ScVal.scvSymbol(call.func),
    xdr.ScVal.scvVec(encodeArgs(call.args)),
    xdr.ScVal.scvVec(bounds.map(boundScVal)),
    nativeToScVal(expiresLedger, { type: "u32" }),
  ];
}
