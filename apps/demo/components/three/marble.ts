import * as THREE from "three";

/**
 * Warm statuary marble: MeshPhysicalMaterial with procedural veining and
 * roughness mottling injected in object space (so the veins turn with the statue
 * instead of swimming). No textures, nothing fetched.
 */
export function createMarbleMaterial(): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#e9e4da"),
    roughness: 0.46,
    metalness: 0,
    clearcoat: 0.18,
    clearcoatRoughness: 0.42,
    sheen: 0.35,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color("#f2ece3"),
    specularIntensity: 0.55,
    ior: 1.49,
  });

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMarblePos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMarblePos = position;");

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
varying vec3 vMarblePos;
float mHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float mNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(mHash(i + vec3(0,0,0)), mHash(i + vec3(1,0,0)), f.x),
                 mix(mHash(i + vec3(0,1,0)), mHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(mHash(i + vec3(0,0,1)), mHash(i + vec3(1,0,1)), f.x),
                 mix(mHash(i + vec3(0,1,1)), mHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float mFbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * mNoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return v;
}`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
vec3 mp = vMarblePos * 2.6;
float turb = mFbm(mp * 1.4);
// two vein families at different angles, sharpened
float v1 = 1.0 - abs(sin(dot(mp, vec3(0.62, 1.05, 0.35)) * 2.2 + turb * 7.0));
float v2 = 1.0 - abs(sin(dot(mp, vec3(-0.9, 0.4, 0.7)) * 3.4 + turb * 9.0 + 1.3));
float vein = pow(v1, 22.0) * 0.85 + pow(v2, 40.0) * 0.45;
float mottle = mFbm(mp * 3.1 + 4.0);
vec3 veinCol = vec3(0.56, 0.53, 0.49);
diffuseColor.rgb *= mix(0.94, 1.04, mottle);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * veinCol, clamp(vein, 0.0, 1.0) * 0.55);
// faint warm/cool drift across the stone
diffuseColor.rgb *= mix(vec3(1.0, 0.985, 0.96), vec3(0.97, 0.98, 1.0), smoothstep(0.35, 0.75, turb));
float mRough = (mottle - 0.5) * 0.12 + vein * 0.08;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + mRough, 0.05, 1.0);",
      );
  };
  // keep one compiled program even if several instances are created
  mat.customProgramCacheKey = () => "vigilis-marble-v1";
  return mat;
}

/** Physically based bronze for the Aegis. Emissive is driven at runtime for flashes. */
export function createBronzeMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#c8a96a"),
    metalness: 1,
    roughness: 0.35,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
    emissive: new THREE.Color("#ff5a36"),
    emissiveIntensity: 0,
  });
}
