import { level, RAPIER, bakeNavMesh, NavMeshQuery, math, type PlushBioWorld, type PlushBioView } from '../.echo/sdk.ts';
import type { Put } from './presentation.ts';

const block = (id: string, x: number, z: number, w: number, d: number, h: number): level.LabBox => ({
  id,
  center: { x, y: h / 2, z },
  halfExtents: { x: w / 2, y: h / 2, z: d / 2 },
});

// From the west terrace the player can skip the lower lane by crossing the
// two narrow central piers. Each high point also has a continuous stair route.
const extra: level.LabBox[] = [block('south', 0, 12.25, 24, 0.5, 4)];
for (const side of [-1, 1]) {
  extra.push(block('tower', side * 5.85, 0.35, 3.1, 3.1, 1.8));
  // West faces north, east faces south. Both stairs land on the main loop.
  for (let j = 1; j <= 8; j++) {
    const z = 0.35 + side * (1.55 + (8.5 - j) * 0.48);
    extra.push(block('stair', side * 5.85, z, 2.32, 0.48, j * 0.2));
  }
  for (let j = 1; j <= 4; j++) extra.push(block('stair', side * 2.4, 0.8 + (4.5 - j) * 0.49, 2.1, 0.49, j * 0.22));
  extra.push(block('pier', side * 2.4, -0.25, 2.1, 2.1, 1.1));
}
// A third climb approaches the central lookout from the north.
extra.push(block('pier', 0, -5.47, 3.6, 0.94, 1.5));
for (let i = 1; i <= 6; i++) extra.push(block('stair', 0, -5.94 - (6.5 - i) * 0.48, 2.6, 0.48, i * (1.5 / 7)));

// Offset corners so that the default steering arrival radius doesn't
// skip a bend before the capsule is clear of the stair edge.
class CourtQuery extends NavMeshQuery {
  override findPath(...[start, end, options]: Parameters<NavMeshQuery['findPath']>) {
    return super.findPath(start, end, { cornerInset: 0.36, ...options });
  }
}
let cached: ReturnType<typeof bakeNavMesh> | undefined;
export function courtyard(w: PlushBioWorld, restoring = false) {
  if (!restoring) {
    for (const { center: p, halfExtents: s } of extra) {
      const body = w.physics.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(p.x, p.y, p.z));
      w.physics.createCollider(RAPIER.ColliderDesc.cuboid(s.x, s.y, s.z), body);
    }
    w.spores = [];
  }
  cached ??= bakeNavMesh({ boxes: [...level.NAV_BOXES, ...extra] }, level.NAV_BAKE);
  w.nav = { mesh: cached, query: new CourtQuery(cached) };
}

const gold = 0xf1b44b,
  shadow = 0x815137,
  ochre = 0xbf814e,
  ivory = 0xe0b77e,
  blue = 0x17617b;
const palette = [0xd19861, 0xd6a36b, 0xd8ad7a, 0xd59b65, 0xcd9259];
const turn = (a: number) => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });
const lean = (a: number) => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) });
type Draw = Parameters<Put>;
let scenery: Draw[] | undefined;

