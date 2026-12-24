import { math } from '../.echo/sdk.ts';
import { swapTicks } from './kit.ts';
import { weaponId, weapons } from './equipment.ts';
import { holds } from './hand-pose.ts';
import type { View } from './game.ts';

type Mesh = 'cube' | 'sphere' | 'cylinder';
import { drawCourt } from './courtyard.ts';
import { drawMatch } from './match-scene.ts';
export type Put = (
  spec: { id: number; mesh: Mesh; material: 'tint'; color: number; glow: number },
  transform: number[],
) => void;
const { rotate, qmul, add, scale } = math;
const rx = (a: number) => ({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) });
const ry = (a: number) => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });
const rz = (a: number) => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) });
const ease = (n: number) => {
  const x = Math.min(1, Math.max(0, n));
  return x * x * (3 - 2 * x);
};

export function desktop(v: View, put: Put, modelArms=false) {
  const me=v.match?.members[0];
  const gear=equipment(v,me?.infected ? ()=>{} : put,modelArms);
  if(!v.match||!gear||!v.lens||!v.kit)return gear;
  const match=drawMatch(v.match,v.lens,v.kit,v.tick,put,modelArms);
  return {...gear,...match,gear:me?.infected?undefined:gear.gear,
    hud:{...gear.hud,classic:match.classic}};
}
function equipment(v: View, put: Put,modelArms=false) {
  const k = v.kit,
    lens = v.lens;
  if (!k || !lens) return;
  if (k.desert) drawCourt(v, put);
  const { eye, dir, q } = lens,
    target = add(eye, dir);
  const model = weaponId(k), item = weapons[model]!,
    ammo = k.ammo[k.slot]!,
    reserve = k.reserve[k.slot]!;
  const swap = k.swap ? 1 - k.swap / swapTicks : 1;
  const loading = k.reload ? 1 - k.reload / item.reload : 0;
  const away = ease(loading * 4) - ease((loading - 0.73) / 0.27);
  const slide = ease((loading - 0.14) / 0.27) - ease((loading - 0.51) / 0.19);
  const down = Math.sin(swap * Math.PI);
  const shown = swap < 0.5 ? (k.rack && k.rack.from >= 0 ? k.rack.from : weaponId(k, k.last)) : model;
  const index = weapons[shown]!.slot;
  const ink = 0x10151b,
    trim = 0x2b3238,
    cloth = 0x3e4847,
    edge = 0x697067;
  const walk = Math.min(1, v.speed / 5);
  const kick = (k.kick / 10) ** 2 * (index === 2 || index === 3 ? 1.45 : 1);
  const bob = 0.003 * Math.sin(v.tick * 0.062) + 0.009 * walk * Math.sin(v.tick * 0.32);
  const zRoll = away * (index === 2 ? 0.37 : -0.49) + down * 0.51 + 0.022 * walk * Math.sin(v.tick * 0.16);
  const focus=v.match?.focus?1:0;
  const angle = qmul(ry(0.16 - focus*.09 + away * 0.45), qmul(rx(0.045 + kick * 0.089 - down * 0.64 + away * 0.045), rz(zRoll)));
  const center = lens.first ? eye : { x: v.px, y: v.py + 0.01, z: v.pz };
  const depth = [0.55, 0.58, 0.53, 0.565, 0.665, 0.445][index]!;
  const root = lens.first
    ? {
        x: depth * (0.342-.15*focus) + 0.011 * walk * Math.cos(v.tick * 0.16) - 0.021 * k.swayX - 0.017 * away,
        y:
          -0.31 * depth + 0.048 * away + bob + 0.012 * k.swayY - 0.48 * down + 0.006 * kick - 0.075 * Number(v.dashing),
        z: -depth + 0.036 * kick - 0.07 * away,
      }
    : { x: 0.355, y: bob - 0.15 * down, z: -0.337 };
  const factor = lens.first ? 0.43 : 1.06;
  const orientation = qmul(q, angle);
  function pose(x: number, y: number, z: number, w = 1, h = 1, d = 1, r = math.IDENTITY) {
    const local = add(root, rotate(angle, { x, y, z }));
    const pt = add(center, rotate(q, scale(local, factor)));
    const rot = qmul(orientation, r);
    return [pt.x, pt.y, pt.z, rot.x, rot.y, rot.z, rot.w, w * factor, h * factor, d * factor];
  }
  const shift =
    index === 2
      ? [0, 0, 0.078 * (slide + kick)]
      : index === 5
        ? [0, 0, 0.032 * (slide + kick)]
        : [-0.048 * slide, -0.164 * slide, 0.028 * slide];
  const gear = [shown, ...pose(0, 0, 0), ...pose(shift[0]!, shift[1]!, shift[2]!)];
  let serial = 20000 + index * 100;
  function part(
    mesh: Mesh,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = math.IDENTITY,
    glow = 0,
  ) {
    put({ id: serial++, mesh, material: 'tint', color, glow }, pose(x, y, z, w, h, d, r));
  }
  if (lens.first&&!modelArms) {
    const pad = (color: number, x: number, y: number, z: number, w: number, h: number, d: number, r = math.IDENTITY) =>
      part('sphere', color, x, y, z, w, h, d, r);
    const front = [-0.278, -0.235, -0.36, -0.35, -0.27, -0.046][index]!;
    const anchor = [-0.155, -0.145, -0.32, -0.23, 0.155, -0.032][index]!;
    const x = -0.041 + shift[0]! * away,
      y = -0.038 - (index === 2 ? 0.01 : 0.092) * away + (index === 2 ? 0 : shift[1]!);
    const z = front + (anchor - front) * away + shift[2]!;
    // Soft uniform sleeves, ribbed cuffs and separate glove pads.
    const arm = rz(-0.71);
    pad(cloth, x - 0.133, y - 0.164, z + 0.083, 0.145, 0.39, 0.171, arm);
    pad(ink, x - 0.07, y - 0.093, z + 0.079, 0.164, 0.091, 0.179, arm);
    for (let j = 0; j < 4; j++)
      pad(
        j === 1 ? edge : trim,
        x - 0.053 - j * 0.009,
        y - 0.07 - j * 0.011,
        z + 0.05 + j * 0.016,
        0.161,
        0.032,
        0.163,
        arm,
      );
    pad(ink, x - 0.038, y - 0.057, z + 0.032, 0.127, 0.13, 0.129, arm);
    pad(trim, x, y - 0.018, z, 0.126, 0.123, 0.146, arm);
    pad(ink, x - 0.018, y + 0.016, z + 0.021, 0.055, 0.068, 0.11, rx(-0.36));
    pad(cloth, x - 0.039, y + 0.021, z + 0.018, 0.021, 0.044, 0.067, rx(-0.36));
    for (let j = 0; j < 3; j++) pad(ink, x + 0.047, y - 0.022, z - 0.053 + 0.03 * j, 0.074, 0.101, 0.036, rz(-0.08));
    pad(ink, 0.019, -0.103, 0.011, 0.116, 0.151, 0.132, rx(-0.36));
    pad(trim, 0.069, -0.185, 0.09, 0.14, 0.259, 0.167, rz(0.56));
    pad(cloth, 0.104, -0.212, 0.123, 0.164, 0.21, 0.203, rz(0.56));
    pad(ink, 0.051, -0.143, 0.068, 0.16, 0.051, 0.144, rz(0.51));
    pad(trim, -0.034, -0.065, 0.039, 0.056, 0.052, 0.114, rx(-0.51));
  }
  if (k.kick > 8&&!modelArms) {
    const end = holds[shown]!.end;
    part('sphere', 0xffc278, 0, 0, -end, 0.048, 0.044, 0.096, math.IDENTITY, 4.4);
  }
  const goal =
    v.wave.phase === 'intermission'
      ? '下一波  ' + Math.ceil(v.wave.timer / 60) + ' s'
      : v.wave.phase === 'fight'
        ? '剩余幽灵  ' + v.wave.alive
        : v.wave.phase === 'won'
          ? '出口已开启'
          : '防守失败';
  return {
    gear,
    replaceLab: k.desert,
    camera: [eye.x, eye.y, eye.z, target.x, target.y, target.z, lens.first ? 67 : 59],
    hidePlayer: lens.first,
    hud: {
      health: { label: '生命  ' + Math.ceil(v.hp), fraction: v.hp / v.maxHp },
      infection: { label: '感染  ' + Math.floor(v.infection) + '%', fraction: v.infection / 100 },
      wave: { label: (k.desert ? '双塔  ' : '实验室  ') + v.wave.index + ' / ' + v.wave.total, goal },
      kit: {
        desert: k.desert,
        name: item.name,
        ammo: ammo + '  /  ' + reserve,
        count: ammo,
        slot: k.slot + 1,
        model,
        action: k.swap ? '切换中' : k.reload ? '换弹中' : !ammo ? '已用尽' : '',
        progress: k.swap ? swap : loading,
      },
    },
    sounds: k.sound ? [k.sound] : [],
    shot: 'pop-' + String(k.slot),
  };
}
