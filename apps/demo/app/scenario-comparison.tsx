"use client";

import { useEffect, useMemo, useState } from "react";
import { Vigilis } from "@vigilis/sdk";
import deployments from "../../../deployments/testnet.json";
import {
  balanceDiff,
  prepareComparison,
  quoteSwap,
  runComparison,
  signComparison,
  type ComparisonReview,
  type ComparisonRun,
  type Lane,
} from "../lib/comparison";
import {
  formatUnits,
  scenarios,
  tokenName,
  type GuardDraft,
  type Scenario,
} from "../lib/guarded-review";
import { errorMessage } from "../lib/varial";

const client = new Vigilis({ deployments });
const explorer = "https://stellar.expert/explorer/testnet";

type AttackStatus = {
  available: boolean;
  scenario: "fixture";
  fixedMoveAmount: string;
  active: { hash: string; action: string } | null;
};

function shortHash(hash: string) {
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

function formatDelta(value: bigint, code: (typeof balanceCodes)[number]) {
  const address = deployments.tokens[code].sac;
  return `${formatUnits(value, address, true)} ${code}`;
}

const balanceCodes = ["vUSDC", "vEURC", "vGOLD", "XLM"] as const;

function SnapshotTable({ run }: { run: ComparisonRun }) {
  const diff = run.after ? balanceDiff(run.before, run.after) : null;
  return (
    <div className="compare-ledger">
      <div className="compare-ledger-head">
        <span>Ledger balance</span>
        <span>Before</span>
        <span>After</span>
        <span>Change</span>
      </div>
      {balanceCodes.map((code) => (
        <div className="compare-ledger-row" key={code}>
          <span>{code}</span>
          <code>
            {formatUnits(
              run.before.balances[code],
              deployments.tokens[code].sac,
            )}
          </code>
          <code>
            {run.after
              ? formatUnits(
                  run.after.balances[code],
                  deployments.tokens[code].sac,
                )
              : "—"}
          </code>
          <code
            className={diff && diff[code] !== 0n ? "compare-change" : "muted"}
          >
            {diff ? formatDelta(diff[code], code) : "Unavailable"}
          </code>
        </div>
      ))}
      <p className="compare-ledger-note">
        Read at ledger {run.before.ledger}
        {run.after
          ? ` → ${run.after.ledger}`
          : "; post-submit read unavailable"}
        .
      </p>
    </div>
  );
}

function ReviewSummary({
  lane,
  review,
}: {
  lane: Lane;
  review: ComparisonReview;
}) {
  if (review.error)
    return (
      <p className="notice error" role="alert">
        {review.error}
      </p>
    );
  return (
    <div className="compare-review">
      <div className="compare-review-title">
        <span>
          {lane === "guarded" ? "Guard envelope" : "Direct contract call"}
        </span>
        <span className={review.unsignedXdr ? "asset-ready" : "warning-text"}>
          {review.unsignedXdr ? "Ready to sign" : "Signing blocked"}
        </span>
      </div>
      {review.quotedOut !== null && (
        <p className="compare-quote">
          Simulated output:{" "}
          <strong>
            {formatUnits(review.quotedOut, deployments.tokens.vEURC.sac)} vEURC
          </strong>
        </p>
      )}
      {lane === "guarded" && review.bounds.length > 0 && (
        <ul className="compare-bounds">
          {review.bounds.map((bound) => (
            <li key={`${bound.token}:${bound.subject}`}>
              {tokenName(bound.token)}:{" "}
              {formatUnits(bound.min, bound.token, true)} to{" "}
              {formatUnits(bound.max, bound.token, true)}
            </li>
          ))}
        </ul>
      )}
      {!review.unsignedXdr && review.missingBounds.length > 0 && (
        <p className="warning-text">
          Missing bounds:{" "}
          {review.missingBounds
            .map((bound) => tokenName(bound.token))
            .join(", ")}
        </p>
      )}
      <details className="raw-args compare-xdr">
        <summary>View reviewed unsigned XDR</summary>
        <textarea readOnly value={review.unsignedXdr ?? ""} rows={3} />
      </details>
    </div>
  );
}

function RunResult({ run }: { run: ComparisonRun }) {
  const ok = run.result.status === "SUCCESS";
  return (
    <div
      className={`compare-result ${ok ? "compare-result-good" : "compare-result-bad"}`}
    >
      <strong>
        {ok
          ? "Confirmed on testnet"
          : `Transaction ${run.result.status.toLowerCase()}`}
      </strong>
      {run.result.hash && (
        <a
          href={`${explorer}/tx/${run.result.hash}`}
          target="_blank"
          rel="noreferrer"
        >
          {shortHash(run.result.hash)} on Stellar Expert
        </a>
      )}
      {run.attackHash && (
        <a
          href={`${explorer}/tx/${run.attackHash}`}
          target="_blank"
          rel="noreferrer"
        >
          Fixture price move: {shortHash(run.attackHash)}
        </a>
      )}
      {run.changedQuote !== null && (
        <span className="muted">
          Quote after fixture move:{" "}
          {formatUnits(run.changedQuote, deployments.tokens.vEURC.sac)} vEURC
        </span>
      )}
      <SnapshotTable run={run} />
      {run.snapshotError && (
        <p className="notice warning">{run.snapshotError}</p>
      )}
    </div>
  );
}

function AttackConsole({ onHash }: { onHash: (hash: string | null) => void }) {
  const [status, setStatus] = useState<AttackStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const response = await fetch("/api/attack");
      const next = (await response.json()) as AttackStatus;
      setStatus(next);
      onHash(next.active?.hash ?? null);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function act(action: "move-price" | "unwind") {
    setBusy(action);
    setError(null);
    try {
      const response = await fetch("/api/attack", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const next = (await response.json()) as AttackStatus & {
        error?: string;
        hash?: string;
      };
      if (!response.ok)
        throw new Error(next.error ?? "Fixture operator action failed.");
      setStatus(next);
      onHash(next.hash ?? null);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="compare-operator">
      <div>
        <h3>Fixture operator (TEST FIXTURE)</h3>
        <p>
          Manual testnet-only price move for the deployed AMM fixture. It never
          targets Soroswap or arbitrary contracts. It only runs on a local
          server with an operator key; on the hosted demo it is off, so use the{" "}
          <a href="#receipts">recorded receipts</a> instead.
        </p>
      </div>
      <div className="operator-status">
        <span className={status?.available ? "asset-ready" : "warning-text"}>
          {status?.available
            ? "Operator key configured"
            : "Operator off on this server. Use the recorded receipts."}
        </span>
        <span className="muted">
          Fixed action: sell 10,000 vUSDC into the fixture
        </span>
      </div>
      <div className="operator-actions">
        <button
          className="secondary-button"
          disabled={!status?.available || busy !== null}
          onClick={() => void act("move-price")}
        >
          {busy === "move-price"
            ? "Moving fixture price…"
            : "Move fixture price"}
        </button>
        <button
          className="text-button"
          disabled={!status?.available || busy !== null || !status?.active}
          onClick={() => void act("unwind")}
        >
          {busy === "unwind" ? "Resetting…" : "Reset fixture"}
        </button>
      </div>
      {status?.active && (
        <p className="muted">
          Last move:{" "}
          <a
            href={`${explorer}/tx/${status.active.hash}`}
            target="_blank"
            rel="noreferrer"
          >
            {shortHash(status.active.hash)}
          </a>
        </p>
      )}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function ScenarioComparison({
  address,
  readOnly,
}: {
  address: string;
  readOnly: boolean;
}) {
  const [draft, setDraft] = useState<GuardDraft>({
    scenario: "fixture",
    amount: "100",
    minimum: "95",
    goldProtection: true,
    compromised: false,
  });
  const [reviews, setReviews] = useState<
    Partial<Record<Lane, ComparisonReview>>
  >({});
  const [runs, setRuns] = useState<Partial<Record<Lane, ComparisonRun>>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attackHash, setAttackHash] = useState<string | null>(null);

  const targetLabel = useMemo(
    () =>
      scenarios.find((item) => item.id === draft.scenario)?.label ??
      draft.scenario,
    [draft.scenario],
  );

  function update(patch: Partial<GuardDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setReviews({});
    setRuns({});
    setError(null);
    setAttackHash(null);
  }

  async function prepare(lane: Lane) {
    setBusy(`prepare-${lane}`);
    setError(null);
    try {
      const prepared = await prepareComparison(client, address, draft, lane);
      setReviews((current) => ({ ...current, [lane]: prepared }));
      setRuns((current) => ({ ...current, [lane]: undefined }));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(null);
    }
  }

  async function signAndSubmit(lane: Lane) {
    const review = reviews[lane];
    if (!review?.unsignedXdr || readOnly) return;
    setBusy(`submit-${lane}`);
    setError(null);
    try {
      const signedXdr = await signComparison(address, review);
      const changedQuote = attackHash
        ? await quoteSwap(client, address, draft.scenario, draft.amount)
        : null;
      const run = await runComparison(
        client,
        address,
        lane,
        review,
        signedXdr,
        changedQuote,
        attackHash,
      );
      setRuns((current) => ({ ...current, [lane]: run }));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      className="account-panel comparison-panel"
      id="compare"
      aria-labelledby="compare-title"
    >
      <div className="panel-heading">
        <div>
          <h2 id="compare-title">Same swap, with and without the guard</h2>
          <p>
            Prepare the same testnet action twice, then compare the ledger—not
            just a simulation quote.
          </p>
        </div>
        <span className="connection-pill">
          <span className="status-dot" /> Testnet
        </span>
      </div>
      {readOnly && (
        <div className="notice warning" role="status">
          Read-only preview. You can inspect both envelopes; connect Varial to
          sign and submit.
        </div>
      )}
      <div className="compare-form">
        <label className="guard-field">
          Target contract
          <select
            value={draft.scenario}
            onChange={(event) =>
              update({ scenario: event.target.value as Scenario })
            }
          >
            {scenarios.map((scenario) => (
              <option key={scenario.id} value={scenario.id}>
                {scenario.label}
              </option>
            ))}
          </select>
        </label>
        <label className="guard-field">
          vUSDC input
          <input
            inputMode="decimal"
            value={draft.amount}
            onChange={(event) => update({ amount: event.target.value })}
          />
        </label>
        <label className="guard-field">
          Minimum vEURC
          <input
            inputMode="decimal"
            value={draft.minimum}
            onChange={(event) => update({ minimum: event.target.value })}
            disabled={draft.scenario === "vault"}
          />
        </label>
        <label className="guard-check">
          <input
            type="checkbox"
            checked={draft.goldProtection}
            onChange={(event) =>
              update({ goldProtection: event.target.checked })
            }
          />{" "}
          Preserve vGOLD too
        </label>
        <label className="guard-check">
          <input
            type="checkbox"
            checked={draft.compromised !== false}
            onChange={(event) => update({ compromised: !event.target.checked })}
          />{" "}
          Set the pool minimum to zero (as a compromised dApp would)
        </label>
      </div>
      <p className="compare-context">
        Review target: <strong>{targetLabel}</strong>. The unguarded lane is a
        transparent baseline; no transaction is signed automatically.
      </p>
      <AttackConsole onHash={setAttackHash} />
      <div className="compare-grid">
        {(["guarded", "unguarded"] as const).map((lane) => {
          const review = reviews[lane];
          const run = runs[lane];
          return (
            <article className={`compare-lane ${lane}`} key={lane}>
              <div className="compare-lane-heading">
                <div>
                  <span className="compare-lane-kicker">
                    {lane === "guarded" ? "Protected path" : "Baseline path"}
                  </span>
                  <h3>
                    {lane === "guarded" ? "VIGILIS guard" : "Direct invocation"}
                  </h3>
                </div>
                <span className="compare-lane-marker">
                  {lane === "guarded" ? "Bounds" : "No bounds"}
                </span>
              </div>
              <p className="muted">
                {lane === "guarded"
                  ? "The signed envelope includes spend, receive, expiry, and optional vGOLD preservation limits."
                  : "The same target call without VIGILIS limits. Use this only to show why the guard matters."}
              </p>
              {review ? (
                <ReviewSummary lane={lane} review={review} />
              ) : (
                <p className="compare-empty">No review prepared yet.</p>
              )}
              <button
                className="secondary-button compare-prepare"
                disabled={busy !== null}
                onClick={() => void prepare(lane)}
              >
                {busy === `prepare-${lane}`
                  ? "Simulating…"
                  : lane === "guarded"
                    ? "Prepare guarded swap"
                    : "Prepare direct swap"}
              </button>
              {review?.unsignedXdr && !readOnly && (
                <button
                  className="primary-button compare-submit"
                  disabled={busy !== null || run !== undefined}
                  onClick={() => void signAndSubmit(lane)}
                >
                  {busy === `submit-${lane}`
                    ? "Awaiting Varial…"
                    : "Sign and submit this lane"}
                </button>
              )}
              {run && <RunResult run={run} />}
            </article>
          );
        })}
      </div>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
