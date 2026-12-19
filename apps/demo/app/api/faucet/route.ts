import { NextResponse } from "next/server";
import { StrKey } from "@stellar/stellar-sdk";
import { FAUCET_GRANTS } from "../../../lib/faucet-grants";
import { claimTokens, configuredIssuer, FaucetError } from "./service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    { available: configuredIssuer() !== null, grants: FAUCET_GRANTS },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Expected a JSON request." },
      { status: 400 },
    );
  }
  if (
    typeof body !== "object" ||
    body === null ||
    !("address" in body) ||
    typeof body.address !== "string" ||
    !StrKey.isValidEd25519PublicKey(body.address)
  )
    return NextResponse.json(
      { error: "Enter a valid Stellar account address." },
      { status: 400 },
    );
  const issuer = configuredIssuer();
  if (!issuer)
    return NextResponse.json(
      { error: "The testnet token faucet is not configured." },
      { status: 503 },
    );
  try {
    return NextResponse.json(await claimTokens(body.address, issuer));
  } catch (error) {
    if (error instanceof FaucetError)
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    return NextResponse.json(
      {
        error:
          "The testnet faucet is temporarily unavailable. Try again shortly.",
      },
      { status: 503 },
    );
  }
}
