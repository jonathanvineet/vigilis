import { Address, scValToNative, type xdr } from "@stellar/stellar-sdk";
import { I128_MAX, checkedI128 } from "./amounts";
import type { AuthNode, Bound, Deployments } from "./types";

export function parseAuthTree(
  entries: xdr.SorobanAuthorizationEntry[],
): AuthNode[] {
  function parse(invocation: xdr.SorobanAuthorizedInvocation): AuthNode {
    const fn = invocation.function;
    const children = invocation.subInvocations.map(parse);
    if (fn.type !== "sorobanAuthorizedFunctionTypeContractFn") {
      return { contract: null, func: null, args: [], children };
    }
    const call = fn.contractFn;
    return {
      contract: Address.fromScAddress(call.contractAddress).toString(),
      func: call.functionName.toString(),
      args: call.args,
      children,
    };
  }
  return entries.map((entry) => parse(entry.rootInvocation));
}

export function findAutoBounds(
  tree: AuthNode[],
  user: string,
  deployments: Deployments,
): Bound[] {
  const tokens = new Set(
    Object.values(deployments.tokens).map((token) => token.sac),
  );
  const totals = new Map<string, bigint>();
  function visit(node: AuthNode) {
    if (node.contract && tokens.has(node.contract) && node.func) {
      const positions: Record<string, [number, number]> = {
        transfer: [0, 2],
        burn: [0, 1],
        approve: [0, 2],
        transfer_from: [1, 3],
        burn_from: [1, 2],
      };
      const position = positions[node.func];
      if (position && node.args[position[0]] && node.args[position[1]]) {
        const from = scValToNative(node.args[position[0]]);
        const amount = scValToNative(node.args[position[1]]);
        if (from === user && typeof amount === "bigint" && amount >= 0n) {
          totals.set(
            node.contract,
            checkedI128((totals.get(node.contract) ?? 0n) + amount),
          );
        }
      }
    }
    node.children.forEach(visit);
  }
  tree.forEach(visit);
  return [...totals].map(([token, amount]) => ({
    token,
    subject: user,
    min: -amount,
    max: I128_MAX,
  }));
}

export class MissingBoundError extends Error {
  constructor(public readonly missingBounds: Bound[]) {
    super(
      `Missing bounds for ${missingBounds.map((bound) => bound.token).join(", ")}`,
    );
    this.name = "MissingBoundError";
  }
}
