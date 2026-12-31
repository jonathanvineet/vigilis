"use client";

import { useState } from "react";
import { scValToNative } from "@stellar/stellar-sdk";
import {
  I128_MAX,
  Vigilis,
  type AuthNode,
  type SendResult,
} from "@vigilis/sdk";
import deployments from "../../../deployments/testnet.json";
import {
  boundLabel,
  contractName,
  decodeReview,
  formatUnits,
  prepareGuardedReview,
  scenarios,
  submitReviewed,
  tokenName,
  type GuardDraft,
  type PreparedReview,
  type Scenario,
} from "../lib/guarded-review";
import { errorMessage, requireTestnetAccount } from "../lib/varial";

const client = new Vigilis({ deployments });
const explorer = "https://stellar.expert/explorer/testnet";

function formattedArgs(args: AuthNode["args"]) {
  return JSON.stringify(
    args.map((arg) => scValToNative(arg)),
    (_, value) => (typeof value === "bigint" ? value.toString() : value),
    2,
  );
}

function AuthorizationTree({ nodes }: { nodes: AuthNode[] }) {
  if (!nodes.length)
    return <p className="muted">No authorization entries returned.</p>;
  return (
    <ul className="auth-tree">
      {nodes.map((node, index) => (
        <li key={index}>
          <details open>
            <summary>
              <span>{contractName(node.contract)}</span>
              <code>{node.func ?? "Host function"}</code>
            </summary>
            {node.contract && (
              <code className="auth-address">{node.contract}</code>
            )}
            <details className="raw-args">
              <summary>Arguments</summary>
              <pre>{formattedArgs(node.args)}</pre>
            </details>
            {node.children.length > 0 && (
              <AuthorizationTree nodes={node.children} />
            )}
          </details>
        </li>
      ))}
    </ul>
  );
}

