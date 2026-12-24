import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { detailGear } from './gear-detail.mjs';
import { arsenalGear, arsenalSize } from './arsenal.mjs';
import { join } from 'node:path';

// Offline importer for the six unmodified Quaternius OBJ files. Only handles
// this pack's positive indices, face normals, and diffuse MTL palettes.
// A vertex seed selects a connected island of the art for the second track.
const models = [
  ['AssaultRifle2_1', 249, 0.174, 0.59],
  ['SubmachineGun_2', 235, 0.174, 0.54],
  ['Shotgun_1', 426, 0.164, 0.24],
  ['SniperRifle_2', 126, 0.144, 0.31],
  ['Bullpup_1', 1114, 0.162, 0.53],
  ['Pistol_3', 681, 0.168, 0.55],
];
const source = (file) => readFileSync(new URL('../assets/quaternius/' + file, import.meta.url), 'utf8').split(/\r?\n/);
function convert([name, seed, scale, height], index) {
  const materials = new Map();
  let current;
  for (const line of source(name + '.mtl')) {
    const [key, ...values] = line.trim().split(/\s+/);
    if (key === 'newmtl') current = values[0];
    if (key === 'Kd') {
      const dark = /Dark|Black/.test(current);
      const glass = current === 'Glass';
      const matte = dark || current === 'Wood';
      const srgb = values.map((v) => Math.round(255 * Math.min(1, Number(v) * 1.7) ** (1 / 2.2)));
      if (index === 4 && current === 'Main') srgb.splice(0, 3, 135, 117, 86);
      if (index === 0 && current === 'MainLight') srgb.splice(0, 3, 106, 115, 121);
      if (glass) srgb.splice(0, 3, 33, 62, 79);
      materials.set(current, [matte ? 0.12 : glass ? 0.42 : 0.65, matte ? 0.58 : glass ? 0.14 : 0.32, ...srgb]);
    }
  }
  const positions = [],
    normals = [],
    faces = [],
    parents = [];
  function root(i) {
    while (parents[i] !== i) i = parents[i];
    return i;
  }
  for (const line of source(name + '.obj')) {
    const [key, ...values] = line.trim().split(/\s+/);
    if (key === 'v') {
      const [x, y, z] = values.map(Number);
      parents.push(positions.length);
      positions.push([z * scale, (y - height) * scale, -x * scale]);
    }
    if (key === 'vn') {
      const [x, y, z] = values.map(Number);
      normals.push([z, y, -x]);
    }
    if (key === 'usemtl') current = values[0];
    if (key === 'f') {
      const refs = values.map((token) => {
        const [v, , n] = token.split('/').map(Number);
        if (!positions[v - 1] || !normals[n - 1]) throw new Error('Malformed OBJ index');
        return [v - 1, n - 1];
      });
      for (const [i] of refs) parents[root(i)] = root(refs[0][0]);
      faces.push({ refs, material: materials.get(current) });
    }
  }
  const parts = [0, 1].map(() => ({ vertices: [], indices: [], pivot: [0, 0, 0], pile: [] }));
  for (const { refs, material } of faces) {
    const part = parts[Number(root(refs[0][0]) === root(seed))];
    const start = part.vertices.length / 11;
    for (const [v, n] of refs) {
      part.vertices.push(...positions[v], ...normals[n], ...material);
      part.pile.push(0, 0, 0, 0, 0);
    }
    for (let i = 2; i < refs.length; i++) part.indices.push(start, start + i - 1, start + i);
  }
  for (const part of parts) {
    if (!part.indices.length || part.vertices.length / 11 > 10000 || !part.vertices.every(Number.isFinite))
      throw new Error('Invalid render mesh ' + name);
    part.vertices = part.vertices.map((x) => Math.round(x * 1e6) / 1e6);
  }
  return { parts };
}

// Archive exports keep their original import. Live renderers share the
// same hard-surface art, contact coordinates and two animation tracks.
export const liveCount=models.length+arsenalSize;
export function liveGear(index) {
  const result=index<models.length?detailGear(index,convert(models[index],index).parts):arsenalGear(index-models.length);
  for(const p of result){
    if(!p.indices.length || p.indices.length%3 || p.vertices.length%11 || !p.vertices.every(Number.isFinite) ||
       !p.indices.every(i=>Number.isInteger(i)&&i>=0&&i<p.vertices.length/11))throw Error('Bad gear surface '+index);
  }
  return {parts:result};
}
export function buildGear(data,live=false) {
  const dest = join(data, 'Gear');
  mkdirSync(dest, { recursive: true });
  for (let i = 0; i < (live ? liveCount : models.length); i++)
    writeFileSync(join(dest, i + '.json'), JSON.stringify(live ? liveGear(i) : convert(models[i], i)));
}
