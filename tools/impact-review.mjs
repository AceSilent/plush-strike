// Run with node tools/impact-review.mjs [--stills]. The opening is played
// at 60 Hz and a saved room is staged on the shop street for repeatability.
// After loading the checkpoint every pose, sound and hit comes from RoomGame.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,realpathSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {build} from 'esbuild';
import {audioTake} from './audio-take.mjs';
import {buildOnline} from './online.mjs';

const fits=process.argv.includes('--fits');
const stills=fits||process.argv.includes('--stills');
const gear=process.argv.includes('--loadout'),side=fits||process.argv.includes('--side');
const title=side?'handling':gear?'loadout':'impact';
const dir=mkdtempSync(join(tmpdir(),'plush-fibres-')),folder=join(dir,'web'),bundle=join(dir,'room.cjs');
const out=resolve('docs/quality');
mkdirSync(out,{recursive:true});
await buildOnline(process.cwd(),folder);
await build({stdin:{contents:"export {RoomGame} from './echo/room.ts';export {initSim} from './.echo/sdk.ts';export {encodeFrame} from './online/frames.mjs';export {silentVillage} from './echo/silent-village.ts';export {renderMatchWav} from './tools/match-audio.mjs';",
  resolveDir:process.cwd()},bundle:true,platform:'node',target:'node22',format:'cjs',outfile:bundle,loader:{'.terrain':'binary'}});
