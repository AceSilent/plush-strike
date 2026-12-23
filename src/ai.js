import * as THREE from 'three';

// Ramp entry helper points so AI reliably climbs onto every elevated stronghold
const RAMP_ANCHORS = [
  {
    zoneCheck: (p) => p.z < -17 && p.x < 10 && p.y > 2.0,
    entry: new THREE.Vector3(-16.5, 0, -23.5),
    top: new THREE.Vector3(-6.0, 4.2, -23.5),
    altEntry: new THREE.Vector3(0, 0, -10.5), // water slide chute rush!
  },
  {
    zoneCheck: (p) => p.x > 16 && p.y > 2.0,
    entry: new THREE.Vector3(23.2, 0, 20.8),
    top: new THREE.Vector3(23.2, 3.8, 9.5),
    altEntry: new THREE.Vector3(22.0, 0, -16.8),
  },
  {
    zoneCheck: (p) => p.x < -14 && p.z > 2 && p.y > 1.8,
    entry: new THREE.Vector3(-21.0, 0, -4.0),
    top: new THREE.Vector3(-21.0, 3.3, 5.5),
    altEntry: new THREE.Vector3(-13.5, 0, 5.5),
  },
  {
    zoneCheck: (p) => p.z > 19 && p.x > -10 && p.x < 8 && p.y > 2.0,
    entry: new THREE.Vector3(-9.8, 0, 21.8),
    top: new THREE.Vector3(-6.2, 3.5, 24.0),
    altEntry: new THREE.Vector3(-9.8, 0, 21.8),
  },
];

const _tmpDir = new THREE.Vector3();

function computeNavTarget(bot, goalPos) {
  // If target is higher up and bot is currently on the ground, steer through the stronghold's ramp entry
  if (goalPos.y - bot.pos.y > 1.35 && bot.pos.y < 1.2) {
    for (const anchor of RAMP_ANCHORS) {
      if (anchor.zoneCheck(goalPos)) {
        const useAlt = bot.aiSeed > 0.68;
        const entry = useAlt ? anchor.altEntry : anchor.entry;
        const distToEntry = Math.hypot(bot.pos.x - entry.x, bot.pos.z - entry.z);
        if (distToEntry > 2.6) {
          return entry;
        }
        return anchor.top;
      }
    }
  }
  return goalPos;
}

export function updateBotAI(bot, dt, game) {
  if (!bot.alive || bot.permaDead) return;

  // Stuck detection -> playful hop & strafe
  bot.aiStuckTimer += dt;
  if (bot.aiStuckTimer > 0.65) {
    const moved = bot.pos.distanceTo(bot.aiLastPos);
    if (moved < 0.35 && bot.aiWantsMove) {
      if (bot.grounded) {
        bot.vel.y = bot.isZombie ? bot.jumpForce : 8.8;
      }
      bot.aiStrafeDir = -bot.aiStrafeDir;
    }
    bot.aiLastPos.copy(bot.pos);
    bot.aiStuckTimer = 0;
  }

  bot.aiAttackCd = Math.max(0, bot.aiAttackCd - dt);
  bot.aiWantsMove = false;

  if (bot.isZombie) {
    _updateZombieAI(bot, dt, game);
  } else {
    _updateHumanAI(bot, dt, game);
  }
}

