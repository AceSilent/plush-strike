import { cameraRotation, math, pushCue, RAPIER, type PlushBioWorld, type PlushBioInput } from '../.echo/sdk.ts';

import {createRack,loadout,racks,slots,swapTicks,weaponId,weaponIn,weapons,type Rack} from './equipment.ts';
export {loadout,slots,swapTicks};
export type ArenaAction='sunCourt'|'moonHouse'|'bellStreet'|'silentVillage'|'harbor';
export type Input = PlushBioInput &
  Partial<Record<(typeof slots)[number] | 'live' | 'desert' | 'reload' | 'last' | 'camera' | 'focus' | 'cycleBio' | 'nextModel' | ArenaAction, true>>;
export function createKit() {
  return {
    slot: 0,
    last: 1,
    swap: 0,
    reload: 0,
    cooldown: loadout.map<number>(() => 0),
    burst: 0,
    buffer: 0,
    kick: 0,
    desert: false,
    held: false,
    first: true,
    ammo: loadout.map((t) => Number(t.size)),
    reserve: loadout.map((t) => t.size * 4),
    sound: '',
    swayX: 0,
    swayY: 0,
  };
}
export type Kit = ReturnType<typeof createKit> & { rack?: Rack };
/** Full magazines for the models in hand and on the rack. */
export function refill(k: Kit) {
  k.reserve = slots.map((_, i) => 4 * weaponIn(k, i).size);
  k.ammo = slots.map((_, i) => weaponIn(k, i).size);
  k.reload = 0;
  if (k.rack) Object.assign(k.rack, { ammo: weapons.map(t => t.size), reserve: weapons.map(t => 4 * t.size) });
}
function readRack(raw: unknown, integer: (v: unknown, max: number) => number): Rack {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid rack');
  const obj = raw as Record<string, unknown>;
  const list = (v: unknown, max: number[]) => {
    if (!Array.isArray(v) || v.length !== max.length) throw new Error('Invalid rack size');
    return max.map((n, i) => integer(v[i], n));
  };
  if (obj.from !== -1) integer(obj.from, weapons.length - 1);
  return {
    pick: list(obj.pick, racks.map(r => r.length - 1)),
    from: obj.from as number,
    ammo: list(obj.ammo, weapons.map(t => t.size)),
    reserve: list(obj.reserve, weapons.map(t => t.size * 4)),
  };
}
export type World = PlushBioWorld & { kit?: Kit; match?: import('./classic.ts').Match; legacyContact?:boolean };

export function readKit(raw: unknown): Kit {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid inventory');
  const obj = raw as Record<string, unknown>;
  const integer = (v: unknown, max: number) => {
    if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0 || v > max)
      throw new Error('Invalid inventory count');
    return v;
  };
  const k: Kit = createKit();
  if ('rack' in obj) k.rack = readRack(obj.rack, integer);
  for (const key of ['slot', 'last', 'swap', 'reload', 'burst', 'buffer', 'kick'] as const) {
    const max = { slot: 5, last: 5, swap: swapTicks, reload: weaponIn(k).reload, burst: 2, buffer: 6, kick: 10 };
    k[key] = integer(obj[key], max[key]);
  }
  for (const key of ['first', 'held', 'desert'] as const) {
    const v = obj[key];
    if (typeof v !== 'boolean') throw new Error('Invalid switch');
    k[key] = v;
  }
  for (const key of ['ammo', 'reserve', 'cooldown'] as const) {
    const list = obj[key];
    if (!Array.isArray(list) || list.length !== loadout.length) throw new Error('Invalid loadout');
    k[key] = slots.map((_, i) => {
      const t = weaponIn(k, i);
      return integer(list[i], key === 'cooldown' ? Math.max(t.interval, 14) : t.size * (key === 'ammo' ? 1 : 4));
    });
  }
  for (const key of ['swayX', 'swayY'] as const) {
    const v = obj[key];
    if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1) throw new Error('Invalid sway');
    k[key] = v;
  }
  if (
    typeof obj.sound !== 'string' ||
    !['', 'equip', 'reload-start', 'reload-click', 'reload-end', 'empty'].includes(obj.sound)
  )
    throw new Error('Invalid cue');
  k.sound = obj.sound;
  return k;
}

