import assert from 'node:assert/strict';
import { Field, height, radius, stepHeight, type Arena, type Spot, type Walker } from './arena.ts';
import { silentVillage,village36 } from './silent-village.ts';
import { bellStreet } from './bell-street.ts';
import { moonHouse } from './moon-house.ts';
import { sunCourt } from './sun-court.ts';
import type { Put } from './presentation.ts';

const point = (x: number, z: number, y = 0): Spot => ({ x, z, y });
const stand = (p: Spot): Walker => ({ x: p.x, y: p.y, z: p.z, vy: 0, grounded: true });
const eps = 1e-6;

// Advance a real walker, including gravity on drops. Do not assign its position
// from a navigation node: the node and the collider must independently agree.
function reach(field: Field, p: Walker, target: Spot, jump = false) {
  for (let tick = 0; tick < 120; tick++) {
    const dx = target.x - p.x, dz = target.z - p.z;
    const distance = Math.sqrt(dx * dx + dz * dz);
    const scale = distance > 5 / 60 ? (5 / 60) / distance : 1;
    const y = p.y;
    field.move(p, dx * scale, dz * scale, jump && tick === 0);
    if (jump && tick === 0) assert.ok(!p.grounded && p.vy > 0);
    if (!jump) assert.ok(p.y - y <= stepHeight + eps, 'Walker scaled a wall');
    if (p.grounded && distance <= eps) break;
  }
  assert.ok(p.grounded && Math.abs(p.x - target.x) < eps && Math.abs(p.z - target.z) < eps &&
    Math.abs(p.y - target.y) < eps,
    `${field.arena.name} ended at (${p.x}, ${p.y}, ${p.z}), expected (${target.x}, ${target.y}, ${target.z})`);
}

function walkRoute(field: Field, from: Spot, to: Spot) {
  const p = stand(from);
  const start = field.node(from), goal = field.node(to);
  assert.ok(start >= 0 && goal >= 0);
  const path = field.path(from, to);
  // A nonempty partial route to the nearest accessible ledge is not enough.
  assert.equal(path.at(-1) ?? start, goal, `${field.arena.name} unreachable destination`);
  reach(field, p, field.nodes[start]!);
  for (const id of path) reach(field, p, field.nodes[id]!);
  reach(field, p, to);
}

function checkScenery(arena: Arena, first: number) {
  // Echo's UE bridge reserves [20000,40000) for project primitives.
  const seen = new Set<number>();
  const parts: Parameters<Put>[] = [];
  arena.draw((spec, pose) => {
    const { id, color, glow } = spec;
    assert.ok(Number.isInteger(id) && id>=20000 && id<40000 && !seen.has(id), `Duplicate or invalid scenery ID ${id}`);
    if (parts.length < 5) {
      assert.equal(id, 30000 + parts.length);
      assert.equal(spec.mesh, 'cube');
    } else assert.ok(id >= first && id < first + (first===30005?6800:3000), `Scenery ID ${id} outside reserved range`);
    assert.ok(Number.isInteger(color) && color >= 0 && color <= 0xffffff);
    assert.ok(glow >= 0 && glow <= 10000);
    assert.equal(pose.length, 10);
    assert.ok(pose.every(Number.isFinite) && pose.slice(7).every(n => n > 0));
    assert.ok(Math.abs(Math.hypot(...pose.slice(3, 7)) - 1) < eps);
    seen.add(id);
    parts.push([{...spec}, [...pose]]);
  });
  let next = 0;
  arena.draw((spec, pose) => assert.deepEqual([spec, pose], parts[next++]));
  assert.equal(next, parts.length);
  // A pillar can be several stacked drums, but the solid must have visible
  // structure at its centre. This also catches undrawn stairs and lintels.
  for (const b of arena.blocks) {
    const bottom = b.bottom ?? 0, mid = (bottom + b.h) / 2;
    assert.ok(b.w > 0 && b.d > 0 && b.h > bottom && bottom >= 0);
    assert.ok(parts.some(([, pose]) => pose[0] === b.x && pose[2] === b.z &&
      Math.abs(mid - pose[1]!) <= pose[8]! / 2 + eps), `Invisible block at ${b.x}, ${b.z}`);
  }
}

// A single XZ coordinate must resolve to two different reachable layers.
// Also verify a tall jump hits the underside and lands back on the ground.
function passage(field: Field, low: Spot, ceiling: number, top: number) {
  const high = { ...low, y: top };
  assert.equal(field.floor(low.x, low.z, 0), 0);
  assert.equal(field.floor(low.x, low.z, top), top);
  assert.notEqual(field.node(low), field.node(high));
  walkRoute(field, low, high);
  walkRoute(field, high, low);
  const hit = field.clip(low, point(0, 0, top + 1));
  assert.ok(Math.abs(hit * (top + 1) - ceiling) < eps);
  const p = stand(low);
  let apex = 0;
  for (let tick = 0; tick < 60; tick++) {
    field.move(p, 0, 0, tick === 0, true);
    apex = Math.max(apex, p.y);
  }
  assert.ok(Math.abs(apex + height - ceiling) < eps);
  assert.deepEqual(p, stand(low));
}

