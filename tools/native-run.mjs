/** Echo native development. Keep the game and the resource directory relocatable. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const readJson = file => JSON.parse(readFileSync(file, 'utf8'));
const writeJson = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
const view = ['--size', '1280x720', '--dpi', '1'];
const live = [{ moveX: 0, moveZ: 0, ticks: 15 }];
const digest = buffer => createHash('sha256').update(buffer).digest('hex');
const standalone = 'PlushStrike-Win64';
// A busy machine can need longer for a rendered replay. The default stays strict.
const captured = { stdio: ['ignore', 'pipe', 'pipe'], timeout: Number(process.env.ECHO_RUN_TIMEOUT)||90000, maxBuffer: 8 * 1024 * 1024 };

function run(exe, args, cwd, options = {}) {
  const task = spawnSync(exe, args, { cwd, stdio: 'inherit', encoding: 'utf8', ...options });
  if (task.error) throw task.error;
  if (task.status !== 0) throw new Error(basename(exe) + ' failed (' + (task.signal ?? task.status) + ') ' +
    (task.stderr || task.stdout || '').slice(-2400));
  return task.stdout;
}

function checkedArgs(args) {
  for (const name of ['--game', '--assets']) {
    if (args.includes(name)) throw new Error('This command manages ' + name + ' automatically.');
  }
  return [...(args.includes('--seed') ? [] : ['--seed', '7']),
    ...(args.includes('--size') ? [] : view.slice(0, 2)), ...(args.includes('--dpi') ? [] : view.slice(2)), ...args];
}

export async function nativeCommand({ project, engine, work, config, command, extra = [] }) {
  const root = join(work, 'native');
  const assets = join(root, 'assets');
  const game = join(root, 'game.js');
  const bin = resolve(process.env.ECHO_ENGINE_BIN || join(engine ?? root, 'core/target/release/engine-core.exe'));
  const ts = (script, ...args) => run(process.execPath, ['--import', 'tsx', script, ...args], engine);
  const bundle = (entry = 'native', out = game) =>
    ts('tools/bundle-game.ts', '--entry', join(project, 'echo', entry + '.ts'), '--game', 'plush-biohazard', '--out', out);
  mkdirSync(root, { recursive: true });

  if (!['assets', 'bundle'].includes(command) && !statSync(bin, { throwIfNoEntry: false })?.isFile()) {
    throw new Error('Missing engine-core at ' + bin + '. Build npm run core:native in ' + engine + ' or set ECHO_ENGINE_BIN.');
  }
  if (!['bundle', 'shot'].includes(command)) {
    const { buildNativeAssets } = await import('./native-assets.mjs');
    const stage = mkdtempSync(join(root, '.stage-'));
    const built = join(stage, 'assets');
    try {
      const manifest = await buildNativeAssets(project, built);
      assert.deepEqual(readJson(join(built, 'manifest.json')), manifest, 'Native manifest mismatch');
      verifyAssets(built, manifest);
      const previous = join(stage, 'previous');
      if (existsSync(assets)) renameSync(assets, previous);
      try { renameSync(built, assets); }
      catch (e) {
        if (existsSync(previous)) renameSync(previous, assets);
        throw e;
      }
      console.log('Native assets:', manifest.models.length, 'models in', assets);
      rmSync(stage, { recursive: true, force: true });
    } catch (e) {
      if (!existsSync(join(stage, 'previous'))) rmSync(stage, { recursive: true, force: true });
      throw e;
    }
    if (command === 'assets') return;
  }
  if (!existsSync(join(assets, 'manifest.json'))) throw new Error('Run npm run echo:assets before using the quick preview.');
  const validate = ['check', 'verify', 'package'].includes(command);
  const evidence = join(root, 'evidence');
  if (validate) {
    if (extra.length && !(['verify','package'].includes(command) && extra.length===1 && extra[0]==='--offscreen')) {
      throw new Error('Use echo:shot or echo:dev for custom arguments.');
    }
    mkdirSync(evidence, { recursive: true });
    run(process.execPath, ['node_modules/typescript/bin/tsc', '-p', config], engine);
    ts(join(project, 'echo/test.ts'));
    ts(join(project, 'echo/test-room.ts'));
    ts(join(project, 'echo/test-village-state.ts'));
    ts(join(project, 'echo/test-stair-view.ts'));
    ts(join(project, 'echo/test-contact.ts'));
    ts(join(project, 'echo/test-hand-pose.ts'));
    ts(join(project, 'echo/test-arsenal.ts'));
    ts(join(project, 'echo/test-cast-rig.ts'));
    ts(join(project, 'echo/test-harbor.ts'));
    ts(join(project, 'tools/test-match-audio.mjs'));
    ts(join(project, 'tools/test-display.mjs'));
    ts(join(project, 'tools/test-standings.mjs'));
    ts(join(project, 'tools/test-attention.mjs'));
    ts(join(project, 'tools/test-finish-view.mjs'));
    ts(join(project, 'tools/test-pursuit.mjs'));
    ts(join(project, 'echo/test-classic.ts'));
    ts(join(project, 'echo/native-test.ts'));
    ts(join(project, 'tools/native-run-replay.mjs'), evidence, ...(command === 'check' ? [] : ['--long']));
    bundle('game', join(root, 'lab.js'));
    if(command!=='check')bundle('native-village',join(root,'village.js'));
  }
  bundle();
  const paths = ['--game', game, '--assets', assets];
  switch (command) {
    case 'bundle': return;
    case 'shot': {
      const script = join(root, 'preview.json');
      writeJson(script, live);
      const args = [...(extra.includes('--inputs') ? [] : ['--inputs', script]),
        ...(extra.includes('--out') ? [] : ['--out', join(root, 'preview.png')]), ...extra];
      return run(bin, ['run', ...paths, ...checkedArgs(args)], project);
    }
    case 'dev':
    case 'native':
      return run(bin, ['play', ...paths, '--no-splash', '1', ...checkedArgs(extra)], project);
    case 'check':
    case 'verify':
    case 'package':
      return validateBuild({ command, project, root, bin, game, assets, evidence,
        offscreen:extra.includes('--offscreen') });
    default:
      throw new Error('Unknown native command ' + command);
  }
}

function verifyAssets(folder, manifest) {
  assert.equal(manifest.version, 1);
  assert.equal(manifest.coordinates, 'm-y-up');
  assert.deepEqual(manifest.dolls, {violet:'dolls/violet.glb'}, 'Retired cast in active manifest');
  assert.deepEqual(manifest.models.filter(file => file.startsWith('dolls/')), [manifest.dolls.violet]);
  const cast = manifest.models.filter(file => file.startsWith('cast/'));
  const arsenal = manifest.models.filter(f => f.startsWith('gear/'));
  assert.equal(arsenal.length,19,'Eighteen hard-surface models and glove pair required');
  for(const f of arsenal)assert.deepEqual(manifest.files[f].nodes.length,f.endsWith('mitts.glb')?4:2,f);
  assert.equal(cast.length,12,'Missing supplied portrait models');
  // One soft body each. The infected also carry two rigid claws for first person.
  for(const file of cast)assert.equal(manifest.files[file].nodes[0].name,'doll',file);
  assert.deepEqual(Object.keys(manifest.files), manifest.models);
  assert.ok(Array.isArray(manifest.models) && manifest.models.length, 'No native models were exported');
  assert.equal(new Set(manifest.models).size, manifest.models.length, 'Duplicate model');
  for (const file of manifest.models) {
    assert.match(file, /^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.glb$/i);
    const body = readFileSync(join(folder, file));
    assert.equal(body.toString('ascii', 0, 4), 'glTF', file);
    assert.equal(body.readUInt32LE(4), 2, file);
    assert.equal(body.readUInt32LE(8), body.length, file);
    assert.equal(manifest.files[file].bytes, body.length, file);
    assert.equal(manifest.files[file].sha256, digest(body), file);
  }
}

function pack(folder, { bin, game, assets, evidence }) {
  mkdirSync(folder, { recursive: true });
  copyFileSync(bin, join(folder, 'engine-core.exe'));
  copyFileSync(game, join(folder, 'game.js'));
  copyFileSync(join(evidence,'..','village.js'),join(folder,'village.js'));
  copyFileSync(join(evidence, 'transition.json'), join(folder, 'demo.json'));
  // Copy only the declared resources. No editor files, old stages or source maps.
  const manifest = readJson(join(assets, 'manifest.json'));
  for (const file of ['manifest.json', ...manifest.models]) {
    cpSync(join(assets, file), join(folder, 'assets', file));
  }
  verifyAssets(join(folder, 'assets'), manifest);
  const options = ' --game game.js --assets assets --seed 7 --size 1280x720 --dpi 1';
  for (const [file, args] of [['Play', 'play --no-splash 1' + options], ['PlayVillage','play --no-splash 1'+options.replace('game.js','village.js')], ['Replay', 'run' + options + ' --inputs demo.json --replay 1 --out demo.png']]) {
    writeFileSync(join(folder, file + '.cmd'), [
      '@echo off', 'setlocal', 'pushd "%~dp0" || exit /b 1',
      'set "preview="',
      ...(file.startsWith('Play') ? ['if defined ECHO_PLUSH_SMOKE set "preview=--frames 30"'] : []),
      '".\\engine-core.exe" ' + args + ' %preview%', 'set "rc=%errorlevel%"', 'popd',
      'if not "%rc%"=="0" echo Echo process failed with status %rc%.', 'exit /b %rc%', '',
    ].join('\r\n'));
  }
  writeFileSync(join(folder, 'README.txt'), [
    '毛绒反击 · Echo 3.0 Win64 本地开发包', '',
    '保留整个目录，双击 Play.cmd 开始。单击画面后，使用 WASD 移动，鼠标转向，V 切镜头，准备期按 Y 切换生化外观，B 日轮古庭、N 月岭庄园、M 雾铃街、H 寂静村。按 Esc 或切出窗口释放鼠标，单击重新进入，鼠标已释放时按 Esc 退出。',
    'PlayVillage.cmd 直接进入寂静村。原来的 Play.cmd 仍从日轮古庭开始。',
    'Replay.cmd 离屏运行固定脚本并在当前包内写入 demo.png。需要可写目录。',
    '客户端采用原生 V8、Rapier 与 wgpu。运行不需要 Node.js、UE、浏览器或开发环境。', '',
  ].join('\n'));
}

export async function validateBuild(ctx) {
  const { command, project, root, evidence } = ctx;
  const expected = readJson(join(evidence, 'expected.json'));
  const isolated = command !== 'check';
  const scratch = mkdtempSync(join(tmpdir(), 'Plush Strike native-'));
  try {
    if (isolated) pack(scratch, ctx);
    const folder = isolated ? scratch : root;
    const exe = isolated ? join(folder, 'engine-core.exe') : ctx.bin;
    const env = isolated ? { SystemRoot: process.env.SystemRoot, TEMP: tmpdir(), TMP: tmpdir(),
      PATH: join(process.env.SystemRoot, 'System32') } : process.env;
    const results = {};
    // The legacy rules test uses its own bundle. Never ship it as a live arena.
    const lab = JSON.parse(run(ctx.bin, ['run', '--game', 'lab.js', '--assets', 'assets', '--seed', '7',
      ...view, '--inputs', join(project, 'tools/native-run-lab.json'), '--replay', '1'], root, captured));
    assert.ok(lab.ok && lab.tick === expected.lab.ticks && lab.doorOpen && lab.wave.phase === 'won');
    assert.equal(lab.hash, expected.lab.hash);
    assert.equal(lab.replayHash, lab.hash);
    console.log('Compatibility only: original lab', lab.tick, lab.hash);
    let play;
    for (const [id, reference] of Object.entries(expected)) {
      if (id === 'lab') continue;
      const input = id + '.json';
      if (isolated) copyFileSync(join(evidence, input), join(scratch, input));
      const png = join(scratch, id + '.png');
      const args = ['run', '--game', 'game.js', '--assets', 'assets', '--seed', String(reference.seed), ...view,
        '--inputs', isolated ? input : join(evidence, input), '--replay', '1', ...(isolated ? ['--out', id + '.png'] : [])];
      const result = JSON.parse(run(exe, args, folder, { ...captured, env }));
      assert.ok(result.ok && result.tick === reference.ticks, id + ': incomplete replay');
      assert.equal(result.hash, reference.hash, id + ': native simulation differs from Node');
      assert.equal(result.replayHash, reference.hash, id + ': snapshot replay mismatch');
      assert.equal(result.stage, reference.stage);
      assert.equal(result.phase, reference.phase);
      assert.equal(result.players, 12);
      if (id === 'match') {
        assert.equal(result.round, 9);
        assert.equal(result.blue + result.red, 9);
      }
      const frame = { ...reference, adapter: result.adapter, physics: result.physics, replayHash: result.replayHash,
        map: result.map, players: result.players, first: result.first,
        round: result.round, blue: result.blue, red: result.red };
      if (isolated) {
        const { default: sharp } = await import('sharp');
        const picture = sharp(png);
        const { width, height } = await picture.metadata();
        assert.deepEqual([width, height], [1280, 720]);
        const { channels } = await picture.stats();
        assert.ok(channels.slice(0, 3).some(channel => channel.stdev > 8), id + ': blank frame');
        frame.png = digest(readFileSync(png));
        copyFileSync(png, join(evidence, id + '.png'));
      }
      results[id] = frame;
      console.log('Native', id, result.tick, result.hash, result.adapter);
    }
    if (isolated) {
      assert.equal(new Set([results.courtyard.png,results.manor.png,results.street.png,results.village.png,results.harbor.png]).size,5,'Two arenas rendered identically');
      // Run the village entry with no stage input and compare the normal H replay.
      const opening=readJson(join(scratch,'village.json'));
      delete opening[0].silentVillage;
      writeJson(join(scratch,'opening.json'),opening);
      const village=JSON.parse(run(exe,['run','--game','village.js','--assets','assets','--seed','11',
        ...view,'--inputs','opening.json','--replay','1'],scratch,{...captured,env}));
      assert.ok(village.ok&&village.stage===3&&village.hash===results.village.hash&&village.replayHash===village.hash);
      // Execute the shipped standalone replay with only system executables on PATH.
      const demo = JSON.parse(run(process.env.ComSpec, ['/d', '/c', 'Replay.cmd'], scratch, { ...captured, env }));
      assert.equal(demo.hash, results.transition.hash);
      assert.equal(demo.replayHash, demo.hash);
      assert.ok(statSync(join(scratch, 'demo.png')).size > 1024);
    }
    if (isolated && !ctx.offscreen) {
      play = JSON.parse(run(process.env.ComSpec, ['/d', '/c', 'Play.cmd'], scratch, {
        ...captured, env: { ...env, ECHO_PLUSH_SMOKE: '1' },
      }));
      writeJson(join(evidence, 'play.json'), play);
      assert.ok(play.ok && play.command === 'play' && play.framesShown > 0 && play.tick > 0, 'Window did not render');
      assert.equal(play.stage, 4);
      assert.equal(play.players, 12);
      console.log('Standalone Replay.cmd and Play.cmd passed in', scratch, 'presented', play.framesShown, 'frames');
    }
    if (command === 'package') {
      const dest = join(root, standalone);
      const stage = mkdtempSync(join(root, '.publish-'));
      // Publish exactly the tested bytes, even if a concurrent build replaced the developer executable.
      for (const entry of ['engine-core.exe', 'game.js','village.js', 'assets', 'PlayVillage.cmd','Play.cmd', 'Replay.cmd', 'README.txt', 'demo.json']) {
        cpSync(join(scratch, entry), join(stage, entry), { recursive: true });
      }
      let backup;
      if (existsSync(dest)) {
        // Previous packages may contain player data. Keep them intact.
        backup = join(mkdtempSync(dest + '.previous-'), standalone);
        renameSync(dest, backup);
      }
      try { renameSync(stage, dest); }
      catch (error) {
        if (backup) renameSync(backup, dest);
        throw error;
      }
      console.log('Standalone development package:', dest);
    }
    writeJson(join(evidence, command + (ctx.offscreen ? '-offscreen' : '') + '.json'), {
      game: digest(readFileSync(join(folder, 'game.js'))), executable: digest(readFileSync(exe)), isolated,
      compatibility: expected.lab, framesShown: play?.framesShown, results,
    });
  } finally {
    rmSync(scratch, { recursive: true, force: true, maxRetries: 5 });
  }
}
