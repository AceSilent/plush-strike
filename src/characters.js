import { operators, operatorId, uniform, outfit, infectedOutfit } from './operators.js';
import { kestrel } from './kestrel.js';
import { bramble } from './bramble.js';
import * as THREE from 'three';
import {
  createPlushMaterial,
  getBadgeTexture,
  getCamoTexture,
  getFaceTexture,
  getKnitTexture,
  getZombieBodyTexture,
} from './textures.js';
import { createWeaponMesh } from './weapons.js';
import { applyPlushFurToHierarchy, FUR_CONFIG } from './fur.js';
import { createContactShadow } from './lighting.js';
import { modelRegistry } from './modelLoader.js';

export const CHAR_ARCHETYPES = {
  feihu: {
    id: 'feihu',
    name: '飞虎队',
    defaultMelee: 'shovel',
    color: '#8d7b56',
  },
  swat: {
    id: 'swat',
    name: 'SWAT特警',
    defaultMelee: 'axe',
    color: '#263446',
  },
  officer: {
    id: 'officer',
    name: '萌系女警官',
    defaultMelee: 'kukri',
    color: '#d9a96c',
  },
  beard: {
    id: 'beard',
    name: '络腮胡老哥',
    defaultMelee: 'kris',
    color: '#6b472b',
  },
};

export const ZOMBIE_ARCHETYPES = {
  mother: {
    id: 'mother',
    name: '毛绒母体终结者',
    maxHp: 4200,
    speed: 7.4,
    jumpForce: 10.6,
    scale: 1.15,
    glow: 0x38bdf8,
  },
  ghoul: {
    id: 'ghoul',
    name: '绿巨人毛绒幽灵',
    maxHp: 2600,
    speed: 7.1,
    jumpForce: 10.2,
    scale: 1.04,
    glow: 0xa3e635,
  },
  phantom: {
    id: 'phantom',
    name: '疯狂宝贝毛绒幽灵',
    maxHp: 2100,
    speed: 8.1,
    jumpForce: 12.0,
    scale: 0.96,
    glow: 0xf472b6,
  },
};

