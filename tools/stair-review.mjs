// Run once per revision from the project root. The baseline stays outside the checkout.
// node tools/stair-review.mjs --before
// node tools/stair-review.mjs --after <baseline folder>
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {build} from 'esbuild';
import {buildOnline} from './online.mjs';

const [mode,source]=process.argv.slice(2);
assert.ok(mode==='--before'||(mode==='--after'||mode==='--resume')&&source,
  'Expected --before, --after <baseline folder>, or --resume <interrupted capture>');
const temp=mode==='--resume'?resolve(source):mkdtempSync(join(tmpdir(),'plush-stair-'));
const folder=join(temp,'OnlineProgram'),bundle=join(temp,'take.cjs');
console.log('Capture folder:',temp);
if(mode!=='--resume'){
  await buildOnline(process.cwd(),folder);
  await build({stdin:{contents:"export {RoomGame} from './echo/room.ts';export {initSim} from './.echo/sdk.ts';export {encodeFrame,practiceSkins} from './online/frames.mjs';",
    resolveDir:process.cwd()},bundle:true,platform:'node',target:'node22',format:'cjs',outfile:bundle,loader:{'.terrain':'binary'}});
}
const {chromium}=createRequire(resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine','package.json'))('playwright-core');
const {RoomGame,initSim,encodeFrame,practiceSkins}=createRequire(import.meta.url)(bundle);
await initSim();

// Reach the west stairs from spawn through the gap by the loading bay.
// Turn on the landing, outside both shots. No camera input during either pass.
function drive(t,third,tilt){
  const forward=t<=32||(t>=150&&t<=259)||(t>=336&&t<=445);
  const turn=t>=275&&t<310;
  let lookY=third&&t<=32?1:0;
  if(turn)lookY=tilt?-2:third?5:6;
  if(tilt&&t===310)lookY=-3;
  return {live:true,camera:t===1&&third,zoom:0,moveZ:forward?-1:0,
    moveX:t>32&&t<=128?-1:0,lookX:turn?30:t===310?-3:0,lookY};
}

const port='44405',players=[{id:0,skin:0,online:true,name:'试走',ready:true}];
const host=spawn(process.execPath,['rooms.cjs','--host','127.0.0.1','--port',port],
  {cwd:folder,stdio:['ignore','pipe','inherit'],windowsHide:true});
let browser,count=0;
const path=[],ranges=[],reach=[];
try{
  await Promise.race([once(host.stdout,'data'),once(host,'exit').then(()=>{throw Error('Host unavailable');})]);
  browser=await chromium.launch({headless:true,channel:'msedge',args:[
    '--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-first-run','--no-startup-window']});
  const page=await browser.newPage({viewport:{width:960,height:540}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  await page.addInitScript(()=>{
    // Replay server packets into the regular client. Advance animation once per
    // displayed frame, independently of the time taken to read back WebGL.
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
    const callbacks=new Map();
    window.requestAnimationFrame=f=>{callbacks.set(++id,f);return id;};
    window.cancelAnimationFrame=i=>callbacks.delete(i);
    performance.now=()=>now;
    window.draw=({msg,time,save})=>{
      now=time;
      if(msg)window.deliver(msg);
      for(const key of [...callbacks.keys()]){
        const f=callbacks.get(key);
        callbacks.delete(key);
        f?.(now);
      }
      if(save)return document.querySelector('#scene').toDataURL('image/jpeg',.96).split(',')[1];
    };
  });
  await page.goto('http://127.0.0.1:'+port+'/');
  await page.waitForFunction(()=>document.querySelector('#create')?.disabled===false,null,{polling:100});
  for(const serial of [1,2,3]){
    // The final pass looks up slightly while descending. The chase camera
    // behind the player is then close enough to graze the stair edges.
    const g=new RoomGame(3,2),third=serial!==1,tilt=serial===3;
    let lastEye;
    await page.evaluate(({serial,players})=>{
      window.deliver({type:'seat',id:0,code:'STUDIO',token:'local'});
      window.deliver({type:'room',host:0,players,code:'STUDIO',running:true,serial,stage:3});
    },{serial,players});
    for(let t=1;t<=455;t++){
      g.step(new Map([[0,drive(t,third,tilt)]]));
      if(t<(tilt?312:117))continue;
      let msg;
      if(t%3===0){ // Same 20 Hz snapshots and client interpolation as online/rooms.mjs.
        const view=g.frame(),personal=g.personal(0);
        assert.equal(personal.first,!third);
        if([138,270,321,453].includes(t)){
          // Read true foot height, since the rendered feet can be between treads.
          const m=g.frame('collision').members[0],top=t===270||t===321;
          assert.ok(m.grounded&&Math.abs(m.y-(top?4.25:0))<.01&&
            Math.hypot(m.x+7.5,m.z-(top?-2.83:6.33))<.04,'Missed west stair landing at '+t);
        }
        const {x,z}=view.members[0];
        path.push([t,x,z,personal.dir,personal.first,personal.fov]);
        if(t===162||t===360)ranges.push([]);
        // Keep only full-speed intervals away from the ends of the flight.
        if((t>=162&&t<=240)||(t>=360&&t<=438))
          ranges.at(-1).push(Math.abs(personal.eye.y-lastEye.y));
        if(tilt&&t>=387&&t<=444)reach.push(personal.eye.z-lastEye.z);
        lastEye=personal.eye;
        for(const m of view.members){
          m.skin=players[m.id]?.skin??practiceSkins[m.id];
          m.name=players[m.id]?.name??'陪练 '+(m.id+1);
        }
        msg={type:'frame',frame:encodeFrame(view),personal,ack:0,serial};
      }
      const save=t>=138&&t<=272||t>=321;
      const jpg=await page.evaluate(o=>window.draw(o),{msg,time:8000*serial+1000*t/60,save});
      if(save)writeFileSync(join(temp,'frame-'+String(count++).padStart(4,'0')+'.jpg'),Buffer.from(jpg,'base64'));
      if(t===117)await page.waitForTimeout(1000);
      if(t===272||t===455)console.log(count,'frames');
    }
    g.dispose();
  }
  assert.deepEqual(errors,[]);
  assert.equal(count,675);
  writeFileSync(join(temp,'path.json'),JSON.stringify(path));
  console.log('Min/max vertical eye delta per 50 ms on stairs:',ranges.map(d=>[Math.min(...d),Math.max(...d)]));
  console.log('Forward eye delta while looking up:',Math.min(...reach),Math.max(...reach));
}finally{
  await browser?.close();
  if(host.exitCode===null){const stopped=once(host,'close');host.kill();await stopped;}
}

if(mode==='--after'){
  assert.equal(readFileSync(join(source,'path.json'),'utf8')===JSON.stringify(path),true,'Different path or view');
  const shots=resolve('docs/stair-review');
  mkdirSync(shots,{recursive:true});
  const output=join(shots,'stairs.mp4');
  const font="fontfile='C\\:/Windows/Fonts/msyhbd.ttc'";
  const label=(text,x,color,size)=>'drawtext='+font+":text='"+text+"':x="+x+
    ':y=(72-th)/2:fontsize='+size+':fontcolor=0x'+color;
  const filters=['hstack=inputs=2','pad=1920:612:0:72:0x101927',
    'drawbox=959:0:2:ih:0x26384e:t=fill',
    label('调整前',30,'FFE0BB',31),label('调整后',990,'6DEAD2',31)];
  const views=['第一人称  ·  上楼','第一人称  ·  下楼','第三人称  ·  上楼','第三人称  ·  下楼','第三人称  ·  仰视下楼'];
  for(const x of [930,1890])views.forEach((name,i)=>{
    filters.push(label('寂静村   /   '+name,x+'-tw','E5EBF6',25)+
      ":enable='between(n,"+i*135+','+(i*135+134)+")'");
  });
  const input=dir=>['-framerate','60','-i',join(dir,'frame-%04d.jpg')];
  execFileSync('ffmpeg',['-loglevel','error','-y',...input(resolve(source)),...input(temp),
    '-filter_complex',filters.join(','),'-frames:v',String(count),'-c:v','libx264','-crf','16',
    '-pix_fmt','yuv420p','-movflags','+faststart',output],{windowsHide:true});
  console.log('Comparison:',output);
}