export function lens(w: PlushBioWorld, k: Kit) {
  const eye = math.add(w.player.position, { x: 0, y: 0.54, z: 0 });
  const q = cameraRotation(w.orbit.angles);
  const dir = math.rotate(q, { x: 0, y: 0, z: -1 });
  if (k.first) return { eye, dir, q, first: true };
  // Follow behind and over the doll's shoulder, shortened by the lab spring arm.
  const distance = Math.min(4.2, w.orbit.currentDistance);
  const offset = math.rotate(q, { x: 0.64, y: 0.45, z: distance });
  const stop = w.physics.castRay(new RAPIER.Ray(eye, offset), 1, true);
  const fraction = stop ? Math.max(0, stop.timeOfImpact - 0.06) : 1;
  if (math.length(offset) * fraction < 1.1) return { eye, dir, q, first: true };
  return { eye: math.add(eye, math.scale(offset, fraction)), dir, q, first: false };
}

function pulse(w: World, k: Kit) {
  const item = weaponIn(k);
  const { eye, dir } = lens(w, k);
  const p = w.player.position;
  const from = math.add(p, { x: 0, y: 0.54, z: 0 });
  const wall = w.physics.castRay(new RAPIER.Ray(eye, dir), 36, true);
  let limit = wall?.timeOfImpact ?? 36;
  let selected;
  for (const m of w.mutants) {
    if (m.phase !== 'alive') continue;
    // Two overlapping plush volumes. A nearer wall always wins.
    for (const height of [0.62, 1.28]) {
      const d = math.sub({ x: m.x, y: m.y + height, z: m.z }, eye);
      const along = math.dot(d, dir);
      const radius = (height > 1 ? 0.49 : 0.54) + (k.slot === 2 ? 0.12 : 0);
      const disc = radius * radius - math.dot(d, d) + along * along;
      if (along <= 0 || disc < 0) continue;
      const depth = Math.max(0, along - Math.sqrt(disc));
      if (depth >= limit) continue;
      const at = math.add(eye, math.scale(dir, depth));
      if (w.physics.castRay(new RAPIER.Ray(from, math.sub(at, from)), 0.999, true)) continue;
      selected = m;
      limit = depth;
    }
  }
  w.facts.shots++;
  pushCue(w, 'shot', math.add(from, math.scale(dir, 0.58)));
  w.sounds = w.sounds.filter((s) => w.tick - s.tick <= 120).slice(-15);
  w.sounds.push({
    id: 'pulse-' + String(w.tick),
    kind: 'gunshot',
    emitterId: 'plush-defender',
    position: p,
    radius: 14,
    loudness: 1,
    tick: w.tick,
  });
  if (!selected) return;
  const hit = math.add(eye, math.scale(dir, limit));
  w.facts.hits++;
  if (w.facts.firstHitTick < 0) w.facts.firstHitTick = w.tick;
  pushCue(w, 'hit', hit);
  const m = selected;
  m.hp = Math.max(0, m.hp - item.power);
  m.flashTicks = 7;
  m.hitTicks = 9;
  m.attackTicks = 0;
  if (m.hp !== 0) return;
  m.phase = 'dying';
  m.waypoints = [];
  m.dissolveTicks = 0;
  w.facts.defeats++;
  if (w.facts.firstDefeatTick < 0) w.facts.firstDefeatTick = w.tick;
  pushCue(w, 'defeat', hit);
}

