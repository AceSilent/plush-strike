// node --test tools/test-native-assets.mjs
// Optional ECHO_ENGINE_BIN adds a native asset-inspect pass on every output.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { packGlb } from './native-glb.mjs';

const project = dirname(dirname(fileURLToPath(import.meta.url)));
const names = ['feihu','swat','officer','beard','mother','ghoul','phantom',
  'kestrel','rook','sable','kestrel_b','rook_b','sable_b'];
const creatures = ['web_mother','web_ghoul','web_phantom'];
const wardrobe = ['web_rook','web_sable','web_kestrel_b',...creatures,
  'web_breakwater','web_tundra','web_apricot','web_camellia','web_comet'];
const arenas = ['courtyard','manor','street'];
const joints = ['body','head','leftArm','rightArm','leftLeg','rightLeg'];
const sha = data => createHash('sha256').update(data).digest('hex');

async function verifyNap(doc, name, view) {
  const creature = creatures.includes(name);
  const used = new Set(), cutoffs = new Map(), furNodes = new Set();
  for (const node of doc.nodes) {
    for (const p of doc.meshes[node.mesh].primitives) {
      const m = doc.materials[p.material];
      const label = name + '/' + node.name;
      if (m.alphaMode !== 'MASK') {
        assert.equal(m.alphaCutoff, undefined, label);
        continue;
      }
      assert(!['eyes','smile'].includes(node.name), label + ' has a fur shell');
      assert.notEqual(m.name, 'portrait', label);
      assert.equal(m.extras?.shading, 'cloth', label);
      assert(m.extras.fuzz > 0 && m.extras.fuzz <= 1, label);
      assert.equal(m.pbrMetallicRoughness.metallicFactor, 0, label);
      assert(m.emissiveFactor.every(v => v === 0), label);
      const tex = m.pbrMetallicRoughness.baseColorTexture;
      assert(tex, label + ' has no alpha texture');
      const source = doc.textures[tex.index].source;
      if (!cutoffs.has(source)) cutoffs.set(source, new Set());
      cutoffs.get(source).add(m.alphaCutoff);
      used.add(p.material);
      furNodes.add(node.name);
    }
  }
  assert(furNodes.has('body') && furNodes.has('head'), name + ' needs both head and clothing nap');
  assert.equal(used.size, doc.materials.filter(m => m.alphaMode === 'MASK').length, name);
  for (const [source, levels] of cutoffs) {
    const label = name + ' nap texture ' + source;
    assert.deepEqual(levels, new Set(creature ? [.37,.665] : [.37]), label);
    const png = sharp(view(doc.images[source].bufferView));
    const {width,height,hasAlpha} = await png.metadata();
    assert(hasAlpha, label + ' lost its alpha channel');
    const alpha = await png.extractChannel('alpha').raw().toBuffer();
    assert.equal(alpha.length, width*height);
    // Count surviving texels at the actual shader cutoffs. A solid or empty
    // PNG, or a binary mask shared by both layers, cannot produce this pile.
    for (const cutoff of levels) {
      let kept = 0;
      for (const byte of alpha) if (byte >= 255*cutoff) kept++;
      const coverage = kept/alpha.length;
      const target = cutoff === .37 ? .36 : .145;
      assert(Math.abs(coverage-target) < .02, label + ' coverage at ' + cutoff + ' = ' + coverage);
    }
  }
}

