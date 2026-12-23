import * as THREE from 'three';
import { createPlushMaterial, getCamoTexture } from './textures.js';
import { applyPlushFurToHierarchy } from './fur.js';

export const WEAPON_DEFS = {
  // Primaries
  m249: {
    id: 'm249',
    name: 'M249 绒绒机枪',
    shortName: 'M249',
    slot: 0,
    type: 'gun',
    auto: true,
    damage: 58,
    headshotMult: 2.3,
    fireRate: 0.085,
    reloadTime: 2.1,
    magSize: 100,
    reserveMax: 300,
    pellets: 1,
    spread: 0.022,
    knockback: 2.9,
    recoil: 0.032,
    range: 95,
    quote: '100发棉弹压制，守点击退之王！',
  },
  spas12: {
    id: 'spas12',
    name: 'SPAS-12 棉花重喷',
    shortName: 'SPAS-12',
    slot: 0,
    type: 'gun',
    auto: false,
    damage: 36,
    headshotMult: 1.9,
    fireRate: 0.68,
    reloadTime: 1.85,
    magSize: 8,
    reserveMax: 64,
    pellets: 8,
    spread: 0.068,
    knockback: 13.5,
    recoil: 0.11,
    range: 42,
    quote: '超高击退！一喷把毛绒幽灵轰下高台！',
  },
  ak47: {
    id: 'ak47',
    name: 'AK-47 绒绒火麒麟',
    shortName: 'AK-火麒麟',
    slot: 0,
    type: 'gun',
    auto: true,
    damage: 92,
    headshotMult: 2.65,
    fireRate: 0.105,
    reloadTime: 1.65,
    magSize: 38,
    reserveMax: 228,
    pellets: 1,
    spread: 0.016,
    knockback: 4.2,
    recoil: 0.048,
    range: 105,
    quote: '高额爆头暴击，精准永久终结幽灵！',
  },

  // Secondary
  deagle: {
    id: 'deagle',
    name: '沙鹰·绒毛之星',
    shortName: '沙鹰',
    slot: 1,
    type: 'gun',
    auto: false,
    damage: 118,
    headshotMult: 2.55,
    fireRate: 0.24,
    reloadTime: 1.35,
    magSize: 9,
    reserveMax: 63,
    pellets: 1,
    spread: 0.012,
    knockback: 5.8,
    recoil: 0.075,
    range: 85,
    quote: '高威力备用手枪，补刀神准！',
  },

  // Melees (Directly from the reference photo!)
  shovel: {
    id: 'shovel',
    name: '军用铁锹',
    shortName: '军用铁锹',
    slot: 2,
    type: 'melee',
    lightDamage: 380,
    heavyDamage: 1020,
    lightRate: 0.46,
    heavyRate: 0.82,
    range: 3.45,
    arcDot: 0.35,
    knockback: 8.5,
    headshotMult: 1.6,
    quote: '飞虎队同款！大范围横扫，刀杀永久终结！',
  },
  kris: {
    id: 'kris',
    name: '火焰马来剑',
    shortName: '火焰马来剑',
    slot: 2,
    type: 'melee',
    lightDamage: 340,
    heavyDamage: 1080,
    lightRate: 0.42,
    heavyRate: 0.8,
    range: 4.45,
    arcDot: 0.55,
    knockback: 7.5,
    headshotMult: 1.75,
    quote: '“我的距离是最远的呢！” 超远突刺终结！',
  },
  axe: {
    id: 'axe',
    name: '轻型军用手斧',
    shortName: '军用手斧',
    slot: 2,
    type: 'melee',
    lightDamage: 360,
    heavyDamage: 1120,
    lightRate: 0.36,
    heavyRate: 0.72,
    range: 3.1,
    arcDot: 0.5,
    knockback: 6.5,
    headshotMult: 2.15,
    quote: 'SWAT 同款破门斧，极速爆头重劈！',
  },
  kukri: {
    id: 'kukri',
    name: '尼泊尔军刀',
    shortName: '尼泊尔',
    slot: 2,
    type: 'melee',
    lightDamage: 370,
    heavyDamage: 980,
    lightRate: 0.4,
    heavyRate: 0.75,
    range: 3.55,
    arcDot: 0.42,
    knockback: 7.2,
    headshotMult: 1.7,
    quote: '女警官同款弯刀，攻速与范围最均衡！',
  },

  // Hero melee
  hero_blades: {
    id: 'hero_blades',
    name: '幽灵猎手·双持烈焰圣刃',
    shortName: '烈焰双刃',
    slot: 2,
    type: 'melee',
    lightDamage: 860,
    heavyDamage: 1950,
    lightRate: 0.36,
    heavyRate: 0.68,
    range: 4.7,
    arcDot: 0.25,
    knockback: 11.0,
    headshotMult: 1.5,
    quote: '毛绒幽灵猎手专属！左键连斩，右键毁灭重击！',
  },

  // Grenade
  grenade: {
    id: 'grenade',
    name: '棉花震荡手雷',
    shortName: '棉花雷',
    slot: 3,
    type: 'grenade',
    damage: 900,
    radius: 8.5,
    knockback: 14.5,
    fireRate: 0.9,
    quote: '投出毛绒爆弹，炸飞成群幽灵！',
  },

  // Zombie claws
  zombie_claws: {
    id: 'zombie_claws',
    name: '生化毛绒利爪',
    shortName: '幽灵利爪',
    slot: 0,
    type: 'zombie',
    lightDamage: 240,
    heavyDamage: 480,
    lightRate: 0.42,
    heavyRate: 0.78,
    range: 3.15,
    arcDot: 0.32,
    knockback: 4.5,
    quote: '抓挠佣兵即可瞬间感染！按 F 开启狂暴冲刺！',
  },
};

