import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sleeveCuts } from '../echo/sleeve-cuts.js';

const digest = data => createHash('sha256').update(data).digest('hex');
const primitives = doc => doc.meshes.flatMap(mesh => mesh.primitives);
const triangles = doc => primitives(doc).reduce((total, p) => total + doc.accessors[p.indices].count / 3, 0);
const documentOf = bytes => JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));

// This targets the local portrait exporter's rigid, tightly packed GLB profile.
// Keep the BIN chunk intact so the original attributes, atlas and bounds still
// match their accessors. Only the two independent draw counts are shortened.
// The extra Yun expression node shares geometry but has its own native pose.
export function combatPortrait(id, source, item) {
  assert.equal(digest(source), item.sha256, id + ' source checksum');
  assert.equal(source.length, item.bytes, id + ' source size');
  if (!Object.hasOwn(sleeveCuts, id)) return { bytes: source, stats: item };

  const doc = documentOf(source);
  const jsonEnd = 20 + source.readUInt32LE(12);
  assert.equal(source.readUInt32LE(jsonEnd + 4), 0x004e4942, id + ' missing BIN');
  assert.equal(triangles(doc), item.triangleCount, id + ' source triangles');
  for (const [side, joint] of ['leftArm', 'rightArm'].entries()) {
    const label = id + '/' + joint;
    const nodes = doc.nodes.filter(n => n.name === joint);
    assert.equal(nodes.length, 1, label);
    const { mesh } = nodes[0];
    assert.equal(doc.nodes.filter(n => n.mesh === mesh).length, 1, label + ' shared mesh');
    const p = doc.meshes[mesh].primitives[0];
    assert.equal(primitives(doc).filter(q => q.indices === p.indices).length, 1, label + ' shared indices');
    const indices = doc.accessors[p.indices], view = doc.bufferViews[indices.bufferView];
    const keep = sleeveCuts[id][side];
    assert((p.mode ?? 4) === 4 && indices.type === 'SCALAR' && !indices.sparse &&
      view.buffer === 0 && !view.byteStride && [5123, 5125].includes(indices.componentType), label);
    assert(keep > 0 && keep < indices.count && keep % 3 === 0 && indices.count % 3 === 0, label);
    const width = indices.componentType === 5123 ? 2 : 4;
    const offset = (view.byteOffset ?? 0) + (indices.byteOffset ?? 0);
    assert((indices.byteOffset ?? 0) + width * indices.count <= view.byteLength, label);
    const start = jsonEnd + 8 + offset;
    // A complete island boundary separates every retained vertex from every
    // removed vertex. Fail the build if regenerated art would split a sleeve.
    const count = doc.accessors[p.attributes.POSITION].count;
    let lastSleeve = -1, firstGlove = count;
    for (let i = 0; i < indices.count; i++) {
      const v = source.readUIntLE(start + i * width, width);
      assert(v < count, label + ' invalid vertex');
      if (i < keep) lastSleeve = Math.max(lastSleeve, v);
      else firstGlove = Math.min(firstGlove, v);
    }
    assert.equal(lastSleeve + 1, firstGlove, label + ' stale sleeve cut');
    indices.count = keep;
  }
  const nodes = [...item.nodes];
  if (id === 'yun') {
    // Echo stores morph weights per asset node. Seats 0 and 7 can wear Yun
    // simultaneously. Instancing just the eye node keeps their looks separate.
    const eye = doc.nodes.find(n => n.name === 'gaze');
    assert(eye && doc.meshes[eye.mesh].weights.length === 3);
    const head = doc.nodes.find(n => n.name === 'head');
    head.children.push(doc.nodes.length);
    doc.nodes.push({...eye, name:'gazePeer'});
    nodes.push({...item.nodes.find(n => n.name === 'gaze'), name:'gazePeer'});
  }
  const json = Buffer.from(JSON.stringify(doc));
  const length = Math.max(jsonEnd - 20, (json.length + 3) & ~3);
  const bytes = Buffer.concat([source.subarray(0,20),json,Buffer.alloc(length-json.length,32),source.subarray(jsonEnd)]);
  bytes.writeUInt32LE(bytes.length,8);
  bytes.writeUInt32LE(length,12);
  const stats = { ...item, nodes, triangleCount: triangles(doc), bytes: bytes.length, sha256: digest(bytes) };
  return { bytes, stats };
}

// Read-only validation of all shipped portraits, independent of native staging.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = new URL('../assets/portrait-cast/', import.meta.url);
  const catalog = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
  for (const id of Object.keys(sleeveCuts)) assert(catalog[id], id);
  for (const [id, item] of Object.entries(catalog)) {
    const source = await readFile(new URL(id + '.glb', root));
    const { bytes, stats } = combatPortrait(id, source, item);
    assert.equal(digest(source), item.sha256);
    assert.equal(digest(bytes), stats.sha256);
    assert.equal(bytes.length, stats.bytes);
    assert.equal(triangles(documentOf(bytes)), stats.triangleCount);
    if (Object.hasOwn(sleeveCuts, id)) assert(stats.triangleCount < item.triangleCount);
    else assert.deepEqual(bytes, source);
    console.log(id, item.triangleCount, '->', stats.triangleCount);
  }
}
