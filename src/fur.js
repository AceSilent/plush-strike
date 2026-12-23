import * as THREE from 'three';

// Shared global fur toggle & sun direction
export const FUR_CONFIG = {
  enabled: true,
  defaultShells: 7,
  sunDirection: new THREE.Vector3(24, 38, 22).normalize(),
};

const _identity = new THREE.Matrix4();

const shellFurVertexShader = /* glsl */ `
  uniform float uFurLength;
  uniform float uShellCount;
  uniform float uDroop;

  varying vec2 vUv;
  varying vec3 vBasePos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vLayer;

  void main() {
    float idx = float(gl_InstanceID) + 1.0;
    float layer = idx / max(1.0, uShellCount);
    vLayer = layer;
    vUv = uv;
    vBasePos = position;

    // Offset smoothly along vertex normal with subtle plush gravity droop
    vec3 displaced = position + normal * (layer * uFurLength);
    displaced.y -= uDroop * layer * layer;

    #ifdef USE_INSTANCING
      vec4 localPos = instanceMatrix * vec4(displaced, 1.0);
      vec3 localNorm = mat3(instanceMatrix) * normal;
    #else
      vec4 localPos = vec4(displaced, 1.0);
      vec3 localNorm = normal;
    #endif

    vec4 worldPos = modelMatrix * localPos;
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localNorm);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const shellFurFragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform vec3 uBaseColor;
  uniform vec3 uEmissive;
  uniform float uEmissiveIntensity;
  uniform float uHitFlash;
  uniform float uDensity;
  uniform float uOpacityScale;
  uniform float uRimStrength;
  uniform vec3 uSunDir;

  varying vec2 vUv;
  varying vec3 vBasePos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vLayer;

  // Fast crisp 3D hash -> [0,1)^3 for seamless pinch-free plush fibers across spheres & arbitrary GLBs
  vec3 hash33(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return fract((p3.xxy + p3.yxx) * p3.zyx);
  }

  void main() {
    // Organic softly brushed cotton fleece warp
    vec3 samplePos = vBasePos * uDensity;
    samplePos += sin(vBasePos.yzx * 16.0) * 0.14;

    vec3 cell = floor(samplePos);
    vec3 f = fract(samplePos) - 0.5;
    vec3 rnd = hash33(cell);

    vec3 centerOffset = (rnd - 0.5) * 0.42;
    float strandHeight = mix(0.28, 1.0, fract(rnd.x * 19.3 + rnd.y * 37.1 + rnd.z * 11.7));
    float dist = length(f - centerOffset);

    // Conical plush hair taper: fuller at roots, feathery wisps at tips
    float normH = vLayer / max(0.05, strandHeight);
    float radius = mix(0.56, 0.09, clamp(normH, 0.0, 1.0));

    float heightMask = smoothstep(strandHeight + 0.05, strandHeight - 0.28, vLayer);
    float strandMask = smoothstep(radius, radius * 0.25, dist);

    // Silhouette grazing boost — strictly clamped to [0.0001, 1.0] so pow() can NEVER produce NaN in WebGL/ANGLE!
    vec3 N = normalize(vWorldNormal + vec3(1e-5));
    vec3 toCam = cameraPosition - vWorldPos;
    vec3 V = toCam / max(length(toCam), 1e-4);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float invNdotV = clamp(1.0 - ndotv, 0.0001, 1.0);
    float grazing = pow(invNdotV, 1.7);

    float alpha = heightMask * strandMask * uOpacityScale * mix(0.76, 0.34, vLayer) * (0.85 + 0.45 * grazing);
    if (alpha < 0.045) discard;

    // Sample underlying character/plush texture or solid felt color (already linear via Three.js)
    vec3 baseCol = uHasMap > 0.5 ? texture2D(uMap, vUv).rgb : uBaseColor;

    // Soft Half-Lambert wrap sunlit lighting (rich plush contrast without washing out!)
    vec3 L = normalize(uSunDir);
    float wrapNdotL = clamp((dot(N, L) + 0.55) / 1.55, 0.0, 1.0);
    vec3 skyBounce = mix(vec3(0.36, 0.28, 0.22), vec3(0.62, 0.66, 0.74), clamp(N.y * 0.5 + 0.5, 0.0, 1.0));

    // Fiber root AO & warm airy cotton tips
    float furAO = mix(0.64, 1.06, pow(clamp(vLayer, 0.0001, 1.0), 0.75));

    // Warm golden sunlit backlit rim fuzz halo around edges!
    float sunBack = pow(clamp(dot(-V, L) * 0.5 + 0.5, 0.0001, 1.0), 1.5);
    vec3 rimTint = mix(baseCol, vec3(1.0, 0.90, 0.72), 0.58);
    vec3 rimGlow = rimTint * pow(invNdotV, 2.6) * uRimStrength * (0.42 + 0.58 * sunBack) * (0.3 + 0.85 * vLayer);

    vec3 color = baseCol * (skyBounce * 0.48 + vec3(0.96, 0.88, 0.76) * wrapNdotL * 0.68) * furAO + rimGlow;
    color += uEmissive * uEmissiveIntensity * (0.45 + 0.55 * vLayer);
    color = mix(color, vec3(1.0, 0.93, 0.86), uHitFlash * 0.75);
    color = clamp(color, vec3(0.0), vec3(3.5));

    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
  }
`;

