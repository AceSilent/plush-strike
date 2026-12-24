import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const bio=process.argv[2]==='manor'||process.argv[2]==='bio'||process.argv[2]?.startsWith('bio-');
const engine = resolve(process.env.ECHO_ENGINE_ROOT || 'D:/AI/echo-engine');
const work = join(project, '.echo');
const study = process.argv[2] === 'study';
const motionVideo = process.argv[2] === 'motion';
const motion = motionVideo || process.argv[2] === 'motion-stills';
const reel = motionVideo || process.argv[2] === 'reel';
const expression = motion || reel || process.argv[2] === 'expression';
const loft = expression || process.argv[2] === 'loft';
const day = loft || process.argv[2] === 'day';
const sun = day || process.argv[2] === 'sun';
const rim = sun && process.argv.includes('--rim');
const review = study || sun || process.argv[2] === 'portraits';
const entry = join(project, motionVideo ? 'echo/motion.ts' : motion ? 'echo/motion-study.ts' : reel ? 'echo/reel.ts' : expression ? 'echo/expression-study.ts' : loft ? 'echo/loft-study.ts' : day ? 'echo/day-study.ts' : rim ? 'echo/rim-study.ts' : sun ? 'echo/sun-study.ts' : study ? 'echo/model-study.ts' : review ? 'echo/review.ts' : 'echo/game.ts');
const host = join(engine, day||bio ? 'evidence/ue-runtime-lumen' : 'evidence/ue-runtime-studio','Saved/StagedBuilds/Windows');
const stage = join(work, bio ? 'Classic' : motion ? 'Motion' : expression ? 'Expression' : loft ? 'Loft' : day ? 'Day' : sun ? 'Sun' : study ? 'Study' : review ? 'Portraits' : 'Windows');
const data = join(stage, 'EchoRuntime/EchoData');
const tools = join(engine, 'tools/ue-runtime');
const command = process.argv[2];
const action = command?.replace(/^ue-/, '');
const extra = process.argv.slice(3);

