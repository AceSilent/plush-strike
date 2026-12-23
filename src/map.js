import * as THREE from 'three';
import {
  createPlushMaterial,
  getCrateTexture,
  getPoolWaterTexture,
  getSandstoneTileTexture,
  getUmbrellaTexture,
} from './textures.js';

export const MAP_HALF = 31;

export function buildResortMap(scene) {
  const mapGroup = new THREE.Group();
  scene.add(mapGroup);

  const colliders = []; // AABBs: { minX, maxX, minY, maxY, minZ, maxZ }
  const ramps = []; // Sloped planes: { minX, maxX, minZ, maxZ, yLow, yHigh, axis, dir }
  const raycastMeshes = [];
  const animated = {
    waterMesh: null,
    waterTex: null,
    fountainDrops: [],
    palmFronds: [],
  };

  // Shared warm toy-resort materials
  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: getSandstoneTileTexture(),
    roughness: 0.88,
    metalness: 0.02,
  });
  const wallMat = createPlushMaterial({ color: 0xf4dec3, roughness: 0.92, bumpScale: 0.008 });
  const terracottaMat = createPlushMaterial({ color: 0xd97a54, roughness: 0.88, bumpScale: 0.01 });
  const trimMat = createPlushMaterial({ color: 0xfaf2e4, roughness: 0.85, bumpScale: 0.006 });
  const woodDeckMat = createPlushMaterial({ color: 0xc48f5a, roughness: 0.86, bumpScale: 0.012 });
  const crateMat = new THREE.MeshStandardMaterial({
    map: getCrateTexture('wood'),
    roughness: 0.84,
  });
  const slideMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.32,
    clearcoat: 0.5,
    sheen: 0.35,
  });
  const slideRailMat = createPlushMaterial({ color: 0xfacc15, roughness: 0.78 });

  const addBox = (x, y, z, w, h, d, mat, solid = true) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mapGroup.add(mesh);
    if (solid) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
      raycastMeshes.push(mesh);
    }
    return mesh;
  };

  const addRamp = (minX, maxX, minZ, maxZ, yLow, yHigh, axis, dir, mat) => {
    // Visual sloped slab
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const run = axis === 'x' ? w : d;
    const rise = yHigh - yLow;
    const len = Math.hypot(run, rise);
    const angle = Math.atan2(rise, run);

    const thickness = 0.32;
    const geo =
      axis === 'x'
        ? new THREE.BoxGeometry(len, thickness, d)
        : new THREE.BoxGeometry(w, thickness, len);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, (yLow + yHigh) / 2 - thickness * 0.45, cz);
    if (axis === 'x') {
      mesh.rotation.z = dir > 0 ? angle : -angle;
    } else {
      mesh.rotation.x = dir > 0 ? -angle : angle;
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mapGroup.add(mesh);
    raycastMeshes.push(mesh);

    ramps.push({ minX, maxX, minZ, maxZ, yLow, yHigh, axis, dir });
    return mesh;
  };

  // 1. Main sunlit sandstone plaza floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(66, 66), sandstoneMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  mapGroup.add(floor);
  raycastMeshes.push(floor);

  // 2. Perimeter Resort Walls with cozy Mediterranean arches & terracotta trim
  const wallH = 6.2;
  addBox(0, wallH / 2, -32.5, 66, wallH, 1.4, wallMat);
  addBox(0, wallH / 2, 32.5, 66, wallH, 1.4, wallMat);
  addBox(-32.5, wallH / 2, 0, 1.4, wallH, 66, wallMat);
  addBox(32.5, wallH / 2, 0, 1.4, wallH, 66, wallMat);

  // Terracotta roof trims along perimeter
  addBox(0, wallH + 0.35, -32.5, 66.8, 0.7, 2.0, terracottaMat, false);
  addBox(0, wallH + 0.35, 32.5, 66.8, 0.7, 2.0, terracottaMat, false);
  addBox(-32.5, wallH + 0.35, 0, 2.0, 0.7, 66.8, terracottaMat, false);
  addBox(32.5, wallH + 0.35, 0, 2.0, 0.7, 66.8, terracottaMat, false);

  // Decorative resort wall pillars
  for (let p = -26; p <= 26; p += 13) {
    addBox(p, 3.1, -31.5, 1.4, 6.2, 1.2, trimMat, false);
    addBox(p, 3.1, 31.5, 1.4, 6.2, 1.2, trimMat, false);
    addBox(-31.5, 3.1, p, 1.2, 6.2, 1.4, trimMat, false);
    addBox(31.5, 3.1, p, 1.2, 6.2, 1.4, trimMat, false);
  }

  // 3. Central Resort Swimming Pool & Sunlit Tiered Fountain (Reference Photo Landmark!)
  // Pool coping rim (low step-up curb around pool)
  addBox(0, 0.18, -7.4, 15.6, 0.36, 0.9, trimMat);
  addBox(0, 0.18, 7.4, 15.6, 0.36, 0.9, trimMat);
  addBox(-7.4, 0.18, 0, 0.9, 0.36, 14.0, trimMat);
  addBox(7.4, 0.18, 0, 0.9, 0.36, 14.0, trimMat);

  // Shimmering turquoise pool water surface (no transmission pass -> zero EffectComposer flicker!)
  const waterTex = getPoolWaterTexture();
  const waterMat = new THREE.MeshPhysicalMaterial({
    map: waterTex,
    color: 0x38d9eb,
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.88,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 14.0), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = 0.09;
  waterMesh.receiveShadow = true;
  mapGroup.add(waterMesh);
  animated.waterMesh = waterMesh;
  animated.waterTex = waterTex;

  // Tiered Center Fountain (climbable!)
  addBox(0, 0.55, 0, 4.4, 1.1, 4.4, trimMat); // base basin platform
  addBox(0, 1.45, 0, 2.2, 0.9, 2.2, trimMat); // upper tier
  const fountainBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.0, 0.45, 20), trimMat);
  fountainBowl.position.set(0, 2.0, 0);
  fountainBowl.castShadow = true;
  mapGroup.add(fountainBowl);
  const fountainTop = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 0.9, 14), trimMat);
  fountainTop.position.set(0, 2.55, 0);
  fountainTop.castShadow = true;
  mapGroup.add(fountainTop);

  // Sparkling animated fountain water droplets arcing out!
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xe0faff, transparent: true, opacity: 0.85 });
  const dropGeo = new THREE.SphereGeometry(0.11, 8, 8);
  for (let i = 0; i < 24; i++) {
    const drop = new THREE.Mesh(dropGeo, dropMat);
    const angle = (i / 24) * Math.PI * 2;
    drop.userData = {
      angle,
      phase: Math.random(),
      speed: 0.85 + Math.random() * 0.35,
      radius: 1.4 + Math.random() * 0.9,
    };
    mapGroup.add(drop);
    animated.fountainDrops.push(drop);
  }

  // Cute Floating Inflatable Donut Swim Rings in the pool
  [
    { x: -4.4, z: 3.6, color: 0xfb7185 },
    { x: 4.6, z: -3.8, color: 0xfacc15 },
  ].forEach((r) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.28, 12, 22),
      createPlushMaterial({ color: r.color, roughness: 0.48, sheen: 0.5 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(r.x, 0.25, r.z);
    ring.castShadow = true;
    mapGroup.add(ring);
  });

  // 4. STRONGHOLD #1: Classic CF Water Slide Tower (North Side z = -20..-27)
  // High defense deck at y = 4.0
  addBox(0, 2.0, -23.5, 13.0, 4.0, 6.2, wallMat);
  addBox(0, 4.12, -23.5, 13.4, 0.24, 6.6, woodDeckMat);
  // Decorative colorful plush canopy over slide tower
  const towerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(5.6, 2.4, 4),
    createPlushMaterial({ color: 0xf97316 })
  );
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.position.set(0, 7.7, -23.5);
  towerRoof.castShadow = true;
  mapGroup.add(towerRoof);
  [
    [-5.8, -26.0],
    [5.8, -26.0],
    [-5.8, -21.0],
    [5.8, -21.0],
  ].forEach(([px, pz]) => {
    addBox(px, 5.4, pz, 0.45, 2.6, 0.45, trimMat, false);
  });

  // Wide access ramp up to the Water Slide deck (West side: x = -16.5..-6.5)
  addRamp(-16.5, -6.5, -25.4, -21.6, 0, 4.24, 'x', 1, woodDeckMat);

  // Iconic Water Slide Chute plunging from the deck toward the pool! (z = -20.2..-10.8)
  addRamp(-2.0, 2.0, -20.2, -10.8, 0.1, 4.24, 'z', -1, slideMat);
  // Yellow soft slide side rails (visual)
  addRamp(-2.35, -1.95, -20.2, -10.8, 0.55, 4.7, 'z', -1, slideRailMat);
  addRamp(1.95, 2.35, -20.2, -10.8, 0.55, 4.7, 'z', -1, slideRailMat);

  // 5. STRONGHOLD #2: Hotel Second-Floor Terrace & Bridge (East Side x = 19..28)
  addBox(23.5, 1.8, 0, 9.0, 3.6, 20.0, wallMat);
  addBox(23.5, 3.72, 0, 9.4, 0.24, 20.4, woodDeckMat);
  // Low waist-high plush cover parapets along balcony front (with shooting gaps!)
  addBox(19.1, 4.35, -6.5, 0.55, 1.0, 5.2, trimMat);
  addBox(19.1, 4.35, 6.5, 0.55, 1.0, 5.2, trimMat);
  // Cozy Resort Villa Roof behind balcony
  addBox(27.5, 5.5, 0, 2.8, 3.6, 18.0, terracottaMat, false);

  // South Ramp climbing onto Hotel Balcony (z = 10..20.5)
  addRamp(20.8, 25.6, 10.0, 20.5, 0, 3.84, 'z', -1, woodDeckMat);
  // North Stepped Crate Access onto Hotel Balcony (z = -10..-17)
  addBox(22.0, 0.65, -15.5, 2.6, 1.3, 2.6, crateMat);
  addBox(22.0, 1.35, -12.6, 2.8, 2.7, 2.8, crateMat);

  // Narrow wooden skybridge connecting Hotel Terrace toward Slide Tower!
  addBox(12.8, 3.72, -21.8, 12.6, 0.35, 2.4, woodDeckMat);
  addBox(18.2, 3.72, -15.5, 2.4, 0.35, 11.5, woodDeckMat);

  // 6. STRONGHOLD #3: Classic Jump-Crate Tower & Resort Gazebo (West Side x = -25..-16, z = 4..14)
  addBox(-21.0, 1.55, 9.0, 8.2, 3.1, 8.2, wallMat);
  addBox(-21.0, 3.22, 9.0, 8.6, 0.24, 8.6, woodDeckMat);

  // Gazebo columns & striped plush dome roof
  [
    [-24.6, 5.4],
    [-17.4, 5.4],
    [-24.6, 12.6],
    [-17.4, 12.6],
  ].forEach(([gx, gz]) => addBox(gx, 4.7, gz, 0.48, 2.8, 0.48, trimMat, false));
  const gazeboRoof = new THREE.Mesh(
    new THREE.ConeGeometry(6.2, 2.2, 8),
    createPlushMaterial({ map: getUmbrellaTexture('#0ea5e9', '#fff7ed'), roughness: 0.85 })
  );
  gazeboRoof.position.set(-21.0, 7.1, 9.0);
  gazeboRoof.castShadow = true;
  mapGroup.add(gazeboRoof);

  // Jumpable stepped plush-crate staircase into Gazebo (East side of Gazebo)
  addBox(-13.8, 0.55, 6.2, 2.3, 1.1, 2.3, crateMat);
  addBox(-14.6, 1.1, 9.0, 2.4, 2.2, 2.4, crateMat);
  // And West ramp up into Gazebo for smooth AI/player flow
  addRamp(-23.0, -19.0, -3.5, 4.9, 0, 3.34, 'z', 1, woodDeckMat);

  // 7. STRONGHOLD #4: South Poolside Bar & Umbrella Lounge (z = 18..27)
  addBox(-1.5, 1.65, 24.0, 11.0, 3.3, 5.2, wallMat);
  addBox(-1.5, 3.42, 24.0, 11.6, 0.26, 5.8, terracottaMat);
  // Step crates up to Bar Roof (West end of bar)
  addBox(-9.5, 0.6, 22.0, 2.2, 1.2, 2.2, crateMat);
  addBox(-8.2, 1.2, 24.2, 2.2, 2.4, 2.2, crateMat);

  // Mid-plaza tactical cover crates (classic CS box clusters around the pool!)
  addBox(-12.5, 0.85, -8.5, 2.2, 1.7, 2.2, crateMat);
  addBox(-10.2, 0.55, -8.5, 1.9, 1.1, 1.9, crateMat);
  addBox(11.5, 0.85, 8.2, 2.2, 1.7, 2.2, crateMat);
  addBox(11.5, 0.55, 5.9, 1.9, 1.1, 1.9, crateMat);
  addBox(10.5, 0.85, -7.8, 2.1, 1.7, 2.1, crateMat);
  addBox(-4.5, 0.75, 14.5, 2.0, 1.5, 2.0, crateMat);
  addBox(4.8, 0.75, 14.5, 2.0, 1.5, 2.0, crateMat);

  // 8. Resort Props: Striped Felt Beach Umbrellas & Plush Palm Trees
  const addUmbrella = (x, z, colA) => {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 3.1, 8),
      new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.4, metalness: 0.5 })
    );
    pole.position.set(x, 1.55, z);
    pole.castShadow = true;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(2.35, 0.95, 10),
      createPlushMaterial({ map: getUmbrellaTexture(colA, '#fff7ed') })
    );
    canopy.position.set(x, 3.15, z);
    canopy.castShadow = true;
    mapGroup.add(pole, canopy);
  };

  addUmbrella(-11.2, 1.5, '#ef4444');
  addUmbrella(11.2, -1.0, '#f59e0b');
  addUmbrella(10.5, 16.5, '#10b981');
  addUmbrella(-12.0, -16.5, '#ec4899');

  const addPlushPalm = (x, z, height = 6.2) => {
    const trunkMat = createPlushMaterial({ color: 0x8b5e3c });
    const leafMat = createPlushMaterial({ color: 0x4d8b31, sheenColor: 0xbef264 });
    const palm = new THREE.Group();
    palm.position.set(x, 0, z);

    // Segmented curved plush trunk
    for (let s = 0; s < 6; s++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28 - s * 0.025, 0.32 - s * 0.025, height / 6 + 0.1, 10),
        trunkMat
      );
      seg.position.set(Math.sin(s * 0.25) * 0.28, (s + 0.5) * (height / 6), 0);
      seg.rotation.z = -0.06 * s;
      seg.castShadow = true;
      palm.add(seg);
    }

    const crown = new THREE.Group();
    crown.position.set(Math.sin(1.25) * 0.28, height, 0);
    for (let f = 0; f < 6; f++) {
      const ang = (f / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 2.2, 6, 10), leafMat);
      frond.scale.set(1.2, 1, 0.35);
      frond.position.set(Math.cos(ang) * 1.4, -0.2, Math.sin(ang) * 1.4);
      frond.rotation.y = -ang;
      frond.rotation.z = -1.05;
      frond.castShadow = true;
      crown.add(frond);
    }
    palm.add(crown);
    mapGroup.add(palm);
    animated.palmFronds.push(crown);

    colliders.push({
      minX: x - 0.55,
      maxX: x + 0.55,
      minY: 0,
      maxY: height,
      minZ: z - 0.55,
      maxZ: z + 0.55,
    });
  };

  addPlushPalm(-27.5, -26.5, 7.2);
  addPlushPalm(27.5, -26.5, 6.8);
  addPlushPalm(-27.5, 26.5, 6.6);
  addPlushPalm(27.5, 26.5, 7.4);
  addPlushPalm(-27.0, -7.5, 6.0);
  addPlushPalm(14.0, 26.5, 6.2);

  // Soft sunlit sky dome gradient + puffy plush clouds!
  const skyGeo = new THREE.SphereGeometry(180, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x52a8e8) },
      horizonColor: { value: new THREE.Color(0xffe9c7) },
      bottomColor: { value: new THREE.Color(0xf7d7ad) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.65))
          : mix(horizonColor, bottomColor, clamp(-h * 3.0, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Fluffy cotton clouds floating high above the resort
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xfffaf0, transparent: true, opacity: 0.9 });
  for (let c = 0; c < 10; c++) {
    const cg = new THREE.Group();
    const ang = (c / 10) * Math.PI * 2;
    const dist = 55 + Math.random() * 35;
    cg.position.set(Math.cos(ang) * dist, 28 + Math.random() * 14, Math.sin(ang) * dist);
    for (let p = 0; p < 4; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(3.2 + Math.random() * 2.2, 10, 8), cloudMat);
      puff.position.set((p - 1.5) * 3.1, Math.random() * 1.2, Math.random() * 1.8);
      puff.scale.set(1.3, 0.72, 1.0);
      cg.add(puff);
    }
    scene.add(cg);
  }

  // Strategic Biohazard Defense Strongholds & Spawn Points
  const defenseSpots = [
    new THREE.Vector3(0, 4.3, -23.5),     // Slide Tower Center
    new THREE.Vector3(-4.2, 4.3, -23.5),  // Slide Tower Ramp Guard
    new THREE.Vector3(4.2, 4.3, -23.5),   // Slide Tower Right
    new THREE.Vector3(22.0, 3.9, 0),      // Hotel Balcony Center
    new THREE.Vector3(22.0, 3.9, 6.5),    // Hotel Balcony South Ramp Guard
    new THREE.Vector3(22.0, 3.9, -6.5),   // Hotel Balcony North
    new THREE.Vector3(-21.0, 3.4, 9.0),   // West Gazebo Center
    new THREE.Vector3(-19.0, 3.4, 6.5),   // West Gazebo Front
    new THREE.Vector3(-1.5, 3.6, 24.0),   // South Bar Roof
    new THREE.Vector3(12.8, 3.9, -21.8),  // Skybridge Perch
    new THREE.Vector3(0, 1.15, 0),        // Central Fountain Rim
  ];

  const spawnPoints = [
    new THREE.Vector3(-9, 0.1, 12),
    new THREE.Vector3(0, 0.1, 11.5),
    new THREE.Vector3(9, 0.1, 12),
    new THREE.Vector3(-12, 0.1, -2),
    new THREE.Vector3(12, 0.1, -2),
    new THREE.Vector3(-10, 0.1, -13),
    new THREE.Vector3(10, 0.1, -13),
    new THREE.Vector3(-20, 0.1, -14),
    new THREE.Vector3(14, 0.1, 19),
    new THREE.Vector3(-15, 0.1, 21),
    new THREE.Vector3(0, 4.3, -23.5),
    new THREE.Vector3(22, 3.9, 0),
    new THREE.Vector3(-21, 3.4, 9),
  ];

  const supplyDropPoints = [
    new THREE.Vector3(0, 0.1, 11.5),
    new THREE.Vector3(-11, 0.1, -1),
    new THREE.Vector3(12, 0.1, 1),
    new THREE.Vector3(0, 0.1, -10.5),
    new THREE.Vector3(-10, 0.1, 17),
    new THREE.Vector3(12, 0.1, -14),
    new THREE.Vector3(22, 3.9, 2),
    new THREE.Vector3(-21, 3.4, 9),
  ];

  return {
    mapGroup,
    colliders,
    ramps,
    raycastMeshes,
    animated,
    defenseSpots,
    spawnPoints,
    supplyDropPoints,
  };
}

