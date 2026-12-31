# 3D models

## `athena.glb`: Athena (the "Minerva of Arezzo")

| | |
|---|---|
| Statue | *Athena / Minerva of Arezzo*, bronze, c. 300–270 BCE. A Hellenistic variant of a Praxitelean type from c. 340–330 BCE. Found in Arezzo in 1541 and later part of Cosimo I de' Medici's collection. |
| Museum | Museo Archeologico Nazionale di Firenze (Florence) |
| Scan | Three D Scans, a project started by Oliver Laric. Scanned with a Creaform Go!SCAN 3D. |
| Source page | https://threedscans.com/museo-archeologico-nazionale/athena/ |
| Download | https://threedscans.com/wp-content/uploads/2016/02/Athena.obj.zip (49,884,099 bytes, SHA-256 `24577b0b192c4129e23150e753b470084289627b08d7d85308b2165f17b1486e`) |
| License | Released without copyright restrictions. The Three D Scans info page said: "All scans can be downloaded and used without copyright restrictions." (archived copy: https://web.archive.org/web/2020/https://threedscans.com/info/). The current info page no longer repeats that sentence, but the project still calls itself a "Free 3D scan archive". |
| Downloaded | 2026-12-30 |

### Processing
The raw download is **not** in the repo. It was kept in a scratch folder and treated as data only.

1. Source: one ZBrush 4.7 OBJ (positions only, 1,305,828 vertices / 2,607,965 faces). It was parsed with a small Node script. Nothing from the archive was executed.
2. Rotated 154° about X so she stands upright and faces +Z.
3. Scaled to a height of **2.0 units**, base on y = 0, centred on the x/z bounding box. The head centre is at about (0, 1.85, 0.05).
4. Processed with `@gltf-transform/functions` 4.5 and `meshoptimizer`:
   - weld
   - meshopt simplify to **299,994 triangles** (150,841 vertices)
   - smooth vertex normals recomputed
   - vertex-cache reorder
   - quantize (position i16, normal i8)
   - `EXT_meshopt_compression`
5. Result: **1,234,016 bytes** (1.2 MB). The GLB has no material. The scene applies a procedural marble `MeshPhysicalMaterial` (`components/three/marble.ts`).

The original is bronze. The site renders it as marble on purpose, as a stylistic choice. The scan is incomplete in the same places as the real statue: the right arm and the eye inlays are missing.

## `athena-poster.webp`
This is a still from the live scene in `components/three/AthenaScene.tsx` (progress 0, state `idle`). It was rendered offline in headless Chrome (SwiftShader WebGL) at 960×1200 with a transparent background, then encoded with `cwebp -q 82`. It is the fallback before WebGL is ready, when WebGL is missing, and under `prefers-reduced-motion`.
