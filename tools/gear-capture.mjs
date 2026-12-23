// Run after echo:check. Only the observer camera is specific to the review.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFileSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const project=process.cwd(),engine=resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine');
const exe=resolve(process.env.ECHO_ENGINE_BIN||join(engine,'core/target/release/engine-core.exe'));
const output=join(project,'docs',process.argv.includes('--revision')?'yun-revision':'quality'),folder=mkdtempSync(join(tmpdir(),'plush-gear-stills-'));
const run=(bin,args,cwd)=>JSON.parse(execFileSync(bin,args,{cwd,encoding:'utf8',windowsHide:true}));
const take={
  side:[{camera:true},{slot4:true},{ticks:316}],
  gaze:[{camera:true},{slot2:true},{ticks:56}],
  blink:[{camera:true},{slot2:true},{ticks:96}],
  glance:[{camera:true},{slot2:true},{ticks:175}],
  pistol:[{camera:true},{slot6:true},{ticks:220}],
  first:[{silentVillage:true},{slot4:true},{ticks:79}],
  carry:[{camera:true},{ticks:317}],
  lower:[{camera:true},{ticks:308},{slot4:true},{ticks:8}],
  reload:[{silentVillage:true,ticks:25},{slot2:true},{ticks:32},{fire:true},{reload:true},{ticks:25}],
  street:[{silentVillage:true,ticks:75}],
  play:[{silentVillage:true,camera:true},{slot4:true},{ticks:316}],
};
const names=process.argv.slice(2).filter(n=>n!=='--revision');
try {
  mkdirSync(output,{recursive:true});
  run(process.execPath,['--import','tsx','tools/bundle-game.ts','--entry',join(project,'echo/gear-review.ts'),
    '--game','plush-biohazard','--out',join(folder,'side.js')],engine);
  for(const name of names.length?names:Object.keys(take)){
    assert.ok(Object.hasOwn(take,name),'Unknown take '+name);
    const inputs=take[name].map(action=>({moveX:0,moveZ:0,ticks:1,...action}));
    writeFileSync(join(folder,'take.json'),JSON.stringify(inputs));
    const side=['side','carry','lower','pistol','gaze','blink','glance'].includes(name);
    const result=run(exe,['run','--game',side?'side.js':join(project,'.echo/native/game.js'),
      '--assets',join(project,'.echo/native/assets'),'--seed','11','--inputs','take.json',
      '--size','1920x1080','--dpi','1','--replay','1','--out','frame.png'],folder);
    assert.ok(result.ok&&result.stage===3);
    assert.equal(result.tick,inputs.reduce((t,i)=>t+i.ticks,0));
    assert.equal(result.first,!inputs[0].camera);
    assert.equal(result.hash,result.replayHash);
    copyFileSync(join(folder,'frame.png'),join(output,'gear-'+name+'.png'));
    console.log(name,result.tick,result.hash,side?'observer camera':'game camera');
  }
}finally{
  rmSync(folder,{recursive:true,force:true,maxRetries:4});
}
