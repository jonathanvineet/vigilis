import {
  Address,
  BASE_FEE,
  Contract,
  rpc,
  scValToNative,
  StrKey,
  TransactionBuilder,
  type Transaction,
  type xdr,
} from "@stellar/stellar-sdk";
import { checkedI128, I128_MAX, I128_MIN, parseAmount } from "./amounts";
import { encodeArgs, encodeGuardCall } from "./encoding";
import { findAutoBounds, MissingBoundError, parseAuthTree } from "./auth";
import { decodeVigilisError, findContractError } from "./errors";
import type {
  Bound,
  Call,
  SendOptions,
  SendResult,
  SimulationPlan,
  VigilisOptions,
} from "./types";

export * from "./types";
export * from "./amounts";
export * from "./encoding";
export * from "./auth";
export { decodeVigilisError, type VigilisError } from "./errors";

function readDeltas(
  events: xdr.ContractEvent[],
  guard: string,
  count: number,
): bigint[] {
  for (const event of events) {
    const id = event.contractId;
    if (
      !id ||
      Address.contract(id.value).toString() !== guard ||
      event.type.name !== "contract"
    )
      continue;
    const body = event.body.v0;
    const topics = body.topics.map((topic) => scValToNative(topic));
    if (topics.length !== 2 || topics[0] !== "vigilis" || topics[1] !== "ok")
      continue;
    const data = scValToNative(body.data);
    if (
      Array.isArray(data.deltas) &&
      data.deltas.length === count &&
      data.deltas.every((value: unknown) => typeof value === "bigint")
    )
      return data.deltas;
  }
  throw new Error("Expected VIGILIS success event was missing");
}

export class Vigilis {
  readonly server: rpc.Server;
  readonly networkPassphrase: string;
  readonly deployments: VigilisOptions["deployments"];

  constructor(options: VigilisOptions) {
    this.deployments = options.deployments;
    this.server = new rpc.Server(options.rpcUrl ?? this.deployments.rpcUrl);
    this.networkPassphrase =
      options.networkPassphrase ?? this.deployments.networkPassphrase;
  }

  guard(call: Call) {
    return new GuardedCall(this, call);
  }
  unguarded(call: Call) {
    return new UnguardedCall(this, call);
  }

