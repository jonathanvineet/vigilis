import type { xdr } from "@stellar/stellar-sdk";

export interface Deployments {
  rpcUrl: string;
  networkPassphrase: string;
  guard: string;
  tokens: Record<string, { sac: string; decimals: number; issuer?: string }>;
}

export interface VigilisOptions {
  deployments: Deployments;
  rpcUrl?: string;
  networkPassphrase?: string;
}

export interface Bound {
  token: string;
  subject: string;
  min: bigint;
  max: bigint;
}

export interface Call {
  user: string;
  target: string;
  func: string;
  args: (xdr.ScVal | string | bigint | boolean | Uint8Array | null)[];
}

export interface SendOptions {
  sign: (
    xdr: string,
  ) => Promise<string | { signedTxXdr: string; error?: unknown }>;
}

export interface AuthNode {
  contract: string | null;
  func: string | null;
  args: xdr.ScVal[];
  children: AuthNode[];
}

export interface SimulationPlan {
  authTree: AuthNode[];
  autoBounds: Bound[];
  missingBounds: Bound[];
  expectedDeltas: bigint[];
}

export type SendResult =
  | { status: "SUCCESS"; hash: string; deltas: bigint[] }
  | {
      status: "VIOLATED";
      hash: string;
      boundIndex: number;
      bound: Bound;
      actualDelta?: bigint;
    }
  | { status: "REJECTED"; hash?: string; code: number | string; name: string }
  | { status: "TARGET_FAILED"; hash: string; raw: unknown };