function run(exe, args, cwd = engine, options = {}) {
  const result = spawnSync(exe, args, { cwd, stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(basename(exe) + ' exited with ' + result.status);
  return result.stdout;
}
function ts(script, ...args) {
  run(process.execPath, ['--import', 'tsx', script, ...args]);
}

if (command === 'assets') {
  const { nativeCommand } = await import('./native-run.mjs');
  await nativeCommand({ project, work, command });
  process.exit(0);
}
if (!existsSync(join(engine, 'games/plush-biohazard/game.ts'))) {
  throw new Error('Set ECHO_ENGINE_ROOT to the Echo checkout. Tried ' + engine);
}
mkdirSync(work, { recursive: true });
const sdk = relative(work, engine).replaceAll('\\', '/');
const source = sdk.startsWith('.') || sdk.includes(':') ? sdk : './' + sdk;
const link = name => JSON.stringify(source + '/' + name);
writeFileSync(join(work, 'sdk.ts'), [
  'export { game as lab } from ' + link('games/plush-biohazard/game.ts') + ';',
  'export type { PlushBioInput, PlushBioView, PlushBioWorld } from ' + link('games/plush-biohazard/game.ts') + ';',
  'export { PLUSH_BIO_RECORDS as labRecords } from ' + link('games/plush-biohazard/state/records.ts') + ';',
  'export { pushCue } from ' + link('games/plush-biohazard/state/world.ts') + ';',
  'export * as level from ' + link('games/plush-biohazard/state/level.ts') + ';',
  'export { bakeNavMesh, NavMeshQuery } from ' + link('src/engine/navmesh.ts') + ';',
  'export { cameraRotation, rotateAngles } from ' + link('src/engine/camera.ts') + ';',
  'export { initSim, RAPIER } from ' + link('src/engine/physics.ts') + ';',
  'export { defineGame } from ' + link('src/engine/game.ts') + ';',
  'export * as math from ' + link('src/engine/math.ts') + ';',
  'export * as rng from ' + link('src/engine/rng.ts') + ';',
  'export { BOX, SPHERE, CYLINDER, instantiateModel, type Scene, type Painter, type LoadedModel } from ' + link('src/engine/render/core-scene.ts') + ';',
  'export { SceneGraph, type Entity } from ' + link('src/engine/scene-graph.ts') + ';',
  'export { uiColor, type UiDrawList } from ' + link('src/engine/ui.ts') + ';',
  'export { orbitSpringArmTransform } from ' + link('src/engine/camera.ts') + ';',
  'export { buildLab, placePlatform } from ' + link('games/plush-biohazard/render/lab.ts') + ';',
  'export { PLUSH_BIO_FEATURES_OFF } from ' + link('games/plush-biohazard/render/features.ts') + ';',
  'export { readScript } from ' + link('src/engine/game.ts') + ';',
  'export { linear } from ' + link('src/engine/render/core-scene.ts') + ';',
  // Optional per-window calls of newer Echo hosts. Older checkouts lack them,
  // and the game falls back to the 1280 x 720 layout and no capture prompt.
  'import type { Scene as HostScene } from ' + link('src/engine/render/core-scene.ts') + ';',
  'export type WindowScene = HostScene & { uiViewport?(): readonly [number, number]; pointerLocked?(): boolean };',
  '',
].join('\n'));

const config = join(work, 'tsconfig.json');
writeFileSync(config, JSON.stringify({
  extends: join(engine, 'tsconfig.json'),
  compilerOptions: { types: [], resolveJsonModule: true },
  exclude: command === 'ue-check' ? ['../echo/native*.ts'] : [],
  include: ['../echo/**/*.ts', 'sdk.ts', join(engine, 'node_modules/vite/client.d.ts'), join(engine, 'node_modules/@types/node/index.d.ts')],
}));
if (command === 'sdk' || command === 'ue-check' && extra.includes('--config-only')) process.exit(0);
if (['dev', 'check', 'native', 'verify', 'package', 'bundle', 'shot'].includes(command)) {
  const { nativeCommand } = await import('./native-run.mjs');
  await nativeCommand({ project, engine, work, config, command, extra });
  process.exit(0);
}

// UE reference tools are only loaded on explicit request.
const { buildGear } = await import('./gear.mjs');
const { buildSounds } = await import('./sounds.mjs');

function exportDolls() {
  const scratch = mkdtempSync(join(tmpdir(), 'echo-plush-'));
  try {
    run(process.execPath, [join(tools, 'sim/export-dolls.mjs'), project, scratch, '--reserve']);
    checkPatterns(scratch,false);
    cpSync(scratch, join(data, 'Dolls'), { recursive: true });
    if (!review) writeFileSync(join(work, 'local-dolls'), 'Local character export\n');
  } finally {
    if (dirname(scratch) === resolve(tmpdir()) && basename(scratch).startsWith('echo-plush-')) {
      rmSync(scratch, { recursive: true, force: true });
    }
  }
}

// Match the procedural section limits in EchoDolls.cpp before replacing the local cast.
function checkPatterns(folder,custom=true) {
  const gardenSlot=custom && motion && !reel;
  const models = ['kestrel', 'kestrel_b', 'ghoul', ...(study||loft?['rook','rook_b','sable_b']:sun?['rook','sable_b']:[]),...(expression?['sable']:[])].map(name => {
    const dense=(gardenSlot && name==='kestrel_b') || (expression && name==='sable') || ((study||loft) && name==='rook_b') || (sun && name==='rook') || ((study||sun) && name==='sable_b');
    const file = join(folder, name + '.json');
    assert.ok(statSync(file).size <= (dense?40:8) * 1024 ** 2, name + ' exceeds UE import size');
    const { parts } = JSON.parse(readFileSync(file, 'utf8'));
    assert.deepEqual(parts.map(p => p.joint), ['body', 'head', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg']);
    for (const {joint, vertices, indices, pile, surface, shapes, skin} of parts) {
      const count = vertices.length / 11;
      const label = name + '/' + joint;
      assert.ok(Number.isInteger(count) && count >= 3 && count <= (dense?48000:10000), label + ' vertex budget');
      assert.ok(indices.length <= (dense?360000:200000) && indices.length > 0 && indices.length % 3 === 0, label + ' indices');
      assert.ok(indices.every(i=>Number.isInteger(i)&&i>=0&&i<count),label+' invalid index');
      assert.equal(pile.length, count * 5, label + ' missing fibres');
      if(custom && motion && ['sable','sable_b','rook_b'].includes(name)){
        assert.equal(skin.length,count*4,label+' missing weights');
        assert.ok(skin.every(x=>Number.isInteger(x)&&x>=0&&x<4096),label+' bone index');
        for(let i=0;i<skin.length;i+=4){
          assert.equal((skin[i]&255)+(skin[i+1]&255)+(skin[i+2]&255)+(skin[i+3]&255),255,label+' skin sum');
        }
      }
      if(custom && expression && name==='sable'){
        assert.equal(shapes.length,6);
        for(const shape of shapes){
          assert.equal(shape.length,count*3);
          assert.ok(shape.every(v=>Number.isFinite(v)&&Math.abs(v)<=.18));
        }
        assert.ok(pile.every((v,i)=>i%5!==2||v===0));
      }
      assert.equal(surface.length % 6, 0);
      let next = 0;
      for (let k=0; k<surface.length; k+=6) {
        assert.equal(surface[k], next, label + ' finish gap');
        assert.ok(Number.isInteger(surface[k+1]) && surface[k+1] > 0);
        assert.ok(surface.slice(k+2,k+6).every(v => Number.isFinite(v) && v>=0 && v<=1));
        next += surface[k+1];
      }
      assert.equal(next, count, label + ' unpainted vertices');
      for (let i = 0; i < count; i++) {
        const j = 11 * i;
        assert.ok(Math.hypot(vertices[j+3],vertices[j+4],vertices[j+5]) > .99, label + ' normal');
        assert.ok(Math.abs(pile[i*5]) <= 16 && Math.abs(pile[i*5+1]) <= 16, label + ' pile UV');
      }
    }
    return parts;
  });
  // The source costumes were checked at export, before using slot 10 for the control garden.
  if(gardenSlot)return;
  assert.deepEqual(models[0].map(p => p.pivot), models[1].map(p => p.pivot), 'Costumes need matching joint positions');
  assert.notDeepEqual(models[0][0].indices, models[1][0].indices, 'Both coats use the same pattern');
}

function prepare() {
  if (!existsSync(join(host, 'EchoRuntime.exe'))) {
    throw new Error('Build the private Echo UE runtime with npm run echo:studio'+(day||bio?' -- -Lumen':'')+'. Missing ' + host);
  }
  // Work on a private copy. Never copy saves, logs or the bundled sample simulation.
  cpSync(host, stage, {
    recursive: true, preserveTimestamps: true,
    filter(from, to) {
      if (basename(from) === 'Saved' || from === join(host, 'EchoRuntime/EchoData/desktop.cjs')) return false;
      if (from === join(host, 'EchoRuntime/EchoData/Dolls') && existsSync(join(work, 'local-dolls'))) return false;
      const src = statSync(from);
      const dst = statSync(to, { throwIfNoEntry: false });
      return src.isDirectory() || !dst || src.size !== dst.size || Math.abs(src.mtimeMs - dst.mtimeMs) > 2;
    },
  });
  const liveEntry=action==='manor'?'manor':action==='bio'?'bio':null;
  ts(join(tools, 'sim/build.ts'), '--plush-entry', liveEntry?join(project,'echo',liveEntry+'.ts'):entry, data);
  buildGear(data);
  buildSounds(data);
  const baked = statSync(join(work, 'local-dolls'), {throwIfNoEntry:false});
  const changed = !baked || statSync(join(tools,'sim/export-dolls.mjs')).mtimeMs > baked.mtimeMs ||
    ['atelier', 'portraits', 'bramble', 'kestrel', 'characters', 'fur', 'operators', 'textures']
    .some(name => statSync(join(project, 'src', name + '.js')).mtimeMs > baked.mtimeMs);
  if (review || action === 'assets' || changed || !['kestrel', 'rook', 'sable', 'kestrel_b', 'rook_b', 'sable_b', 'ghoul'].every(name => ['png','json'].every(ext =>
    existsSync(join(data, 'Dolls', name + '.' + ext))))) exportDolls();
}

function check() {
  run(process.execPath, ['node_modules/typescript/bin/tsc', '-p', config]);
  ts(join(project, 'echo/test.ts'));
  ts(join(project, 'echo/test-room.ts'));
  ts(join(project, 'echo/test-classic.ts'));
  prepare();
  const id = 'plush-biohazard';
  const catalog = JSON.parse(readFileSync(join(data, 'projects.json'), 'utf8'));
  const reference = catalog.projects.find(p => p.id === id).recording.hashes;
  const requests = reference.map((_, tick) => JSON.stringify(tick ? { tick, replay: true } : { hello: 1, project: id }));
  const invoke = requests => run(join(data, 'node.exe'), [join(data, 'desktop.cjs')], stage, {
    stdio: ['pipe', 'pipe', 'inherit'], input: requests.join('\n') + '\n',
    encoding: 'utf8', timeout: 60000, maxBuffer: 64 * 1024 * 1024,
  });
  const lines = invoke(requests).trimEnd().split('\n');
  if (lines.length !== reference.length) throw new Error('Incomplete replay');
  for (const [tick, line] of lines.entries()) {
    const frame = JSON.parse(line);
    if (frame.tick !== tick || frame.hash !== reference[tick]) {
      throw new Error('Replay diverged at ' + tick + ': ' + (frame.error ?? frame.hash) + ' vs ' + reference[tick]);
    }
  }
  // A project checkpoint must reconstruct its live input flags across
  // processes, including intermediate frames of a reload and camera toggle.
  const packet = (tick, action={}) => JSON.stringify({tick,input:{live:true,desert:true,moveX:0,moveZ:0,...action}});
  const warm = Array.from({length:48},(_,i)=>packet(i+1,
    i===0 ? {slot2:true} : i===22 ? {fire:true} : i===28 ? {reload:true} : i===33 ? {camera:true} : {}));
  const tail = Array.from({length:60},(_,i)=>packet(i+49, i===40 ? {last:true} : {lookX:1.25}));
  const parse = rows => invoke(rows).trimEnd().split('\n').map(line=>JSON.parse(line));
  assert.ok(parse([requests[0],...warm]).every(frame => !('portraitFocus' in frame)));
  const first = parse([requests[0],...warm,'{"save":true}',...tail]);
  const save = first[warm.length+1].save;
  assert.ok(save && save.tick===48);
  const again = parse([requests[0],JSON.stringify({load:save}),...tail]);
  assert.equal(again[1].restored,true);
  assert.deepEqual(again[1].cues,[]);
  assert.equal(again[1].hud.kit.slot,2);
  assert.equal(again[1].hud.kit.desert,true);
  assert.deepEqual(again[1].gear,first[warm.length].gear);
  assert.deepEqual(again.slice(2),first.slice(warm.length+2));
  console.log('Desktop mid-reload restore matched all 60 subsequent frames.');
  console.log('Echo project replay matched ' + lines.length + ' states. Final hash ' + reference.at(-1));
}

switch (action) {
  case 'online':
  case 'online-build':
  case 'web-test':
  case 'release':
  case 'online-test': {
    const output=join(work,'Online');
    await (await import('./online.mjs')).buildOnline(project,output);
    if(action==='online')run(process.execPath,['rooms.cjs',...extra],output);
    if(action==='online-test')run(process.execPath,[join(project,'tools/test-online.mjs')],output);
    if(action==='web-test')run(process.execPath,[join(project,'tools/test-web.mjs'),...extra],project);
    if(action==='release'){
      const zip=await (await import('./release-online.mjs')).releaseOnline(project,output);
      run(process.execPath,[join(project,'tools/test-domain.mjs'),zip,...extra],project);
    }
    break;
  }
  case 'bio':
  case 'manor':
    prepare();
    run(join(stage,'EchoRuntime.exe'),['-EchoProject=plush-biohazard','-EchoNatural','-d3d12','-sm6',...extra],stage);
    break;
  case 'bio-test':
    prepare();
    await (await import('./test-bio-save.mjs')).testBioSave(data);
    break;
  case 'bio-film':
  case 'bio-capture':
    prepare();
    await (await import('./capture-bio.mjs')).capture(stage,data,work,action==='bio-film',extra);
    break;
  case 'studio':
    run('pwsh', ['-NoProfile','-File',join(tools,'build.ps1'),'-Studio','-PlushRoot',project,...extra]);
    break;
  case 'motion':
  case 'motion-stills':
  case 'reel':
  case 'expression':
  case 'loft':
  case 'day':
  case 'sun':
  case 'study':
  case 'portraits': {
    prepare();
    if (sun) {
      const {exportSmooth}=await import('./study-doll.mjs');
      const {exportGarden}=await import('./garden.mjs');
      const dolls=join(data,'Dolls');
      await exportSmooth(dolls,day,loft,expression,motion);
      if(motion){
        const {exportTerrace}=await import('./terrace.mjs');
        if(!reel)await exportGarden(dolls,true,true,'kestrel_b');
        await exportTerrace(dolls);
      }else await exportGarden(dolls,day,loft);
      checkPatterns(dolls);
    }
    if (study) {
      const {exportStudy}=await import('./study-doll.mjs');
      const dolls=join(data,'Dolls');
      await exportStudy(dolls);
      checkPatterns(dolls);
    }
    const started = Date.now();
    const output = join(stage, 'EchoRuntime/Saved/Echo/plush-biohazard');
    run(join(stage, 'EchoRuntime/Binaries/Win64/EchoRuntime.exe'), [
      '-EchoTest','-EchoProject=plush-biohazard','-RenderOffscreen','-windowed','-ResX=1920','-ResY=1080',
      '-unattended','-nop4','-nosound','-NoAnalytics',
      sun ? '-ExecCmds=ShowHUD,r.ScreenPercentage 145' : '-ExecCmds=ShowHUD',
      ...(study||sun?['-EchoArtReview']:[]),...(day?['-EchoNatural','-d3d12','-sm6']:[]),
      ...(reel?['-EchoReel']:[]),
      ...(motion?['-EchoMotion']:[]),
    ], stage, { timeout: motion?390000:180000 });
    if(day){
      const path=join(stage,'EchoRuntime/Saved/Logs/EchoRuntime.log');
      assert.ok(statSync(path).mtimeMs>=started);
      const log=readFileSync(path,'utf8');
      assert.match(log,/shaderplatform="PCD3D_SM6"/);
      assert.match(log,/Echo natural: GI=Lumen Reflections=Lumen Panels=0 VSM=1 DistanceFields=1 Diffuse=1 Reflections=1/);
      if(motion)assert.match(log,/Echo late day:/);
      assert.doesNotMatch(log,/Lumen is enabled but cannot render|Lumen is disabled|Virtual Shadow Map Page Pool overflow/i);
    }
    const photos = join(work, motion ? 'motion-stills' : expression ? 'expression-stills' : loft ? 'loft-stills' : day ? 'day-stills' : sun ? 'sun-stills' : study ? 'study-stills' : 'stills');
    mkdirSync(photos, {recursive:true});
    if(reel){
      const count=motion?150:90;
      assert.match(readFileSync(join(stage,'EchoRuntime/Saved/Logs/EchoRuntime.log'),'utf8'),new RegExp('Echo reel complete: '+count+' frames, '+(count*2)+' ticks'));
      for(let i=0;i<count;i++){
        const file=statSync(join(output,'reel-'+String(i).padStart(3,'0')+'.png'));
        assert.ok(file.size>1024 && file.mtimeMs>=started);
      }
      run('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate','30','-i','reel-%03d.png',
        '-frames:v',String(count),'-vcodec','libx264','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',join(photos,motion?'motion.mp4':'reel.mp4')],output);
      console.log('UE reel in',photos);
      break;
    }
    const shots=motion ? {live:'light-close',reload:'light-full',equip:'light-wide',
      'slot-3':'west-close','slot-4':'west-full','slot-5':'west-wide',
      'slot-6':'new-close',third:'new-full',encounter:'new-wide'} :
      expression ? {live:'glance',reload:'blink',equip:'smile',
      'slot-3':'front','slot-4':'front-blink','slot-5':'front-smile',
      'slot-6':'new-close',third:'new-full',encounter:'new-wide'} :
      day ? {live:'gray-close',reload:'gray-full',equip:'gray-wide',
      'slot-3':'shade-close','slot-4':'shade-full','slot-5':'shade-wide',
      'slot-6':'new-close',third:'new-full',encounter:'new-wide'} :
      rim ? {'slot-6':'rim-close',third:'rim-full',encounter:'rim-wide'} :
      sun ? {live:'base-close',reload:'base-full',equip:'base-wide',
      'slot-3':'light-close','slot-4':'light-full','slot-5':'light-wide',
      'slot-6':'garden-close',third:'garden-full',encounter:'garden-wide'} :
      study ? {live:'raw',reload:'tuned',equip:'low-close','slot-3':'close','slot-4':'shoes',
      'slot-5':'raw-close','slot-6':'angles',third:'pair',encounter:'distance'} :
      {live:'front',reload:'portrait',equip:'duo','slot-3':'uniform',
      'slot-4':'side','slot-5':'bramble','slot-6':'pack',third:'back'};
    for (const [name, shot] of Object.entries(shots)) {
      const source = join(output, name+'.png');
      if (statSync(source).mtimeMs < started) throw new Error('Missing UE portrait ' + name);
      cpSync(source, join(photos, shot+'.png'));
    }
    console.log('UE portraits in', photos);
    break;
  }
  case 'check': check(); break;
  case 'dev':
    prepare();
    run(join(stage, 'EchoRuntime.exe'), ['-EchoProject=plush-biohazard', ...extra], stage);
    break;
  case 'verify': {
    prepare();
    const started = Date.now();
    run('pwsh', ['-NoProfile', '-File', join(tools, 'verify.ps1'), '-Stage', stage, '-Launcher', '-Project', 'plush-biohazard']);
    const output = join(stage, 'EchoRuntime/Saved/Echo/plush-biohazard');
    for (const name of ['live','reload','equip','slot-3','slot-4','slot-5','slot-6','reserve','reserve-b','third','encounter']) {
      const file = statSync(join(output,name+'.png'));
      if (file.mtimeMs < started || file.size < 1024) throw new Error('Missing UE capture ' + name);
    }
    console.log('Verified live controls, six slots, reload, both cameras and extended squad.');
    break;
  }
  case 'assets': prepare(); break;
  default: throw new Error('Use echo:dev, echo:check, echo:verify, echo:assets, echo:studio, echo:portraits, echo:study, echo:sun, echo:day, echo:loft, echo:expression, echo:reel or echo:native');
}
