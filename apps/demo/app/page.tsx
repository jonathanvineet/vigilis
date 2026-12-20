"use client";

import { useEffect, useState } from "react";
import GuardedSigning from "./guarded-signing";
import ScenarioComparison from "./scenario-comparison";
import deployments from "../../../deployments/testnet.json";
import { useVarialWallet } from "../lib/use-varial-wallet";
import { errorMessage, isTestnet, type WalletSession } from "../lib/varial";
import {
  claimDemoTokens,
  FAUCET_GRANTS,
  getFaucetAvailability,
  type FaucetClaim,
} from "../lib/faucet";
import {
  addDemoTrustlines,
  fundTestnetAccount,
  loadTestnetAccount,
  type TestnetAccount,
} from "../lib/testnet-account";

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
            <div className="setup-prompt ready" id="faucet">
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

export default function Home() {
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

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            V
          </span>
          <span>VIGILIS</span>
        </div>
        <span className="network-label">
          <span className="status-dot" /> Stellar Testnet
        </span>
      </header>

      <div className="workspace">
        <div className="page-intro">
          <h1>{session ? "Your wallet" : "Connect your wallet"}</h1>
          <p>
            Use Varial to authorize your Stellar transactions and enforce your
            outcome guarantees with VIGILIS.
          </p>
        </div>
        <section className="wallet-panel" aria-labelledby="wallet-heading">
          <div className="panel-heading">
            <div className="wallet-heading">
              <div className="wallet-symbol" aria-hidden="true">
                <span>V</span>
              </div>
              <div>
                <h2 id="wallet-heading">Varial</h2>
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
            <>
              <WalletAddress key={session.address} address={session.address} />
              <div className="wallet-network">
                <span className="field-label">Active network</span>
                <span className={ready ? "asset-ready" : "warning-text"}>
                  {ready
                    ? "Stellar Testnet"
                    : session.network || "Unknown network"}
                </span>
              </div>
              {!ready && (
                <p className="notice warning" role="alert">
                  Open Varial and switch to Stellar Testnet. The demo will
                  update when your wallet switches networks.
                </p>
              )}
              <button
                className="secondary-button disconnect-button"
                disabled={busy}
                onClick={disconnect}
              >
                {busy ? "Disconnecting…" : "Disconnect wallet"}
              </button>
            </>
          ) : (
            <div className="connect-area">
              {wallet.status === "checking" ? (
                <p role="status" className="muted">
                  Checking for Varial…
                </p>
              ) : wallet.status === "missing" ? (
                <>
                  <p>
                    Install Varial in your browser to connect your Stellar
                    account.
                  </p>
                  <a
                    className="primary-button"
                    href="https://varialwallet.com/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Get Varial <span aria-hidden="true">↗</span>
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
                  <p>
                    Approve the connection in Varial to access your public
                    address.
                  </p>
                  <button
                    className="primary-button"
                    disabled={busy}
                    onClick={connect}
                  >
                    {busy ? "Connecting…" : "Connect Varial"}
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

        <GuardedSigning
          key={`${signingAddress}:${readOnly}`}
          address={signingAddress}
          readOnly={readOnly}
          onTogglePreview={
            ready ? () => setPreview((value) => !value) : undefined
          }
          onSettled={() => setBalanceRevision((revision) => revision + 1)}
        />
        <ScenarioComparison address={signingAddress} readOnly={readOnly} />
        {ready && (
          <TestnetAccountPanel
            key={`${session.address}:${balanceRevision}`}
            session={session}
          />
        )}
        <footer className="workspace-footer">
          VIGILIS uses your wallet to request transaction signatures on Stellar
          Testnet.
        </footer>
      </div>
    </main>
  );
}