function build() {
  const parts: Draw[] = [];
  let id = 30000;
  function draw(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rotation = math.IDENTITY,
    glow = 0,
    mesh: 'cube' | 'sphere' | 'cylinder' = 'cube',
  ) {
    const { x: a, y: b, z: c, w: r } = rotation;
    parts.push([{ id: id++, mesh, material: 'tint', color, glow }, [x, y, z, a, b, c, r, w, h, d]]);
  }
  function stone(b: level.LabBox, color: number) {
    const { center: p, halfExtents: s } = b;
    draw(color, p.x, p.y, p.z, s.x * 2, s.y * 2, s.z * 2, b.rotation);
  }
  // Luminous distant backdrop. Keep it beyond the directional shadow range.
  draw(0x76c8f2, 0, 78, 0, 190, 1, 190, math.IDENTITY, 1.5);
  for (const sign of [-1, 1]) {
    draw(0x83c9e9, 0, 15, sign * 80, 165, 130, 1, math.IDENTITY, 1.65);
    draw(0x83c9e9, sign * 80, 15, 0, 1, 130, 165, math.IDENTITY, 1.65);
  }
  // Stepped sandstone skyline with a contrasting capstone.
  for (const [x, z, n] of [
    [-11, -36, 22],
    [21, -32, 15],
    [-32, 15, 17],
    [33, 8, 11],
  ] as const) {
    for (let j = 0; j < n; j++) {
      draw(j === n - 1 ? gold : palette[j % 5]!, x, j * 0.78, z, (n - j) * 1.44, 0.8, (n - j) * 1.44, turn(0.23));
    }
  }
  stone(level.FLOOR, 0x996a47);
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 10; j++)
      draw(palette[(i * 13 + j * 7 + i * j) % 5]!, -10.8 + i * 2.4, -0.023, -10.8 + j * 2.4, 2.391, 0.048, 2.391);
  for (const b of [...level.WALLS, ...extra]) {
    if (b.id === 'south') continue;
    stone(b, b.id === 'stair' ? ivory : b.id === 'tower' ? 0xac6638 : ochre);
  }
  for (const b of [level.MEZZANINE, level.RAMP, ...level.STEPS]) stone(b, ivory);
  for (const b of level.PLUSH_BIO_COVERS) stone(b, ochre);
  for (const { x, z, radius } of level.VENOM_POOLS) {
    draw(0x347e61, x, 0.009, z, 2 * radius, 0.015, 2 * radius, math.IDENTITY, 0.33, 'cylinder');
    draw(0x70eb79, x, 0.018, z, 1.87 * radius, 0.014, 1.87 * radius, math.IDENTITY, 0.69, 'cylinder');
  }
  // Team-colour bands mark walkable ledges and separate the two approaches.
  for (const s of [-1, 1]) {
    const hue = s < 0 ? blue : 0x9e3e2a;
    draw(hue, s * 5.85, 1.57, 0.35, 3.115, 0.23, 3.115);
    draw(ivory, s * 5.85, 1.75, 0.35, 3.15, 0.1, 3.15);
    draw(gold, s * 5.85, 1.44, 0.35, 3.125, 0.041, 3.125);
    draw(hue, s * 2.4, 0.94, -0.25, 2.116, 0.16, 2.12);
    draw(gold, s * 2.4, 1.062, -0.25, 2.126, 0.055, 2.13);
    for (let j = 0; j < 6; j++) {
      const z = -10 + j * 4;
      draw(shadow, s * 11.97, 2.53, z, 0.08, 5.07, 0.56);
      draw(ivory, s * 11.91, 4.81, z, 0.24, 0.28, 0.86);
      draw(blue, s * 11.97, 3.76, z, 0.09, 0.31, 3.93);
      draw(gold, s * 11.95, 3.96, z, 0.1, 0.05, 3.96);
      draw(ivory, s * 12.03, 5.15, z, 0.76, 0.33, 4.04);
    }
    for (let j = 0; j < 5; j++) {
      const x = s * (2.95 + 2.09 * j);
      draw(shadow, x, 2.02, -11.947, 1.68, 3.79, 0.12);
      draw(0x523128, x, 2.04, -11.872, 1.4, 3.48, 0.064);
      draw(ivory, x, 4.03, -11.931, 1.92, 0.28, 0.23);
      draw(blue, x, 4.48, -11.956, 2.072, 0.41, 0.14);
      draw(gold, x, 4.51, -11.862, 0.29, 0.29, 0.079, lean(0.785), 0.21);
      draw(ivory, x, 4.94, -12.08, 2.086, 0.28, 0.66);
      draw(ochre, x, 5.27, -12.2, 1.05, 0.47, 0.59);
      for (const t of [-1, 1]) draw(0xac693b, x + t * 0.63, 2.13, -11.816, 0.083, 3.37, 0.11);
    }
    // Pylons and pennants flanking the objective.
    const x = s * 2.64;
    draw(ochre, x, 3.23, -12.22, 1.41, 6.46, 0.61);
    for (const y of [0.27, 5.36, 6.29]) draw(ivory, x, y, -12.16, 1.63, 0.31, 0.72);
    draw(blue, x, 4.66, -11.79, 0.93, 2.8, 0.073);
    draw(gold, x, 4.57, -11.74, 0.54, 0.54, 0.052, lean(0.785));
    draw(blue, x, 4.57, -11.7, 0.34, 0.34, 0.043, lean(0.785));
    for (let j = 0; j < 6; j++) draw(palette[j % 5]!, x, 6.52 + j * 0.18, -12.2, 1.4 - j * 0.21, 0.18, 1.39 - j * 0.21);
    for (const path of [-1, 1]) {
      const px = s * (path < 0 ? 9 : 8),
        pz = path < 0 ? -14 : 14;
      draw(0x81522e, px, 3.54, pz, 0.5, 7.2, 0.5, math.IDENTITY, 0, 'cylinder');
      for (let leaf = 0; leaf < 10; leaf++) {
        const a = leaf * Math.PI * 0.2;
        const along = (t: number) => ({ x: px + t * Math.cos(a), z: pz - t * Math.sin(a) });
        const start = along(0.95),
          end = along(2.55);
        const lift = leaf % 2 === 0 ? 0.56 : 0.03;
        draw(
          leaf % 2 ? 0x58723c : 0x496539,
          start.x,
          7.52 + lift,
          start.z,
          2.44,
          0.19,
          0.65,
          math.qmul(turn(a), lean(0.42 + lift * 0.46)),
          0,
          'sphere',
        );
        draw(
          leaf % 2 ? 0x638640 : 0x607136,
          end.x,
          7.39 + lift * 1.85,
          end.z,
          2.19,
          0.15,
          0.56,
          math.qmul(turn(a), lean(-0.55)),
          0,
          'sphere',
        );
      }
    }
  }
  draw(blue, 0, 1.18, -5.07, 3.618, 0.28, 1.777);
  draw(gold, 0, 1.386, -5.07, 3.63, 0.072, 1.78);
  draw(ivory, 0, 1.467, -5.07, 3.66, 0.062, 1.805);
  draw(0x986034, 0, 4.21, -12.38, 4.02, 2.03, 0.77);
  draw(blue, 0, 4.21, -11.944, 3.98, 1.22, 0.14);
  draw(ivory, 0, 5.32, -12.36, 4.21, 0.31, 1.03);
  draw(gold, 0, 4.21, -11.819, 1.04, 1.04, 0.117, math.IDENTITY, 0.18, 'sphere');
  for (const s of [-1, 1])
    for (let j = 0; j < 4; j++)
      draw(gold, s * (0.69 + j * 0.266), 4.24 + j * 0.053, -11.786, 0.205, 0.44, 0.089, lean(s * -0.43));
  return parts;
}

export function drawCourt(v: PlushBioView, put: Put) {
  scenery ??= build();
  for (const [spec, pose] of scenery) put(spec, pose);
  // The gallery camera stands outside this wall, so it shares the
  // equipment visibility group hidden while the roster is open.
  put({ id: 29999, mesh: 'cube', material: 'tint', color: ochre, glow: 0 }, [0, 2, 12.25, 0, 0, 0, 1, 24, 4, 0.5]);
  const p = v.platform;
  put({ id: 39000, mesh: 'cube', material: 'tint', color: blue, glow: 0 }, [p.x, p.y, p.z, 0, 0, 0, 1, 2.2, 0.2, 2.2]);
  if (!v.doorOpen)
    put(
      { id: 39001, mesh: 'cube', material: 'tint', color: 0x5d3c28, glow: 0 },
      [0, 1.6, -12.4, 0, 0, 0, 1, 3.8, 3.2, 0.3],
    );
}
