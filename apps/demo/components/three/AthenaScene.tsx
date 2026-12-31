"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, useGLTF } from "@react-three/drei";
import { createBronzeMaterial, createMarbleMaterial } from "./marble";
import { AEGIS_SEGMENTS, aegisSegmentArc, createAegisSegmentGeometry } from "./aegis";
import { AthenaPoster } from "./AthenaPoster";
import type { AthenaSceneProps, AthenaState } from "./types";

export const ATHENA_GLB = "/models/athena.glb";

/*
 * Model space (see public/models/README.md): statue height = 2 units, base on
 * y = 0, centred on its bounding box, facing +Z. Head centre ≈ (0, 1.85, 0.05).
 */

type Key = {
  at: number; // progress at which this key is fully reached
  camAz: number; // camera azimuth around Y (0 = on +Z)
  camR: number; // camera distance from the look target (horizontal)
  camY: number;
  target: [number, number, number];
  statueRot: number; // statue yaw
  ringY: number;
  ringR: number;
};

/**
 * Scroll path: the statue turns a full revolution on her plinth while the camera
 * travels in, so the visitor walks around her as they read. Lights stay with the
 * camera side, so every face of the scan is lit like an exhibit.
 * 0 = front 3/4 full figure · 0.5 = profile, chest up · 0.88 = helmet close-up ·
 * 1 = back to the full figure, front, for the closing call to action.
 */
const TAU = Math.PI * 2;
const KEYS: Key[] = [
  { at: 0, camAz: -0.5, camR: 5.4, camY: 1.35, target: [0, 1.0, 0], statueRot: 0.35, ringY: 1.0, ringR: 0.66 },
  { at: 0.16, camAz: -0.36, camR: 4.6, camY: 1.4, target: [0, 1.05, 0], statueRot: 1.35, ringY: 1.05, ringR: 0.66 },
  { at: 0.32, camAz: -0.28, camR: 3.9, camY: 1.5, target: [0, 1.15, 0], statueRot: 2.45, ringY: 1.12, ringR: 0.64 },
  { at: 0.5, camAz: -0.42, camR: 3.3, camY: 1.55, target: [0, 1.3, 0.03], statueRot: 3.7, ringY: 1.3, ringR: 0.62 },
  { at: 0.66, camAz: -0.3, camR: 2.5, camY: 1.7, target: [0, 1.5, 0.03], statueRot: 4.9, ringY: 1.45, ringR: 0.5 },
  { at: 0.84, camAz: -0.12, camR: 1.3, camY: 1.93, target: [0, 1.82, 0.04], statueRot: TAU + 0.55, ringY: 1.63, ringR: 0.32 },
  { at: 1, camAz: -0.45, camR: 5.0, camY: 1.35, target: [0, 1.0, 0], statueRot: TAU + 0.35, ringY: 1.0, ringR: 0.66 },
];

const smooth = (t: number) => t * t * (3 - 2 * t);

function sampleKeys(p: number, out: Key): Key {
  const x = Math.min(1, Math.max(0, Number.isFinite(p) ? p : 0));
  let i = 0;
  while (i < KEYS.length - 2 && x > KEYS[i + 1].at) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = smooth((x - a.at) / (b.at - a.at));
  const l = THREE.MathUtils.lerp;
  out.at = x;
  out.camAz = l(a.camAz, b.camAz, t);
  out.camR = l(a.camR, b.camR, t);
  out.camY = l(a.camY, b.camY, t);
  out.target = [l(a.target[0], b.target[0], t), l(a.target[1], b.target[1], t), l(a.target[2], b.target[2], t)];
  out.statueRot = l(a.statueRot, b.statueRot, t);
  out.ringY = l(a.ringY, b.ringY, t);
  out.ringR = l(a.ringR, b.ringR, t);
  return out;
}

/** Damped, scroll-driven shared state, written once per frame by <Director/>. */
type Rig = { cur: Key; goal: Key; statueRot: number; ringY: number; ringR: number };

