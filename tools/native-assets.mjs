// node tools/native-assets.mjs [outputDir] [--archive]
// Build from the game's local Three.js art, never from a previous staging directory.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { build } from 'esbuild';
import { nativeNap } from './native-nap.mjs';
import { packGlb } from './native-glb.mjs';
import { nativeViolet } from './native-violet.mjs';
import { nativeArenas } from './native-arena.mjs';

const sourceFile = fileURLToPath(import.meta.url);
const cast = ['feihu', 'swat', 'officer', 'beard', 'mother', 'ghoul', 'phantom',
  'kestrel', 'rook', 'sable', 'kestrel_b', 'rook_b', 'sable_b'];
const wardrobe = ['web_rook', 'web_sable', 'web_kestrel_b', 'web_mother', 'web_ghoul', 'web_phantom'];
const recruits = ['web_breakwater', 'web_tundra', 'web_apricot', 'web_camellia', 'web_comet'];

function chromiumCandidates() {
  if (process.env.NATIVE_CHROMIUM) return [resolve(process.env.NATIVE_CHROMIUM)];
  const dirs = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  const found = [
    ...dirs.flatMap(d => [join(d, 'Microsoft/Edge/Application/msedge.exe'), join(d, 'Google/Chrome/Application/chrome.exe')]),
    '/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(f => existsSync(f));
  if (!found.length) throw new Error('Set NATIVE_CHROMIUM to an installed Edge or Chromium executable for offline Canvas');
  return found;
}

export async function captureNativeCast(project, names) {
  const run = promisify(execFile);
  const bundle = await build({
    absWorkingDir: project, entryPoints: ['tools/native-cast.mjs'], platform: 'browser',
    bundle: true, write: false, format: 'iife', globalName: 'Art', minify: true, legalComments: 'none',
  });
  const tmp = await mkdtemp(join(tmpdir(), 'plush-canvas-'));
  try {
    // Recreate the factory's module-level texture cache for each doll. Seed before
    // Three.js allocates its first UUID. Browser network requests are disallowed.
    const script = `try {
      const result = ${JSON.stringify(names)}.map(name => {
        let seed = 1;
        Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
        ${bundle.outputFiles[0].text}
        return Art.capture(name);
      });
      document.body.textContent = JSON.stringify(result);
    } catch (e) { document.body.textContent = 'Failure: ' + e.stack; }`;
    await writeFile(join(tmp, 'capture.js'), script);
    const html = join(tmp, 'capture.html');
    await writeFile(html, `<!doctype html><meta charset="utf-8">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'">
      <body><script src="capture.js"></script></body>`);
    let body = '';
    // Some Edge builds exit successfully with an empty --dump-dom result.
    // Only retry a missing document. Never hide an error from the art script.
    for (const [index,exe] of chromiumCandidates().entries()) {
      const { stdout } = await run(exe, [
        '--headless', '--no-first-run', '--disable-gpu', '--disable-background-networking',
        '--disable-extensions', '--disable-sync', '--no-default-browser-check',
        '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + join(tmp, 'profile-'+index),
        '--dump-dom', pathToFileURL(html).href,
      ], { windowsHide: true, timeout: 90_000, maxBuffer: 128 * 1024 * 1024 });
      const start = stdout.indexOf('<body>'), end = stdout.lastIndexOf('</body>');
      if (start >= 0 && end > start) body = stdout.slice(start + 6, end).trim();
      if (body) break;
      console.warn('Offline Canvas received no document from',exe);
    }
    if (!body) throw new Error('Offline browser returned no Canvas document. Set NATIVE_CHROMIUM to a compatible browser.');
    if (!body.startsWith('[')) throw new Error('Offline character capture failed: ' + body.slice(0, 600));
    const models = JSON.parse(body);
    assert.deepEqual(models.map(actor => actor.name), names);
    return models;
  } finally {
    await rm(tmp, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 });
  }
}

const linear = Array.from({ length: 256 }, (_, byte) => {
  const c = byte / 255;
  return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
});