export default function GuardedSigning({
  address,
  readOnly,
  onTogglePreview,
  onSettled,
}: {
  address: string;
  readOnly: boolean;
  onTogglePreview?: () => void;
  onSettled: () => void;
}) {
  const [draft, setDraft] = useState<GuardDraft>({
    scenario: "soroswap",
    amount: "1",
    minimum: "0.9",
    goldProtection: true,
  });
  const [review, setReview] = useState<PreparedReview | null>(null);
  const [result, setResult] = useState<SendResult | null>(null);
  const [busy, setBusy] = useState<"simulating" | "signing" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const decoded = review?.unsignedXdr
    ? decodeReview(review.unsignedXdr, address)
    : null;

  function update(patch: Partial<GuardDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setReview(null);
    setResult(null);
    setError(null);
  }

  async function simulate() {
    setBusy("simulating");
    setError(null);
    setReview(null);
    setResult(null);
    try {
      if (!readOnly) await requireTestnetAccount(address);
      const prepared = await prepareGuardedReview(client, address, draft);
      if (prepared.unsignedXdr) decodeReview(prepared.unsignedXdr, address);
      setReview(prepared);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(null);
    }
  }

  async function sign() {
    if (readOnly || !review?.unsignedXdr || busy || result) return;
    setBusy("signing");
    setError(null);
    try {
      setResult(await submitReviewed(client, address, review.unsignedXdr));
      onSettled();
    } catch (cause) {
      setError(errorMessage(cause));
      setReview(null);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      className="account-panel guarded-panel"
      id="guarded"
      aria-labelledby="guarded-title"
    >
      <div className="panel-heading">
        <div>
          <h2 id="guarded-title">Guarded transaction</h2>
          <p>
            Define your limits and review the exact transaction before signing
            with Varial.
          </p>
        </div>
        {onTogglePreview && (
          <button
            className="secondary-button"
            disabled={busy !== null}
            onClick={onTogglePreview}
          >
            {readOnly ? "Use my wallet" : "Preview with the demo account"}
          </button>
        )}
      </div>
      {readOnly && (
        <div className="notice warning" role="status">
          Read-only preview using the public testnet demo account. Connect and
          fund your own wallet to sign and submit.
        </div>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void simulate();
        }}
        className="guard-form"
      >
        <fieldset disabled={busy !== null}>
          <label className="guard-field">
            Target contract
            <select
              value={draft.scenario}
              onChange={(event) =>
                update({ scenario: event.target.value as Scenario })
              }
            >
              {scenarios.map((scenario) => (
                <option
                  key={scenario.id}
                  value={scenario.id}
                  disabled={!scenario.target}
                >
                  {scenario.label}
                </option>
              ))}
            </select>
          </label>
          <div className="guard-inputs">
            <label className="guard-field">
              Maximum vUSDC spend
              <input
                inputMode="decimal"
                value={draft.amount}
                onChange={(event) => update({ amount: event.target.value })}
                required
              />
            </label>
            {draft.scenario !== "vault" && (
              <label className="guard-field">
                Minimum vEURC received
                <input
                  inputMode="decimal"
                  value={draft.minimum}
                  onChange={(event) => update({ minimum: event.target.value })}
                  required
                />
              </label>
            )}
          </div>
          <label className="guard-check">
            <input
              type="checkbox"
              checked={draft.goldProtection}
              onChange={(event) =>
                update({ goldProtection: event.target.checked })
              }
            />{" "}
            Preserve vGOLD balance
          </label>
          <p className="muted guard-note">
            {draft.scenario === "vault"
              ? "This test fixture also pulls vGOLD. Simulation checks for uncovered token movements."
              : "The target’s minimum output is set to zero for this demo. VIGILIS enforces your independent limits."}
          </p>
        </fieldset>
        <button
          className="primary-button"
          disabled={busy !== null}
          type="submit"
        >
          {busy === "simulating" ? "Simulating…" : "Review transaction"}
        </button>
      </form>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {review && (
        <div className="signing-review">
          {decoded ? (
            <>
              <div className="review-heading">
                <h3>Bounds to be signed</h3>
                <span className="connection-pill connected">
                  <span className="status-dot" /> Simulation passed
                </span>
              </div>
              <p className="muted guard-note">
                These limits are decoded from the transaction that Varial will
                sign. If any bound fails on-chain, the call reverts.
              </p>
              <div className="signed-bounds">
                {decoded.bounds.map((bound, index) => (
                  <div
                    className="signed-bound"
                    key={`${bound.token}:${bound.subject}`}
                  >
                    <div>
                      <strong>{boundLabel(bound)}</strong>
                      <code>
                        {formatUnits(bound.min, bound.token, true)} ≤ Δ ≤{" "}
                        {bound.max === I128_MAX
                          ? "unlimited"
                          : formatUnits(bound.max, bound.token, true)}
                      </code>
                      <code>
                        {bound.subject === address
                          ? readOnly
                            ? "Demo account"
                            : "Your wallet"
                          : bound.subject}
                      </code>
                    </div>
                    <div className="expected-delta">
                      <span>Simulated change</span>
                      <strong>
                        {formatUnits(
                          review.plan.expectedDeltas[index],
                          bound.token,
                          true,
                        )}{" "}
                        {tokenName(bound.token)}
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
              <dl className="review-meta">
                <dt>Target</dt>
                <dd>
                  {contractName(decoded.target)}
                  <code>{decoded.target}</code>
                </dd>
                <dt>Function</dt>
                <dd>
                  <code>{decoded.func}</code>
                </dd>
                <dt>Expires at ledger</dt>
                <dd>
                  <code>{decoded.expiresLedger}</code>
                </dd>
                <dt>Transaction fee</dt>
                <dd>
                  {formatUnits(BigInt(decoded.fee), deployments.tokens.XLM.sac)}{" "}
                  XLM
                </dd>
                <dt>Transaction hash</dt>
                <dd>
                  <code>{decoded.hash}</code>
                </dd>
              </dl>
              <details className="raw-args">
                <summary>View unsigned XDR</summary>
                <textarea readOnly value={review.unsignedXdr ?? ""} rows={4} />
              </details>
            </>
          ) : (
            <div className="notice warning" role="alert">
              <strong>Signing blocked: missing bounds</strong>
              <ul>
                {review.plan.missingBounds.map((bound) => (
                  <li key={`${bound.token}:${bound.subject}`}>
                    {tokenName(bound.token)} can leave this account (suggested
                    minimum change {formatUnits(bound.min, bound.token, true)}).
                    Add a bound and review again.
                  </li>
                ))}
              </ul>
            </div>
          )}
          <h3 className="auth-title">Authorization tree</h3>
          <AuthorizationTree
            nodes={decoded?.authTree ?? review.plan.authTree}
          />
          {decoded && !readOnly && (
            <button
              className="primary-button approval-button"
              disabled={busy !== null || result !== null}
              onClick={() => void sign()}
            >
              {busy === "signing"
                ? "Awaiting wallet / ledger…"
                : result
                  ? "Transaction completed"
                  : "Sign and submit with Varial"}
            </button>
          )}
          {result && (
            <div
              className={`notice ${result.status === "SUCCESS" ? "success" : "error"}`}
              role="status"
            >
              <strong>
                {result.status === "SUCCESS"
                  ? "Transaction confirmed — all bounds satisfied"
                  : result.status === "VIOLATED"
                    ? `Transaction reverted — ${boundLabel(result.bound)}`
                    : result.status === "TARGET_FAILED"
                      ? "Target contract failed"
                      : `Transaction rejected — ${result.name}`}
              </strong>
              {result.status === "SUCCESS" && decoded && (
                <ul>
                  {result.deltas.map((delta, index) => (
                    <li key={index}>
                      {tokenName(decoded.bounds[index].token)}{" "}
                      {formatUnits(delta, decoded.bounds[index].token, true)}
                    </li>
                  ))}
                </ul>
              )}
              {result.hash && (
                <p>
                  <a
                    href={`${explorer}/tx/${result.hash}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View transaction on Stellar Expert
                  </a>
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
