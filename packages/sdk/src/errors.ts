import { Address, type xdr } from "@stellar/stellar-sdk";

const names = [
  "Expired",
  "EmptyBounds",
  "TooManyBounds",
  "DuplicateBound",
  "InvalidRange",
  "TokenNotAllowed",
  "Overflow",
  "NotInitialized",
];

export type VigilisError =
  | { name: "BoundViolated"; code: number; boundIndex: number }
  | { name: string; code: number | string };

/** Decode a known guard error code. Diagnostic events disambiguate target errors. */
export function decodeVigilisError(error: unknown): VigilisError {
  const code =
    typeof error === "number"
      ? error
      : Number(String(error).match(/Error\(Contract, #(\d+)\)/)?.[1]);
  if (code >= 1000 && code < 1008)
    return { name: "BoundViolated", code, boundIndex: code - 1000 };
  if (Number.isInteger(code) && code >= 1 && code <= names.length)
    return { name: names[code - 1], code };
  return {
    name: "UnknownError",
    code: Number.isFinite(code) ? code : "UNKNOWN",
  };
}

export function findContractError(events: xdr.DiagnosticEvent[]) {
  for (const diagnostic of events) {
    const event = diagnostic.event;
    const contract = event.contractId;
    const topics = event.body.v0.topics;
    if (
      !contract ||
      topics[0]?.type !== "scvSymbol" ||
      topics[0].sym.toString() !== "error"
    )
      continue;
    const error = topics[1];
    if (error?.type === "scvError" && error.error.type === "sceContract") {
      return {
        contract: Address.contract(contract.value).toString(),
        code: error.error.contractCode,
      };
    }
  }
  return undefined;
}