  async transaction(
    user: string,
    operation: xdr.Operation,
  ): Promise<Transaction> {
    return new TransactionBuilder(await this.server.getAccount(user), {
      fee: BASE_FEE,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(operation)
      .setTimeout(300)
      .build();
  }

  async submit(
    transaction: Transaction,
    options: SendOptions,
    bounds: Bound[] = [],
  ): Promise<SendResult> {
    const signed = await options.sign(transaction.toXDR());
    if (typeof signed !== "string" && signed.error)
      throw new Error("Wallet signing failed");
    const envelope = TransactionBuilder.fromXDR(
      typeof signed === "string" ? signed : signed.signedTxXdr,
      this.networkPassphrase,
    );
    if (envelope.hash().toString() !== transaction.hash().toString())
      throw new Error("Wallet modified transaction contents");
    const sent = await this.server.sendTransaction(envelope);
    if (sent.status === "ERROR")
      return {
        status: "REJECTED",
        hash: sent.hash,
        code: sent.errorResult?.result.type ?? "ERROR",
        name: "SubmissionRejected",
      };
    for (let attempt = 0; attempt < 60; attempt++) {
      const result = await this.server.getTransaction(sent.hash);
      if (result.status === rpc.Api.GetTransactionStatus.SUCCESS) {
        const meta = result.resultMetaXdr;
        const events = result.events.contractEventsXdr.flat();
        if (meta.type === "v3")
          events.push(...(meta.v3.sorobanMeta?.events ?? []));
        if (meta.type === "v4")
          events.push(
            ...meta.v4.operations.flatMap((operation) => operation.events),
          );
        const deltas = bounds.length
          ? readDeltas(events, this.deployments.guard, bounds.length)
          : [];
        return { status: "SUCCESS", hash: sent.hash, deltas };
      }
      if (result.status === rpc.Api.GetTransactionStatus.FAILED) {
        const meta = result.resultMetaXdr;
        const diagnostics =
          result.diagnosticEventsXdr ??
          (meta.type === "v3"
            ? meta.v3.sorobanMeta?.diagnosticEvents
            : undefined) ??
          [];
        const failure = findContractError(diagnostics);
        if (bounds.length && failure?.contract === this.deployments.guard) {
          const decoded = decodeVigilisError(failure.code);
          if ("boundIndex" in decoded && bounds[decoded.boundIndex])
            return {
              status: "VIOLATED",
              hash: sent.hash,
              boundIndex: decoded.boundIndex,
              bound: bounds[decoded.boundIndex],
            };
          return {
            status: "REJECTED",
            hash: sent.hash,
            code: decoded.code,
            name: decoded.name,
          };
        }
        if (failure)
          return { status: "TARGET_FAILED", hash: sent.hash, raw: result };
        return {
          status: "REJECTED",
          hash: sent.hash,
          code: result.resultXdr.result.type,
          name: "TransactionFailed",
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    throw new Error(`Timed out waiting for transaction ${sent.hash}`);
  }
}

export class GuardedCall {
  private bounds: Bound[] = [];
  private expiry = 60;

  constructor(
    private readonly client: Vigilis,
    private readonly call: Call,
  ) {}

  private token(name: string) {
    const token =
      this.client.deployments.tokens[name] ??
      Object.values(this.client.deployments.tokens).find(
        (item) => item.sac === name,
      );
    if (!token) throw new Error(`Unknown token: ${name}`);
    return token;
  }

  private amount(name: string, value: string) {
    const token = this.token(name);
    const amount = parseAmount(value, token.decimals);
    if (amount < 0n) throw new RangeError("Amount must be non-negative");
    return amount;
  }

  spendAtMost(token: string, amount: string) {
    return this.bound({
      token,
      subject: this.call.user,
      min: -this.amount(token, amount),
      max: 0n,
    });
  }
  receiveAtLeast(token: string, amount: string) {
    return this.bound({
      token,
      subject: this.call.user,
      min: this.amount(token, amount),
      max: I128_MAX,
    });
  }
  preserve(token: string) {
    return this.bound({
      token,
      subject: this.call.user,
      min: 0n,
      max: I128_MAX,
    });
  }

  bound(bound: Bound) {
    const token = StrKey.isValidContract(bound.token)
      ? bound.token
      : this.token(bound.token).sac;
    checkedI128(bound.min);
    checkedI128(bound.max);
    if (bound.min > bound.max) throw new RangeError("Invalid bound range");
    if (this.bounds.length >= 8)
      throw new RangeError("At most eight bounds are supported");
    if (
      this.bounds.some(
        (item) => item.token === token && item.subject === bound.subject,
      )
    )
      throw new Error("Duplicate token and subject bound");
    this.bounds.push({ ...bound, token });
    return this;
  }

  expiresIn(ledgers: number) {
    if (!Number.isInteger(ledgers) || ledgers <= 0 || ledgers > 0xffffffff)
      throw new RangeError("Expiry must be a positive ledger count");
    this.expiry = ledgers;
    return this;
  }

  private async prepare(allowProbe: boolean) {
    const bounds = this.bounds.map((bound) => ({ ...bound }));
    if (!bounds.length && !allowProbe)
      throw new Error("At least one bound is required");
    const probe = bounds.length === 0;
    if (probe) {
      const token = Object.values(this.client.deployments.tokens)[0];
      if (!token)
        throw new Error("No deployed tokens available for simulation");
      bounds.push({
        token: token.sac,
        subject: this.call.user,
        min: I128_MIN,
        max: I128_MAX,
      });
    }
    const expiry =
      (await this.client.server.getLatestLedger()).sequence + this.expiry;
    if (expiry > 0xffffffff)
      throw new RangeError("Expiry exceeds ledger sequence range");
    const operation = new Contract(this.client.deployments.guard).call(
      "execute",
      ...encodeGuardCall(this.call, bounds, expiry),
    );
    const tx = await this.client.transaction(this.call.user, operation);
    const sim = await this.client.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
    if (rpc.Api.isSimulationRestore(sim))
      throw new Error("Ledger entries require restoration before execution");
    if (!sim.result)
      throw new Error("Simulation returned no invocation result");
    const authTree = parseAuthTree(sim.result.auth);
    const autoBounds = findAutoBounds(
      authTree,
      this.call.user,
      this.client.deployments,
    );
    const missingBounds = autoBounds.filter(
      (suggestion) =>
        probe ||
        !bounds.some(
          (bound) =>
            bound.token === suggestion.token &&
            bound.subject === suggestion.subject,
        ),
    );
    const expectedDeltas = probe
      ? []
      : readDeltas(
          sim.events
            .filter((event) => event.inSuccessfulContractCall)
            .map((event) => event.event),
          this.client.deployments.guard,
          bounds.length,
        );
    const plan: SimulationPlan = {
      authTree,
      autoBounds,
      missingBounds,
      expectedDeltas,
    };
    return { tx, sim, plan, bounds };
  }

  async simulate(): Promise<SimulationPlan> {
    return (await this.prepare(true)).plan;
  }

  /** Assemble the same simulation shown in the signing review. Missing bounds block assembly. */
  async review() {
    const { tx, sim, plan } = await this.prepare(false);
    return {
      plan,
      transaction: plan.missingBounds.length
        ? null
        : rpc.assembleTransaction(tx, sim).build(),
    };
  }

  private async buildPrepared() {
    const { tx, sim, plan, bounds } = await this.prepare(false);
    if (plan.missingBounds.length)
      throw new MissingBoundError(plan.missingBounds);
    return { transaction: rpc.assembleTransaction(tx, sim).build(), bounds };
  }

  async build(): Promise<Transaction> {
    return (await this.buildPrepared()).transaction;
  }

  async send(options: SendOptions): Promise<SendResult> {
    const { transaction, bounds } = await this.buildPrepared();
    return this.client.submit(transaction, options, bounds);
  }
}

export class UnguardedCall {
  constructor(
    private readonly client: Vigilis,
    private readonly call: Call,
  ) {}

  async build(): Promise<Transaction> {
    const operation = new Contract(this.call.target).call(
      this.call.func,
      ...encodeArgs(this.call.args),
    );
    const tx = await this.client.transaction(this.call.user, operation);
    return this.client.server.prepareTransaction(tx);
  }

  async send(options: SendOptions): Promise<SendResult> {
    return this.client.submit(await this.build(), options);
  }
}