async function verify(data, info, path) {
  const name = path.split('/')[1].slice(0,-4);
  const legacy = names.includes(name), web = wardrobe.includes(name), violet = name === 'violet';
  assert.equal(data.length, info.bytes);
  assert.equal(sha(data), info.sha256);
  assert.equal(data.readUInt32LE(0), 0x46546c67);
  assert.equal(data.readUInt32LE(4), 2);
  assert.equal(data.readUInt32LE(8), data.length);
  const length = data.readUInt32LE(12);
  assert.equal(data.readUInt32LE(16), 0x4e4f534a);
  const doc = JSON.parse(data.subarray(20,20+length));
  assert.equal(doc.asset.version, '2.0');
  assert.equal(data.readUInt32LE(24+length), 0x004e4942);
  const binary = data.subarray(28+length);
  assert.equal(data.readUInt32LE(20+length), binary.length);
  assert.deepEqual(doc.buffers, [{byteLength:binary.length}]);
  assert.equal(doc.scenes[doc.scene].name, name);
  const roots = doc.scenes[doc.scene].nodes;
  const nodeNames = doc.nodes.map(n => n.name);
  if (web) {
    assert.deepEqual(roots, [0]);
    assert.deepEqual(nodeNames, [...joints,'eyes',...(!creatures.includes(name) ? ['smile'] : []),
      ...(!['web_mother','web_ghoul'].includes(name) ? ['hairSwing'] : [])], name);
    assert.deepEqual(doc.nodes[0].children, [1,2,3,4,5]);
    assert.deepEqual(doc.nodes[1].children, nodeNames.map((_,i) => i).slice(6));
    assert.deepEqual(info.nodes.map(n => n.name), nodeNames);
    // Manifest pivots are absolute. glTF stores offsets from the parent.
    for (const [i,node] of doc.nodes.entries()) {
      const parent = i >= 6 ? 1 : 0;
      const expected = info.nodes[i].pivot.map((p,k) => i ? p - info.nodes[parent].pivot[k] : p);
      assert.deepEqual(node.translation, expected);
      if (i > 1) assert.equal(node.children, undefined);
    }
  } else if (violet) {
    assert.deepEqual(roots, [0,1,2,3]);
    assert.deepEqual(nodeNames.slice(0,3), ['attire','portrait','companion']);
    assert.deepEqual(doc.nodes.slice(0,2).map(n => ({name:n.name,pivot:n.translation})), info.nodes);
    assert.deepEqual(doc.nodes.slice(0,3).map(n => n.mesh), [0,1,1]);
    assert(doc.nodes.slice(0,3).every(n => n.skin === 0));
    assert.equal(doc.meshes[1].weights.length, 6);
    assert.equal(doc.skins.length, 1);
    const skin = doc.skins[0];
    assert.equal(skin.skeleton, 3);
    assert.deepEqual(skin.joints, Array.from({length:20}, (_,i) => i+3));
    assert.equal(doc.nodes.length, 23);
    assert.equal(nodeNames[skin.joints[4]], '4-head');
    assert.deepEqual(skin.joints.flatMap(i => doc.nodes[i].children ?? []).sort((a,b) => a-b), skin.joints.slice(1));
    const inverse = values(skin.inverseBindMatrices,'MAT4');
    assert(inverse.length === 16*skin.joints.length && inverse.every(Number.isFinite));
  } else {
    assert.deepEqual(roots, doc.nodes.map((_,i) => i));
    assert.deepEqual(doc.nodes.map(n => ({name:n.name,pivot:n.translation})), info.nodes);
  }
  assert.equal(doc.materials.length, info.materials);
  assert.equal(doc.images.length, info.textures);
  if (!web) assert(!doc.materials.some(m => m.alphaMode === 'MASK'), name + ' has unexpected nap');
  function view(id) {
    const v = doc.bufferViews[id];
    assert(v.buffer === 0 && v.byteOffset % 4 === 0 && v.byteOffset >= 0 && v.byteLength > 0);
    assert(v.byteOffset + v.byteLength <= binary.length);
    return binary.subarray(v.byteOffset, v.byteOffset + v.byteLength);
  }
  for (const image of doc.images) {
    assert.equal(image.uri, undefined);
    assert.equal(image.mimeType, 'image/png');
    const png = sharp(view(image.bufferView));
    const {width, height} = await png.metadata();
    assert(width >= 64 && height >= 32);
    await png.resize(8,8).raw().toBuffer();
  }
  if (web) await verifyNap(doc, name, view);
  function values(id,type) {
    const a = doc.accessors[id];
    assert.equal(a.type,type);
    const ArrayType = {5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array}[a.componentType];
    const span = view(a.bufferView);
    assert.equal(span.length, a.count * {VEC3:3,VEC2:2,SCALAR:1,VEC4:4,MAT4:16}[a.type] * ArrayType.BYTES_PER_ELEMENT);
    return new ArrayType(span.buffer, span.byteOffset, span.length / ArrayType.BYTES_PER_ELEMENT);
  }
  let portraitCount = 0, triangles = 0, vertices = 0, hasDye = false;
  const moving = new Set();
  // The independent companion expression shares Violet's portrait mesh.
  const parts = violet ? doc.nodes.slice(0,2) : doc.nodes;
  assert.deepEqual(parts.map(n => n.mesh), doc.meshes.map((_,i) => i));
  for (const node of parts) {
    const mesh = doc.meshes[node.mesh];
    assert(mesh.primitives.length > 0);
    for (const p of mesh.primitives) {
      const m = doc.materials[p.material];
      const pos = values(p.attributes.POSITION, 'VEC3');
      const uv = values(p.attributes.TEXCOORD_0, 'VEC2');
      const dye = values(p.attributes.COLOR_0, 'VEC3');
      const normal = values(p.attributes.NORMAL, 'VEC3');
      const indices = values(p.indices, 'SCALAR');
      if (violet) {
        const bones = values(p.attributes.JOINTS_0, 'VEC4');
        const weights = values(p.attributes.WEIGHTS_0, 'VEC4');
        assert.equal(doc.accessors[p.attributes.WEIGHTS_0].normalized, true);
        assert.equal(weights.length, pos.length/3*4);
        assert(bones.length === weights.length && bones.every(i => i < doc.skins[0].joints.length));
        for (let i=0; i<weights.length; i+=4) {
          assert.equal(weights[i]+weights[i+1]+weights[i+2]+weights[i+3], 255);
        }
        if (node.name === 'portrait') {
          assert.equal(m.name,'portrait');
          assert.equal(p.targets.length, mesh.weights.length);
          for (const [i,target] of p.targets.entries()) {
            const delta = values(target.POSITION, 'VEC3');
            assert(delta.length === pos.length && delta.every(Number.isFinite));
            if (delta.some(d => d !== 0)) moving.add(i);
          }
        }
      }
      assert(indices.length > 0 && indices.length % 3 === 0 && indices.every(i => i < pos.length / 3));
      assert(uv.length * 3 === pos.length * 2 && uv.every(Number.isFinite));
      assert(pos.every(Number.isFinite) && normal.length === pos.length && dye.length === pos.length);
      assert(dye.every(c => c >= 0 && c <= 1));
      hasDye ||= dye.some(c => c < .8);
      vertices += pos.length / 3; triangles += indices.length / 3;
      const tex = m.pbrMetallicRoughness.baseColorTexture;
      if (tex) assert(doc.images[doc.textures[tex.index].source]);
      const portrait = m.name === 'portrait';
      if (portrait && !violet) {
        portraitCount++;
        assert(tex && node.name === 'head');
      }
      let center = false;
      for (let i = 0; i < pos.length / 3; i++) {
        const k = 3 * i;
        assert(Math.abs(Math.hypot(normal[k],normal[k+1],normal[k+2]) - 1) < 1e-5);
        if (!portrait || !legacy) continue;
        const du = uv[2*i] - .5, dv = uv[2*i+1] - .5;
        if (Math.abs(du) + Math.abs(dv) < 1e-5 && pos[k+2] > .3) center = true;
        assert(pos[k+1] * dv < 1e-6, 'Portrait upside down');
        if (pos[k+2] > 0) assert(pos[k] * du > -1e-6, 'Portrait mirrored');
      }
      if (portrait && legacy) assert(center, 'Actor must face +Z');
    }
  }
  assert(hasDye);
  assert.equal(vertices, info.vertexCount);
  assert.equal(triangles, info.triangleCount);
  const painted = legacy || (web && !['web_mother','web_phantom'].includes(name));
  assert.equal(portraitCount, painted ? 1 : 0);
  if (legacy || web) {
    if (legacy) assert.deepEqual(nodeNames, joints);
    assert(doc.nodes[2].translation[0] < 0 && doc.nodes[3].translation[0] > 0);
    assert(Math.abs(info.bounds.min[1]) < .00001 && info.bounds.max[1] > 1.3 && info.bounds.max[1] < 2);
    const cloth = doc.materials.filter(m => m.extras?.shading === 'cloth');
    assert(cloth.length);
    for (const m of cloth) {
      const sheen = m.extensions?.KHR_materials_sheen;
      if (sheen) assert(Math.max(...sheen.sheenColorFactor) <= .12, 'Cloth sheen washes out the dye');
    }
    assert(doc.materials.some(m => m.extensions?.KHR_materials_sheen));
  } else if (violet) {
    assert.equal(info.textures, 1);
    assert.equal(moving.size, 6, 'Empty Violet expression');
    assert(doc.materials.some(m => m.extras?.shading === 'cloth'));
  } else if (arenas.includes(name)) {
    assert.deepEqual(nodeNames, [name]);
    assert.equal(info.textures, 6);
    assert(triangles > 500*12);
    for (const m of doc.materials) {
      const pbr = m.pbrMetallicRoughness;
      const base = pbr.baseColorTexture.index;
      assert(base === 0 || base === 3);
      assert.equal(m.normalTexture.index, base+1);
      assert.equal(pbr.metallicRoughnessTexture.index, base+2);
    }
  } else {
    assert.equal(doc.nodes.length, 1);
    assert(triangles > 100000 && doc.materials.length > 4 && info.textures === 1);
  }
  return nodeNames;
}