export function updateMapAnimations(animated, time, dt) {
  if (animated.waterTex) {
    animated.waterTex.offset.x = (time * 0.05) % 1;
    animated.waterTex.offset.y = (time * 0.035) % 1;
  }

  for (const drop of animated.fountainDrops) {
    const u = drop.userData;
    u.phase = (u.phase + dt * u.speed) % 1;
    const t = u.phase;
    const r = t * u.radius;
    const y = 2.9 + t * 1.4 - t * t * 3.7;
    drop.position.set(Math.cos(u.angle) * r, Math.max(0.12, y), Math.sin(u.angle) * r);
    drop.scale.setScalar(0.7 + Math.sin(t * Math.PI) * 0.6);
  }

  for (let i = 0; i < animated.palmFronds.length; i++) {
    animated.palmFronds[i].rotation.z = Math.sin(time * 1.3 + i) * 0.045;
  }
}

// Solid cylinder-vs-AABB + sloped ramp physics resolver with smooth step-up!
export function resolveEntityPhysics(entity, dt, mapData) {
  const { colliders, ramps } = mapData;
  const radius = entity.radius ?? 0.44;
  const height = entity.height ?? 1.55;
  const stepHeight = 0.58;

  // Apply gravity
  const gravity = entity.isZombie ? 23.5 : 25.0;
  entity.vel.y -= gravity * dt;

  // Horizontal move X
  entity.pos.x += entity.vel.x * dt;
  entity.pos.x = THREE.MathUtils.clamp(entity.pos.x, -MAP_HALF, MAP_HALF);
  for (const b of colliders) {
    if (
      entity.pos.x + radius > b.minX &&
      entity.pos.x - radius < b.maxX &&
      entity.pos.z + radius > b.minZ &&
      entity.pos.z - radius < b.maxZ &&
      entity.pos.y < b.maxY - 0.05 &&
      entity.pos.y + height > b.minY
    ) {
      if (b.maxY - entity.pos.y <= stepHeight && entity.vel.y <= 2.5) {
        entity.pos.y = b.maxY;
        entity.vel.y = Math.max(0, entity.vel.y);
      } else {
        if (entity.vel.x > 0) entity.pos.x = b.minX - radius;
        else if (entity.vel.x < 0) entity.pos.x = b.maxX + radius;
        else {
          const dLeft = Math.abs(entity.pos.x - b.minX);
          const dRight = Math.abs(b.maxX - entity.pos.x);
          entity.pos.x = dLeft < dRight ? b.minX - radius : b.maxX + radius;
        }
        entity.vel.x = 0;
      }
    }
  }

  // Horizontal move Z
  entity.pos.z += entity.vel.z * dt;
  entity.pos.z = THREE.MathUtils.clamp(entity.pos.z, -MAP_HALF, MAP_HALF);
  for (const b of colliders) {
    if (
      entity.pos.x + radius > b.minX &&
      entity.pos.x - radius < b.maxX &&
      entity.pos.z + radius > b.minZ &&
      entity.pos.z - radius < b.maxZ &&
      entity.pos.y < b.maxY - 0.05 &&
      entity.pos.y + height > b.minY
    ) {
      if (b.maxY - entity.pos.y <= stepHeight && entity.vel.y <= 2.5) {
        entity.pos.y = b.maxY;
        entity.vel.y = Math.max(0, entity.vel.y);
      } else {
        if (entity.vel.z > 0) entity.pos.z = b.minZ - radius;
        else if (entity.vel.z < 0) entity.pos.z = b.maxZ + radius;
        else {
          const dFront = Math.abs(entity.pos.z - b.minZ);
          const dBack = Math.abs(b.maxZ - entity.pos.z);
          entity.pos.z = dFront < dBack ? b.minZ - radius : b.maxZ + radius;
        }
        entity.vel.z = 0;
      }
    }
  }

  // Vertical move Y
  const prevY = entity.pos.y;
  entity.pos.y += entity.vel.y * dt;
  entity.grounded = false;

  // Ground plane
  if (entity.pos.y <= 0) {
    entity.pos.y = 0;
    entity.vel.y = 0;
    entity.grounded = true;
  }

  // Sloped ramps support
  for (const r of ramps) {
    if (
      entity.pos.x + radius * 0.6 > r.minX &&
      entity.pos.x - radius * 0.6 < r.maxX &&
      entity.pos.z + radius * 0.6 > r.minZ &&
      entity.pos.z - radius * 0.6 < r.maxZ
    ) {
      let t = 0;
      if (r.axis === 'x') {
        t = (entity.pos.x - r.minX) / (r.maxX - r.minX);
      } else {
        t = (entity.pos.z - r.minZ) / (r.maxZ - r.minZ);
      }
      t = THREE.MathUtils.clamp(t, 0, 1);
      if (r.dir < 0) t = 1 - t;
      const surfaceY = THREE.MathUtils.lerp(r.yLow, r.yHigh, t);

      if (entity.pos.y <= surfaceY + 0.35 && prevY >= surfaceY - 0.75 && entity.vel.y <= 2.2) {
        entity.pos.y = surfaceY;
        entity.vel.y = 0;
        entity.grounded = true;
      }
    }
  }

  // Box tops & ceilings
  for (const b of colliders) {
    if (
      entity.pos.x + radius * 0.88 > b.minX &&
      entity.pos.x - radius * 0.88 < b.maxX &&
      entity.pos.z + radius * 0.88 > b.minZ &&
      entity.pos.z - radius * 0.88 < b.maxZ
    ) {
      // Landing on top
      if (entity.vel.y <= 0 && prevY >= b.maxY - 0.25 && entity.pos.y <= b.maxY) {
        entity.pos.y = b.maxY;
        entity.vel.y = 0;
        entity.grounded = true;
      } else if (entity.vel.y > 0 && prevY + height <= b.minY + 0.2 && entity.pos.y + height > b.minY) {
        // Hitting ceiling
        entity.pos.y = b.minY - height;
        entity.vel.y = 0;
      }
    }
  }
}
