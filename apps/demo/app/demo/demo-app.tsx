"use client";

import { useEffect, useState } from "react";
import GuardedSigning from "../guarded-signing";
import ScenarioComparison from "../scenario-comparison";
import deployments from "../../../../deployments/testnet.json";
import { useVarialWallet } from "../../lib/use-varial-wallet";
import { errorMessage, isTestnet, type WalletSession } from "../../lib/varial";
import {
  claimDemoTokens,
  FAUCET_GRANTS,
  getFaucetAvailability,
  type FaucetClaim,
} from "../../lib/faucet";
import {
  addDemoTrustlines,
  fundTestnetAccount,
  loadTestnetAccount,
  type TestnetAccount,
} from "../../lib/testnet-account";
import {
  demoIntro,
  demoReceipts,
  demoSteps,
  links,
  nav,
  walletStates,
} from "../../content/site-content";
import { TxLink } from "../../components/site/TxLink";

const explorer = "https://stellar.expert/explorer/testnet";

function displayBalance(balance: string) {
  return balance.includes(".")
    ? balance.replace(/0+$/, "").replace(/\.$/, "")
    : balance;
}

function WalletAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="address-block">
      <span className="field-label">Public address</span>
      <div className="address-row">
        <code>{address}</code>
        <button className="text-button" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function TestnetAccountPanel({ session }: { session: WalletSession }) {
  const [account, setAccount] = useState<TestnetAccount | null>(null);
  const [busy, setBusy] = useState<
    "loading" | "funding" | "trustlines" | "claiming" | null
  >("loading");
  const [error, setError] = useState<string | null>(null);
  const [hash, setHash] = useState<string | null>(null);
  const [faucetAvailable, setFaucetAvailable] = useState<boolean | null>(null);
  const [claim, setClaim] = useState<FaucetClaim | null>(null);

  useEffect(() => {
    let active = true;
    loadTestnetAccount(session.address)
      .then((result) => {
        if (active) setAccount(result);
      })
      .catch((cause) => {
        if (active) setError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setBusy(null);
      });
    getFaucetAvailability()
      .then((available) => {
        if (active) setFaucetAvailable(available);
      })
      .catch(() => {
        if (active) setFaucetAvailable(false);
      });
    return () => {
      active = false;
    };
  }, [session.address]);

  async function run(
    action: "loading" | "funding" | "trustlines" | "claiming",
  ) {
    if (busy) return;
    setBusy(action);
    setError(null);
    try {
      if (action === "funding") await fundTestnetAccount(session.address);
      if (action === "trustlines")
        setHash(await addDemoTrustlines(session.address));
      if (action === "claiming")
        setClaim(await claimDemoTokens(session.address));
      if (action === "loading")
        setFaucetAvailable(await getFaucetAvailability());
      setAccount(await loadTestnetAccount(session.address));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="account-panel" aria-labelledby="account-heading">
      <div className="panel-heading">
        <div>
          <h2 id="account-heading">Testnet account</h2>
          <p>Balances and trustlines for the VIGILIS demo assets.</p>
        </div>
        <button
          className="secondary-button"
          onClick={() => run("loading")}
          disabled={busy !== null}
        >
          {busy === "loading" ? "Loading…" : "Refresh"}
        </button>
      </div>

      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {!account && busy === "loading" && (
        <p className="muted status-message" role="status">
          Reading your account from Stellar Testnet…
        </p>
      )}
      {account && !account.funded && (
        <div className="setup-prompt">
          <div>
            <h3>Activate your testnet account</h3>
            <p>Fund this address with test XLM using Stellar Friendbot.</p>
          </div>
          <button
            className="primary-button"
            disabled={busy !== null}
            onClick={() => run("funding")}
          >
            {busy === "funding" ? "Requesting test XLM…" : "Get test XLM"}
          </button>
        </div>
      )}

      {account?.funded && (
        <>
          <div className="balance-table">
            <div className="balance-header">
              <span>Asset</span>
              <span>Trustline</span>
              <span>Balance</span>
            </div>
            {account.balances.map(({ code, balance }) => (
              <div className="balance-row" key={code}>
                <span className="asset-name">
                  <span className="asset-icon" aria-hidden="true">
                    {code === "XLM" ? "X" : code.slice(1, 2)}
                  </span>
                  {code}
                </span>
                <span className={balance === null ? "muted" : "asset-ready"}>
                  {code === "XLM"
                    ? "Native"
                    : balance === null
                      ? "Missing"
                      : "Active"}
                </span>
                <span className="balance-value">
                  {balance === null ? "—" : displayBalance(balance)}
                </span>
              </div>
            ))}
          </div>
          {account.missingTrustlines.length > 0 ? (
            <div className="setup-prompt">
              <div>
                <h3>Add demo trustlines</h3>
                <p>
                  Approve {account.missingTrustlines.join(", ")} in one Varial
                  transaction. Stellar requires XLM for the account reserve and
                  transaction fee.
                </p>
              </div>
              <button
                className="primary-button"
                disabled={busy !== null}
                onClick={() => run("trustlines")}
              >
                {busy === "trustlines"
                  ? "Waiting for Varial…"
                  : "Add trustlines"}
              </button>
            </div>
          ) : (
            <div className="setup-prompt ready">
              <div>
                <h3>
                  <span className="status-dot" /> Demo trustlines ready
                </h3>
                <p>
                  Claim {FAUCET_GRANTS.vUSDC} vUSDC and {FAUCET_GRANTS.vGOLD}{" "}
                  vGOLD once per testnet account.
                </p>
                {faucetAvailable === false && (
                  <p className="warning-text">
                    The issuer-funded faucet is awaiting configuration.
                  </p>
                )}
                {claim && (
                  <p className="asset-ready" role="status">
                    {claim.status === "claimed"
                      ? "Test tokens sent."
                      : "This account has already claimed its test tokens."}
                    {claim.status === "claimed" && (
                      <>
                        {" "}
                        <a
                          href={`${explorer}/tx/${claim.hash}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View transaction
                        </a>
                      </>
                    )}
                  </p>
                )}
              </div>
              <button
                className="primary-button"
                disabled={
                  busy !== null || faucetAvailable !== true || claim !== null
                }
                onClick={() => run("claiming")}
              >
                {busy === "claiming"
                  ? "Claiming…"
                  : claim
                    ? "Claimed"
                    : "Claim test tokens"}
              </button>
            </div>
          )}
          {hash && (
            <p className="notice success" role="status">
              Trustlines confirmed.{" "}
              <a
                href={`${explorer}/tx/${hash}`}
                target="_blank"
                rel="noreferrer"
              >
                View transaction
              </a>
            </p>
          )}
          <a
            className="account-link"
            href={`${explorer}/account/${session.address}`}
            target="_blank"
            rel="noreferrer"
          >
            View account on Stellar Expert <span aria-hidden="true">↗</span>
          </a>
        </>
      )}
    </section>
  );
}

type Step = (typeof demoSteps)[number];

function StepBlock({
  step,
  anchor = true,
  children,
}: {
  step: Step;
  anchor?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      id={anchor ? step.anchor : undefined}
      aria-labelledby={`step-${step.n}-title`}
      className="demo-step grid gap-8 border-t border-line py-14 lg:grid-cols-12 lg:gap-8 lg:py-20"
    >
      <header className="lg:col-span-4">
        <p className="placard">
          <span className="text-bronze">Step {step.n}</span> of {demoSteps.length}
        </p>
        <h2
          id={`step-${step.n}-title`}
          className="headline mt-4 text-[clamp(1.9rem,2.8vw,2.6rem)]"
        >
          {step.title}
        </h2>
        <p className="mt-4 max-w-[40ch] text-[15px] text-marble/90">
          {step.helper}
        </p>
        {step.detail?.map((line) => (
          <p key={line} className="mt-3 max-w-[40ch] text-[14px] text-muted">
            {line}
          </p>
        ))}
      </header>
      <div className="min-w-0 lg:col-span-8">{children}</div>
    </section>
  );
}

function Receipts() {
  return (
    <ol className="border-b border-line">
      {demoReceipts.map((tx) => (
        <li key={tx.hash}>
          <TxLink tx={tx} />
          <p className="-mt-2 pb-3 pl-0 font-mono text-[11px] uppercase tracking-[0.12em] text-faint sm:pl-[5.5rem]">
            {tx.guarded === null
              ? "Setup"
              : tx.guarded
                ? "Guarded"
                : "Unguarded"}
            {tx.fixture ? " · test fixture" : " · Soroswap, unmodified"}
          </p>
        </li>
      ))}
    </ol>
  );
}

export default function DemoApp() {
  const [balanceRevision, setBalanceRevision] = useState(0);
  const [preview, setPreview] = useState(false);
  const { wallet, busy, error, connect, disconnect, refresh } =
    useVarialWallet();
  const session = wallet.status === "connected" ? wallet.session : null;
  const ready = session !== null && isTestnet(session);
  const readOnly = !ready || preview;
  const signingAddress = readOnly
    ? deployments.demoAccounts.user
    : session.address;
  const step = (n: number) => demoSteps[n - 1];

  return (
    <>
      <div className="mx-auto max-w-[1440px] px-5 pt-16 sm:px-8 lg:px-12 lg:pt-24">
        <p className="placard">{nav.network}</p>
        <h1 className="display mt-5 max-w-[16ch] text-[clamp(2.8rem,7vw,6.5rem)]">
          {demoIntro.headline}
        </h1>
        <div className="mt-8 grid gap-6 pb-14 lg:grid-cols-12">
          <p className="max-w-[52ch] text-[17px] text-marble/90 lg:col-span-6">
            {demoIntro.sub}
          </p>
          <p className="max-w-[52ch] text-[14px] text-muted lg:col-span-5 lg:col-start-8">
            {demoIntro.noWallet}{" "}
            <a href="#compare" className="text-bronze underline-offset-4">
              Go to step 3
            </a>
          </p>
        </div>
      </div>

      <nav
        aria-label="Demo steps"
        className="sticky top-0 z-30 border-y border-line bg-ink/95 backdrop-blur"
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
          <ol className="flex min-w-0 items-center gap-1 overflow-x-auto py-2 text-[13px] [scrollbar-width:none]">
            {demoSteps.map((s) => (
              <li key={s.anchor} className="shrink-0">
                <a
                  href={`#${s.anchor}`}
                  className="flex min-h-11 items-center gap-2 px-2 text-muted no-underline hover:text-marble"
                >
                  <span className="font-mono text-[11px] text-bronze">
                    {s.n}
                  </span>
                  <span className="hidden md:inline">{s.title}</span>
                </a>
              </li>
            ))}
          </ol>
          <div className="flex shrink-0 items-center gap-3">
            {ready && (
              <button
                className="text-button hidden sm:inline-flex"
                onClick={() => setPreview((value) => !value)}
              >
                {readOnly ? "Use my wallet" : "Preview with the demo account"}
              </button>
            )}
            <span
              className={`connection-pill ${
                session ? (ready ? "connected" : "mismatch") : ""
              }`}
            >
              <span className="status-dot" />
              {session
                ? ready
                  ? "Connected"
                  : "Wrong network"
                : "Not connected"}
            </span>
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <StepBlock step={step(1)}>
          <section className="wallet-panel" aria-labelledby="wallet-heading">
            <div className="panel-heading">
              <div className="wallet-heading">
                <div className="wallet-symbol" aria-hidden="true">
                  <span>V</span>
                </div>
                <div>
                  <h3 id="wallet-heading" className="text-[16px] font-medium">
                    Varial
                  </h3>
                  <p>Stellar browser wallet</p>
                </div>
              </div>
              {session && (
                <span
                  className={
                    ready
                      ? "connection-pill connected"
                      : "connection-pill mismatch"
                  }
                >
                  <span className="status-dot" />
                  {ready ? "Connected" : "Wrong network"}
                </span>
              )}
            </div>

            {session ? (
              <div className="grid gap-x-8 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <div className="min-w-0">
                  <WalletAddress
                    key={session.address}
                    address={session.address}
                  />
                  <div className="wallet-network">
                    <span className="field-label">Active network</span>
                    <span className={ready ? "asset-ready" : "warning-text"}>
                      {ready
                        ? "Stellar Testnet"
                        : session.network || "Unknown network"}
                    </span>
                  </div>
                </div>
                <button
                  className="secondary-button disconnect-button"
                  disabled={busy}
                  onClick={disconnect}
                >
                  {busy ? "Disconnecting…" : "Disconnect wallet"}
                </button>
                {!ready && (
                  <p className="notice warning sm:col-span-2" role="alert">
                    {walletStates.wrongNetwork}
                  </p>
                )}
              </div>
            ) : (
              <div className="connect-area">
                {wallet.status === "checking" ? (
                  <p role="status" className="muted">
                    {walletStates.checking}
                  </p>
                ) : wallet.status === "missing" ? (
                  <>
                    <p>{walletStates.missing}</p>
                    <a
                      className="primary-button"
                      href={links.varial}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {walletStates.missingAction}{" "}
                      <span aria-hidden="true">↗</span>
                    </a>
                    <button
                      className="secondary-button"
                      disabled={busy}
                      onClick={refresh}
                    >
                      Check again
                    </button>
                  </>
                ) : (
                  <>
                    {wallet.status === "error" && (
                      <p className="notice error" role="alert">
                        {wallet.message}
                      </p>
                    )}
                    <p>{walletStates.disconnected}</p>
                    <button
                      className="primary-button"
                      disabled={busy}
                      onClick={connect}
                    >
                      {busy ? "Connecting…" : walletStates.connectAction}
                    </button>
                  </>
                )}
              </div>
            )}
            {error && (
              <p className="notice error" role="alert">
                {error}
              </p>
            )}
          </section>
        </StepBlock>

        <StepBlock step={step(2)}>
          {ready ? (
            <TestnetAccountPanel
              key={`${session.address}:${balanceRevision}`}
              session={session}
            />
          ) : (
            <div className="rounded-[22px] border border-line bg-surface p-6 sm:p-8">
              <p className="placard">Locked</p>
              <p className="mt-3 text-[15px] text-marble">
                Connect Varial on Stellar Testnet first.
              </p>
              <p className="mt-2 text-[14px] text-muted">
                Then activate the account, add the demo trustlines and claim{" "}
                {FAUCET_GRANTS.vUSDC} vUSDC and {FAUCET_GRANTS.vGOLD} vGOLD
                here.
              </p>
              <a href="#connect" className="btn btn-line mt-5">
                Go to step 1
              </a>
            </div>
          )}
        </StepBlock>

        <StepBlock step={step(3)} anchor={false}>
          <ScenarioComparison address={signingAddress} readOnly={readOnly} />
        </StepBlock>

        <StepBlock step={step(4)} anchor={false}>
          <GuardedSigning
            key={`${signingAddress}:${readOnly}`}
            address={signingAddress}
            readOnly={readOnly}
            onTogglePreview={
              ready ? () => setPreview((value) => !value) : undefined
            }
            onSettled={() => setBalanceRevision((revision) => revision + 1)}
          />
        </StepBlock>

        <StepBlock step={step(5)}>
          <Receipts />
        </StepBlock>
      </div>
    </>
  );
}
