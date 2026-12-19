import { requireTestnetAccount } from "./varial";
export { FAUCET_GRANTS } from "./faucet-grants";

export type FaucetClaim =
  { status: "claimed"; hash: string } | { status: "already_claimed" };

export async function getFaucetAvailability(): Promise<boolean> {
  const response = await fetch("/api/faucet", { cache: "no-store" });
  if (!response.ok) throw new Error("Could not check faucet availability.");
  return (await response.json()).available === true;
}

export async function claimDemoTokens(address: string): Promise<FaucetClaim> {
  await requireTestnetAccount(address);
  const response = await fetch("/api/faucet", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address }),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error ?? "Faucet claim failed. Try again.");
  if (result.status === "claimed" && typeof result.hash === "string")
    return result;
  if (result.status === "already_claimed") return result;
  throw new Error("Unexpected faucet response.");
}