export function createPlushCharacter(options = {}) {
  const {
    archetype = 'feihu',
    isZombie = false,
    zombieType = 'ghoul',
    weaponId = null,
    entityId = '',
  } = options;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const rig = {
    root,
    bodyGroup,
    headGroup: new THREE.Group(),
    leftArm: new THREE.Group(),
    rightArm: new THREE.Group(),
    leftLeg: new THREE.Group(),
    rightLeg: new THREE.Group(),
    weaponMount: new THREE.Group(),
    wheels: [],
    ears: [],
    heroExtras: null,
    hpBarGroup: null,
    hpBarFill: null,
    hitFlashTimer: 0,
    swingTimer: 0,
    walkPhase: Math.random() * Math.PI * 2,
    squash: 1,
    flashMats: [],
    furEntries: [],
    mixer: null,
    actions: {},
    isCustomGLB: false,
    isZombie,
    archetype,
    zombieType,
  };

  // Grounded soft ambient occlusion contact shadow beneath the plush doll
  const contactShadow = createContactShadow(!isZombie && archetype === 'beard' ? 0.76 : 0.56);
  root.add(contactShadow);

  const trackMat = (mat) => {
    rig.flashMats.push({
      mat,
      baseEmissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
      baseIntensity: mat.emissiveIntensity ?? 0,
    });
    return mat;
  };

  // Check if user has loaded a custom .glb model for this character/zombie!
  const modelKey = isZombie ? `zombie_${zombieType}` : archetype;
  const customGLB = modelRegistry.instantiate(modelKey, entityId);

  if (customGLB) {
    rig.isCustomGLB = true;
    bodyGroup.add(customGLB.model);
    rig.furEntries = customGLB.furEntries;
    rig.flashMats = customGLB.flashMats;
    rig.mixer = customGLB.mixer;
    rig.actions = customGLB.actions;
    // Place right-hand weapon anchor beside custom GLB torso
    rig.rightArm.position.set(0.42, 0.76, 0.14);
    bodyGroup.add(rig.rightArm);
  } else if (!isZombie) {
    if (operatorId(archetype) === 'kestrel') kestrel(rig, trackMat, archetype.endsWith('_b'));
    else _buildHumanDoll(rig, archetype, trackMat);
    rig.furEntries = applyPlushFurToHierarchy(bodyGroup);
  } else {
    if (zombieType === 'ghoul') bramble(rig, trackMat);
    else _buildZombieDoll(rig, zombieType, trackMat);
    rig.furEntries = applyPlushFurToHierarchy(bodyGroup, {
      furLength: zombieType === 'mother' ? 0.038 : 0.034,
      density: 70.0,
    });
  }

  // Attach right-hand weapon mount
  rig.weaponMount.position.set(0.02, rig.isCustomGLB ? 0.0 : -0.22, 0.14);
  rig.rightArm.add(rig.weaponMount);

  if (weaponId && !isZombie) {
    setCharacterWeapon(rig, weaponId);
  }

  // Floating sleek HP bar above head (used for zombies / heroes)
  const hpGroup = new THREE.Group();
  hpGroup.position.set(0, 1.88, 0);
  const bgBar = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.11),
    new THREE.MeshBasicMaterial({ color: 0x161214, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
  );
  bgBar.userData.noFur = true;
  const fillMat = new THREE.MeshBasicMaterial({
    color: isZombie ? 0xa3e635 : 0x38bdf8,
    side: THREE.DoubleSide,
  });
  const fillBar = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.068), fillMat);
  fillBar.position.z = 0.005;
  fillBar.userData.noFur = true;
  hpGroup.add(bgBar, fillBar);
  hpGroup.visible = isZombie;
  root.add(hpGroup);
  rig.hpBarGroup = hpGroup;
  rig.hpBarFill = fillBar;

  // Tag hitboxes for precise head / body raycasting (skip fur shells & custom GLB already tagged!)
  if (!rig.isCustomGLB) {
    root.traverse((obj) => {
      if (obj.isMesh && !obj.userData.isFurShell) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.userData.entityId = entityId;
        if (!obj.userData.hitbox) {
          obj.userData.hitbox = 'body';
        }
      }
    });
    rig.headGroup.traverse((obj) => {
      if (obj.isMesh && !obj.userData.isFurShell) {
        obj.userData.hitbox = 'head';
        obj.userData.entityId = entityId;
      }
    });
  }

  if (isZombie && !rig.isCustomGLB) {
    const zDef = ZOMBIE_ARCHETYPES[zombieType] || ZOMBIE_ARCHETYPES.ghoul;
    bodyGroup.scale.setScalar(zDef.scale);
    hpGroup.position.y = 1.85 * zDef.scale;
  }

  return rig;
}

