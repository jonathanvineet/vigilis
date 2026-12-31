"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { legacyHashRedirects } from "../../content/site-content";

/**
 * Published links point at "/#compare", "/#guarded" and "/#faucet". Hashes never
 * reach the server, so forward them to the demo page on the client.
 */
export function LegacyHashRedirect() {
  const router = useRouter();
  useEffect(() => {
    const forward = () => {
      const target = legacyHashRedirects[window.location.hash];
      if (target) router.replace(target);
    };
    forward();
    window.addEventListener("hashchange", forward);
    return () => window.removeEventListener("hashchange", forward);
  }, [router]);
  return null;
}
