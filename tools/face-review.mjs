// node tools/face-review.mjs --before [--movie] or --after [--movie].
// Reuse the handling take's room inputs and the client's usual interpolation.
// Freeze both network samples and the display clock for the inspection orbit.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,realpathSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {build} from 'esbuild';
import {buildOnline} from './online.mjs';

// --motion captures a running 12-second room take, --proof samples its key frames.
// --revision keeps the previous hair and eye take intact for A/B playback.
const revision=process.argv.includes('--revision');
const args=process.argv.slice(2).filter(a=>a!=='--revision'),movie=args.includes('--movie'),proof=args.includes('--proof');
const hair=args.includes('--hair'),motion=proof||args.includes('--motion');
assert.ok((motion||hair)?args.length===1:args.includes('--before')!==args.includes('--after')&&
  args.every(a=>['--movie','--before','--after'].includes(a)), 'Select --before or --after, optionally --movie');
const phase=args.includes('--before')?'before':'after';
const project=process.cwd(),root=resolve(revision?'docs/yun-revision':'docs/yun-motion');
const out=hair?join(root,'stills'):motion?root:resolve('docs/face-review',phase);
const engine=resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine');
const {chromium}=createRequire(join(engine,'package.json'))('playwright-core');
const dir=mkdtempSync(join(tmpdir(),'plush-face-check-')),web=join(dir,'web'),bundle=join(dir,'room.cjs');
const port=revision?(hair?44418:44419):phase==='before'?44416:44417,seed=101,tick=222;
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const players=[{id:0,skin:0,bio:0,online:true,name:'试走',ready:true}];
let host,browser,game;
try{
  const model=digest(readFileSync('assets/portrait-cast/yun.glb'));
  if(phase==='before')assert.equal(model,'e392c152de53f0638b27d686a8fa55000dc081e9ba3ded235a0893a050f28e74',
    'The old model has already been replaced. Preserve the existing comparison.');
  mkdirSync(out,{recursive:true});
  await buildOnline(project,web);
  await build({stdin:{contents:"export {RoomGame} from './echo/room.ts';export {initSim} from './.echo/sdk.ts';export {encodeFrame} from './online/frames.mjs';",
    resolveDir:project},bundle:true,platform:'node',target:'node22',format:'cjs',outfile:bundle,loader:{'.terrain':'binary'}});
  const {RoomGame,initSim,encodeFrame}=createRequire(import.meta.url)(bundle);
  await initSim();
  game=new RoomGame(3,seed);
  host=spawn(process.execPath,['rooms.cjs','--host','127.0.0.1','--port',String(port)],
    {cwd:web,stdio:['ignore','pipe','inherit'],windowsHide:true});
  await Promise.race([once(host.stdout,'data'),once(host,'exit').then(()=>{throw Error('Room host unavailable');})]);
  browser=await chromium.launch({headless:true,channel:'msedge',
    args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-first-run','--no-startup-window']});
  const page=await browser.newPage({viewport:motion?{width:1920,height:1080}:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error'||e.text().includes('角色载入失败'))errors.push(e.text());});
  const loaded=page.waitForResponse(r=>/\/yun-[\w-]+\.glb$/.test(r.url())&&r.ok())
    .then(r=>r.body()).then(digest);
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
    window.draw=({packets,time,capture})=>{
      now=time;
      for(const packet of packets)window.deliver(packet);
      for(const key of [...calls.keys()]){
        const f=calls.get(key);calls.delete(key);f?.(now);
      }
      if(capture)return document.querySelector('#scene').toDataURL('image/jpeg',.97).split(',')[1];
    };
  });
  await page.goto('http://127.0.0.1:'+port+'/');
  await page.waitForFunction(()=>document.querySelector('#create')?.disabled===false,null,{polling:100});
  await page.evaluate(players=>{
    window.deliver({type:'seat',id:0,code:'STUDIO',token:'local'});
    window.deliver({type:'room',host:0,players,code:'STUDIO',running:true,serial:1,stage:3});
  },players);
  const draw=async(packets,t,name)=>{
    const jpg=await page.evaluate(o=>window.draw(o),{packets,time:9000+1000*t/60,capture:!!name});
    if(errors.length)throw Error(errors.join(' | '));
    if(name)writeFileSync(name,Buffer.from(jpg,'base64'));
  };
  if(motion)await recordMotion(game,encodeFrame,draw,loaded,model);
  else{
  const samples=[],cues=[];
  for(let t=1;t<=tick;t++){
    const cmd={live:true,moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0,camera:t===1,slot4:t===81,slot6:t===183,
      fire:[29,40,118,204].includes(t),reload:t===47||t===123};
    game.step(new Map([[0,cmd]]));
    const personal=game.personal(0);
    cues.push(...personal.cues);
    if(t!==1&&t%3)continue;
    const frame=game.frame(),me=frame.members[0];
    for(const member of frame.members)member.skin=0;
    const view={...personal,cues:cues.splice(0)};
    const packet={type:'frame',serial:1,frame:encodeFrame(frame),personal:view,ack:0};
    if(t>=tick-3)samples.push({packet,me});
    const side={eye:{x:me.x+1.85,y:me.y+1.20,z:me.z-.89},dir:{x:-1.85,y:-.187,z:.567},first:false,fov:51};
    await draw([{...packet,personal:{...view,...side}}],t,t===tick?join(out,'side.jpg'):null);
    if(t===1){
      assert.equal(await loaded,model,'Client loaded another portrait');
      await page.waitForTimeout(1500);
    }
  }
  assert.equal(samples.length,2);
  assert.equal(samples[1].packet.personal.slot,5,'Expected pistol');
  const hash=game.hash();
  assert.equal(hash,'203d8f74');
  await draw(samples.map(s=>s.packet),tick,join(out,'play.jpg'));
  // The measured direction of the character, rather than a forced rotation,
  // sets the orbit's zero. The head keeps its in-game pose and attention.
  const orbit=(angle,path,distance=2.12,h=1.14,target=.88,fov=51)=>{
    const packets=samples.map(({packet,me})=>{
      const a=Math.atan2(me.fx,me.fz)+angle*Math.PI/180;
      const dx=distance*Math.sin(a),dz=distance*Math.cos(a);
      const len=Math.hypot(dx,target-h,dz);
      const eye={x:me.x+dx,y:me.y+h,z:me.z+dz},dir={x:-dx/len,y:(target-h)/len,z:-dz/len};
      return {...packet,personal:{...packet.personal,eye,dir,first:false,fov}};
    });
    return draw(packets,tick,path);
  };
  for(const [name,a] of Object.entries({front:0,plus45:45,plus90:90,back:180,minus90:-90,minus45:-45}))
    await orbit(a,join(out,name+'.jpg'));
  await orbit(-71,join(out,'street.jpg'),4.5,1.4,.93,59);
  await orbit(-24,join(out,'detail.jpg'),1.6,1.35,1.275,32);
  if(movie){
    const frames=240;
    for(let i=0;i<frames;i++)await orbit(i*360/frames,join(dir,'frame-'+String(i).padStart(3,'0')+'.jpg'));
    execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','30','-i','frame-%03d.jpg','-an','-c:v',
      'libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',join(out,'orbit.mp4')],
      {cwd:dir,windowsHide:true});
  }
  assert.equal(game.hash(),hash);
  console.log({out,seed,tick,hash,model,movie});
  }
}finally{
  game?.dispose();
  await browser?.close();
  if(host&&host.exitCode===null){const stopped=once(host,'close');host.kill();await stopped;}
  if(realpathSync(dir)===resolve(dir)&&dir.startsWith(join(tmpdir(),'plush-face-check-')))
    rmSync(dir,{recursive:true,force:true,maxRetries:4});
}