function _buildHumanDoll(rig, archetype, trackMat) {
  const { bodyGroup, headGroup, leftArm, rightArm, leftLeg, rightLeg } = rig;
  const isWheelchair = archetype === 'beard';
  const yLift = isWheelchair ? 0.14 : 0.0;

  // Head with embroidered cotton-doll face (phiStart = -PI/2 centers u=0.5 on +Z!)
  const faceMat = trackMat(createPlushMaterial({ map: getFaceTexture(operatorId(archetype)), bumpScale: 0.011 }));
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.35, 26, 20, -Math.PI / 2), faceMat);
  headMesh.scale.set(1.14, 0.96, 1.04);
  headMesh.userData.isFaceMesh = true;
  headGroup.position.set(0, 1.12 + yLift, 0);
  headGroup.add(headMesh);
  bodyGroup.add(headGroup);

  // Determine outfit materials per character from the reference image
  let torsoMat;
  let sleeveMat;
  let legMat;
  let bootMat;
  let gloveMat;

  if (archetype === 'feihu') {
    const camo = getCamoTexture('feihu');
    torsoMat = trackMat(createPlushMaterial({ map: camo }));
    sleeveMat = torsoMat;
    legMat = torsoMat;
    bootMat = trackMat(createPlushMaterial({ color: 0x262425 }));
    gloveMat = trackMat(createPlushMaterial({ color: 0x222226 }));
  } else if (archetype === 'swat') {
    torsoMat = trackMat(createPlushMaterial({ color: 0x1d232c }));
    sleeveMat = trackMat(createPlushMaterial({ color: 0x1d354f }));
    legMat = trackMat(createPlushMaterial({ color: 0x1d2838 }));
    bootMat = trackMat(createPlushMaterial({ color: 0x15171c }));
    gloveMat = trackMat(createPlushMaterial({ color: 0x181a20 }));
  } else if (archetype === 'officer') {
    torsoMat = trackMat(createPlushMaterial({ color: 0xd5a468 }));
    sleeveMat = trackMat(createPlushMaterial({ color: 0xdcb078 }));
    legMat = trackMat(createPlushMaterial({ color: 0xf4d2b4 }));
    bootMat = trackMat(createPlushMaterial({ color: 0x5c3428 }));
    gloveMat = trackMat(createPlushMaterial({ color: 0x6b3a2e }));
  } else if (operators[operatorId(archetype)]) {
    [torsoMat, sleeveMat, legMat, bootMat, gloveMat] = uniform(archetype, trackMat);
  } else {
    // beard operator
    torsoMat = trackMat(createPlushMaterial({ color: 0x3f4c34 }));
    sleeveMat = trackMat(createPlushMaterial({ color: 0x35402b }));
    legMat = trackMat(createPlushMaterial({ map: getCamoTexture('beard') }));
    bootMat = trackMat(createPlushMaterial({ color: 0x1f2226 }));
    gloveMat = trackMat(createPlushMaterial({ color: 0x202226 }));
  }

  // Plump oval plush torso
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.32, 0.24, 10, 18),
    torsoMat
  );
  torso.scale.set(1.06, 1.0, 0.92);
  torso.position.set(0, 0.54 + yLift, 0);
  bodyGroup.add(torso);

  // Stubby plush arms
  leftArm.position.set(-0.37, 0.66 + yLift, 0.02);
  rightArm.position.set(0.37, 0.66 + yLift, 0.02);
  [leftArm, rightArm].forEach((arm, idx) => {
    const aMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.16, 6, 12), sleeveMat);
    aMesh.position.set(idx === 0 ? -0.02 : 0.02, -0.1, 0);
    aMesh.rotation.z = idx === 0 ? 0.22 : -0.22;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 10), gloveMat);
    hand.position.set(idx === 0 ? -0.05 : 0.05, -0.22, 0.03);
    arm.add(aMesh, hand);
    bodyGroup.add(arm);
  });

  // Stubby plush legs
  leftLeg.position.set(-0.15, 0.26 + yLift, isWheelchair ? 0.1 : 0);
  rightLeg.position.set(0.15, 0.26 + yLift, isWheelchair ? 0.1 : 0);
  [leftLeg, rightLeg].forEach((leg) => {
    const lMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.12, 6, 12), legMat);
    lMesh.position.set(0, -0.08, 0);
    const boot = new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 10), bootMat);
    boot.scale.set(1.0, 0.72, 1.24);
    boot.position.set(0, -0.19, 0.04);
    leg.add(lMesh, boot);
    if (isWheelchair) {
      leg.rotation.x = -0.85; // sitting forward in the tactical wheelchair!
    }
    bodyGroup.add(leg);
  });

  // Archetype-specific iconic plush accessories (matching the uploaded photo!)
  if (archetype === 'feihu') {
    const camoMat = trackMat(createPlushMaterial({ map: getCamoTexture('feihu') }));
    const vestMat = trackMat(createPlushMaterial({ color: 0x7a6a4a }));
    const pouchMat = trackMat(createPlushMaterial({ color: 0x8b754f }));
    const blackMat = trackMat(createPlushMaterial({ color: 0x1e2024 }));
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35, metalness: 0.6 });

    // Camo cap crown + front visor + Flying Tigers gold emblem
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.21, 18), camoMat);
    capCrown.position.set(0, 0.25, -0.01);
    const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), camoMat);
    capTop.scale.set(1, 0.35, 1);
    capTop.position.set(0, 0.34, -0.01);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.4, 0.045, 18, 1, false, -0.95, 1.9), camoMat);
    brim.position.set(0, 0.15, 0.14);
    brim.rotation.x = 0.12;
    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.025, 12), goldMat);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 0.27, 0.37);
    headGroup.add(capCrown, capTop, brim, emblem);

    // Tactical headset earcups + mic boom
    [-0.38, 0.38].forEach((sx) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12), blackMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx, 0.0, 0.0);
      headGroup.add(cup);
    });
    const mic = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 6, 14, Math.PI * 0.55), blackMat);
    mic.position.set(0.22, -0.1, 0.22);
    mic.rotation.set(0.4, 0.5, -1.8);
    headGroup.add(mic);

    // Tactical vest & plush pouches + red "飞虎队" badge
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.38, 16), vestMat);
    vest.scale.set(1.04, 1, 0.94);
    vest.position.set(0, 0.54, 0.01);
    bodyGroup.add(vest);

    [-0.14, 0.14].forEach((px) => {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.1), pouchMat);
      pouch.position.set(px, 0.46, 0.34);
      bodyGroup.add(pouch);
    });

    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.075, 0.025),
      new THREE.MeshBasicMaterial({ map: getBadgeTexture('飞虎队', '#b91c1c', '#fef9c3', '#fde047') })
    );
    badge.position.set(0.13, 0.65, 0.35);
    bodyGroup.add(badge);
  } else if (archetype === 'swat') {
    const helmetMat = trackMat(createPlushMaterial({ color: 0x1b1e24, roughness: 0.85 }));
    const frameMat = trackMat(createPlushMaterial({ color: 0x2a313c }));
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.25,
      roughness: 0.18,
      metalness: 0.55,
    });

    // Rounded SWAT tactical helmet dome (perched high enough so fierce-cute eyes & brows clearly show!)
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.385, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48), helmetMat);
    helmet.scale.set(1.13, 0.98, 1.06);
    helmet.position.set(0, 0.12, -0.02);
    headGroup.add(helmet);

    // Cute chunky rounded tactical goggles perched on helmet forehead
    const goggleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.13), frameMat);
    goggleFrame.position.set(0, 0.27, 0.31);
    goggleFrame.rotation.x = -0.32;
    const goggleLens = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.095, 0.04), lensMat);
    goggleLens.position.set(0, 0.27, 0.37);
    goggleLens.rotation.x = -0.32;
    goggleLens.userData.noFur = true;
    headGroup.add(goggleFrame, goggleLens);
    for (const sign of [-1,1]) {
      const guard = new THREE.Mesh(new THREE.SphereGeometry(.114,14,10),frameMat);
      guard.scale.set(.65,1.33,1);
      guard.position.set(sign*.379,-.008,.008);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(.073,.089,.245),helmetMat);
      strap.position.set(sign*.309,.209,.199);
      strap.rotation.y=sign*.69;
      headGroup.add(guard,strap);
    }

    // SWAT armored plush vest + white SWAT patch + shoulder mic
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.4, 16), helmetMat);
    vest.scale.set(1.05, 1, 0.94);
    vest.position.set(0, 0.54, 0.01);
    bodyGroup.add(vest);

    const swatPatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.075, 0.025),
      new THREE.MeshBasicMaterial({ map: getBadgeTexture('SWAT', '#111827', '#f8fafc', '#94a3b8') })
    );
    swatPatch.position.set(-0.08, 0.62, 0.35);
    bodyGroup.add(swatPatch);

    [-0.14, 0.14].forEach((px) => {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.09), frameMat);
      pouch.position.set(px, 0.44, 0.34);
      bodyGroup.add(pouch);
    });
  } else if (archetype === 'officer') {
    const hairMat = trackMat(createPlushMaterial({ color: 0xe6caa0, sheenColor: 0xfff8e7 }));
    const capMat = trackMat(createPlushMaterial({ color: 0xd09248 }));
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.65 });

    // Fluffy blonde yarn hair bob & side tufts + bangs (extra fluffy Shell Fur!)
    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 14), hairMat);
    backHair.scale.set(1.16, 1.02, 0.98);
    backHair.position.set(0, 0.0, -0.09);
    backHair.userData.isFluffyExtra = true;
    headGroup.add(backHair);

    [-0.36, 0.36].forEach((sx) => {
      const tuft = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.24, 6, 10), hairMat);
      tuft.position.set(sx, -0.08, 0.09);
      tuft.rotation.z = sx < 0 ? 0.22 : -0.22;
      tuft.userData.isFluffyExtra = true;
      headGroup.add(tuft);
    });

    for (let i = -2; i <= 2; i++) {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 8), hairMat);
      bang.position.set(i * 0.1, 0.16, 0.34 - Math.abs(i) * 0.03);
      bang.rotation.set(0.25, 0, Math.PI + i * 0.14);
      bang.userData.isFluffyExtra = true;
      headGroup.add(bang);
    }

    // Tilted golden-tan garrison cap with gold emblem
    const capGroup = new THREE.Group();
    capGroup.position.set(0.03, 0.32, 0.02);
    capGroup.rotation.z = -0.14;
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.29, 0.18, 18), capMat);
    const capVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 16, 1, false, -0.9, 1.8), capMat);
    capVisor.position.set(0, -0.08, 0.14);
    const capBadge = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), goldMat);
    capBadge.position.set(0, 0.02, 0.32);
    capGroup.add(capCrown, capVisor, capBadge);
    headGroup.add(capGroup);

    // Cute pleated officer skirt + gold uniform buttons
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.39, 0.26, 16), torsoMat);
    skirt.position.set(0, 0.34, 0);
    bodyGroup.add(skirt);

    for (let b = 0; b < 3; b++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), goldMat);
      btn.position.set(0, 0.42 + b * 0.09, 0.32);
      bodyGroup.add(btn);
    }
  } else if (operators[operatorId(archetype)]) {
    outfit(rig, archetype, trackMat);
  } else if (archetype === 'beard') {
    const beanieMat = trackMat(createPlushMaterial({ map: getKnitTexture('#6e4427', '#4a2b17') }));
    const vestMat = trackMat(createPlushMaterial({ color: 0x2c3624 }));

    // Ribbed brown knit beanie hat (extra fluffy knit wool fur!)
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), beanieMat);
    beanie.scale.set(1.13, 1.04, 1.05);
    beanie.position.set(0, 0.07, -0.01);
    beanie.userData.isFluffyExtra = true;
    const beanieRim = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.065, 10, 22), beanieMat);
    beanieRim.rotation.x = Math.PI / 2;
    beanieRim.scale.set(1.12, 1.03, 1);
    beanieRim.position.set(0, 0.15, 0);
    beanieRim.userData.isFluffyExtra = true;
    headGroup.add(beanie, beanieRim);

    // Tactical vest
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.38, 16), vestMat);
    vest.scale.set(1.04, 1, 0.94);
    vest.position.set(0, 0.54 + yLift, 0.01);
    bodyGroup.add(vest);

    // Iconic Miniature Tactical Wheelchair (right side of reference photo!)
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.85 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.78 });
    const seatMat = trackMat(createPlushMaterial({ color: 0x27272a }));

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.56), seatMat);
    seat.position.set(0, 0.35, -0.02);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.54, 0.08), seatMat);
    backrest.position.set(0, 0.65, -0.32);
    bodyGroup.add(seat, backrest);

    // Armrests & push handles
    [-0.36, 0.36].forEach((sx) => {
      const armBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.55), chromeMat);
      armBar.position.set(sx, 0.54, -0.05);
      const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 8), chromeMat);
      backPost.position.set(sx, 0.66, -0.34);
      bodyGroup.add(armBar, backPost);

      // Big spoked rear wheel!
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(sx * 1.12, 0.31, -0.1);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.032, 8, 22), tireMat);
      tire.rotation.y = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.014, 6, 18), chromeMat);
      rim.rotation.y = Math.PI / 2;
      wheelGroup.add(tire, rim);

      for (let sp = 0; sp < 4; sp++) {
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.56, 6), chromeMat);
        spoke.rotation.x = (sp * Math.PI) / 4;
        wheelGroup.add(spoke);
      }
      bodyGroup.add(wheelGroup);
      rig.wheels.push(wheelGroup);

      // Small front caster wheel
      const caster = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 6, 12), tireMat);
      caster.rotation.y = Math.PI / 2;
      caster.position.set(sx * 0.9, 0.1, 0.3);
      bodyGroup.add(caster);
      rig.wheels.push(caster);
    });
  }
}

