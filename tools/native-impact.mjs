// From the project root after echo:assets:
// node tools/native-impact.mjs [impact|impact-wide|bio-choice|bio-active ...]
// --check-only runs the same fixed inputs on the Node simulation without a GPU.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {copyFileSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {build} from 'esbuild';
import {routeTake} from './route-take.mjs';

const project=process.cwd(),engine=resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine');
const exe=resolve(process.env.ECHO_ENGINE_BIN||join(engine,'core/target/release/engine-core.exe'));
const output=join(project,'docs','quality');
const run=(bin,args,cwd)=>JSON.parse(execFileSync(bin,args,{cwd,encoding:'utf8',windowsHide:true}));
const route=routeTake(3).inputs;
const stills={
  'impact':{seed:101,tick:1265,fire:1256,turn:726,tilt:33},
  'impact-wide':{seed:101,tick:1252,fire:1244,turn:674,tilt:30},
  'bio-choice':{seed:3,tick:1100},
  'bio-active':{seed:3,tick:1260},
};

function take({tick,fire,turn,tilt}){
  // Mirror the existing jump chain in first person. Use only recorded
  // input, never reposition a player or force an infection.
  const sweep=(value,t)=>Math.round(value*(t-260)/40)-Math.round(value*(t-261)/40);
  return Array.from({length:tick},(_,i)=>{
    const t=i+1,a={moveX:0,moveZ:0,ticks:1};
    if(fire){
      if(t<=234){
        const {live,camera,...walk}=route[i];
        Object.assign(a,walk);
      }
      if(t>260&&t<=300){a.lookX=sweep(turn,t);a.lookY=sweep(tilt-74,t);}
      if(t===540)a.slot3=true;
      if(t===fire)a.fire=true;
    }else{
      if(t===1)a.camera=true;
      if(t<=69)a.moveX=1;
      if(t>=70&&t<162)a.moveZ=-1;
      if(t>10&&t<=20&&t%2===0)a.cycleBio=true;
      if(t>260&&t<=300){a.lookX=-4;a.lookY=3;}
    }
    if(t===1)a.silentVillage=true;
    return a;
  });
}

const live=!process.argv.includes('--check-only'),request=process.argv.slice(2).filter(a=>a!=='--check-only');
const folder=mkdtempSync(join(tmpdir(),'plush-native-impact-'));
try{
  const module=join(folder,'check.cjs');
  await build({stdin:{contents:`export {game} from './echo/native.ts';
    export {initSim,readScript} from './.echo/sdk.ts';
    export {bioModel} from './echo/bio-looks.ts';
    export {lint} from './echo/fabric.ts';`,resolveDir:project},
    bundle:true,platform:'node',target:'node22',format:'cjs',outfile:module,loader:{'.terrain':'binary'}});
  const {game,initSim,readScript,bioModel,lint}=createRequire(import.meta.url)(module);
  await initSim();
  assert.equal(game.controls.keys.actions.KeyY,'cycleBio');
  if(live){
    mkdirSync(output,{recursive:true});
    run(process.execPath,['--import','tsx','tools/bundle-game.ts','--entry',join(project,'echo/native.ts'),
      '--game','plush-biohazard','--out',join(folder,'game.js')],engine);
  }
  for(const key of request.length?request:Object.keys(stills)){
    const spec=stills[key];
    assert.ok(spec,'Unknown take '+key);
    const instructions=take(spec),world=game.create(spec.seed);
    let hash;
    try{
      for(const input of readScript(game,instructions))game.step(world,input);
      const v=game.describe(world),m=v.match;
      assert.equal(v.tick,spec.tick);
      assert.equal(m.stage,3);
      assert.equal(v.lens.first,!!spec.fire);
      if(spec.fire){
        const hit=m.fx?.find(e=>e.kind==='impact'&&e.tick===spec.fire&&e.from===0&&e.to===6&&e.strong);
        assert.ok(hit&&m.members[6].mother,'Missing contact on mother');
        let particles=0;
        lint([hit],v.tick,v.lens.eye,0,()=>0,()=>particles++);
        assert.ok(particles>0,'No visible impact');
      }else{
        assert.equal(m.bio,4);
        const active=key==='bio-active';
        assert.equal(m.members[0].mother,active);
        assert.equal(m.phase,active?'fight':'prepare');
        assert.equal(bioModel(0,active,m.bio),'nurse_b');
      }
      hash=game.hash(world);
    }finally{game.dispose(world);}
    if(live){
      writeFileSync(join(folder,'take.json'),JSON.stringify(instructions));
      const r=run(exe,['run','--game','game.js','--assets',join(project,'.echo/native/assets'),
        '--seed',String(spec.seed),'--inputs','take.json','--size','1920x1080','--dpi','1',
        '--replay','1','--out',key+'.png'],folder);
      assert.ok(r.ok&&r.stage===3&&r.tick===spec.tick&&r.first===!!spec.fire);
      assert.equal(r.hash,hash);
      assert.equal(r.replayHash,hash);
      copyFileSync(join(folder,key+'.png'),join(output,'native-'+key+'.png'));
    }
    console.log(key,spec.seed,spec.tick,hash,live?'V8 replay matched':'Node check passed');
  }
}finally{
  rmSync(folder,{recursive:true,force:true,maxRetries:4});
}