const {RoomGame,initSim,encodeFrame,silentVillage,renderMatchWav}=createRequire(import.meta.url)(bundle);
const {chromium}=createRequire(resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine','package.json'))('playwright-core');
await initSim();
const idle={live:true,moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
const inputs=new Map(Array.from({length:12},(_,id)=>[id,idle]));
const base=new RoomGame(3,11);
for(let t=0;t<1320;t++)base.step(inputs);
const checkpoint=base.save();
base.dispose();
function scene(pass){
  const data=JSON.parse(checkpoint),{match:m,seats}=data.game;
  assert.ok(m.members[6].mother&&m.members[6].shield===0);
  const third=pass===2;
  const alley=pass===3;
  Object.assign(m.members[0],alley?{x:6.15,y:0,z:5.8}:{x:third?1.7:3.65,y:1.125,z:third?4.71:4.05});
  Object.assign(m.members[6],alley?{x:6.48,y:0,z:1.7}:{x:third?-2.4:-3.24,y:1.125,z:4.43});
  for(const id of [0,6]){
    seats[id].panel.aim=alley?{yawW:id?0:1,yawY:id?1:0,pitchX:id?0:-.03}:
      {yawW:Math.SQRT1_2,yawY:(id?-1:1)*Math.SQRT1_2,pitchX:id?0:third?-.068:-.023};
  }
  seats[0].kit.slot=[0,0,1,2][pass];
  seats[0].kit.first=!third;
  return RoomGame.load(JSON.stringify(data));
}
const port=side?44408:gear?44407:44406,players=gear||side?[{id:0,skin:0,bio:0,online:true,name:'试走',ready:true}]:[{id:0,skin:4,bio:2,online:true,name:'试走',ready:true},{id:6,skin:1,bio:0,online:true,name:'试走二',ready:true}];
const host=spawn(process.execPath,['rooms.cjs','--host','127.0.0.1','--port',String(port)],
  {cwd:folder,stdio:['ignore','pipe','inherit'],windowsHide:true});
let browser,total=0;
const audio=[];
try{
  await Promise.race([once(host.stdout,'data'),once(host,'exit').then(()=>{throw Error('Room host unavailable');})]);
  browser=await chromium.launch({headless:true,channel:'msedge',args:[
    '--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-first-run','--no-startup-window']});
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  await page.addInitScript(()=>{
    window.WebSocket=class {
      static OPEN=1;
      readyState=1;
      constructor(){
        window.deliver=o=>this.onmessage({data:JSON.stringify(o)});
        queueMicrotask(()=>window.deliver({type:'welcome',invite:''}));
      }
      send(){}
    };
    let now=2000,id=0;
    const calls=new Map();
    window.requestAnimationFrame=f=>{calls.set(++id,f);return id;};
    window.cancelAnimationFrame=i=>calls.delete(i);
    performance.now=()=>now;
    window.draw=({packet,time,capture})=>{
      now=time;
      if(packet)window.deliver(packet);
      for(const key of [...calls.keys()]){
        const f=calls.get(key);calls.delete(key);f?.(now);
      }
      if(capture)return document.querySelector('#scene').toDataURL('image/jpeg',.97).split(',')[1];
    };
  });
  await page.goto('http://127.0.0.1:'+port+'/');
  await page.waitForFunction(()=>document.querySelector('#create')?.disabled===false,null,{polling:100});
  if(gear||side){
    for(let skin=0;skin<(fits?7:1);skin++){
    const g=new RoomGame(3,101),serial=skin+1,cues=[];
    players[0].skin=skin;
    await page.evaluate(({serial,players})=>{
      window.deliver({type:'seat',id:0,code:'STUDIO',token:'local'});
      window.deliver({type:'room',host:0,players,code:'STUDIO',running:true,serial,stage:3});
    },{serial,players});
    const shots=new Set(),swaps=new Set(),captures=fits?[113]:side?[1,38,66,81,90,93,99,113,140,179,222,272,301]:[1,76,186,195,219,341,452,574,705,886,1030,1266];
    for(let t=1;t<=(fits?113:side?330:1380);t++){
      const cmd=side?{...idle,camera:t===1,slot4:t===81,slot6:t===183,slot2:t===251,
        fire:[29,40,118,204,299].includes(t),reload:t===47||t===123}:audioTake(t);
      g.step(new Map([[0,cmd]]));
      const personal=g.personal(0),frame=g.frame(),{tick,stage,phase,round,left,sounds}=frame;
      if(cmd.fire)shots.add(personal.slot);
      if(personal.swap)swaps.add(personal.slot);
      audio.push({time:total/60,frame:{tick,stage,phase,round,left,sounds},personal});
      cues.push(...personal.cues);
      let packet;
      if(t===1||t%3===0){
        const view={...personal,cues:cues.splice(0)};
        if(side){
          const me=frame.members[0];
          view.eye={x:me.x+1.85,y:me.y+1.20,z:me.z-.89};
          view.dir={x:-1.85,y:-.187,z:.567};view.first=false;view.fov=51;
        }
        for(const m of frame.members)m.skin=m.id===0?skin:0;
        packet={type:'frame',serial,frame:encodeFrame(frame),personal:view,ack:0};
      }
      const still=captures.includes(t),capture=!stills||still;
      if(packet||capture){
        const jpg=await page.evaluate(o=>window.draw(o),{packet,time:9000+1000*t/60,capture});
        if(capture){
          const data=Buffer.from(jpg,'base64');
          if(still)writeFileSync(join(out,fits?'fit-'+skin+'.jpg':title+'-'+t+'.jpg'),data);
          if(!stills)writeFileSync(join(dir,'frame-'+String(total).padStart(4,'0')+'.jpg'),data);
        }
      }
      if(t===1)await page.waitForTimeout(1500);
      if(t%300===0)console.log('Take',title,t,g.hash());
      if(errors.length)throw Error(errors.join(' | '));
      total++;
    }
    assert.ok(swaps.size>=(fits?1:side?3:6));console.log('Outfit',skin,shots,swaps,g.hash());g.dispose();
    }
  }else for(const serial of [1,2,3]){
    const g=scene(serial),frames=[0,240,180,180][serial];
    await page.evaluate(({serial,players})=>{
      window.deliver({type:'seat',id:0,code:'STUDIO',token:'local'});
      window.deliver({type:'room',host:0,players,code:'STUDIO',running:true,serial,stage:3});
    },{serial,players});
    const hits=[];
    const cues=[];
    for(let t=-14;t<=frames;t++){
      const input={...idle};
      if(serial===1){
        if(t===31||t===51||t===71||t===138)input.fire=true;
        if(t===91)input.slot3=true;
        if(t===164)input.reload=true;
      }else if(serial===2){
        if((t>=31&&t<=49)||(t>=95&&t<=116))input.fire=true;
        if(t===127)input.reload=true;
      }else if(t===42||t===99)input.fire=true;
      inputs.set(0,input);
      inputs.set(6,{...idle,moveZ:serial===3&&t>=34&&t<55||serial===1&&t>=96&&t<134?-1:0});
      g.step(inputs);
      cues.push(...g.personal(0).cues);
      let packet;
      if(t%3===0){
        const frame=g.frame(),personal={...g.personal(0),cues:cues.splice(0)};
        for(const e of frame.sounds)if(e.kind==='impact')hits.push(t);
        for(const m of frame.members)m.skin=players.find(s=>s.id===m.id)?.skin??0;
        const wire=encodeFrame(frame);
        packet={type:'frame',serial,frame:wire,personal,ack:0};
        if(t>=0)audio.push({time:total/60,frame,personal,serial});
      }
      const still=[0,42,42,51][serial]===t;
      const capture=still||(!stills&&t>0);
      if(packet||capture||!stills){
        const jpg=await page.evaluate(o=>window.draw(o),{packet,time:9000*serial+1000*t/60,capture});
        if(capture){
          const data=Buffer.from(jpg,'base64');
          if(still)writeFileSync(join(out,'impact-'+serial+'.jpg'),data);
          if(!stills)writeFileSync(join(dir,'frame-'+String(total).padStart(4,'0')+'.jpg'),data);
        }
      }
      if(t===-12)await page.waitForTimeout(1000);
      if(t>0)total++;
    }
    console.log('Pass',serial,'contacts',hits,'end',g.hash());
    assert.ok(hits.length>=2&&hits[0]<50,'Missed staged target');
    g.dispose();
  }
  assert.deepEqual(errors,[]);
  if(!stills){
    writeFileSync(join(dir,'mix.wav'),renderMatchWav(audio,{duration:total/60,blocks:silentVillage.blocks}));
    execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','60','-i','frame-%04d.jpg',
      '-i','mix.wav','-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-c:a','aac','-b:a','224k',
      '-movflags','+faststart',join(out,title+'.mp4')],{cwd:dir,windowsHide:true});
  }
  console.log('Review',out,stills?'stills':total+' frames');
}finally{
  await browser?.close();
  if(host.exitCode===null){const stopped=once(host,'close');host.kill();await stopped;}
  if(realpathSync(dir)===resolve(dir)&&dir.startsWith(join(tmpdir(),'plush-fibres-')))
    rmSync(dir,{recursive:true,force:true,maxRetries:4});
}