function _updateZombieAI(bot, dt, game) {
  // Find nearest living human
  let nearest = null;
  let nearestDist = Infinity;

  for (const ent of game.entities) {
    if (!ent.alive || ent.isZombie) continue;
    const d = bot.pos.distanceTo(ent.pos);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = ent;
    }
  }

  if (!nearest) {
    bot.vel.x *= 0.85;
    bot.vel.z *= 0.85;
    return;
  }

  // Frenzy boost when low HP
  if (!bot.frenzyActive && bot.hp < bot.maxHp * 0.45 && bot.frenzyCd <= 0) {
    bot.frenzyActive = true;
    bot.frenzyTimer = 5.0;
    bot.frenzyCd = 16.0;
  }

  const navPos = computeNavTarget(bot, nearest.pos);
  _tmpDir.set(navPos.x - bot.pos.x, 0, navPos.z - bot.pos.z);
  const horizDist = _tmpDir.length();

  if (horizDist > 0.05) {
    _tmpDir.divideScalar(horizDist);
  }

  // Soft separation from sibling zombies so the horde spreads nicely
  let sepX = 0;
  let sepZ = 0;
  for (const other of game.entities) {
    if (other === bot || !other.alive || !other.isZombie) continue;
    const dx = bot.pos.x - other.pos.x;
    const dz = bot.pos.z - other.pos.z;
    const dSq = dx * dx + dz * dz;
    if (dSq > 0.001 && dSq < 2.2) {
      const d = Math.sqrt(dSq);
      sepX += (dx / d) * (1.5 - d) * 0.65;
      sepZ += (dz / d) * (1.5 - d) * 0.65;
    }
  }

  const moveX = _tmpDir.x + sepX;
  const moveZ = _tmpDir.z + sepZ;
  const moveLen = Math.hypot(moveX, moveZ) || 1;
  const speed = bot.speed * (bot.frenzyActive ? 1.24 : 1.0);

  // Smooth acceleration so bullet knockback REALLY pushes zombies back!
  const accel = bot.grounded ? 7.8 : 2.2;
  bot.vel.x = THREE.MathUtils.lerp(bot.vel.x, (moveX / moveLen) * speed, Math.min(1, dt * accel));
  bot.vel.z = THREE.MathUtils.lerp(bot.vel.z, (moveZ / moveLen) * speed, Math.min(1, dt * accel));
  bot.aiWantsMove = true;

  // Face target smoothly
  const targetYaw = Math.atan2(nearest.pos.x - bot.pos.x, nearest.pos.z - bot.pos.z);
  bot.yaw = _lerpAngle(bot.yaw, targetYaw, Math.min(1, dt * 10));

  // Hop proactively when climbing crates, approaching pool rim, or closing in
  const dy = nearest.pos.y - bot.pos.y;
  if (bot.grounded) {
    const shouldHop =
      (dy > 0.7 && horizDist < 7.5 && Math.random() < dt * 2.5) ||
      (bot.zombieType === 'phantom' && horizDist < 12 && Math.random() < dt * 1.4);
    if (shouldHop) {
      bot.vel.y = bot.jumpForce;
      bot.rig.squash = 1.24;
    }
  }

  // Claw attack check!
  const actualHoriz = Math.hypot(nearest.pos.x - bot.pos.x, nearest.pos.z - bot.pos.z);
  const actualVert = Math.abs(nearest.pos.y - bot.pos.y);
  if (actualHoriz < 2.15 && actualVert < 1.85 && bot.aiAttackCd <= 0) {
    bot.aiAttackCd = 0.78;
    bot.rig.swingTimer = 0.28;
    game.handleZombieClawHit(bot, nearest);
  }
}

function _updateHumanAI(bot, dt, game) {
  const spots = game.mapData.defenseSpots;
  if (!bot.defenseSpot) {
    bot.defenseSpot = spots[Math.floor(Math.random() * spots.length)].clone();
    bot.defenseSpot.x += (Math.random() - 0.5) * 2.2;
    bot.defenseSpot.z += (Math.random() - 0.5) * 2.2;
  }

  // Find closest zombie
  let nearestZ = null;
  let nearestZDist = Infinity;
  for (const ent of game.entities) {
    if (!ent.alive || !ent.isZombie) continue;
    const d = bot.pos.distanceTo(ent.pos);
    if (d < nearestZDist) {
      nearestZDist = d;
      nearestZ = ent;
    }
  }

  let desiredX = 0;
  let desiredZ = 0;
  const speed = bot.isHero ? 7.6 : 6.1;

  if (game.phase === 'PREP' || !nearestZ || nearestZDist > 9.0) {
    // Move to stronghold defense spot!
    const navPos = computeNavTarget(bot, bot.defenseSpot);
    const dx = navPos.x - bot.pos.x;
    const dz = navPos.z - bot.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1.6) {
      desiredX = (dx / dist) * speed;
      desiredZ = (dz / dist) * speed;
      bot.aiWantsMove = true;
      if (bot.grounded && bot.defenseSpot.y - bot.pos.y > 0.6 && Math.random() < dt * 2.0) {
        bot.vel.y = 9.0;
      }
    }
  } else if (nearestZDist < 8.5) {
    // Back away / kite approaching zombie!
    const dx = bot.pos.x - nearestZ.pos.x;
    const dz = bot.pos.z - nearestZ.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    // Mix backpedal + strafe
    const sx = (-dz / len) * bot.aiStrafeDir * 0.55;
    const sz = (dx / len) * bot.aiStrafeDir * 0.55;
    desiredX = ((dx / len) + sx) * speed * 0.85;
    desiredZ = ((dz / len) + sz) * speed * 0.85;
    bot.aiWantsMove = true;
  }

  bot.vel.x = THREE.MathUtils.lerp(bot.vel.x, desiredX, Math.min(1, dt * 8));
  bot.vel.z = THREE.MathUtils.lerp(bot.vel.z, desiredZ, Math.min(1, dt * 8));

  // Aim & fire at nearest zombie!
  if (nearestZ && nearestZDist < 36) {
    const targetYaw = Math.atan2(nearestZ.pos.x - bot.pos.x, nearestZ.pos.z - bot.pos.z);
    bot.yaw = _lerpAngle(bot.yaw, targetYaw, Math.min(1, dt * 12));

    if (bot.aiAttackCd <= 0 && game.phase === 'PLAYING') {
      bot.aiAttackCd = bot.isHero ? 0.45 : 0.24 + Math.random() * 0.16;
      game.handleHumanBotFire(bot, nearestZ);
    }
  } else if (Math.hypot(desiredX, desiredZ) > 0.4) {
    const moveYaw = Math.atan2(desiredX, desiredZ);
    bot.yaw = _lerpAngle(bot.yaw, moveYaw, Math.min(1, dt * 9));
  }
}

function _lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