function _buildZombieDoll(rig, zombieType, trackMat) {
  const { bodyGroup, headGroup, leftArm, rightArm, leftLeg, rightLeg } = rig;
  const zDef = ZOMBIE_ARCHETYPES[zombieType] || ZOMBIE_ARCHETYPES.ghoul;
  const faceKey = `zombie_${zombieType}`;

  const faceMat = trackMat(
    createPlushMaterial({
      map: getFaceTexture(faceKey),
      emissive: zDef.glow,
      emissiveIntensity: 0.12,
    })
  );
  const bodyMat = trackMat(
    createPlushMaterial({
      map: getZombieBodyTexture(zombieType),
      emissive: zDef.glow,
      emissiveIntensity: 0.14,
    })
  );
  const clawMat = new THREE.MeshStandardMaterial({
    color: zDef.glow,
    emissive: zDef.glow,
    emissiveIntensity: 0.78,
    roughness: 0.25,
  });

    // Zombie plush head
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 18, -Math.PI / 2), faceMat);
  headMesh.scale.set(1.12, 0.98, 1.04);
  headMesh.userData.isFaceMesh = true;
  headGroup.position.set(0, 1.12, 0);
  headGroup.add(headMesh);
  bodyGroup.add(headGroup);

  // Zombie variant headgear / iconic silhouettes
  if (zombieType === 'mother') {
    // Glowing stitched tyrant plush horns + shoulder spikes!
    const hornMat = trackMat(createPlushMaterial({ color: 0x38bdf8, emissive: 0x2563eb, emissiveIntensity: 0.65 }));
    [-0.22, 0, 0.22].forEach((hx, i) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, i === 1 ? 0.28 : 0.22, 8), hornMat);
      horn.position.set(hx, 0.38, 0.02);
      horn.rotation.z = -hx * 1.4;
      headGroup.add(horn);
    });
    // Glowing ground tyrant ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.62, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    bodyGroup.add(ring);
  } else if (zombieType === 'phantom') {
    infectedOutfit(rig,zombieType,trackMat);
  } else {
    infectedOutfit(rig,zombieType,trackMat);
    // Green ghoul plush forehead bandage + fluffy torn cotton tuft!
    const bandage = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.1, 0.04),
      trackMat(createPlushMaterial({ color: 0xf1f5f9 }))
    );
    bandage.position.set(0.14, 0.24, 0.34);
    bandage.rotation.z = -0.25;
    headGroup.add(bandage);
  }

  // Plump patchwork zombie torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.24, 10, 16), bodyMat);
  torso.scale.set(zombieType === 'phantom' ? 0.92 : zombieType === 'ghoul' ? 1.25 : 1.08, 1, 0.94);
  torso.position.set(0, 0.54, 0);
  bodyGroup.add(torso);

  // Cute stitched felt patch & fluffy cotton tuff peeking from the back seam (great in TPS view!)
  const backPatch = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.22, 0.04),
    trackMat(createPlushMaterial({ color: zombieType === 'mother' ? 0x38bdf8 : 0xd9f99d }))
  );
  backPatch.position.set(0.08, 0.58, -0.31);
  backPatch.rotation.z = 0.22;
  const fluffPuff = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 8),
    trackMat(createPlushMaterial({ color: 0xfffaf0 }))
  );
  fluffPuff.position.set(-0.14, 0.64, -0.32);
  bodyGroup.add(backPatch, fluffPuff);

  // Zombie outstretched claw arms!
  leftArm.position.set(-0.38, 0.68, 0.05);
  rightArm.position.set(0.38, 0.68, 0.05);
  [leftArm, rightArm].forEach((arm) => {
    const aMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.2, 6, 10), bodyMat);
    if (zombieType === 'ghoul') aMesh.scale.set(1.45, 1.17, 1.45);
    aMesh.rotation.x = Math.PI / 2.4;
    aMesh.position.set(0, -0.04, 0.14);
    arm.add(aMesh);

    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.14, 6), clawMat);
      claw.rotation.x = Math.PI / 2;
      claw.position.set(c * 0.045, -0.06, 0.34);
      arm.add(claw);
    }
    bodyGroup.add(arm);
  });

  // Stompy plush legs
  leftLeg.position.set(-0.15, 0.26, 0);
  rightLeg.position.set(0.15, 0.26, 0);
  [leftLeg, rightLeg].forEach((leg) => {
    const lMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.13, 6, 10), bodyMat);
    lMesh.position.set(0, -0.09, 0);
    leg.add(lMesh);
    bodyGroup.add(leg);
  });
}