export function updateKit(w: World, k: Kit, input: Input, onPulse?:()=>void) {
  k.sound = '';
  k.swayX = 0.75 * k.swayX + 0.25 * Math.max(-1, Math.min(1, input.lookX / 22));
  k.swayY = 0.75 * k.swayY + 0.25 * Math.max(-1, Math.min(1, input.lookY / 22));
  const press = !!input.fire && !k.held;
  k.held = !!input.fire;
  if (k.kick) k.kick--;
  for (let n = 0; n < k.cooldown.length; n++) k.cooldown[n] = Math.max(0, k.cooldown[n]! - 1);
  if (k.buffer) k.buffer--;
  if (!onPulse && w.wave.phase === 'lost') return;
  let next = slots.findIndex((key) => input[key]);
  if (next < 0 && input.last) next = k.last;
  if (next < 0 && input.zoom) next = (k.slot + loadout.length - Math.sign(input.zoom)) % loadout.length;
  if (next >= 0 && next !== k.slot) {
    // Redirect the pending draw without popping a stowed item back up.
    if (k.swap > swapTicks / 2 && next === k.last) {
      k.last = k.slot;
      k.swap = swapTicks - k.swap;
    } else if (k.swap <= swapTicks / 2) {
      k.last = k.slot;
      k.swap = swapTicks - k.swap;
    }
    if (k.rack) k.rack.from = -1;
    k.slot = next;
    k.burst = k.reload = k.buffer = k.kick = 0;
    k.sound = 'equip';
    return;
  }
  if (input.nextModel && !k.swap) {
    const rack = (k.rack ??= createRack()), slot = k.slot, old = weaponId(k);
    rack.ammo[old] = k.ammo[slot]!;
    rack.reserve[old] = k.reserve[slot]!;
    rack.pick[slot] = (rack.pick[slot]! + 1) % racks[slot]!.length;
    const id = weaponId(k);
    k.ammo[slot] = rack.ammo[id]!;
    k.reserve[slot] = rack.reserve[id]!;
    rack.from = old;
    k.swap = swapTicks;
    k.burst = k.reload = k.buffer = k.kick = k.cooldown[slot] = 0;
    k.sound = 'equip';
    return;
  }
  const i = k.slot,
    t = weaponIn(k);
  if (press) k.buffer = 6;
  if (k.swap && --k.swap) return;
  if (k.rack && k.rack.from >= 0) k.rack.from = -1;
  const canLoad = () => k.ammo[i]! < t.size && k.reserve[i]! > 0;
  if (k.reload) {
    if (t.mode === 'pump' && press && k.ammo[i]) k.reload = 0;
    else {
      k.reload--;
      if (k.reload === Math.round(t.reload * 0.32)) k.sound = 'reload-click';
      if (k.reload) return;
      const n = Math.min(t.mode === 'pump' ? 1 : t.size - k.ammo[i]!, k.reserve[i]!);
      k.ammo[i] = k.ammo[i]! + n;
      k.reserve[i] = k.reserve[i]! - n;
      k.sound = 'reload-end';
      if (t.mode === 'pump' && canLoad() && !k.buffer) k.reload = t.reload;
      return;
    }
  }
  if ((input.reload || !k.ammo[i]) && canLoad() && !k.burst) {
    k.reload = t.reload;
    k.sound = 'reload-start';
    return;
  }
  if (k.cooldown[i] || (!onPulse && w.player.dashTicks)) return;
  if (!k.burst && !k.buffer && !(t.mode === 'auto' && k.held)) return;
  k.buffer = 0;
  if (!k.ammo[i]) {
    if (press) k.sound = 'empty';
    k.burst = 0;
    return;
  }
  if (t.mode === 'burst') k.burst = k.burst ? k.burst - 1 : Math.min(2, k.ammo[i]! - 1);
  k.ammo[i] = k.ammo[i]! - 1;
  k.cooldown[i] = t.mode === 'burst' && !k.burst ? 14 : t.interval;
  k.kick = 10;
  if(onPulse)onPulse();
  else pulse(w, k);
}
