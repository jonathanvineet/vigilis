import type { MutableRefObject, RefObject } from "react";

/** Visual state of the Aegis ring (the user's signed bounds). */
export type AthenaState = "idle" | "guarded" | "reverted";

export interface AthenaSceneProps {
  /**
   * Scroll progress 0..1 supplied by the page. Drives the camera dolly and the
   * statue turn: 0 = full figure, front 3/4 · 0.5 = profile · 1 = helmet close-up.
   * Values are clamped and damped inside the scene, so raw scroll values are fine.
   */
  progress: number;
  /**
   * Optional high-frequency alternative to `progress`: if given, the scene reads
   * `progressRef.current` every frame instead of the prop, so the page can update
   * scroll progress without re-rendering React (e.g. from a GSAP/Lenis callback).
   */
  progressRef?: RefObject<number> | MutableRefObject<number>;
  /** idle: ring open and drifting · guarded: ring closes and locks · reverted: flash, then locks. */
  state?: AthenaState;
  className?: string;
}
