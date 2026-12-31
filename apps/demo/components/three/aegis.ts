import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const AEGIS_SEGMENTS = 12;
/** Fraction of each segment's arc left open as an engraved seam between plates. */
const SEAM = 0.045;

/**
 * Cross-section of one bronze plate (x = radius, y = height) at unit radius:
 * bevelled outer face with an engraved centre groove, a raised lip and a
 * hollowed inner face. Counter-clockwise so lathe normals face outward.
 */
const PROFILE: Array<[number, number]> = [
  [0.962, -0.05],
  [0.986, -0.05],
  [1.0, -0.038],
  [1.0, -0.013],
  [0.991, -0.008],
  [0.991, 0.008],
  [1.0, 0.013],
  [1.0, 0.038],
  [0.986, 0.05],
  [0.962, 0.05],
  [0.954, 0.034],
  [0.954, -0.034],
  [0.962, -0.05],
];

/**
 * One segment: a lathe-turned arc of the profile, solid end caps, and a row of
 * raised rivets along the upper and lower bands. Arc starts at phi = 0 (+Z) and
 * runs toward +X, matching THREE.LatheGeometry.
 */
export function createAegisSegmentGeometry(segments = AEGIS_SEGMENTS): THREE.BufferGeometry {
  const arc = ((Math.PI * 2) / segments) * (1 - SEAM);
  const pts = PROFILE.map(([r, y]) => new THREE.Vector2(r, y));
  const lathe = new THREE.LatheGeometry(pts, 28, 0, arc);

  const shape = new THREE.Shape(pts.slice(0, -1));
  const capStart = new THREE.ShapeGeometry(shape);
  capStart.rotateY(0 - Math.PI / 2);
  const capEnd = new THREE.ShapeGeometry(shape);
  capEnd.rotateX(Math.PI); // profile is symmetric in y: flips the normal only
  capEnd.rotateY(arc - Math.PI / 2);

  const parts: THREE.BufferGeometry[] = [lathe, capStart, capEnd];
  const rivetsPerRow = 4;
  for (let row = -1; row <= 1; row += 2) {
    for (let k = 0; k < rivetsPerRow; k++) {
      const phi = ((k + 0.5) / rivetsPerRow) * arc;
      const rivet = new THREE.SphereGeometry(0.0085, 10, 6);
      rivet.scale(0.7, 1, 1);
      rivet.translate(1.0, row * 0.026, 0);
      // move from +X (phi = pi/2 in lathe terms) to phi
      rivet.rotateY(phi - Math.PI / 2);
      parts.push(rivet);
    }
  }
  const nonIndexed = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute("uv");
    return n;
  });
  const merged = mergeGeometries(nonIndexed, false);
  parts.forEach((g) => g.dispose());
  if (!merged) throw new Error("aegis: geometry merge failed");
  merged.computeBoundingSphere();
  return merged;
}

/** Arc length (radians) covered by one segment, for animating around its middle. */
export function aegisSegmentArc(segments = AEGIS_SEGMENTS): number {
  return ((Math.PI * 2) / segments) * (1 - SEAM);
}