export function createWeaponMesh(weaponId, opts = {}) {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x525b68, roughness: 0.38, metalness: 0.62 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x353c47, roughness: 0.44, metalness: 0.52 });
  const woodPlush = createPlushMaterial({ color: 0x9c673b, roughness: 0.88 });
  const tanPlush = createPlushMaterial({ color: 0xc29e70, roughness: 0.92 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.3,
    metalness: 0.78,
    emissive: 0x78350f,
    emissiveIntensity: 0.25,
  });

  if (weaponId === 'm249') {
    // Chunky cute M249 machine gun with metallic rail & sunlit HDRI speculars
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.54), darkMetal);
    body.position.set(0, 0.02, -0.06);
    g.add(body);

    // Top tactical rail & iron sights so receiver reads crisp in FPS view
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.032, 0.44), metalMat);
    topRail.position.set(0, 0.1, -0.08);
    g.add(topRail);
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.03), goldMat);
    frontSight.position.set(0, 0.1, -0.68);
    g.add(frontSight);

    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 12), tanPlush);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.04, -0.45);
    g.add(shroud);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.68, 10), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, -0.58);
    g.add(barrel);

    // Chubby green felt ammo box
    const ammoBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.19, 0.18),
      createPlushMaterial({ color: 0x567a42 })
    );
    ammoBox.position.set(0.03, -0.13, -0.1);
    g.add(ammoBox);

    // Little gold ammo belt links
    for (let i = 0; i < 5; i++) {
      const link = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.06, 8), goldMat);
      link.rotation.z = Math.PI / 2;
      link.position.set(0.082, -0.04 + i * 0.024, -0.12);
      g.add(link);
    }

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.24), tanPlush);
    stock.position.set(0, -0.01, 0.3);
    g.add(stock);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.08), darkMetal);
    grip.position.set(0, -0.1, 0.12);
    grip.rotation.x = 0.25;
    g.add(grip);

    g.userData.muzzle = new THREE.Vector3(0, 0.04, -0.95);
  } else if (weaponId === 'spas12') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.48), darkMetal);
    body.position.set(0, 0.02, -0.05);
    g.add(body);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.62, 10), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, -0.45);
    g.add(barrel);

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.56, 10), darkMetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.01, -0.42);
    g.add(tube);

    // Orange plush pump grip
    const pump = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.24, 10),
      createPlushMaterial({ color: 0xea580c })
    );
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, -0.015, -0.38);
    g.add(pump);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.28), woodPlush);
    stock.position.set(0, -0.02, 0.28);
    g.add(stock);

    g.userData.muzzle = new THREE.Vector3(0, 0.05, -0.8);
  } else if (weaponId === 'ak47') {
    const crimsonPlush = createPlushMaterial({
      color: 0xb91c1c,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.25,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.5), crimsonPlush);
    body.position.set(0, 0.02, -0.06);
    g.add(body);

    const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.04, 0.28), goldMat);
    goldTrim.position.set(0, 0.06, -0.08);
    g.add(goldTrim);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.55, 8), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, -0.48);
    g.add(barrel);

    // Iconic curved AK magazine
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.09), goldMat);
    mag.position.set(0, -0.14, -0.14);
    mag.rotation.x = -0.35;
    g.add(mag);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.26), woodPlush);
    stock.position.set(0, -0.02, 0.28);
    g.add(stock);

    g.userData.muzzle = new THREE.Vector3(0, 0.04, -0.78);
  } else if (weaponId === 'deagle') {
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, roughness: 0.28, metalness: 0.82 });
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.1, 0.34), silverMat);
    slide.position.set(0, 0.05, -0.12);
    g.add(slide);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.16, 0.1), tanPlush);
    grip.position.set(0, -0.06, 0.0);
    grip.rotation.x = 0.26;
    g.add(grip);

    g.userData.muzzle = new THREE.Vector3(0, 0.06, -0.32);
  } else if (weaponId === 'shovel') {
    // Iconic Military Shovel from the reference photo (held by Feihu!)
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.52, 10), woodPlush);
    handle.position.set(0, 0.1, 0);
    g.add(handle);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.12, 10), darkMetal);
    collar.position.set(0, 0.36, 0);
    g.add(collar);

    // Spade blade built via ExtrudeGeometry so it has the exact pointed shovel silhouette!
    const shape = new THREE.Shape();
    shape.moveTo(-0.14, 0);
    shape.lineTo(0.14, 0);
    shape.lineTo(0.15, 0.22);
    shape.lineTo(0, 0.36);
    shape.lineTo(-0.15, 0.22);
    shape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008 });
    bladeGeo.center();
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.48, metalness: 0.72 });
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(0, 0.56, 0);
    g.add(blade);
  } else if (weaponId === 'kris') {
    // Iconic Fiery Wavy Kris Blade from the right side of the reference photo!
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.2, 10), createPlushMaterial({ color: 0xea580c }));
    handle.position.set(0, 0.02, 0);
    g.add(handle);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.05), goldMat);
    guard.position.set(0, 0.13, 0);
    g.add(guard);

    // Wavy flame serpentine blade segments!
    const segs = 14;
    for (let i = 0; i < segs; i++) {
      const t = i / (segs - 1);
      const y = 0.15 + t * 0.66;
      const xWave = Math.sin(t * Math.PI * 5.2) * (0.042 * (1 - t * 0.45));
      const w = 0.068 * (1 - t * 0.78);
      const col = new THREE.Color().setHSL(0.08 + t * 0.46, 0.95, 0.54);
      const segMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: t < 0.5 ? 0xea580c : 0x2563eb,
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.65,
      });
      const seg = new THREE.Mesh(new THREE.BoxGeometry(w, 0.065, 0.018), segMat);
      seg.position.set(xWave, y, 0);
      seg.rotation.z = Math.cos(t * Math.PI * 5.2) * 0.45;
      g.add(seg);
    }
  } else if (weaponId === 'axe') {
    // Iconic SWAT Tactical Hand Axe from the reference photo!
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.44, 10), darkMetal);
    handle.position.set(0, 0.14, 0);
    g.add(handle);

    const gripWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.18, 10),
      createPlushMaterial({ color: 0x334155 })
    );
    gripWrap.position.set(0, 0.02, 0);
    g.add(gripWrap);

    const shape = new THREE.Shape();
    shape.moveTo(-0.04, -0.05);
    shape.lineTo(0.18, -0.11);
    shape.quadraticCurveTo(0.22, 0.02, 0.17, 0.13);
    shape.lineTo(-0.04, 0.07);
    shape.closePath();

    const axeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006 });
    const axeMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.34,
      metalness: 0.78,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.12,
    });
    const head = new THREE.Mesh(axeGeo, axeMat);
    head.position.set(0, 0.34, -0.011);
    g.add(head);
  } else if (weaponId === 'kukri') {
    // Iconic Curved Kukri Knife from the blonde Officer doll!
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.18, 10), woodPlush);
    handle.position.set(0, 0.02, 0);
    g.add(handle);

    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), goldMat);
    pommel.position.set(0, -0.08, 0);
    g.add(pommel);

    const shape = new THREE.Shape();
    shape.moveTo(-0.02, 0);
    shape.lineTo(0.03, 0);
    shape.quadraticCurveTo(0.09, 0.22, 0.01, 0.44);
    shape.quadraticCurveTo(-0.06, 0.24, -0.02, 0);
    const kGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.016, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005 });
    const kBlade = new THREE.Mesh(kGeo, metalMat);
    kBlade.position.set(0, 0.1, -0.008);
    g.add(kBlade);
  } else if (weaponId === 'hero_blades') {
    // Radiant golden flaming dual-style hero kris!
    const kris = createWeaponMesh('kris');
    kris.scale.setScalar(1.28);
    g.add(kris);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.02, 8, 16),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    halo.position.set(0, 0.18, 0);
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
  } else if (weaponId === 'grenade') {
    // Cute stitched plush shock grenade!
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 12),
      createPlushMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: 0.28 })
    );
    g.add(ball);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.016, 8, 18), goldMat);
    g.add(band);
    const pin = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 6, 12), goldMat);
    pin.position.set(0.04, 0.12, 0);
    g.add(pin);
  } else if (weaponId === 'zombie_claws') {
    // Pair of stitched plush claws for zombie FPS view!
    const zColor = opts.zombieColor ?? 0x4c6d3b;
    const glowColor = opts.clawGlow ?? 0xa3e635;
    const pawMat = createPlushMaterial({ color: zColor, emissive: glowColor, emissiveIntensity: 0.12 });
    const clawMat = new THREE.MeshStandardMaterial({
      color: glowColor,
      emissive: glowColor,
      emissiveIntensity: 0.7,
      roughness: 0.3,
    });

    [-0.26, 0.26].forEach((side) => {
      const paw = new THREE.Group();
      paw.position.set(side, -0.06, -0.14);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.22, 6, 10), pawMat);
      arm.rotation.x = Math.PI / 2.3;
      paw.add(arm);

      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.14, 6), clawMat);
        claw.position.set(c * 0.042, 0.02, -0.18);
        claw.rotation.x = -Math.PI / 2.2;
        paw.add(claw);
      }
      g.add(paw);
    });
  }

  g.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = !opts.isViewmodel;
      obj.receiveShadow = !opts.isViewmodel;
    }
  });

  return g;
}