function makeRig(): Rig {
  const k = sampleKeys(0, { ...KEYS[0], target: [...KEYS[0].target] });
  return { cur: { ...k, target: [...k.target] }, goal: { ...k, target: [...k.target] }, statueRot: k.statueRot, ringY: k.ringY, ringR: k.ringR };
}

function Director({ rig, readProgress }: { rig: Rig; readProgress: () => number }) {
  const camera = useThree((s) => s.camera);
  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, dt) => {
    const d = Math.min(dt, 1 / 20);
    sampleKeys(readProgress(), rig.goal);
    const c = rig.cur;
    const g = rig.goal;
    const damp = THREE.MathUtils.damp;
    const L = 3.2;
    c.camAz = damp(c.camAz, g.camAz, L, d);
    c.camR = damp(c.camR, g.camR, L, d);
    c.camY = damp(c.camY, g.camY, L, d);
    c.target = [damp(c.target[0], g.target[0], L, d), damp(c.target[1], g.target[1], L, d), damp(c.target[2], g.target[2], L, d)];
    rig.statueRot = damp(rig.statueRot, g.statueRot, 2.4, d);
    rig.ringY = damp(rig.ringY, g.ringY, 2.6, d);
    rig.ringR = damp(rig.ringR, g.ringR, 2.6, d);

    // a slow breathing drift so the frame never feels frozen
    const t = state.clock.elapsedTime;
    const az = c.camAz + Math.sin(t * 0.21) * 0.025;
    const y = c.camY + Math.sin(t * 0.33) * 0.02;
    camera.position.set(c.target[0] + Math.sin(az) * c.camR, y, c.target[2] + Math.cos(az) * c.camR);
    look.set(c.target[0], c.target[1], c.target[2]);
    camera.lookAt(look);
  });
  return null;
}

function Statue({ rig }: { rig: Rig }) {
  const { scene } = useGLTF(ATHENA_GLB, false, true);
  const group = useRef<THREE.Group>(null);
  const marble = useMemo(() => createMarbleMaterial(), []);
  const model = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.material = marble;
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    return root;
  }, [scene, marble]);

  useEffect(() => () => marble.dispose(), [marble]);

  useFrame(() => {
    if (group.current) group.current.rotation.y = rig.statueRot;
  });

  return (
    <group ref={group}>
      <primitive object={model} />
    </group>
  );
}