test('clean project art builds byte-identical, self-contained native models', async t => {
  // An isolated sibling of node_modules can resolve installed packages but
  // contains no runtime, cached models, old manifest, or external art.
  const fixture = await mkdtemp(join(project, '.native-asset-test-'));
  t.after(() => rm(fixture, {recursive:true,force:true,maxRetries:4}));
  for (const folder of ['src','web']) {
    await cp(join(project,folder), join(fixture,folder), {recursive:true});
  }
  await cp(join(project,'assets/yun-study/smooth.glb'), join(fixture,'assets/yun-study/smooth.glb'));
  for (const name of ['native-cast','native-glb','native-assets','native-nap','native-arena',
    'native-violet','native-violet-fibre','study-doll','features','skin','face-surface','tripo-glb',
    'inspect-doll','comb','topstitch','garden','terrace','garden-flora','garden-surfaces']) {
    await cp(join(project,'tools',name+'.mjs'), join(fixture,'tools',name+'.mjs'));
  }
  for (const name of ['sun-court','moon-house','bell-street','stair-view','arena']) {
    await cp(join(project,'echo',name+'.ts'), join(fixture,'echo',name+'.ts'));
  }
  // Mirror only the math export of tools/echo.mjs in this temporary fixture.
  // No generated SDK, staging assets or installed game package are needed.
  const engine = resolve(process.env.ECHO_ENGINE_ROOT || 'D:/AI/echo-engine');
  await mkdir(join(fixture,'.echo'));
  await writeFile(join(fixture,'.echo/sdk.ts'), 'export * as math from ' +
    JSON.stringify(join(engine,'src/engine/math.ts').replaceAll('\\','/')) + ';\n');
  const {buildNativeAssets} = await import(pathToFileURL(join(fixture,'tools/native-assets.mjs')).href);
  const a = join(fixture,'one'), b = join(fixture,'two');
  const current = join(fixture,'current');
  const active = await buildNativeAssets(fixture,current);
  assert.deepEqual(await readdir(join(current,'dolls')), ['violet.glb']);
  assert.deepEqual(active.dolls, {violet:'dolls/violet.glb'});
  assert.deepEqual(active.models, [active.dolls.violet, ...Object.values(active.arena), ...Object.values(active.garden)]);
  assert.deepEqual(Object.keys(active.files), active.models);
  const manifest = await buildNativeAssets(fixture,a,{includeArchive:true});
  for (const file of active.models) assert.deepEqual(active.files[file],manifest.files[file]);
  const manifestFile = await readFile(join(a,'manifest.json'));
  assert.deepEqual(manifest, JSON.parse(manifestFile));
  const dolls = [...names,...wardrobe,'violet'];
  assert.deepEqual(manifest.dolls, Object.fromEntries(dolls.map(n => [n,'dolls/'+n+'.glb'])));
  assert.deepEqual(manifest.arena, Object.fromEntries(arenas.map(n => [n,'arena/'+n+'.glb'])));
  assert.deepEqual(Object.keys(manifest.arenaIds), arenas);
  for (const ids of Object.values(manifest.arenaIds)) {
    assert(ids.length > 500 && new Set(ids).size === ids.length);
    assert(ids.every(id => Number.isInteger(id) && ((id>=26500 && id<29500) || (id>=30005 && id<36800))));
  }
  assert.deepEqual(manifest.garden, {garden:'garden/garden.glb',terrace:'garden/terrace.glb'});
  assert.deepEqual(manifest.models, [...Object.values(manifest.dolls), ...Object.values(manifest.arena), ...Object.values(manifest.garden)]);
  assert.deepEqual(Object.keys(manifest.files), manifest.models);
  assert.equal(new Set(manifest.models.map(path => manifest.files[path].sha256)).size, manifest.models.length);
  execFileSync(process.execPath, ['tools/native-assets.mjs', b, '--archive'], {cwd:fixture, windowsHide:true, timeout:300000,
    env:{...process.env,ECHO_ENGINE_ROOT:engine}});
  assert.equal(sha(await readFile(join(b,'manifest.json'))), sha(manifestFile));
  for (const path of manifest.models) {
    const file = join(a,path), stats = manifest.files[path];
    assert.equal(sha(await readFile(join(b,path))), stats.sha256, path);
    const nodes = await verify(await readFile(file), stats, path);
    if (process.env.ECHO_ENGINE_BIN) {
      const inspection = spawnSync(resolve(process.env.ECHO_ENGINE_BIN), ['asset-inspect','--in',file],
        {cwd:fixture, windowsHide:true, timeout:30000, encoding:'utf8'});
      if (inspection.error) throw inspection.error;
      // The offline inspector shares asset-process's lossless repacker. It
      // rejects morph weights even though the runtime accepts them. Only this
      // specific diagnostic is expected, after validating all six shapes.
      if (path === manifest.dolls.violet && inspection.status !== 0 && !inspection.signal) {
        const {error} = JSON.parse(inspection.stderr);
        assert.equal(error.code, 'UNSUPPORTED_GLTF_FEATURE');
        assert.equal(error.message, 'morph target weights cannot be losslessly repacked by asset-process');
        t.diagnostic('Violet uses morph weights unsupported by asset-inspect. Checked skin and expressions directly.');
        continue;
      }
      assert.equal(inspection.status, 0, path + ' ' + inspection.stderr);
      const result = JSON.parse(inspection.stdout);
      assert.equal(result.sha256, stats.sha256);
      assert.deepEqual(result.stats.nodes, nodes);
      assert.equal(result.stats.vertexColors, true);
      assert.equal(result.stats.vertices, stats.vertexCount);
      assert.equal(result.stats.triangles, stats.triangleCount);
      assert.equal(result.stats.materials, stats.materials);
      assert.equal(result.stats.textures, stats.textures);
    }
  }
});

test('GLB writer rejects invalid art', () => {
  const batch = { vertices:[0,0,0, 0,0,1, 0,0, 1,1,1], indices:[0,1,2], finish:{
    metallic:0, roughness:.5, emissive:[0,0,0], sheen:[0,0,0], sheenRoughness:1, fuzz:0,
  } };
  const model = { name:'invalid', textures:[], parts:[{joint:'head',pivot:[0,0,0],batches:[batch]}] };
  assert.throws(() => packGlb(model), /Invalid triangle/);
  batch.finish.texture = 0;
  assert.throws(() => packGlb(model), /Missing texture/);
  batch.finish.texture = undefined;
  batch.finish.cutoff = .37;
  assert.throws(() => packGlb(model), /Invalid cloth mask/);
  delete batch.finish.cutoff;
  batch.finish.roughness = NaN;
  assert.throws(() => packGlb(model), /Invalid material/);
});
