// A no-input visual regression pass. Play the same seeded Echo frames through
// the shipping entry, only replacing the live transport with recorded messages.
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {build} from 'esbuild';
import {encodeFrame,practiceSkins} from '../online/frames.mjs';
import {captureStandings} from './standings-take.mjs';
import {round} from './round-take.mjs';
import {dressingTake} from './dressing-take.mjs';
import {parcelTake,bridgeTake} from './parcel-take.mjs';
import {routeTake,checkLanding} from './route-take.mjs';
import {starTake,checkStar} from './opening-star-take.mjs';
import {lanesTake,checkLanes} from './lanes-take.mjs';
import {pursuitTake,pursuitLens} from './pursuit-take.mjs';
import {lastStandTake,checkLastStand} from './last-stand-take.mjs';
import {reactionTake,checkReaction,reactionPlayers} from './reaction-take.mjs';
import {duetTake,duetPlayers,checkDuet} from './duet-take.mjs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine','package.json'))('playwright-core');
const village=process.argv.includes('--village');
const film=village||process.argv.includes('--film');
const action=process.argv.includes('--action');
const motion=process.argv.includes('--motion');
const parcel=process.argv.includes('--parcel');
const bridges=process.argv.includes('--bridges');
const portraits=process.argv.includes('--wardrobe');
const routes=village||process.argv.includes('--routes');
const lanes=process.argv.includes('--lanes');
const reaction=process.argv.includes('--reaction');
const duet=process.argv.includes('--duet');
const lastStand=process.argv.includes('--last');
const pursuit=process.argv.includes('--pursuit'),historic=process.argv.includes('--staggered');
const scene=pursuit?pursuitTake():reaction?reactionTake():lastStand?lastStandTake():null;
const stars=process.argv.includes('--stars');
const evolution=stars?starTake():null;
const standings=process.argv.includes('--standings');
if(standings&&film)throw Error('Standings use still frames only');
const port=village?'44404':pursuit?(historic?'44403':'44402'):lastStand?'44401':reaction?(process.argv.includes('--hud')?'44400':'44399'):standings?'44398':stars?'44397':lanes?'44396':duet?'44395':routes?'44393':portraits?'44392':'44391';
const before=process.argv.slice(2).find(s=>!s.startsWith('--')),temp=mkdtempSync(join(tmpdir(),'plush-art-'));
const folder=village?join(temp,'Online'):before?temp:resolve('.echo/Online');
const shots=village?resolve('docs/silent-village/web'):resolve('.echo/Online',pursuit?(historic?'prior-pursuit':'pursuit'):lastStand?'last':reaction?(before?'prior-reaction':process.argv.includes('--hud')?'reaction-hud':'reaction'):standings?'standings':stars?'stars':lanes?'lanes':duet?(before?'prior-duet':'duet'):routes?'routes':bridges?'bridges':portraits?(before?'prior-wardrobe':'wardrobe'):parcel?'parcel':motion?(before?'prior-motion':'motion'):action?(before?'prior-action':'action'):before?'prior':'current');
mkdirSync(shots,{recursive:true});
let host,browser;
try{
  if(village){
    assert(!before,'Village replay uses a fresh build of the fourth stage');
    const {buildOnline}=await import('./online.mjs');
    await buildOnline(process.cwd(),folder);
  }
  if(before)execFileSync('tar.exe',['-xf',resolve(before)],{cwd:temp,windowsHide:true});
  const bundle=join(temp,'take.cjs');
  await build({stdin:{contents:"export {RoomGame} from './echo/room.ts';export {initSim} from './.echo/sdk.ts';",
    resolveDir:process.cwd()},bundle:true,platform:'node',target:'node22',format:'cjs',outfile:bundle,loader:{'.terrain':'binary'}});
  const {RoomGame,initSim}=createRequire(import.meta.url)(bundle);
  await initSim();
  host=spawn(process.execPath,['rooms.cjs','--host','127.0.0.1','--port',port],
    {cwd:folder,stdio:['ignore','pipe','inherit'],windowsHide:true});
  await Promise.race([once(host.stdout,'data'),once(host,'exit').then(()=>{throw Error('Host unavailable');})]);
  const errors=[];
  browser=await chromium.launch({headless:true,channel:'msedge',args:[
    '--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-first-run','--no-startup-window']});
  const p=await browser.newPage({viewport:village?{width:1920,height:1080}:{width:1600,height:900}});
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,500));});
  p.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.log(e.text().slice(0,1400));}});
  await p.addInitScript(()=>{
    // No focus, keyboard, mouse, pointer lock, or clipboard operations.
    class Replay {
      static OPEN=1;
      readyState=1;
      constructor(){
        window.playRecord=o=>this.onmessage({data:JSON.stringify(o)});
        queueMicrotask(()=>window.playRecord({type:'welcome',invite:''}));
      }
      send(){}
    }
    window.WebSocket=Replay;
    let now=2000;
    const request=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>request(()=>f(now));
    performance.now=()=>now;
    window.setTick=t=>{now=t;};
  });
  await p.goto('http://localhost:'+port+'/');
  await p.waitForFunction(()=>document.querySelector('#create')?.disabled===false);
  if(village)assert.equal((await p.locator('[data-stage="3"]').textContent()).trim(),'寂静村');
  await p.waitForTimeout(2300);
  const shot=async name=>{await p.screenshot({path:join(shots,name+'.png')});console.log(name);};
  if(standings)await captureStandings({p,RoomGame,shot});
  if(portraits){
    // This disposable test profile belongs to the headless context.
    // The game reads these saved lobby settings at its normal startup.
    const entries=before?[[0,0],[1,1],[2,0],[3,1]]:[[0,0]];
    for(const [skin,stage] of entries){
      if(skin){
        await p.evaluate(([skin,stage])=>{
          localStorage.setItem('echo-skin',String(skin));
          localStorage.setItem('echo-stage',String(stage));
        },[skin,stage]);
        await p.reload();
        await p.waitForFunction(()=>document.querySelector('#create')?.disabled===false);
        await p.waitForTimeout(2100);
      }
      await shot('lobby-'+skin);
    }
  }
  const showcase=!scene&&!standings&&!action&&!motion&&!parcel&&!portraits&&!bridges&&!routes&&!duet&&!lanes&&!stars;
  if(showcase)await shot('cast');
  let frameIndex=0;
  async function record(time){
    await p.evaluate(t=>new Promise(resolve=>{
      window.setTick(t);
      requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()));
    }),time);
    await p.screenshot({path:join(temp,'frame-'+String(frameIndex++).padStart(4,'0')+'.jpg'),quality:96});
  }
  if(film&&showcase)for(let k=0;k<60;k++)await record(2000+k*1000/30);
  await p.addStyleTag({content:'#overlay{display:none!important}'});
  if(pursuit)await p.evaluate(()=>{
    const marker=document.createElement('div');
    marker.id='tracking';
    marker.style.cssText='position:fixed;width:0;height:0;border-left:18px solid transparent;border-right:18px solid transparent;border-top:25px solid #ffdf38;transform:translate(-50%,-100%);filter:drop-shadow(1px 2px 1px #291624) drop-shadow(-1px -1px 1px #291624);z-index:200';
    document.body.appendChild(marker);
  });
  if(pursuit||reaction&&!process.argv.includes('--hud'))await p.addStyleTag({content:'#hud{display:none!important}'});
  const players=reaction?reactionPlayers:duet?duetPlayers:[{id:0,skin:0,online:true,name:before?'紫罗兰':'试装',ready:true}];
  // Older comparison builds only know the original four looks.
  const cast=before&&!reaction?[0,1,2,3,1,3,3,0,2,0,1,2]:practiceSkins;
  let serial=0;
  for(const stage of village?[3]:portraits||standings?[]:scene?[scene.stage]:stars?[evolution.stage]:lanes?[2]:routes?[0,1,2]:motion?[0]:action||parcel?[1]:[0,1]){
    const opening=scene??(stars?evolution:lanes?lanesTake():duet?duetTake(stage):routes?routeTake(stage):bridges?bridgeTake(stage):parcel?parcelTake():motion?dressingTake():round(false));
    const g=pursuit&&historic?RoomGame.staggeredReplay(stage,opening.seed):lastStand?RoomGame.cornersReplay(stage,opening.seed):new RoomGame(stage,scene||duet||routes||lanes||stars?opening.seed:bridges?(stage?6:20):parcel?30:7);
    const label=['sun','moon','street','village'][stage];
    const room={type:'room',host:0,players,code:'STUDIO',running:true,serial:++serial,stage};
    const seat={type:'seat',id:0,code:'STUDIO',token:'local'};
    await p.evaluate(([s,r])=>{window.playRecord(s);window.playRecord(r);},[seat,room]);
    for(let tick=1;tick<=(showcase?1203:opening.inputs.length);tick++){
      const input={live:true,moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
      if(tick===42||tick===125)input.camera=true;
      if(tick>=59&&tick<=97)input.moveZ=-1;
      g.step(pursuit||reaction||duet?opening.inputs[tick-1]:new Map([[0,showcase?input:opening.inputs[tick-1]]]));
      if(routes)checkLanding(g,stage,tick);
      if(lanes)checkLanes(g,tick);
      if(stars)checkStar(g,tick);
      if(duet)checkDuet(g,tick);
      if(reaction)checkReaction(g,tick);
      if(lastStand)checkLastStand(g,tick);
      const name=scene||motion||parcel||bridges||routes||duet||lanes||stars?opening.stops.get(tick):action?(opening.stops.get(tick)?.slice(5)||
        ({1205:'turn',1219:'bloom',1290:'stair',1399:'change',1400:'glow'})[tick]):
        ({15:'spawn',52:'third',93:'walk',125:'court',1203:'outbreak'})[tick];
      const take=film&&tick%2===0&&(scene||duet||routes||lanes||stars?tick>=opening.first:motion|| (bridges?tick>=1622:parcel?tick>=1530:action?tick>=1168:tick>=4&&tick<=136));
      // Run the same visual history for stills and film. Hair and cloth
      // need the intervening frames and a short lead-in before the first shot.
      const pose=(reaction||duet)&&tick%2===0&&tick>=opening.first-20;
      if(!name&&!take&&!pose)continue;
      const view=g.frame();
      if(bridges&&tick===1800)assert.equal(view.drop,1-stage);
      view.members.forEach(m=>{
        const player=players[m.id];
        m.name=player?.name??'陪练 '+(m.id+1);
        m.skin=player?.skin??cast[m.id];
      });
      const msg={type:'frame',frame:encodeFrame(view),personal:g.personal(0),ack:0,serial};
      const t=5000+stage*30000+tick*1000/60;
      const mark=pursuit?pursuitLens({frame:view,personal:msg.personal},historic):null;
      await p.evaluate(({msg,t,mark})=>{
        if(mark){
          const icon=document.getElementById('tracking');
          icon.style.left=mark[0]+'px';icon.style.top=mark[1]+'px';
        }
        window.setTick(t);window.playRecord(msg);window.setTick(t+52);
      },{msg,t,mark});
      if(take)await record(t+52);
      else if(pose)await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      if(name){
        await p.waitForTimeout(tick===14||tick===15||tick===1194?770:330);
        if(lastStand){
          const text=await p.locator('#order').textContent();
          assert.equal(text,tick>=2121&&tick<2439?'你是最后一名人类':'');
          assert.equal(await p.locator('#notice').textContent(),tick>=2121&&tick<2193?'第 3 号队员已被同化':'');
        }
        await shot(label+'-'+name);
      }
    }
    g.dispose();
  }
  assert.deepEqual(errors,[]);
  if(film){
    if(reaction)assert.equal(frameIndex,180);
    if(duet||stars||lastStand||pursuit)assert.equal(frameIndex,240);
    if(routes)assert.equal(frameIndex,village?240:540);
    if(lanes)assert.equal(frameIndex,270);
    execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','30','-i','frame-%04d.jpg',
      '-frames:v',String(frameIndex),'-c:v','libx264','-crf','16','-pix_fmt','yuv420p',
      '-movflags','+faststart',village?resolve(shots,'..','walk.mp4'):join(shots,'web.mp4')],{cwd:temp,windowsHide:true});
    console.log('Frames',frameIndex);
  }
  console.log('Render pass',shots);
}finally{
  await browser?.close();
  if(host?.exitCode===null){const stopped=once(host,'close');host.kill();await stopped;}
  if(temp.startsWith(join(tmpdir(),'plush-art-')))rmSync(temp,{recursive:true,force:true,maxRetries:4});
}
