import * as THREE from 'three';
import { sound } from './audio.js';
import {
  animatePlushRig,
  applyHeroVisuals,
  CHAR_ARCHETYPES,
  createPlushCharacter,
  setCharacterWeapon,
  updateRigHpBar,
  ZOMBIE_ARCHETYPES,
} from './characters.js';
import { buildResortMap, MAP_HALF, resolveEntityPhysics, updateMapAnimations } from './map.js';
import { EffectsManager } from './particles.js';
import { createFPSViewmodel, WEAPON_DEFS } from './weapons.js';
import { updateBotAI } from './ai.js';
import { createResortEnvironment } from './lighting.js';
import { PostFXPipeline } from './postfx.js';
import { setGlobalFurEnabled } from './fur.js';
import { modelRegistry } from './modelLoader.js';

const BOT_NAMES = [
  '飞虎-小团子',
  'SWAT-棉花熊',
  '萌警-糖豆',
  '轮椅战神',
  '铁锹侠',
  '马来剑尊',
  '毛绒火麒麟',
  '布丁特工',
  '绒球狙击手',
  '棉花糖队长',
  '针线战术师',
];

const PREP_SECONDS = 12;
const ROUND_SECONDS = 120;

export class PlushBiohazardGame {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;

    // Player selected loadout
    this.config = {
      character: 'feihu',
      primary: 'm249',
      melee: 'shovel',
      thirdPerson: false,
      startAsZombie: false,
    };

    // Match state
    this.phase = 'MENU'; // MENU | PREP | PLAYING | PAUSED | ROUND_END
    this.prevPhase = 'PREP';
    this.phaseTimer = PREP_SECONDS;
    this.lastCountdownSec = 99;
    this.supplyTimer = 18;
    this.time = 0;

    // Entities
    this.entities = [];
    this.player = null;
    this.lobbyDolls = [];
    this.lobbyHighlight = null;

    // Input state
    this.keys = new Set();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.isPointerLocked = false;
    this.dragAimActive = false;

    // Viewmodel & camera effects
    this.viewmodelRoot = new THREE.Group();
    this.viewmodelBob = 0;
    this.recoilKick = 0;
    this.swingAnim = 0;
    this.swingHeavy = false;
    this.muzzleFlash = null;
    this.muzzleFlashTimer = 0;
    this.hitmarkerTimer = 0;
    this.headshotPopTimer = 0;
    this.bannerTimer = 0;
    this.vignetteHitTimer = 0;

    // Player stats
    this.stats = { kills: 0, damage: 0, infects: 0 };

    // Raycaster reusable objects
    this.raycaster = new THREE.Raycaster();
    this._vecA = new THREE.Vector3();
    this._vecB = new THREE.Vector3();
    this._vecC = new THREE.Vector3();

    this._initThree();
    this._buildLobbyDiorama();
    this._bindEvents();

    this._disposed = false;
    this._rafId = 0;
    this._unsubModels = modelRegistry.onChange(() => {
      if (!this._disposed && this.phase === 'MENU') {
        this._buildLobbyDiorama();
      }
    });
    modelRegistry.loadFromManifest();

