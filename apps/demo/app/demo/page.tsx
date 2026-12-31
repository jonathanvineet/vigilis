import type { Metadata } from "next";
import { SiteFooter } from "../../components/site/SiteFooter";
import { SiteHeader } from "../../components/site/SiteHeader";
import DemoApp from "./demo-app";

export const metadata: Metadata = {
  title: "VIGILIS demo: run a guarded swap on Stellar Testnet",
  description:
    "Connect Varial, get test tokens, then send the same swap with and without the VIGILIS guard and compare the ledger. Works read-only without a wallet.",
};

export default function DemoPage() {
  return (
    <>
      <SiteHeader />
      <main>
        <DemoApp />
      </main>
      <SiteFooter walletLine />
    </>
  );
}