/** The Aegis: twelve lathe-turned bronze plates that orbit open, then close and lock. */
function Aegis({ rig, state, rimRef }: { rig: Rig; state: AthenaState; rimRef: RefObject<THREE.SpotLight | null> }) {
  const ring = useRef<THREE.Group>(null);
  const plates = useRef<Array<THREE.Mesh | null>>([]);
  const thread = useRef<THREE.Mesh>(null);
  const shock = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => createAegisSegmentGeometry(), []);
  const bronze = useMemo(() => createBronzeMaterial(), []);
  const shockMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#ff6a3d",
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  const arc = aegisSegmentArc();
  const anim = useRef({ open: 1, spin: 0, flashAt: -100, lockAt: -100, prev: state as AthenaState });
  const stateRef = useRef(state);
  stateRef.current = state;
  const rimBase = useMemo(() => new THREE.Color("#b8c6e8"), []);
  const rimHot = useMemo(() => new THREE.Color("#ff5b3a"), []);
  const emissiveHot = useMemo(() => new THREE.Color("#ff5a36"), []);
  const emissiveGlint = useMemo(() => new THREE.Color("#ffd9a0"), []);

  useEffect(
    () => () => {
      geometry.dispose();
      bronze.dispose();
      shockMat.dispose();
    },
    [geometry, bronze, shockMat],
  );

  useFrame((s, dt) => {
    const d = Math.min(dt, 1 / 20);
    const t = s.clock.elapsedTime;
    const a = anim.current;
    const st = stateRef.current;
    if (st !== a.prev) {
      if (st === "reverted") a.flashAt = t;
      if (st === "guarded") a.lockAt = t;
      a.prev = st;
    }
    const closed = st !== "idle";
    a.open = THREE.MathUtils.damp(a.open, closed ? 0 : 1, closed ? 3.4 : 1.6, d);
    const o = a.open;
    a.spin += d * (0.06 + o * 0.22);

    const flash = Math.exp(-Math.max(0, t - a.flashAt) * 4.5); // reverted: sharp, decays ~0.5 s
    const lock = Math.exp(-Math.max(0, t - a.lockAt) * 6) * (1 - o); // guarded: brief glint as it seats
    const jolt = flash * Math.sin((t - a.flashAt) * 38) * 0.06;

    if (ring.current) {
      ring.current.position.y = rig.ringY + Math.sin(t * 0.7) * 0.03 * o;
      const R = rig.ringR * (1 + o * 0.16 + flash * 0.08);
      // band height follows the radius so the ring stays slender in the close-up
      ring.current.scale.set(R, Math.min(0.85, rig.ringR * 1.25), R);
      ring.current.rotation.x = o * 0.42 + Math.sin(t * 0.4) * 0.05 * o;
      ring.current.rotation.z = o * 0.18 + Math.cos(t * 0.31) * 0.04 * o;
      ring.current.rotation.y = a.spin;
    }

    const step = (Math.PI * 2) / AEGIS_SEGMENTS;
    for (let i = 0; i < AEGIS_SEGMENTS; i++) {
      const m = plates.current[i];
      if (!m) continue;
      const mid = i * step + arc / 2;
      const spread = o * (0.08 + 0.07 * Math.sin(i * 2.3 + t * 0.5)) + jolt;
      m.position.set(Math.sin(mid) * spread, o * Math.sin(i * 1.7 + t * 0.6) * 0.16, Math.cos(mid) * spread);
      m.rotation.set(0, i * step + o * Math.sin(i * 0.9 + t * 0.3) * 0.08, o * Math.sin(i * 1.3 + t * 0.45) * 0.25);
    }

    bronze.emissiveIntensity = flash * 1.6 + lock * 0.5;
    bronze.emissive.copy(flash > lock ? emissiveHot : emissiveGlint);

    if (thread.current) {
      thread.current.visible = o > 0.02;
      (thread.current.material as THREE.MeshBasicMaterial).opacity = 0.22 * o;
    }
    if (shock.current) {
      const age = t - a.flashAt;
      shock.current.visible = age < 1.6;
      shock.current.scale.setScalar(1 + (1 - Math.exp(-age * 3)) * 0.9);
      shockMat.opacity = Math.exp(-age * 3) * 0.9;
    }
    if (rimRef.current) rimRef.current.color.copy(rimBase).lerp(rimHot, flash * 0.85);
  });

  return (
    <group ref={ring}>
      {Array.from({ length: AEGIS_SEGMENTS }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            plates.current[i] = el;
          }}
          geometry={geometry}
          material={bronze}
          castShadow
        />
      ))}
      {/* faint orbit line visible while the plates are open */}
      <mesh ref={thread} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.12, 0.0018, 6, 160]} />
        <meshBasicMaterial color="#c8a96a" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* reverted: expanding shock ring */}
      <mesh ref={shock} rotation={[Math.PI / 2, 0, 0]} material={shockMat} visible={false}>
        <torusGeometry args={[1.0, 0.012, 8, 160]} />
      </mesh>
    </group>
  );
}

function Lights({ rimRef }: { rimRef: RefObject<THREE.SpotLight | null> }) {
  const key = useRef<THREE.SpotLight>(null);
  const rim = rimRef;
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    // spotlights aim at their target object; it must live in the scene graph
    if (key.current) {
      key.current.target.position.set(0, 1.1, 0);
      scene.add(key.current.target);
    }
    if (rim.current) {
      rim.current.target.position.set(0, 1.4, 0);
      scene.add(rim.current.target);
    }
  }, [scene, rim]);
  return (
    <>
      <hemisphereLight args={["#2a2927", "#050505", 0.1]} />
      {/* warm key, upper left, front */}
      <spotLight
        ref={key}
        position={[-4.2, 5.2, -0.9]}
        angle={0.42}
        penumbra={0.8}
        intensity={5}
        decay={0}
        color="#fff4e6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-radius={5}
        shadow-camera-near={2}
        shadow-camera-far={14}
      />
      {/* cool rim from behind right; turns hot on revert */}
      <spotLight ref={rim} position={[3.0, 3.2, -3.6]} angle={0.55} penumbra={1} intensity={4.2} decay={0} color="#b8c6e8" />
      {/* very low warm bounce from below front so the shadow side is not pure black */}
      <pointLight position={[1.6, 0.6, 3.0]} intensity={0.16} decay={0} color="#c9b8a4" />
    </>
  );
}