    this._lastTime = performance.now();
    this._loop = this._loop.bind(this);
    this._rafId = requestAnimationFrame(this._loop);
  }

  dispose() {
    this._disposed = true;
    cancelAnimationFrame(this._rafId);
    this._unsubModels?.();
    this.postfx?.dispose();
    this.envRT?.dispose();
    this.renderer?.dispose();
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    // Keep renderer & EffectComposer pixelRatio strictly identical to prevent buffer scaling flicker
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xf4dec1, 0.0042);

    // Bake Sunlit Resort Courtyard HDRI environment for luminous plush sheen & metal reflections!
    this.envRT = createResortEnvironment(this.renderer);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.52;

    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.08, 260);
    this.scene.add(this.camera);

    // Post-processing pipeline (Sunlit UnrealBloom + Lobby Macro Bokeh DoF + Warm Photography Grade + ACES Output)
    this.postfx = new PostFXPipeline(this.renderer, this.scene, this.camera);
    this.postfx.setMode('MENU');

    // Mount FPS viewmodel inside camera space
    this.camera.add(this.viewmodelRoot);

    // Muzzle flash glow ball
    this.muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff3a1, transparent: true, opacity: 0.9 })
    );
    this.muzzleFlash.visible = false;
    this.camera.add(this.muzzleFlash);

    // Balanced warm golden sunlit resort lighting (paired cleanly with HDRI environment!)
    const hemi = new THREE.HemisphereLight(0xfff5e4, 0xbc9670, 0.46);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d2, 1.38);
    sun.position.set(24, 38, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 115;
    const d = 38;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0002;
    sun.shadow.normalBias = 0.045;
    this.scene.add(sun);

    // Soft cool bounce rim light from the swimming pool side
    const bounce = new THREE.DirectionalLight(0x9be7ff, 0.45);
    bounce.position.set(-18, 12, -20);
    this.scene.add(bounce);

    // Build Biohazard Resort Map & Effects
    this.mapData = buildResortMap(this.scene);
    this.effects = new EffectsManager(this.scene);
  }

  // Recreate the reference photo's 4 iconic plush dolls lined up in front of the sunlit pool & fountain!
  _buildLobbyDiorama() {
    this._clearLobbyDiorama();
    const lineup = [
      { id: 'officer', x: -2.25, z: 9.8, weapon: 'kukri', yaw: 0.14 },
      { id: 'swat', x: -0.78, z: 9.5, weapon: 'axe', yaw: 0.06 },
      { id: 'feihu', x: 0.78, z: 9.5, weapon: 'shovel', yaw: -0.06 },
      { id: 'beard', x: 2.35, z: 9.8, weapon: 'kris', yaw: -0.18 },
    ];

    for (const item of lineup) {
      const rig = createPlushCharacter({
        archetype: item.id,
        isZombie: false,
        weaponId: item.weapon,
        entityId: `lobby_${item.id}`,
      });
      rig.root.position.set(item.x, 0, item.z);
      rig.root.rotation.y = item.yaw;
      // Pose arms playfully to match the reference photo!
      if (item.id === 'feihu') {
        rig.rightArm.rotation.x = -2.6; // raise military shovel proudly!
        rig.rightArm.rotation.z = -0.22;
      } else if (item.id === 'beard') {
        rig.rightArm.rotation.x = -1.35; // hold glowing wavy fiery Kris upright!
      } else if (item.id === 'swat') {
        rig.rightArm.rotation.x = -0.95; // hold tactical axe across front!
      } else if (item.id === 'officer') {
        rig.rightArm.rotation.x = -0.85; // hold kukri!
      }
      this.scene.add(rig.root);
      this.lobbyDolls.push({ id: item.id, rig, baseX: item.x, baseZ: item.z, baseYaw: item.yaw });
    }

    // Golden selection ring under chosen doll
    this.lobbyHighlight = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.76, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.lobbyHighlight.rotation.x = -Math.PI / 2;
    this.lobbyHighlight.position.set(0.78, 0.04, 9.5);
    this.scene.add(this.lobbyHighlight);
    this.updateLobbySelection();
  }

  _clearLobbyDiorama() {
    for (const d of this.lobbyDolls) {
      this.scene.remove(d.rig.root);
    }
    this.lobbyDolls = [];
    if (this.lobbyHighlight) {
      this.scene.remove(this.lobbyHighlight);
      this.lobbyHighlight = null;
    }
  }

  updateLobbySelection() {
    if (!this.lobbyHighlight) return;
    const match = this.lobbyDolls.find((d) => d.id === this.config.character);
    if (match) {
      this.lobbyHighlight.position.set(match.baseX, 0.04, match.baseZ);
      match.rig.squash = 1.24;
    }
  }

  _requestPointerLockSafe() {
    try {
      const res = this.canvas.requestPointerLock?.();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Ignore pointer lock rejection in embedded/sandbox contexts
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.postfx?.resize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      if (this.phase === 'MENU' || this.phase === 'ROUND_END') return;
      const code = e.code;
      this.keys.add(code);

      if (code === 'Escape' && (this.phase === 'PREP' || this.phase === 'PLAYING')) {
        this.pauseGame();
        return;
      }

      if (this.phase !== 'PREP' && this.phase !== 'PLAYING') return;

      if (code === 'Digit1') this.switchSlot(0);
      else if (code === 'Digit2') this.switchSlot(1);
      else if (code === 'Digit3') this.switchSlot(2);
      else if (code === 'Digit4') this.switchSlot(3);
      else if (code === 'KeyR') this.startReload();
      else if (code === 'KeyV') this.toggleCameraMode();
      else if (code === 'KeyG') this.quickThrowGrenade();
      else if (code === 'KeyE') this.tryTransformHero();
      else if (code === 'KeyF') this.tryZombieFrenzy();
      else if (code === 'KeyM') {
        const muted = sound.toggleMute();
        this.addKillfeed(muted ? '🔇 音效已静音 (按 M 开启)' : '🔊 音效已开启', 'supply');
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.phase !== 'PREP' && this.phase !== 'PLAYING') return;
      sound.init();
      if (!this.isPointerLocked && document.pointerLockElement !== this.canvas) {
        this._requestPointerLockSafe();
        this.dragAimActive = true;
      }
      if (e.button === 0) {
        this.mouseDownLeft = true;
        this.tryPrimaryAttack(false);
      } else if (e.button === 2) {
        this.mouseDownRight = true;
        this.tryPrimaryAttack(true);
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDownLeft = false;
      if (e.button === 2) this.mouseDownRight = false;
      this.dragAimActive = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousemove', (e) => {
      if (this.phase !== 'PREP' && this.phase !== 'PLAYING') return;
      if (!this.isPointerLocked && !this.dragAimActive) return;
      if (!this.player) return;
      const sens = 0.0022;
      this.player.yaw -= e.movementX * sens;
      this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - e.movementY * sens, -1.38, 1.38);
    });

    window.addEventListener('wheel', (e) => {
      if (this.phase !== 'PREP' && this.phase !== 'PLAYING') return;
      if (!this.player || this.player.isZombie || this.player.isHero) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      const next = (this.player.activeSlot + dir + 4) % 4;
      this.switchSlot(next);
    });

    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.canvas;
      if (!this.isPointerLocked && (this.phase === 'PREP' || this.phase === 'PLAYING')) {
        this.mouseDownLeft = false;
        this.mouseDownRight = false;
      }
    });
  }

  startMatch() {
    sound.init();
    this._clearLobbyDiorama();
    this._clearEntities();
    this.effects.clearAll();

    this.stats = { kills: 0, damage: 0, infects: 0 };
    this.phase = 'PREP';
    this.phaseTimer = PREP_SECONDS;
    this.lastCountdownSec = PREP_SECONDS;
    this.supplyTimer = 20;

    // Create Player at prime sunlit poolside spot facing straight across the fountain toward the Water Slide Tower!
    const spawns = [...this.mapData.spawnPoints].sort(() => Math.random() - 0.5);
    const pSpawn = new THREE.Vector3(0, 0.1, 13.5);
    this.player = this._createEntity({
      id: 'player',
      name: `你 (${CHAR_ARCHETYPES[this.config.character].name})`,
      isPlayer: true,
      archetype: this.config.character,
      pos: pSpawn,
      primaryId: this.config.primary,
      meleeId: this.config.melee,
    });
    this.player.thirdPerson = this.config.thirdPerson;
    this.player.rig.root.visible = this.player.thirdPerson;
    if (this.player.rig.hpBarGroup) this.player.rig.hpBarGroup.visible = false;
    // Face North (-Z) straight toward the central sunlit fountain & water slide!
    this.player.yaw = 0;
    this.player.pitch = -0.04;

    // Spawn 11 AI Plush Mercenaries across all 4 adorable characters
    const archKeys = Object.keys(CHAR_ARCHETYPES);
    const primaries = ['m249', 'spas12', 'ak47'];
    for (let i = 0; i < 11; i++) {
      const arch = archKeys[i % archKeys.length];
      const sp = spawns[(i + 1) % spawns.length].clone();
      sp.x += (Math.random() - 0.5) * 2.5;
      sp.z += (Math.random() - 0.5) * 2.5;
      this._createEntity({
        id: `bot_${i}`,
        name: BOT_NAMES[i % BOT_NAMES.length],
        isPlayer: false,
        archetype: arch,
        pos: sp,
        primaryId: primaries[i % primaries.length],
        meleeId: CHAR_ARCHETYPES[arch].defaultMelee,
      });
    }

    this._rebuildPlayerViewmodel();
    this.ui.showMatchHUD(true);
    this.ui.showMenu(false);
    this.ui.showPause(false);
    this.ui.showRoundEnd(false);
    this.ui.clearKillfeed();
    this._updateWeaponSlotLabels();

    this.showBanner('生化倒计时！寻找高台守点！', '大滑梯、二楼露台、叠箱凉亭都是绝佳防守点！', '', 4.0);
    this.postfx?.setMode('GAME');
    this._requestPointerLockSafe();
  }

  _createEntity({ id, name, isPlayer, archetype, pos, primaryId, meleeId }) {
    const primaryDef = WEAPON_DEFS[primaryId];
    const deagleDef = WEAPON_DEFS.deagle;

    const rig = createPlushCharacter({
      archetype,
      isZombie: false,
      weaponId: primaryId,
      entityId: id,
    });
    rig.root.position.copy(pos);
    this.scene.add(rig.root);

    const ent = {
      id,
      name,
      isPlayer,
      archetype,
      isZombie: false,
      zombieType: null,
      isHero: false,
      alive: true,
      permaDead: false,
      respawnTimer: 0,
      pos: pos.clone(),
      vel: new THREE.Vector3(),
      yaw: 0,
      pitch: 0,
      grounded: false,
      radius: 0.44,
      height: 1.55,
      hp: 100,
      maxHp: 100,
      armor: 100,
      maxArmor: 100,
      damageMult: 1.0,
      speed: 6.8,
      jumpForce: 9.6,
      thirdPerson: false,
      activeSlot: 0,
      slots: [primaryId, 'deagle', meleeId, 'grenade'],
      ammo: {
        [primaryId]: { mag: primaryDef.magSize, reserve: primaryDef.reserveMax },
        deagle: { mag: deagleDef.magSize, reserve: deagleDef.reserveMax },
      },
      grenades: 2,
      attackCd: 0,
      reloadTimer: 0,
      frenzyActive: false,
      frenzyTimer: 0,
      frenzyCd: 0,
      rig,
      // AI fields
      defenseSpot: null,
      aiAttackCd: 0.5,
      aiStuckTimer: 0,
      aiLastPos: pos.clone(),
      aiStrafeDir: Math.random() > 0.5 ? 1 : -1,
      aiSeed: Math.random(),
      aiWantsMove: false,
    };

    this.entities.push(ent);
    return ent;
  }

  _clearEntities() {
    for (const ent of this.entities) {
      this.scene.remove(ent.rig.root);
    }
    this.entities = [];
    this.player = null;
  }

  pauseGame() {
    if (this.phase === 'PREP' || this.phase === 'PLAYING') {
      this.prevPhase = this.phase;
      this.phase = 'PAUSED';
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      document.exitPointerLock?.();
      this.ui.showPause(true);
    }
  }

  resumeGame() {
    if (this.phase === 'PAUSED') {
      this.phase = this.prevPhase;
      this.ui.showPause(false);
      this._requestPointerLockSafe();
    }
  }

  returnToMenu() {
    this._clearEntities();
    this.effects.clearAll();
    this.viewmodelRoot.clear();
    this.phase = 'MENU';
    document.exitPointerLock?.();
    this.ui.showMatchHUD(false);
    this.ui.showPause(false);
    this.ui.showRoundEnd(false);
    this.ui.showMenu(true);
    this.postfx?.setMode('MENU');
    this._buildLobbyDiorama();
  }

  setFurEnabled(enabled) {
    setGlobalFurEnabled(this.scene, enabled);
  }

  setPostFXQuality(dofAndBloomEnabled) {
    this.postfx?.setDofEnabled(dofAndBloomEnabled);
    this.postfx?.setBloomEnabled(dofAndBloomEnabled);
  }

  getActiveWeaponId(ent = this.player) {
    if (!ent) return 'm249';
    if (ent.isZombie) return 'zombie_claws';
    if (ent.isHero) return 'hero_blades';
    return ent.slots[ent.activeSlot];
  }

  switchSlot(slotIndex) {
    if (!this.player || !this.player.alive || this.player.isZombie || this.player.isHero) return;
    if (slotIndex < 0 || slotIndex > 3 || slotIndex === this.player.activeSlot) return;
    this.player.activeSlot = slotIndex;
    this.player.reloadTimer = 0;
    this.player.attackCd = 0.14;
    const wId = this.getActiveWeaponId(this.player);
    setCharacterWeapon(this.player.rig, wId);
    this._rebuildPlayerViewmodel();
    this._updateWeaponSlotLabels();
  }

  toggleCameraMode() {
    if (!this.player) return;
    this.player.thirdPerson = !this.player.thirdPerson;
    this.player.rig.root.visible = this.player.thirdPerson;
    this.viewmodelRoot.visible = !this.player.thirdPerson;
    this.ui.setCamBadge(this.player.thirdPerson ? '第三人称 (V)' : '第一人称 (V)');
  }

  _rebuildPlayerViewmodel() {
    this.viewmodelRoot.clear();
    if (!this.player) return;
    const wId = this.getActiveWeaponId(this.player);
    const vm = createFPSViewmodel(wId, this.player.archetype, this.player.isZombie);
    this.viewmodelRoot.add(vm);
    this.viewmodelRoot.visible = !this.player.thirdPerson;

    const wDef = WEAPON_DEFS[wId];
    const ch = document.getElementById('crosshair');
    if (ch) {
      ch.classList.toggle('melee-mode', wDef?.type === 'melee');
      ch.classList.toggle('zombie-cross', this.player.isZombie);
    }
  }

  _updateWeaponSlotLabels() {
    if (!this.player) return;
    const slotsEl = document.querySelectorAll('.w-slot');
    slotsEl.forEach((el, idx) => {
      const nameEl = document.getElementById(`slot-name-${idx}`);
      if (this.player.isZombie) {
        el.classList.toggle('active', idx === 0);
        if (nameEl) nameEl.textContent = idx === 0 ? '幽灵利爪' : idx === 1 ? 'F 狂暴' : '-';
      } else if (this.player.isHero) {
        el.classList.toggle('active', idx === 2);
        if (nameEl) nameEl.textContent = idx === 2 ? '烈焰双刃' : '-';
      } else {
        el.classList.toggle('active', idx === this.player.activeSlot);
        const wId = this.player.slots[idx];
        if (nameEl && WEAPON_DEFS[wId]) nameEl.textContent = WEAPON_DEFS[wId].shortName;
      }
    });
  }

  startReload() {
    const p = this.player;
    if (!p || !p.alive || p.isZombie || p.isHero || p.reloadTimer > 0) return;
    const wId = this.getActiveWeaponId(p);
    const def = WEAPON_DEFS[wId];
    if (!def || def.type !== 'gun') return;
    const ammo = p.ammo[wId];
    if (!ammo || ammo.mag >= def.magSize || ammo.reserve <= 0) return;

    p.reloadTimer = def.reloadTime;
    sound.playReload();
  }

  quickThrowGrenade() {
    const p = this.player;
    if (!p || !p.alive || p.isZombie || p.isHero || p.grenades <= 0 || p.attackCd > 0) return;
    this._throwGrenade(p);
  }

  _throwGrenade(ent) {
    if (ent.grenades <= 0) return;
    ent.grenades--;
    ent.attackCd = 0.7;
    sound.playMeleeSwing('kukri', false);

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const origin = this.camera.position.clone().addScaledVector(forward, 0.7);
    const vel = forward.multiplyScalar(17.5);
    vel.y += 5.5;

    this.effects.spawnGrenade(origin, vel, (expPos) => {
      sound.playExplosion();
      const gDef = WEAPON_DEFS.grenade;
      for (const target of this.entities) {
        if (!target.alive || !target.isZombie) continue;
        const dist = target.pos.distanceTo(expPos);
        if (dist < gDef.radius) {
          const falloff = 1 - (dist / gDef.radius) * 0.6;
          const dmg = Math.round(gDef.damage * falloff * ent.damageMult);
          const kbDir = target.pos.clone().sub(expPos).normalize();
          kbDir.y = 0.65;
          this._damageEntity(ent, target, dmg, {
            headshot: false,
            melee: false,
            weaponName: '棉花震荡手雷',
            knockbackVec: kbDir.multiplyScalar(gDef.knockback * falloff),
            hitPos: target.pos.clone().add(new THREE.Vector3(0, 0.9, 0)),
          });
        }
      }
    });
  }

  tryTransformHero() {
    const p = this.player;
    if (!p || !p.alive || p.isZombie || p.isHero || this.phase !== 'PLAYING') return;
    const livingHumans = this.entities.filter((e) => e.alive && !e.isZombie).length;
    const livingZombies = this.entities.filter((e) => e.alive && e.isZombie).length;
    if (livingHumans > 3 || livingZombies === 0) return;

    this._transformToHero(p);
  }

  _transformToHero(ent) {
    ent.isHero = true;
    ent.maxHp = 4800;
    ent.hp = 4800;
    ent.armor = 200;
    ent.maxArmor = 200;
    ent.speed = 8.0;
    ent.jumpForce = 10.6;
    ent.damageMult = Math.max(ent.damageMult, 1.4);

    applyHeroVisuals(ent.rig);
    setCharacterWeapon(ent.rig, 'hero_blades');
    updateRigHpBar(ent.rig, ent.hp, ent.maxHp);

    this.effects.spawnShockwave(ent.pos, 9.5, 0xfacc15);
    this.effects.spawnCottonBurst(ent.pos.clone().add(new THREE.Vector3(0, 1, 0)), 24, 0xfacc15, 7.5, true);
    sound.playHeroTransform();

    if (ent.isPlayer) {
      if (ent.rig.hpBarGroup) ent.rig.hpBarGroup.visible = false;
      this._rebuildPlayerViewmodel();
      this._updateWeaponSlotLabels();
      this.showBanner('✨ 变身【毛绒幽灵猎手】！', '获得双持烈焰圣刃，右键毁灭重击永久终结幽灵！', 'hero', 4.0);
    }
    this.addKillfeed(`✨ ${ent.name} 觉醒成为【毛绒幽灵猎手】！`, 'hero');
  }

  tryZombieFrenzy() {
    const p = this.player;
    if (!p || !p.alive || !p.isZombie || p.frenzyActive || p.frenzyCd > 0) return;
    p.frenzyActive = true;
    p.frenzyTimer = 5.5;
    p.frenzyCd = 15.0;
    sound.playInfect();
    this.effects.spawnShockwave(p.pos, 5.5, 0xef4444);
    this.showBanner('🔥 狂暴毛绒冲刺开启！', '移速与跳跃大幅提升 5.5 秒！', 'danger', 2.4);
  }

  tryPrimaryAttack(isHeavy = false) {
    const p = this.player;
    if (!p || !p.alive || (this.phase !== 'PREP' && this.phase !== 'PLAYING')) return;
    if (p.attackCd > 0 || p.reloadTimer > 0) return;

    const wId = this.getActiveWeaponId(p);
    const def = WEAPON_DEFS[wId];
    if (!def) return;

    if (def.type === 'grenade') {
      if (!isHeavy && p.grenades > 0) this._throwGrenade(p);
      return;
    }

    if (def.type === 'zombie') {
      this._performPlayerMelee(p, def, isHeavy);
      return;
    }

    if (def.type === 'melee') {
      this._performPlayerMelee(p, def, isHeavy);
      return;
    }

    if (def.type === 'gun' && !isHeavy) {
      this._firePlayerGun(p, def);
    }
  }

  _firePlayerGun(p, def) {
    const ammo = p.ammo[def.id];
    if (!ammo || ammo.mag <= 0) {
      this.startReload();
      return;
    }

    ammo.mag--;
    p.attackCd = def.fireRate;
    this.recoilKick = Math.min(0.24, this.recoilKick + def.recoil * 1.45);
    p.pitch = Math.min(1.38, p.pitch + def.recoil * 0.28);
    this.muzzleFlashTimer = 0.045;
    sound.playGunshot(def.id);

    // Crosshair spread visual kick
    const ch = document.getElementById('crosshair');
    if (ch) {
      ch.classList.add('spread');
      clearTimeout(this._chTimer);
      this._chTimer = setTimeout(() => ch.classList.remove('spread'), 90);
    }

    // Collect shootable meshes (all living enemy entities + map blockers)
    const targetMeshes = [];
    for (const ent of this.entities) {
      if (ent === p || !ent.alive) continue;
      if (!ent.isZombie) continue; // friendly fire off in Biohazard
      targetMeshes.push(ent.rig.root);
    }
    const allRayTargets = [...this.mapData.raycastMeshes, ...targetMeshes];

    const camOrigin = this.camera.position.clone();
    const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const tracerStart = p.thirdPerson
      ? p.pos.clone().add(new THREE.Vector3(0, 1.05, 0))
      : camOrigin
          .clone()
          .addScaledVector(camDir, 0.75)
          .add(new THREE.Vector3(0.22, -0.18, 0).applyQuaternion(this.camera.quaternion));

    let anyHit = false;
    let anyHeadshot = false;
    const perTargetDmg = new Map();

    for (let pel = 0; pel < def.pellets; pel++) {
      const dir = camDir.clone();
      dir.x += (Math.random() - 0.5) * def.spread;
      dir.y += (Math.random() - 0.5) * def.spread;
      dir.z += (Math.random() - 0.5) * def.spread;
      dir.normalize();

      this.raycaster.set(camOrigin, dir);
      this.raycaster.far = def.range;
      const hits = this.raycaster.intersectObjects(allRayTargets, true);

      let endPt = camOrigin.clone().addScaledVector(dir, def.range);
      if (hits.length > 0) {
        const hit = hits[0];
        endPt = hit.point.clone();
        const entId = hit.object.userData?.entityId;
        if (entId) {
          const target = this.entities.find((e) => e.id === entId);
          if (target && target.alive && target.isZombie) {
            anyHit = true;
            const isHead = hit.object.userData.hitbox === 'head';
            if (isHead) anyHeadshot = true;
            const mult = isHead ? def.headshotMult : 1.0;
            const dmg = Math.round(def.damage * mult * p.damageMult);

            const rec = perTargetDmg.get(target.id) || {
              target,
              dmg: 0,
              headshot: false,
              hitPos: endPt.clone(),
              dir: dir.clone(),
            };
            rec.dmg += dmg;
            rec.headshot = rec.headshot || isHead;
            perTargetDmg.set(target.id, rec);
          }
        } else {
          // Wall impact puff
          this.effects.spawnCottonBurst(endPt, 2, 0xffe4b5, 2.0, false);
        }
      }

      if (pel % 2 === 0 || def.pellets === 1) {
        this.effects.spawnTracer(tracerStart, endPt, def.id === 'ak47' ? 0xfb923c : 0xfff0a8);
      }
    }

    // Apply aggregated pellet damage & glorious Biohazard knockback!
    for (const rec of perTargetDmg.values()) {
      const airBonus = rec.target.grounded ? 1.0 : 1.5;
      const kbVec = rec.dir.clone().setY(0.18).normalize().multiplyScalar(def.knockback * airBonus);
      this._damageEntity(p, rec.target, rec.dmg, {
        headshot: rec.headshot,
        melee: false,
        weaponName: def.shortName,
        knockbackVec: kbVec,
        hitPos: rec.hitPos,
      });
    }

    if (anyHit) {
      this._triggerHitmarker(anyHeadshot);
      sound.playHitmarker(anyHeadshot);
    }

    if (ammo.mag <= 0 && ammo.reserve > 0) {
      this.startReload();
    }
  }

  _performPlayerMelee(p, def, isHeavy) {
    p.attackCd = isHeavy ? def.heavyRate : def.lightRate;
    this.swingAnim = 1.0;
    this.swingHeavy = isHeavy;
    p.rig.swingTimer = 0.28;
    sound.playMeleeSwing(def.id, isHeavy);

    if (this.phase !== 'PLAYING') return;

    const camOrigin = this.camera.position.clone();
    const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const range = def.range * (isHeavy ? 1.12 : 1.0);
    let hitAny = false;

    for (const target of this.entities) {
      if (target === p || !target.alive) continue;
      // Humans hit zombies; zombies hit humans
      if (p.isZombie && target.isZombie) continue;
      if (!p.isZombie && !target.isZombie) continue;

      const targetCenter = target.pos.clone().add(new THREE.Vector3(0, 0.95, 0));
      const toTarget = targetCenter.sub(p.pos.clone().add(new THREE.Vector3(0, 1.05, 0)));
      const dist = toTarget.length();
      if (dist > range) continue;

      const dirTo = toTarget.clone().normalize();
      if (dirTo.dot(camDir) < def.arcDot) continue;

      hitAny = true;

      if (p.isZombie) {
        this.handleZombieClawHit(p, target, isHeavy);
      } else {
        // Check if aiming high toward plush head!
        const isHead = camDir.y > -0.08 && Math.abs(target.pos.y + 1.15 - camOrigin.y) < 1.05;
        const baseDmg = isHeavy ? def.heavyDamage : def.lightDamage;
        const dmg = Math.round(baseDmg * (isHead ? def.headshotMult : 1.0) * p.damageMult);
        const kbVec = dirTo.clone().setY(0.35).normalize().multiplyScalar(def.knockback * (isHeavy ? 1.4 : 1.0));
        this._damageEntity(p, target, dmg, {
          headshot: isHead,
          melee: true,
          weaponName: def.name,
          knockbackVec: kbVec,
          hitPos: target.pos.clone().add(new THREE.Vector3(0, 1.1, 0)),
        });
        this._triggerHitmarker(isHead || isHeavy);
        sound.playMeleeHit(def.id === 'shovel', target.hp <= 0);
      }
    }

    // Playful Easter egg quote when swinging Kris!
    if (hitAny && def.id === 'kris' && isHeavy) {
      this._spawnFloatingText(
        this.player.pos.clone().add(new THREE.Vector3(0, 1.8, 0)),
        '我的距离是最远的呢!',
        'melee'
      );
    }
  }

  handleHumanBotFire(bot, target) {
    const wId = bot.isHero ? 'hero_blades' : bot.slots[0];
    const def = WEAPON_DEFS[wId] || WEAPON_DEFS.m249;

    const start = bot.pos.clone().add(new THREE.Vector3(0, 1.0, 0));
    const end = target.pos.clone().add(new THREE.Vector3(0, 0.95, 0));
    const dist = start.distanceTo(end);

    if (bot.isHero) {
      if (dist < 4.2) {
        bot.rig.swingTimer = 0.28;
        const kb = end.clone().sub(start).normalize().multiplyScalar(9.0);
        this._damageEntity(bot, target, 950, {
          headshot: false,
          melee: true,
          weaponName: '烈焰双刃',
          knockbackVec: kb,
          hitPos: end,
        });
      }
      return;
    }

    // Check line of sight against map walls
    const dir = end.clone().sub(start).normalize();
    this.raycaster.set(start, dir);
    this.raycaster.far = dist;
    const wallHit = this.raycaster.intersectObjects(this.mapData.raycastMeshes, false);
    if (wallHit.length > 0) return;

    this.effects.spawnTracer(start, end, 0xffe49e);

    // Accuracy roll
    if (Math.random() < 0.72) {
      const dmg = Math.round((def.id === 'spas12' ? 90 : def.damage) * 0.75 * bot.damageMult);
      const kb = dir.clone().setY(0.15).normalize().multiplyScalar((def.knockback || 2.8) * 0.72);
      this._damageEntity(bot, target, dmg, {
        headshot: Math.random() < 0.14,
        melee: false,
        weaponName: def.shortName,
        knockbackVec: kb,
        hitPos: end,
      });
    }
  }

  handleZombieClawHit(attacker, victim, isHeavy = false) {
    if (!victim.alive || victim.isZombie) return;

    // Heroes have big HP pool and cannot be one-shot infected!
    if (victim.isHero) {
      const dmg = isHeavy ? 520 : 320;
      victim.hp = Math.max(0, victim.hp - dmg);
      victim.rig.hitFlashTimer = 0.14;
      updateRigHpBar(victim.rig, victim.hp, victim.maxHp);
      this.effects.spawnCottonBurst(victim.pos.clone().add(new THREE.Vector3(0, 1, 0)), 10, 0xfacc15, 5, false);
      if (victim.isPlayer) {
        this.vignetteHitTimer = 0.3;
        sound.playPlushSqueak(0.8);
      }
      if (attacker.isPlayer) {
        this._triggerHitmarker(true);
        this.stats.damage += dmg;
        sound.playMeleeHit(false, victim.hp <= 0);
      }
      if (victim.hp <= 0) {
        this._infectHuman(victim, attacker);
      }
      return;
    }

    // Normal human: if cotton armor is full, absorb first glancing hit? Classic CF: 1 scratch infects (or armor breaks on 1st hit for player friendliness!)
    if (victim.isPlayer && victim.armor >= 50) {
      victim.armor = 0;
      victim.hp = Math.max(20, victim.hp - 40);
      victim.rig.hitFlashTimer = 0.16;
      this.vignetteHitTimer = 0.4;
      sound.playPlushSqueak(0.95);
      this.effects.spawnCottonBurst(victim.pos.clone().add(new THREE.Vector3(0, 1, 0)), 12, 0x38bdf8, 5, false);
      // Knock zombie back slightly so player has a split second to react!
      const push = attacker.pos.clone().sub(victim.pos).setY(0.2).normalize().multiplyScalar(7.5);
      attacker.vel.add(push);
      this.showBanner('⚠️ 棉花防弹甲碎裂！', '再被抓一次就会被感染成毛绒幽灵！', 'danger', 2.0);
      return;
    }

    this._infectHuman(victim, attacker);
  }

  _infectHuman(victim, attacker) {
    const zVariant = Math.random() < 0.42 ? 'phantom' : 'ghoul';
    this._mutateEntityToZombie(victim, zVariant);

    if (attacker && attacker.isPlayer) {
      this.stats.infects++;
      this._triggerHitmarker(true);
    }

    if (victim.isPlayer) {
      this.vignetteHitTimer = 0.55;
      this.showBanner('👾 你已被感染为【毛绒幽灵】！', '左键抓挠佣兵传播病毒，按 F 开启狂暴冲刺！', 'danger', 4.0);
    }

    const byName = attacker ? attacker.name : '生化病毒';
    this.addKillfeed(`👾 ${byName} 感染了 ${victim.name}！`, 'infect');
    this._checkRoundVictory();
  }

  _mutateEntityToZombie(ent, zombieType = 'ghoul') {
    const zDef = ZOMBIE_ARCHETYPES[zombieType] || ZOMBIE_ARCHETYPES.ghoul;
    this.scene.remove(ent.rig.root);

    ent.isZombie = true;
    ent.isHero = false;
    ent.zombieType = zombieType;
    ent.maxHp = zDef.maxHp;
    ent.hp = zDef.maxHp;
    ent.armor = 0;
    ent.speed = zDef.speed;
    ent.jumpForce = zDef.jumpForce;
    ent.reloadTimer = 0;
    ent.frenzyActive = false;
    ent.frenzyCd = 0;

    ent.rig = createPlushCharacter({
      isZombie: true,
      zombieType,
      entityId: ent.id,
    });
    ent.rig.root.position.copy(ent.pos);
    ent.rig.root.rotation.y = ent.yaw;
    ent.rig.root.visible = ent.isPlayer ? ent.thirdPerson : true;
    if (ent.isPlayer && ent.rig.hpBarGroup) ent.rig.hpBarGroup.visible = false;
    updateRigHpBar(ent.rig, ent.hp, ent.maxHp);
    this.scene.add(ent.rig.root);

    this.effects.spawnCottonBurst(ent.pos.clone().add(new THREE.Vector3(0, 1, 0)), 22, zDef.glow, 6.5, true);
    this.effects.spawnShockwave(ent.pos, 5.5, zDef.glow);
    sound.playInfect();

    if (ent.isPlayer) {
      this._rebuildPlayerViewmodel();
      this._updateWeaponSlotLabels();
    }
  }

  _damageEntity(attacker, target, amount, opts = {}) {
    if (!target.alive) return;
    target.hp = Math.max(0, target.hp - amount);
    target.rig.hitFlashTimer = 0.12;
    target.rig.squash = 0.82;
    updateRigHpBar(target.rig, target.hp, target.maxHp);

    if (opts.knockbackVec) {
      target.vel.add(opts.knockbackVec);
    }

    const zDef = ZOMBIE_ARCHETYPES[target.zombieType];
    const tint = zDef ? zDef.glow : 0xa3e635;
    if (opts.hitPos) {
      this.effects.spawnCottonBurst(opts.hitPos, opts.headshot ? 12 : 5, tint, opts.headshot ? 5.5 : 3.2, opts.headshot);
    }

    if (attacker && attacker.isPlayer) {
      this.stats.damage += amount;
      if (opts.hitPos) {
        this._spawnFloatingText(
          opts.hitPos,
          opts.headshot ? `${amount} 爆头!` : `${amount}`,
          opts.melee ? 'melee' : opts.headshot ? 'crit' : ''
        );
      }
      if (opts.headshot) {
        this.headshotPopTimer = 0.6;
      }
      if (Math.random() < 0.28 || opts.melee) {
        sound.playPlushSqueak(0.85 + Math.random() * 0.45);
      }
    }

    if (target.hp <= 0) {
      this._killZombie(attacker, target, opts);
    }
  }

  _killZombie(attacker, target, opts) {
    target.alive = false;
    target.rig.root.visible = false;

    // Classic CF Biohazard rule: Headshot or Melee = PERMANENT ELIMINATION!
    const isPerma = Boolean(opts.headshot || opts.melee);
    target.permaDead = isPerma;
    target.respawnTimer = isPerma ? 9999 : 4.2;

    const zDef = ZOMBIE_ARCHETYPES[target.zombieType];
    this.effects.spawnCottonBurst(
      target.pos.clone().add(new THREE.Vector3(0, 1.0, 0)),
      isPerma ? 30 : 18,
      zDef?.glow ?? 0xa3e635,
      8.0,
      isPerma
    );
    sound.playPlushSqueak(1.35);

    if (attacker && attacker.isPlayer) {
      this.stats.kills++;
    }

    const attName = attacker ? attacker.name : '佣兵';
    const tag = opts.melee ? '🗡️ 刀杀永久终结' : opts.headshot ? '🎯 爆头永久终结' : '击倒(4秒复活)';
    this.addKillfeed(`${attName} [${opts.weaponName || '武器'}] ${tag} ${target.name}`, isPerma ? 'perma' : '');

    this._checkRoundVictory();
  }

  _triggerOutbreak() {
    this.phase = 'PLAYING';
    this.phaseTimer = ROUND_SECONDS;
    sound.playOutbreak();

    const mothers = [];
    if (this.config.startAsZombie && this.player) {
      mothers.push(this.player);
    }

    const candidates = this.entities.filter((e) => e !== this.player && !e.isZombie);
    candidates.sort(() => Math.random() - 0.5);
    while (mothers.length < 2 && candidates.length > 0) {
      mothers.push(candidates.pop());
    }

    for (const m of mothers) {
      this._mutateEntityToZombie(m, 'mother');
    }

    if (this.player && this.player.isZombie) {
      this.showBanner('👾 生化母体觉醒！', '你是毛绒母体终结者！感染所有毛绒佣兵！', 'danger', 4.2);
    } else {
      this.showBanner('☣️ 生化毛绒幽灵已出现！', '守住高台！爆头或近战刀杀可永久终结幽灵！', 'danger', 4.2);
    }
    this.addKillfeed('☣️ 生化病毒爆发！2 只【毛绒母体终结者】现身！', 'infect');
  }

  _checkRoundVictory() {
    if (this.phase !== 'PLAYING') return;
    const livingHumans = this.entities.filter((e) => e.alive && !e.isZombie);
    const remainingZombies = this.entities.filter((e) => e.isZombie && !e.permaDead);

    if (livingHumans.length === 0) {
      this._endRound('zombies', '生化幽灵获胜！', '整个毛绒生化酒店已被软萌幽灵占领！');
    } else if (remainingZombies.length === 0) {
      this._endRound('humans', '佣兵大获全胜！', '所有毛绒生化幽灵已被永久终结！');
    } else if (livingHumans.length <= 2) {
      // Allow AI last survivor to transform into Hero automatically for hype!
      for (const h of livingHumans) {
        if (!h.isPlayer && !h.isHero && Math.random() < 0.65) {
          this._transformToHero(h);
        }
      }
    }
  }

  _endRound(winner, title, desc) {
    this.phase = 'ROUND_END';
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    document.exitPointerLock?.();

    const playerWon =
      (winner === 'humans' && this.player && !this.player.isZombie) ||
      (winner === 'zombies' && this.player && this.player.isZombie);

    if (playerWon) sound.playHeroTransform();
    else sound.playOutbreak();

    this.ui.showRoundEnd(true, {
      badge: playerWon ? 'VICTORY · 胜利' : 'DEFEAT · 惜败',
      title,
      desc,
      kills: this.stats.kills,
      damage: this.stats.damage,
      infects: this.stats.infects,
    });
  }

  _triggerHitmarker(crit = false) {
    this.hitmarkerTimer = 0.14;
    const hm = document.getElementById('hitmarker');
    if (hm) {
      hm.classList.add('show');
      hm.classList.toggle('crit', crit);
    }
  }

  showBanner(title, sub, style = '', duration = 3.2) {
    const el = document.getElementById('center-banner');
    const tEl = document.getElementById('banner-title');
    const sEl = document.getElementById('banner-sub');
    if (!el || !tEl || !sEl) return;
    tEl.textContent = title;
    sEl.textContent = sub;
    el.className = style ? `${style}` : '';
    el.classList.remove('hidden');
    this.bannerTimer = duration;
  }

  addKillfeed(text, cls = '') {
    this.ui.pushKillfeed(text, cls);
  }

  _spawnFloatingText(worldPos, text, cls = '') {
    const projected = worldPos.clone().project(this.camera);
    if (projected.z > 1) return;
    const x = (projected.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
    const layer = document.getElementById('damage-layer');
    if (!layer) return;

    const div = document.createElement('div');
    div.className = `dmg-float ${cls}`;
    div.textContent = text;
    div.style.left = `${x + (Math.random() - 0.5) * 24}px`;
    div.style.top = `${y}px`;
    layer.appendChild(div);
    setTimeout(() => div.remove(), 750);
  }

  _updatePlayer(dt) {
    const p = this.player;
    if (!p) return;

    // Handle player zombie respawn if killed by bullets
    if (!p.alive) {
      if (!p.permaDead) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          this._respawnZombie(p);
        }
      }
      return;
    }

    p.attackCd = Math.max(0, p.attackCd - dt);
    p.frenzyCd = Math.max(0, p.frenzyCd - dt);
    if (p.frenzyActive) {
      p.frenzyTimer -= dt;
      if (p.frenzyTimer <= 0) p.frenzyActive = false;
    }

    // Reload timer completion
    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.reloadTimer = 0;
        const wId = this.getActiveWeaponId(p);
        const def = WEAPON_DEFS[wId];
        const ammo = p.ammo[wId];
        if (def && ammo) {
          const need = def.magSize - ammo.mag;
          const take = Math.min(need, ammo.reserve);
          ammo.mag += take;
          ammo.reserve -= take;
        }
      }
    }

    // Keyboard turn support (Arrow keys) for accessibility / trackpad users
    if (this.keys.has('ArrowLeft')) p.yaw += dt * 2.1;
    if (this.keys.has('ArrowRight')) p.yaw -= dt * 2.1;
    if (this.keys.has('ArrowUp')) p.pitch = Math.min(1.38, p.pitch + dt * 1.6);
    if (this.keys.has('ArrowDown')) p.pitch = Math.max(-1.38, p.pitch - dt * 1.6);

    // Movement input relative to player yaw
    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW')) moveF += 1;
    if (this.keys.has('KeyS')) moveF -= 1;
    if (this.keys.has('KeyD')) moveR += 1;
    if (this.keys.has('KeyA')) moveR -= 1;

    const forwardX = -Math.sin(p.yaw);
    const forwardZ = -Math.cos(p.yaw);
    const rightX = Math.cos(p.yaw);
    const rightZ = -Math.sin(p.yaw);

    let dirX = forwardX * moveF + rightX * moveR;
    let dirZ = forwardZ * moveF + rightZ * moveR;
    const len = Math.hypot(dirX, dirZ);
    if (len > 0) {
      dirX /= len;
      dirZ /= len;
    }

    const moveSpeed = p.speed * (p.frenzyActive ? 1.32 : 1.0);
    const accel = p.grounded ? 12.0 : 3.5;
    p.vel.x = THREE.MathUtils.lerp(p.vel.x, dirX * moveSpeed, Math.min(1, dt * accel));
    p.vel.z = THREE.MathUtils.lerp(p.vel.z, dirZ * moveSpeed, Math.min(1, dt * accel));

    if (this.keys.has('Space') && p.grounded) {
      p.vel.y = p.jumpForce * (p.frenzyActive ? 1.15 : 1.0);
      p.grounded = false;
      p.rig.squash = 1.25;
    }

    resolveEntityPhysics(p, dt, this.mapData);

    // Continuous auto-fire
    if (this.mouseDownLeft && p.attackCd <= 0 && p.reloadTimer <= 0) {
      const wId = this.getActiveWeaponId(p);
      const def = WEAPON_DEFS[wId];
      if (def && (def.auto || def.type === 'melee' || def.type === 'zombie')) {
        this.tryPrimaryAttack(false);
      }
    }

    // Supply Crate pickup check (Humans only!)
    if (!p.isZombie) {
      for (const crate of this.effects.supplyCrates) {
        if (!crate.collected && crate.landed && p.pos.distanceTo(crate.pos) < 1.95) {
          crate.collected = true;
          sound.playSupplyPickup();
          // Refill all gun reserves & magazines + buff!
          for (const wKey of Object.keys(p.ammo)) {
            const wDef = WEAPON_DEFS[wKey];
            if (wDef) {
              p.ammo[wKey].mag = wDef.magSize;
              p.ammo[wKey].reserve = wDef.reserveMax;
            }
          }
          p.grenades = Math.min(4, p.grenades + 1);
          p.armor = Math.min(p.maxArmor, p.armor + 60);
          p.damageMult = Math.min(2.2, +(p.damageMult + 0.2).toFixed(2));
          this.effects.spawnShockwave(p.pos, 4.5, 0x38bdf8);
          this.showBanner('📦 拾取毛绒生化补给箱！', `弹药满补给 + 棉花手雷 +1 + 攻击士气 ${Math.round((p.damageMult - 1) * 100)}%！`, '', 2.6);
          this.addKillfeed(`📦 ${p.name} 抢到了蓝色生化补给箱！`, 'supply');
        }
      }
    }

    // Update player plush rig position & rotation
    p.rig.root.position.copy(p.pos);
    // Character mesh faces +Z, camera forward is (-sin(yaw), -cos(yaw)) = angle yaw + PI
    p.rig.root.rotation.y = p.yaw + Math.PI;
    const horizSpeed = Math.hypot(p.vel.x, p.vel.z);
    animatePlushRig(p.rig, dt, horizSpeed, p.grounded, this.camera.position);

    // Update Camera (FPS vs TPS)
    const eyePos = new THREE.Vector3(p.pos.x, p.pos.y + 1.32, p.pos.z);
    const camEuler = new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ');
    const camQuat = new THREE.Quaternion().setFromEuler(camEuler);

    if (!p.thirdPerson) {
      this.camera.position.copy(eyePos);
      this.camera.quaternion.copy(camQuat);
    } else {
      // Smooth over-the-shoulder TPS camera with wall collision pull-in
      const offset = new THREE.Vector3(0.62, 0.55, 3.85).applyQuaternion(camQuat);
      const desiredCamPos = eyePos.clone().add(offset);
      const toCam = desiredCamPos.clone().sub(eyePos);
      const dist = toCam.length();
      this.raycaster.set(eyePos, toCam.normalize());
      this.raycaster.far = dist;
      const wallHits = this.raycaster.intersectObjects(this.mapData.raycastMeshes, false);
      if (wallHits.length > 0) {
        this.camera.position.copy(eyePos).addScaledVector(toCam, Math.max(0.7, wallHits[0].distance - 0.35));
      } else {
        this.camera.position.copy(desiredCamPos);
      }
      this.camera.quaternion.copy(camQuat);
    }

    // Animate FPS plush viewmodel (walk bob, recoil, reload tilt, melee slash!)
    if (!p.thirdPerson) {
      if (horizSpeed > 0.3 && p.grounded) {
        this.viewmodelBob += dt * (7.5 + horizSpeed * 0.5);
      }
      const bobX = Math.cos(this.viewmodelBob) * 0.014 * Math.min(1, horizSpeed / 5);
      const bobY = Math.abs(Math.sin(this.viewmodelBob)) * 0.018 * Math.min(1, horizSpeed / 5);

      this.recoilKick = Math.max(0, this.recoilKick - dt * 1.45);
      this.swingAnim = Math.max(0, this.swingAnim - dt * (this.swingHeavy ? 2.4 : 3.6));

      let swingRotX = 0;
      let swingRotY = 0;
      let swingZ = 0;
      if (this.swingAnim > 0) {
        const s = Math.sin(this.swingAnim * Math.PI);
        const wId = this.getActiveWeaponId(p);
        if (wId === 'kris') {
          // Super long thrust forward! ("我的距离是最远的呢！")
          swingZ = -s * (this.swingHeavy ? 0.52 : 0.36);
          swingRotX = -s * 0.35;
        } else if (wId === 'shovel') {
          // Wide broad shovel sweep!
          swingRotY = s * (this.swingHeavy ? 1.25 : 0.85);
          swingRotX = -s * 0.48;
          swingZ = -s * 0.25;
        } else {
          swingRotX = -s * (this.swingHeavy ? 1.1 : 0.72);
          swingRotY = s * 0.45;
          swingZ = -s * 0.22;
        }
      }

      const reloadTilt = p.reloadTimer > 0 ? Math.sin(p.reloadTimer * 6) * 0.25 - 0.55 : 0;

      this.viewmodelRoot.position.set(bobX, -bobY - this.recoilKick * 0.14 + reloadTilt * 0.12, this.recoilKick * 0.4 + swingZ);
      this.viewmodelRoot.rotation.set(this.recoilKick * 0.75 + swingRotX + reloadTilt, swingRotY, reloadTilt * 0.6);

      if (this.muzzleFlashTimer > 0) {
        this.muzzleFlashTimer -= dt;
        this.muzzleFlash.visible = true;
        this.muzzleFlash.position.set(0.24, -0.18, -1.05);
        this.muzzleFlash.scale.setScalar(0.8 + Math.random() * 0.7);
      } else {
        this.muzzleFlash.visible = false;
      }
    } else {
      this.muzzleFlash.visible = false;
    }
  }

  _respawnZombie(ent) {
    const spawns = this.mapData.spawnPoints;
    const sp = spawns[Math.floor(Math.random() * spawns.length)].clone();
    ent.pos.copy(sp);
    ent.vel.set(0, 0, 0);
    ent.alive = true;
    ent.hp = ent.maxHp;
    ent.rig.root.position.copy(ent.pos);
    ent.rig.root.visible = ent.isPlayer ? ent.thirdPerson : true;
    updateRigHpBar(ent.rig, ent.hp, ent.maxHp);
    this.effects.spawnCottonBurst(ent.pos.clone().add(new THREE.Vector3(0, 1, 0)), 14, 0xa3e635, 5, false);
  }

  _updateMatchTimers(dt) {
    if (this.phase === 'PREP') {
      this.phaseTimer -= dt;
      const sec = Math.ceil(this.phaseTimer);
      if (sec !== this.lastCountdownSec && sec > 0 && sec <= 5) {
        this.lastCountdownSec = sec;
        sound.playCountdownTick(sec <= 3);
        this.showBanner(`生化倒计时 ${sec}...`, '快架好枪口守住高台！', sec <= 3 ? 'danger' : '', 0.95);
      }
      if (this.phaseTimer <= 0) {
        this._triggerOutbreak();
      }
    } else if (this.phase === 'PLAYING') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phaseTimer = 0;
        this._endRound('humans', '佣兵守点成功！', '时间结束，毛绒佣兵成功存活至救援到达！');
        return;
      }

      // Drop blue Supply Crates periodically!
      this.supplyTimer -= dt;
      if (this.supplyTimer <= 0) {
        this.supplyTimer = 22;
        const pts = this.mapData.supplyDropPoints;
        const spot = pts[Math.floor(Math.random() * pts.length)];
        this.effects.spawnSupplyCrate(spot);
        this.addKillfeed('📦 蓝色毛绒生化补给箱空投至酒店广场！', 'supply');
        sound.playSupplyPickup();
      }
    }
  }

  _updateHUD(dt) {
    // Banner fade
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        document.getElementById('center-banner')?.classList.add('hidden');
      }
    }

    // Hitmarker & headshot text
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) {
        document.getElementById('hitmarker')?.classList.remove('show', 'crit');
      }
    }

    const hsPop = document.getElementById('headshot-pop');
    if (hsPop) {
      if (this.headshotPopTimer > 0) {
        this.headshotPopTimer -= dt;
        hsPop.classList.remove('hidden');
      } else {
        hsPop.classList.add('hidden');
      }
    }

    // Vignette state
    const vig = document.getElementById('screen-vignette');
    if (vig && this.player) {
      if (this.vignetteHitTimer > 0) {
        this.vignetteHitTimer -= dt;
        vig.className = 'hit';
      } else if (this.player.frenzyActive) {
        vig.className = 'frenzy-mode';
      } else if (this.player.isZombie) {
        vig.className = 'zombie-mode';
      } else if (this.player.isHero) {
        vig.className = 'hero-mode';
      } else {
        vig.className = '';
      }
    }

    if (!this.player) return;

    const livingHumans = this.entities.filter((e) => e.alive && !e.isZombie).length;
    const livingZombies = this.entities.filter((e) => e.isZombie && !e.permaDead).length;

    this.ui.updateMatchHUD({
      phase: this.phase,
      timer: this.phaseTimer,
      humans: livingHumans,
      zombies: livingZombies,
      player: this.player,
      weaponDef: WEAPON_DEFS[this.getActiveWeaponId(this.player)],
      stats: this.stats,
      entities: this.entities,
      supplyCrates: this.effects.supplyCrates,
    });
  }

  _loop(now) {
    if (this._disposed) return;
    this._rafId = requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this._lastTime) / 1000);
    this._lastTime = now;
    this.time += dt;

    updateMapAnimations(this.mapData.animated, this.time, dt);

    if (this.phase === 'MENU') {
      // Frame ALL 4 full-body plush dolls (including wheelchair, vests, badges, shovel & kris) cleanly in the upper 62% above the sleek bottom dock!
      const sway = Math.sin(this.time * 0.4) * 0.65;
      this.camera.position.set(sway, 1.55 + Math.sin(this.time * 0.7) * 0.04, 15.6);
      this.camera.lookAt(0, -0.45, 9.5);
      // Keep DSLR macro Bokeh focused squarely on the 4 plush dolls!
      this.postfx?.setLobbyFocus(Math.hypot(sway, 1.55 - 0.85, 15.6 - 9.55));

      for (let i = 0; i < this.lobbyDolls.length; i++) {
        const d = this.lobbyDolls[i];
        const isSel = d.id === this.config.character;
        d.rig.root.position.y = isSel ? Math.abs(Math.sin(this.time * 4.2)) * 0.16 : 0;
        d.rig.bodyGroup.rotation.z = Math.sin(this.time * 2.2 + i) * 0.05;
        if (d.rig.mixer) d.rig.mixer.update(dt);
        if (d.rig.wheels.length > 0 && isSel) {
          for (const w of d.rig.wheels) w.rotation.x += dt * 1.8;
        }
      }
      this.postfx.render();
      return;
    }

    if (this.phase === 'PREP' || this.phase === 'PLAYING') {
      this._updateMatchTimers(dt);
      this._updatePlayer(dt);

      // Update AI entities
      for (const ent of this.entities) {
        if (ent.isPlayer) continue;
        if (!ent.alive) {
          if (ent.isZombie && !ent.permaDead) {
            ent.respawnTimer -= dt;
            if (ent.respawnTimer <= 0) this._respawnZombie(ent);
          }
          continue;
        }
        ent.frenzyCd = Math.max(0, ent.frenzyCd - dt);
        if (ent.frenzyActive) {
          ent.frenzyTimer -= dt;
          if (ent.frenzyTimer <= 0) ent.frenzyActive = false;
        }

        updateBotAI(ent, dt, this);
        resolveEntityPhysics(ent, dt, this.mapData);
        ent.rig.root.position.copy(ent.pos);
        ent.rig.root.rotation.y = ent.yaw;
        animatePlushRig(ent.rig, dt, Math.hypot(ent.vel.x, ent.vel.z), ent.grounded, this.camera.position);
      }

      this.effects.update(dt);
      this._updateHUD(dt);
    }

    this.postfx.render();
  }
}