async function recordMotion(game,encodeFrame,draw,loaded,model){
  const cues=[],frames=720,at=t=>join(dir,'shot-'+String(t).padStart(4,'0')+'.jpg');
  const selects=new Map([[18,'open'],[56,'look'],[99,'shut'],[101,'blink'],[107,'half'],[109,'return'],
    [180,'turn'],[235,'close'],[309,'sweep'],[360,'side'],[435,'profile'],[520,'walk'],[621,'hold'],[692,'smile']]);
  let packets=[],origin;
  const ease=(t,a,b)=>{const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*(3-2*x)};
  for(let t=1;t<=frames;t++){
    const input={live:true,moveX:t>468&&t<521?1:0,moveZ:0,lookY:0,zoom:0,camera:t===1,
      lookX:t>138&&t<=156?9:t>191&&t<=209?-13:t>234&&t<=250?4.5:t>349&&t<=367?7:t>410&&t<=428?-7:0,
      slot6:t===7,slot1:t===445,fire:[552,567,580].includes(t),reload:t===597};
    game.step(new Map([[0,input]]));
    const personal=game.personal(0);
    cues.push(...personal.cues);
    if(t===1||t%3===0){
      const frame=game.frame(),p=frame.members[0];
      origin??=Math.atan2(p.fx,p.fz);
      const arc=ease(t,230,412),ret=ease(t,422,606),widen=ease(t,263,444)-ease(t,557,711);
      const angle=origin-.275+.398*ease(t,10,154)-1.49*arc+1.12*ret;
      const distance=1.53+1.32*widen,h=1.37+.16*widen,target=1.323-.442*widen;
      const x=distance*Math.sin(angle),z=distance*Math.cos(angle);
      const eye={x:p.x+x,y:p.y+h,z:p.z+z},len=Math.hypot(x,z,h-target);
      const dir={x:-x/len,y:(target-h)/len,z:-z/len};
      packets=[{type:'frame',serial:1,frame:encodeFrame(frame),ack:0,
        personal:{...personal,eye,dir,first:false,fov:31+11*widen,cues:cues.splice(0)}}];
    }
    const file=proof?(selects.has(t)?join(out,selects.get(t)+'.jpg'):null):at(t);
    if(t===1){
      // Loading starts on the first room packet. Draw it without capturing
      // the stand-in, then allow the atlas to decode before frame one.
      await draw(packets,0,null);
      assert.equal(await loaded,model);
      await new Promise(resolve=>setTimeout(resolve,1500));
      packets=[];
    }
    await draw(packets,t,file);
    if(!proof&&selects.has(t))writeFileSync(join(out,selects.get(t)+'.jpg'),readFileSync(file));
    packets=[];
  }
  assert.equal(game.hash(),'a087cd7f');
  if(!proof){
    execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','60','-start_number','1','-i','shot-%04d.jpg',
      '-an','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',join(out,'yun.mp4')],{cwd:dir,windowsHide:true});
  }
  console.log({out,model,seed,frames,hash:game.hash(),proof});
}
