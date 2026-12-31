import type { CSSProperties } from "react";

export const ATHENA_POSTER = "/models/athena-poster.webp";

export interface AthenaPosterProps {
  className?: string;
  style?: CSSProperties;
  "aria-hidden"?: boolean;
}

/**
 * Static frame of the same scene (rendered offline from the real scan, see
 * public/models/README.md). Used before WebGL is ready, without WebGL, and
 * under prefers-reduced-motion. Transparent background, statue centred.
 */
export function AthenaPoster({ className, style, ...rest }: AthenaPosterProps) {
  const hidden = rest["aria-hidden"];
  return (
    <div className={className} style={{ position: "relative", width: "100%", height: "100%", ...style }}>
      <img
        src={ATHENA_POSTER}
        alt={hidden ? "" : "Marble statue of Athena (Minerva of Arezzo) encircled by a bronze ring"}
        aria-hidden={hidden || undefined}
        decoding="async"
        draggable={false}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", objectPosition: "50% 50%" }}
      />
    </div>
  );
}