export function setCharacterWeapon(rig, weaponId) {
  while (rig.weaponMount.children.length > 0) {
    rig.weaponMount.remove(rig.weaponMount.children[0]);
  }
  if (!weaponId || rig.isZombie) return;

  const mesh = createWeaponMesh(weaponId);
  const isMelee = ['shovel', 'kris', 'axe', 'kukri', 'hero_blades'].includes(weaponId);
  if (isMelee) {
    mesh.scale.setScalar(1.05);
    mesh.position.set(0.04, -0.02, 0.08);
    mesh.rotation.set(0.35, 0, -0.2);
  } else {
    mesh.scale.setScalar(0.85);
    mesh.position.set(0.0, 0.0, 0.18);
    mesh.rotation.y = Math.PI; // point barrel toward +Z (character forward)
  }
  rig.weaponMount.add(mesh);
}

export function applyHeroVisuals(rig) {
  if (rig.heroExtras) return;
  const group = new THREE.Group();

  // Radiant golden hero cape!
  const cape = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.68, 0.06),
    createPlushMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.45 })
  );
  cape.position.set(0, 0.56, -0.35);
  cape.rotation.x = 0.22;
  group.add(cape);

  // Golden halo ring above head
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.035, 8, 22),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.set(0, 1.66, 0);
  group.add(halo);

  // Golden floor aura
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.68, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.04;
  group.add(aura);

  rig.bodyGroup.add(group);
  rig.heroExtras = group;
  if (rig.hpBarGroup) {
    rig.hpBarGroup.visible = true;
    rig.hpBarFill.material.color.setHex(0xfacc15);
  }
}

