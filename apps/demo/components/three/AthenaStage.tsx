"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { AthenaPoster } from "./AthenaPoster";
import type { AthenaSceneProps } from "./types";

/** The WebGL scene, code-split and never rendered on the server. */
export const AthenaSceneLazy = dynamic(() => import("./AthenaScene"), {
  ssr: false,
  loading: () => <AthenaPoster aria-hidden />,
});

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Drop-in hero object: renders the poster on the server, then upgrades to the
 * live 3D scene on the client unless WebGL is missing or the user prefers
 * reduced motion (then the poster stays).
 */
export function Athena(props: AthenaSceneProps) {
  const [mode, setMode] = useState<"pending" | "live" | "poster">("pending");

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const decide = () => setMode(!mq.matches && hasWebGL() ? "live" : "poster");
    decide();
    mq.addEventListener("change", decide);
    return () => mq.removeEventListener("change", decide);
  }, []);

  if (mode === "live") return <AthenaSceneLazy {...props} />;
  return (
    <div className={props.className} style={{ position: "relative", width: "100%", height: "100%" }}>
      <AthenaPoster aria-hidden={mode === "pending"} />
    </div>
  );
}