/** Faint pool of light on the floor so the contact shadow has something to sit on. */
function LightPool() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uColor: { value: new THREE.Color("#3a342c") } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader:
          "uniform vec3 uColor; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float a = pow(clamp(1.0 - d, 0.0, 1.0), 2.2) * 0.55; gl_FragColor = vec4(uColor, a); }",
      }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} material={mat} renderOrder={-1}>
      <planeGeometry args={[3.6, 3.6]} />
    </mesh>
  );
}

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(() => onReady(), [onReady]);
  return null;
}

/** Pauses rendering while the canvas is off-screen. */
function useInView<T extends Element>(ref: RefObject<T | null>) {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return inView;
}

export default function AthenaScene({ progress, progressRef, state = "idle", className }: AthenaSceneProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap);
  const [ready, setReady] = useState(false);
  const markReady = useMemo(() => () => setReady(true), []);
  const rig = useMemo(makeRig, []);
  const rimRef = useRef<THREE.SpotLight>(null);

  // read progress without re-rendering the 3D tree
  const latest = useRef(progress);
  latest.current = progress;
  const readProgress = useMemo(
    () => () => (progressRef && typeof progressRef.current === "number" ? progressRef.current : latest.current),
    [progressRef],
  );

  return (
    <div ref={wrap} className={className} style={{ position: "relative", width: "100%", height: "100%" }}>
      <AthenaPoster
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          opacity: ready ? 0 : 1,
          transition: "opacity 900ms cubic-bezier(.2,.7,.2,1)",
          pointerEvents: "none",
        }}
      />
      <Canvas
        aria-label="Marble statue of Athena encircled by a bronze ring"
        role="img"
        frameloop={inView ? "always" : "never"}
        dpr={[1, 1.75]}
        shadows="percentage"
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        camera={{ fov: 30, near: 0.05, far: 40, position: [0, 1.3, 5.3] }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.toneMappingExposure = 1.0;
        }}
        style={{ position: "absolute", inset: 0, opacity: ready ? 1 : 0, transition: "opacity 900ms cubic-bezier(.2,.7,.2,1)" }}
      >
        <Director rig={rig} readProgress={readProgress} />
        <Lights rimRef={rimRef} />
        {/* local studio reflections (no network): soft boxes for the bronze and marble sheen */}
        <Environment resolution={256} frames={1} environmentIntensity={0.12}>
          <Lightformer form="rect" intensity={2.2} color="#ffe6c8" position={[-4, 4, 3]} scale={[4, 2, 1]} target={[0, 1, 0]} />
          <Lightformer form="rect" intensity={1.4} color="#b9c8ff" position={[4, 2.5, -4]} scale={[3, 4, 1]} target={[0, 1, 0]} />
          <Lightformer form="ring" intensity={0.6} color="#ffffff" position={[0, 6, 0]} scale={3} target={[0, 0, 0]} />
        </Environment>
        <Suspense fallback={null}>
          <Statue rig={rig} />
          <Aegis rig={rig} state={state} rimRef={rimRef} />
          <LightPool />
          <ContactShadows position={[0, 0.002, 0]} opacity={0.95} scale={2.6} blur={2.2} far={1.2} resolution={256} color="#000000" />
          <Ready onReady={markReady} />
        </Suspense>
      </Canvas>
    </div>
  );
}

useGLTF.preload(ATHENA_GLB, false, true);