// Attach single-draw-call InstancedMesh Shell Fur directly onto any plush Mesh!
export function attachShellFur(mesh, opts = {}) {
  if (!mesh || !mesh.isMesh || !mesh.geometry || mesh.userData.isFurShell || mesh.userData.noFur) {
    return null;
  }

  const baseMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!baseMat) return null;

  const shellCount = opts.shells ?? FUR_CONFIG.defaultShells;
  const furLength = opts.furLength ?? 0.032;
  const density = opts.density ?? 76.0;
  const droop = opts.droop ?? 0.008;
  const opacityScale = opts.opacityScale ?? 0.92;
  const rimStrength = opts.rimStrength ?? 0.82;

  const hasMap = Boolean(baseMat.map);
  const baseColor = baseMat.color ? baseMat.color.clone() : new THREE.Color(0xf3d7bc);
  const emissive = baseMat.emissive ? baseMat.emissive.clone() : new THREE.Color(0x000000);
  const emissiveIntensity = baseMat.emissiveIntensity ?? 0.0;

  const furMat = new THREE.ShaderMaterial({
    uniforms: {
      uFurLength: { value: furLength },
      uShellCount: { value: shellCount },
      uDroop: { value: droop },
      uMap: { value: baseMat.map || null },
      uHasMap: { value: hasMap ? 1.0 : 0.0 },
      uBaseColor: { value: baseColor },
      uEmissive: { value: emissive },
      uEmissiveIntensity: { value: emissiveIntensity },
      uHitFlash: { value: 0.0 },
      uDensity: { value: density },
      uOpacityScale: { value: opacityScale },
      uRimStrength: { value: rimStrength },
      uSunDir: { value: FUR_CONFIG.sunDirection },
    },
    vertexShader: shellFurVertexShader,
    fragmentShader: shellFurFragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  // For SkinnedMesh (e.g. rigged imported .glb), fallback gracefully to subtle velvet sheen enhancement
  if (mesh.isSkinnedMesh) {
    if (baseMat.isMeshStandardMaterial && !baseMat.isMeshPhysicalMaterial) {
      baseMat.roughness = Math.max(baseMat.roughness ?? 0.8, 0.88);
    }
    return null;
  }

  const inst = new THREE.InstancedMesh(mesh.geometry, furMat, shellCount);
  for (let i = 0; i < shellCount; i++) {
    inst.setMatrixAt(i, _identity);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.castShadow = false;
  inst.receiveShadow = false;
  inst.frustumCulled = false;
  inst.renderOrder = 2;
  inst.visible = FUR_CONFIG.enabled;
  inst.userData.isFurShell = true;
  // Never intercept shooting raycasts!
  inst.raycast = () => {};

  mesh.add(inst);
  return { inst, mat: furMat };
}

// Walk any character rig or imported GLB and coat all non-metallic fabric meshes with fuzzy Shell Fur!
export function applyPlushFurToHierarchy(root, options = {}) {
  const furEntries = [];
  const targets = [];

  root.traverse((obj) => {
    if (!obj.isMesh || obj.userData.isFurShell || obj.userData.noFur) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (!mat) return;
    // Skip shiny metals, glass lenses, glowing laser bars, or unlit badges
    if (mat.isMeshBasicMaterial) return;
    if ((mat.metalness ?? 0) > 0.35) return;
    if ((mat.roughness ?? 1) < 0.42) return;
    targets.push(obj);
  });

  for (const mesh of targets) {
    const isHeadFace = mesh.userData.isFaceMesh === true;
    const isHairOrHat = mesh.userData.isFluffyExtra === true;

    const entry = attachShellFur(mesh, {
      shells: options.shells ?? (isHeadFace ? 7 : FUR_CONFIG.defaultShells),
      furLength:
        mesh.userData.pileLength ?? options.furLength ??
        (isHeadFace ? 0.022 : isHairOrHat ? 0.044 : 0.033),
      density:
        options.density ??
        (isHeadFace ? 96.0 : isHairOrHat ? 64.0 : 78.0),
      droop: mesh.userData.pileLength ? mesh.userData.pileLength * .21 : isHeadFace ? 0.004 : 0.011,
      opacityScale: isHeadFace ? 0.72 : 0.92,
      rimStrength: isHairOrHat ? 1.05 : 0.85,
    });
    if (entry) furEntries.push(entry);
  }

  return furEntries;
}

export function setGlobalFurEnabled(scene, enabled) {
  FUR_CONFIG.enabled = enabled;
  scene.traverse((obj) => {
    if (obj.userData?.isFurShell) {
      obj.visible = enabled;
    }
  });
}