export function animatePlushRig(rig, dt, speed, isGrounded, cameraPos) {
  // Update AnimationMixer if this character uses a rigged custom .glb model
  if (rig.mixer) {
    rig.mixer.update(dt);
  }

  // Cute waddle-bounce locomotion!
  const moveFactor = Math.min(speed / 6.0, 1.3);
  if (moveFactor > 0.06) {
    rig.walkPhase += dt * (8.5 + moveFactor * 4.5);
  }

  const waddle = Math.sin(rig.walkPhase) * moveFactor;
  const hop = Math.abs(Math.cos(rig.walkPhase)) * 0.08 * moveFactor;

  rig.bodyGroup.position.y = isGrounded ? hop : 0;
  rig.bodyGroup.rotation.z = rig.wheels.length > 0 ? waddle * 0.04 : waddle * 0.11;

  // Squash & stretch recovery
  rig.squash += (1 - rig.squash) * Math.min(1, dt * 10);
  const baseScale =
    rig.isZombie && !rig.isCustomGLB
      ? (ZOMBIE_ARCHETYPES[rig.zombieType]?.scale ?? 1.0)
      : 1.0;
  rig.bodyGroup.scale.set(
    baseScale * (2 - rig.squash),
    baseScale * rig.squash,
    baseScale * (2 - rig.squash)
  );

  // Legs or wheelchair wheels
  if (rig.wheels.length > 0) {
    for (const w of rig.wheels) {
      w.rotation.x += speed * dt * 2.6;
    }
  } else {
    rig.leftLeg.rotation.x = waddle * 0.65;
    rig.rightLeg.rotation.x = -waddle * 0.65;
  }

  // Arms swing & attack swing
  if (rig.swingTimer > 0) {
    rig.swingTimer = Math.max(0, rig.swingTimer - dt);
    const t = rig.swingTimer / 0.28;
    const slash = Math.sin(t * Math.PI);
    rig.rightArm.rotation.x = -0.35 - slash * 1.45;
    if (rig.isZombie) {
      rig.leftArm.rotation.x = -0.35 - slash * 1.3;
    }
  } else if (rig.isZombie) {
    rig.leftArm.rotation.x = -0.25 + Math.sin(rig.walkPhase) * 0.28 * moveFactor;
    rig.rightArm.rotation.x = -0.25 - Math.sin(rig.walkPhase) * 0.28 * moveFactor;
  } else {
    rig.leftArm.rotation.x = -waddle * 0.45;
    rig.rightArm.rotation.x = -0.45 + waddle * 0.18;
  }

  // Floppy phantom ears bounce
  for (let i = 0; i < rig.ears.length; i++) {
    rig.ears[i].rotation.x = -0.35 - hop * 2.2 - (isGrounded ? 0 : 0.35);
  }

  // Hit flash (cotton glow flash when shot — sync both base materials & Shell Fur shaders!)
  if (rig.hitFlashTimer > 0) {
    rig.hitFlashTimer = Math.max(0, rig.hitFlashTimer - dt);
    const f = rig.hitFlashTimer / 0.12;
    for (const entry of rig.flashMats) {
      if (entry.mat.emissive) {
        entry.mat.emissive.setRGB(
          THREE.MathUtils.lerp(entry.baseEmissive.r, 1.0, f * 0.75),
          THREE.MathUtils.lerp(entry.baseEmissive.g, 0.85, f * 0.75),
          THREE.MathUtils.lerp(entry.baseEmissive.b, 0.75, f * 0.75)
        );
        entry.mat.emissiveIntensity = THREE.MathUtils.lerp(entry.baseIntensity, 0.75, f);
      }
    }
    for (const fe of rig.furEntries) {
      fe.mat.uniforms.uHitFlash.value = f;
    }
  } else {
    for (const entry of rig.flashMats) {
      if (entry.mat.emissive && entry.mat.emissiveIntensity !== entry.baseIntensity) {
        entry.mat.emissive.copy(entry.baseEmissive);
        entry.mat.emissiveIntensity = entry.baseIntensity;
      }
    }
    for (const fe of rig.furEntries) {
      if (fe.mat.uniforms.uHitFlash.value !== 0) {
        fe.mat.uniforms.uHitFlash.value = 0;
      }
    }
  }

  // Billboard HP bar toward camera & distance-LOD Shell Fur (> 17m hides fur shells for silky 60fps!)
  if (cameraPos) {
    if (rig.hpBarGroup && rig.hpBarGroup.visible) {
      rig.hpBarGroup.lookAt(cameraPos);
    }
    if (rig.furEntries.length > 0) {
      const distSq = rig.root.position.distanceToSquared(cameraPos);
      const showFur = FUR_CONFIG.enabled && distSq < 289; // 17m LOD radius
      if (rig.furEntries[0].inst.visible !== showFur) {
        for (const fe of rig.furEntries) fe.inst.visible = showFur;
      }
    }
  }
}

export function updateRigHpBar(rig, hp, maxHp) {
  if (!rig.hpBarFill) return;
  const pct = THREE.MathUtils.clamp(hp / Math.max(1, maxHp), 0, 1);
  rig.hpBarFill.scale.x = Math.max(0.001, pct);
  rig.hpBarFill.position.x = -(1 - pct) * 0.38;
}