// The scenery factory emits indexed triangles over contiguous surface ranges.
// Gather vertices by material in one rigid node, reducing the draw count while
// keeping the original metre coordinates, normals, atlas gutters and dye.
function backdrop(name, scene, atlas) {
  const groups = new Map();
  for (const { vertices, indices, surface, pivot } of scene.parts) {
    assert(pivot.every(x => x === 0) && surface.length % 6 === 0);
    const slots = [];
    for (let i = 0; i < surface.length; i += 6) {
      const [start, count, metallic, roughness, fuzz, light] = surface.slice(i, i+6);
      assert.equal(start, slots.length);
      const key = [metallic, roughness, fuzz, light].join(',');
      if (!groups.has(key)) groups.set(key, {
        finish: { texture: 0, metallic, roughness, fuzz, sheen: [fuzz,fuzz,fuzz],
          sheenRoughness: .7, emissive: [light,light,light], doubleSided: true },
        vertices: [], indices: [],
      });
      const batch = groups.get(key);
      for (let j = start; j < start + count; j++) {
        const k = j * 11;
        slots.push({ batch, local: batch.vertices.length / 11 });
        batch.vertices.push(...vertices.slice(k,k+8), ...vertices.slice(k+8,k+11).map(c => linear[c]));
      }
    }
    assert.equal(slots.length * 11, vertices.length);
    for (let i = 0; i < indices.length; i += 3) {
      const a = slots[indices[i]], b = slots[indices[i+1]], c = slots[indices[i+2]];
      assert(a.batch === b.batch && b.batch === c.batch, 'Mixed surface triangle');
      a.batch.indices.push(a.local,b.local,c.local);
    }
  }
  return { name, textures: [{ png: atlas, wrapS: 33071, wrapT: 33071 }],
    parts: [{ joint: name, pivot: [0,0,0], batches: [...groups.values()] }] };
}

export async function buildNativeAssets(project, outputDir = join(project, '.echo/native/assets'), {includeArchive=false}={}) {
  const root = resolve(project);
  const target = resolve(outputDir);
  const manifest = { version: 1, coordinates: 'm-y-up', models: [], dolls: {}, garden: {},
    arena: {}, arenaIds: {}, files: {} };
  async function emit(group, model) {
    const path = group + '/' + model.name + '.glb';
    const { bytes, stats } = packGlb(model);
    await mkdir(join(target, group), { recursive: true });
    await writeFile(join(target, path), bytes);
    manifest.models.push(path);
    manifest[group][model.name] = path;
    manifest.files[path] = { ...stats, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
  }
  // The historical Canvas models only belong to offline asset regression tests.
  if (includeArchive) {
    for (const names of [cast, wardrobe, recruits]) {
      for (const model of await captureNativeCast(root, names)) {
        await nativeNap(model);
        await emit('dolls', model);
      }
    }
  }
  await emit('dolls',await nativeViolet());
  // The full game includes the calibrated cast. The isolated archival
  // exporter test intentionally has only the legacy art, no portrait inputs.
  const castDir=join(root,'assets/portrait-cast');
  if(existsSync(castDir)){
    const {equipmentModels}=await import('./native-equipment.mjs');
    const {combatPortrait}=await import('./sleeve-cuts.mjs');
    const {softPortrait}=await import('./soft-cast.mjs');
    manifest.gear={};
    for(const model of await equipmentModels())await emit('gear',model);
    const catalog=JSON.parse(await readFile(join(castDir,'manifest.json'),'utf8'));
    await mkdir(join(target,'cast'),{recursive:true});
    assert.equal(Object.keys(catalog).length,12);
    for(const [id,item] of Object.entries(catalog)){
      assert.match(id,/^[a-z_]+$/);
      const source=await readFile(join(castDir,id+'.glb'));
      // Check the source, remove the drawn gloves, then bind one soft skin.
      const {bytes,stats}=await softPortrait(id,combatPortrait(id,source,item).bytes);
      const name='cast/'+id+'.glb';
      await writeFile(join(target,name),bytes);
      manifest.models.push(name);
      manifest.files[name]={...stats,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
    }
  }
  for await (const model of nativeArenas(root)) {
    if(model.name==='village')manifest.villageWidth=54;
    manifest.arenaIds[model.name] = model.ids;
    await emit('arena', model);
  }
  const load = name => import(pathToFileURL(join(root, 'tools', name + '.mjs')).href);
  const { garden } = await load('garden');
  const { terrace } = await load('terrace');
  const { atlas } = await load('garden-surfaces');
  const sheet = await atlas();
  await emit('garden', backdrop('garden', garden(true,true), sheet));
  await emit('garden', backdrop('terrace', terrace(), sheet));
  await writeFile(join(target, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

if (process.argv[1] && resolve(process.argv[1]) === sourceFile) {
  const root = dirname(dirname(sourceFile));
  const manifest = await buildNativeAssets(root, process.argv[2], {includeArchive:process.argv[3] === '--archive'});
  console.log('Built', manifest.models.length, 'native GLB models from project artwork.');
}