export function createFPSViewmodel(weaponId, charArchetype = 'feihu', isZombie = false) {
  const root = new THREE.Group();

  if (isZombie || weaponId === 'zombie_claws') {
    const claws = createWeaponMesh('zombie_claws', { isViewmodel: true });
    claws.position.set(0, -0.24, -0.35);
    applyPlushFurToHierarchy(claws, { shells: 6, furLength: 0.018, density: 110 });
    root.add(claws);
    return root;
  }

  // Sleeve & mitten color matching player's plush doll!
  const charHands = {
    feihu: { sleeveMap: getCamoTexture('feihu'), glove: 0x222226 },
    swat: { sleeve: 0x1e344b, glove: 0x1a1c22 },
    officer: { sleeve: 0xd4a46a, glove: 0x6b3a2e },
    beard: { sleeve: 0x3b4731, glove: 0x222226 },
  };
  const handStyle = charHands[charArchetype] || charHands.feihu;
  const sleeveMat = handStyle.sleeveMap
    ? createPlushMaterial({ map: handStyle.sleeveMap })
    : createPlushMaterial({ color: handStyle.sleeve });
  const gloveMat = createPlushMaterial({ color: handStyle.glove });

  const weapon = createWeaponMesh(weaponId, { isViewmodel: true });
  const def = WEAPON_DEFS[weaponId];

  if (def && def.type === 'melee') {
    weapon.position.set(0.3, -0.3, -0.5);
    weapon.rotation.set(-0.36, -0.22, 0.16);
    root.add(weapon);

    // Chubby right plush hand gripping melee handle
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), gloveMat);
    hand.position.set(0.29, -0.3, -0.48);
    root.add(hand);

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.24, 6, 10), sleeveMat);
    arm.position.set(0.39, -0.43, -0.31);
    arm.rotation.set(0.9, 0.2, 0.25);
    root.add(arm);

    if (weaponId === 'hero_blades') {
      // Second left radiant blade!
      const leftBlade = createWeaponMesh('shovel', { isViewmodel: true });
      leftBlade.position.set(-0.32, -0.32, -0.52);
      leftBlade.rotation.set(-0.38, 0.25, -0.22);
      root.add(leftBlade);

      const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), gloveMat);
      lHand.position.set(-0.31, -0.3, -0.49);
      root.add(lHand);
    }
  } else if (def && def.type === 'grenade') {
    weapon.position.set(0.22, -0.22, -0.46);
    root.add(weapon);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), gloveMat);
    hand.position.set(0.24, -0.29, -0.44);
    root.add(hand);
  } else {
    // Gun layout with adorable chubby plush hands cleanly wrapping grip & barrel shroud!
    weapon.position.set(0.24, -0.22, -0.48);
    root.add(weapon);

    // Right plush mitten positioned cleanly under grip
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), gloveMat);
    rHand.position.set(0.24, -0.34, -0.36);
    root.add(rHand);
    const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.22, 6, 10), sleeveMat);
    rArm.position.set(0.36, -0.45, -0.22);
    rArm.rotation.set(1.05, 0.2, 0.2);
    root.add(rArm);

    // Left chubby plush supporting hand tucked neatly underneath the barrel shroud
    if (weaponId !== 'deagle') {
      const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), gloveMat);
      lHand.position.set(0.18, -0.29, -0.76);
      root.add(lHand);
      const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.28, 6, 10), sleeveMat);
      lArm.position.set(-0.02, -0.45, -0.54);
      lArm.rotation.set(0.95, -0.5, -0.3);
      root.add(lArm);
    }
  }

  // Coat chubby FPS plush hands/sleeves with fine velvety Shell Fur!
  applyPlushFurToHierarchy(root, { shells: 6, furLength: 0.016, density: 115 });
  root.userData.weaponMesh = weapon;
  return root;
}