function checkArena(arena: Arena, first: number) {
  checkScenery(arena, first);
  const field = new Field(arena);
  assert.equal(arena.spawns.length, 12);
  assert.ok(arena.holds.length >= 3 && arena.drops.length >= 3);
  for (const p of [...arena.spawns, ...arena.holds, ...arena.drops]) {
    assert.equal(field.floor(p.x, p.z, p.y), p.y, `${arena.name} obstructed or floating spot`);
  }
  for (const spawn of arena.spawns) {
    for (const target of [...arena.holds, ...arena.drops]) walkRoute(field, spawn, target);
  }
  const half=field.halfExtent;
  const edge = stand(point(half-.5, 15, first===30005 ? field.floor(half-.5,15,20) : 0));
  for (let i = 0; i < 10; i++) field.move(edge, .08, 0);
  assert.equal(edge.x, half - radius);
  assert.equal(field.floor(half, 15, 0), -1);
  return field;
}

for(const [arena,east,edge] of [[village36,15.5,18],[silentVillage,22.5,27]] as const){
  const village=checkArena(arena,30005);
  assert.equal(village.halfExtent,edge);
  passage(village,point(1,-11),2.15,2.5);
  passage(village,point(east,-6),2.15,2.5);
  passage(village,point(-2.25,.75),2.05,2.25);
  const running=stand(point(-1.5,7.5));
  reach(village,running,point(-1.5,4.75,1.125),true);
  reach(village,running,point(-1.5,3.15,1.125));
  reach(village,running,point(-1.5,.72,2.25),true);
  reach(village,running,point(-2.75,.72,2.25));
  reach(village,running,point(-2.75,-7,4.25));
  reach(village,stand(point(east,4.1,2.5)),point(east,1.1,2.5),true);
  reach(village,stand(point(-6.69,-6.53,4)),point(-3.87,-6.53,4.25),true);
  reach(village,stand(point(3,-10.15,3.55)),point(3,-7.47,4.25),true);
}
const street = checkArena(bellStreet,26500);
passage(street, point(8,-4.5), 3.15,4);
passage(street, point(-9.5,2), 2.74,3.25);
const rooftop=stand(point(-4.75,11.5));
reach(street,rooftop,point(-4.75,4,3.25));
reach(street,rooftop,point(-4.75,.25,3.25));
reach(street,rooftop,point(-4.75,-2.5,3.75),true);
reach(street,rooftop,point(-2.25,-4.5,3.75));
reach(street,rooftop,point(.75,-4.5,4),true);
reach(street,rooftop,point(8,-4.5,4));
reach(street,rooftop,point(12.5,-4.5,4));
const moon = checkArena(moonHouse, 33000);
const sun = checkArena(sunCourt, 30000);
passage(moon, point(-3, -8), 2.7, 3);
passage(sun, point(11.5, -10.25), 3.15, 3.75);

// A stair edge and a neighbouring buttress straddle an open slot. Neither
// the slot nor the solid floor of the aqueduct is a downward transition.
const stair = moon.nodes[moon.node(point(-8.25, -4.75, 2.5))]!;
assert.ok(!stair.edges.includes(moon.node(point(-8.75, -4.75, 2.75))));
const bridge = sun.nodes[sun.node(point(11.25, -8.75, 3.75))]!;
assert.ok(!bridge.edges.includes(sun.node(point(11.25, -8.25, 0))));

// Explicitly traverse every flight, even if shortest paths favour another.
reach(sun, stand(point(0, 4.5)), point(0, -2, 3));
reach(sun, stand(point(.5, -13.5)), point(.5, -7, 3));
reach(sun, stand(point(-12.75, 6)), point(-12.75, .5, 2.5));
reach(sun, stand(point(-3, -13.5)), point(-7.5, -13.5, 2));
reach(sun, stand(point(11.5, 4)), point(11.5, -4, 3.75));
reach(sun, stand(point(2.5, -14.5)), point(10.5, -14.5, 3.75));
reach(moon, stand(point(-6.75, 0)), point(-6.75, -6.5, 3));
reach(moon, stand(point(-13.75, -8.5)), point(-13.75, -3.5, 2.25));
reach(moon, stand(point(12.25, 11)), point(12.25, 5.5, 2.5));
reach(moon, stand(point(-4.5, 11.75)), point(-8.5, 11.75, 1.75));

// A solid riser stops an ordinary walk. Follow the actual jump shortcuts
// from one landing to the next, preserving the walker's state throughout.
const east = stand(point(2, 2));
for (let i = 0; i < 30; i++) moon.move(east, 5 / 60, 0);
assert.ok(east.x <= 3 - radius + eps && east.y === 0);
reach(moon, east, point(4, 2, 1), true);
reach(moon, east, point(7, 2, 2), true);
reach(moon, east, point(7.65, 2, 2));
reach(moon, east, point(10.6, 2, 2.5), true);

const west = stand(point(-11.25, -3.75, 2.25));
reach(moon, west, point(-9.75, -4.5, 2.75), true);
reach(moon, west, point(-7.75, -6.5, 3), true);
const cellar = stand(point(-9, 3.5));
reach(moon, cellar, point(-9, 6, 1), true);
reach(moon, cellar, point(-9, 6.5, 1));
reach(moon, cellar, point(-9, 9.5, 1.75), true);

const crossing = stand(point(-10.25, -3, 2.5));
reach(sun, crossing, point(-7.5, -3, 2.5), true);
reach(sun, crossing, point(-4.75, -3, 2.75), true);
reach(sun, crossing, point(-2.5, -3, 3), true);
reach(sun, crossing, point(2.75, -5.5, 3));
reach(sun, crossing, point(5.75, -5.5, 3.5), true);
reach(sun, crossing, point(6.75, -5.5, 3.5));
reach(sun, crossing, point(9.5, -5.5, 3.75), true);

console.log('Arena scenery, walking routes, split levels and jump shortcuts passed.');
