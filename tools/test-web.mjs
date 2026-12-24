// End-to-end check against a fresh server or a running instance on the host.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {decodeMessage} from '../online/frames.mjs';
const {chromium}=createRequire(resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine','package.json'))('playwright-core');
const port=4397;
const address=process.argv[2]||'http://localhost:'+port+'/';
const localTLS=process.argv.includes('--local-tls') && new URL(address).hostname==='play.example.test';
const folder=resolve('.echo/Online');
const shots=join(folder,'check');
mkdirSync(shots,{recursive:true});
let child,browser;
const errors=[],changes=[[],[]];
try{
  if(!process.argv[2]){
    child=spawn(process.execPath,['rooms.cjs','--host','127.0.0.1','--port',String(port)],
      {cwd:folder,stdio:['ignore','pipe','inherit'],windowsHide:true});
    await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Room host failed');})]);
  }
  browser=await chromium.launch({headless:true,channel:process.env.ECHO_BROWSER||'msedge',args:['--disable-background-timer-throttling',
    '--disable-renderer-backgrounding','--enable-unsafe-swiftshader','--ignore-gpu-blocklist',
    ...(localTLS?['--host-resolver-rules=MAP play.example.test 127.0.0.1','--no-proxy-server']:[])]});
  const make=async(index)=>{
    const p=await browser.newPage({viewport:{width:1366,height:768},ignoreHTTPSErrors:localTLS});
    // Never capture the desktop cursor or change the operator's clipboard.
    // These shims belong to this isolated browser context only.
    await p.addInitScript(()=>{
      let captured=null,copied='';
      Object.defineProperty(document,'pointerLockElement',{get:()=>captured});
      const update=value=>{
        captured=value;
        queueMicrotask(()=>document.dispatchEvent(new Event('pointerlockchange')));
      };
      Element.prototype.requestPointerLock=async function(){update(this);};
      document.exitPointerLock=()=>update(null);
      Object.defineProperty(navigator,'clipboard',{value:{
        writeText:async value=>{copied=value;},readText:async()=>copied,
      }});
    });
    p.setDefaultTimeout(22000);
    p.on('pageerror',e=>{errors.push(e.message);console.log('Page error',e.message.slice(0,240));});
    p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))console.log(m.text().slice(0,260));});
    p.on('websocket',ws=>{
      if(ws.url()!==address.replace(/^http/,'ws')+'play')errors.push('Unexpected socket URL');
      ws.on('framereceived',event=>{
      const o=decodeMessage(event.payload);
      if(o.type==='frame')changes[index].push([o.frame.tick,o.frame.members[0].z,o.frame.members[0].slot,o.frame.phase,o.personal.watch]);
    });});
    return p;
  };
  const shot=async(p,n)=>p.screenshot({path:join(shots,n+'.png'),timeout:30000});
  const a=await make(0);
  // Simulate a stored selection from the last multi-look browser.
  await a.addInitScript(()=>localStorage.setItem('echo-skin','8'));
  await a.goto(address);
  await a.locator('#create:enabled').waitFor();
  assert.equal(await a.innerText('#skinName'),'云悠悠');
  assert.equal(await a.locator('[data-skin]').count(),7);
  await a.locator('#scene[data-model="yun"]').waitFor();
  await a.waitForTimeout(1550);
  await shot(a,'lobby');
  await a.click('#bioTab');
  assert.equal(await a.locator('[data-bio]').count(),5);
  await a.click('[data-bio="4"]');
  await a.locator('#scene[data-model="nurse_b"]').waitFor();
  await shot(a,'bio-lobby');
  await a.click('#humanTab');
  await a.locator('#scene[data-model="yun"]').waitFor();
  assert.equal(await a.evaluate(()=>localStorage.getItem('echo-bio')),'4');
  await a.click('[data-skin="1"]');
  await a.locator('#scene[data-model="fox_gr"]').waitFor();
  await shot(a,'fox');
  await a.click('[data-skin="0"]');
  await a.locator('#scene[data-model="yun"]').waitFor();
  await a.fill('#name','青柠');
  await a.click('#create');
  await a.locator('#roomCode').waitFor();
  assert.equal(await a.evaluate(()=>localStorage.getItem('echo-skin')),'0');
  const id=(await a.textContent('#roomCode')).trim();
  assert.match(id,/^[A-Z0-9]{6}$/);
  console.log('Created private room');
  await a.click('#invite');
  const link=address+'r/'+id;
  await a.waitForFunction(async value=>await navigator.clipboard.readText()===value,link);
  assert.equal(a.url(),link);
  const b=await make(1);
  await b.goto(link);
  await b.locator('#join.primary:enabled').waitFor();
  await b.locator('#inviteInfo').waitFor();
  assert.match(await b.innerText('#inviteCount'),/^1 \/ 12/);
  assert.equal(await b.innerText('#inviteMap'),'日轮古庭');
  assert.equal(await b.inputValue('#code'),id);
  await b.fill('#name','小熊');
  await b.click('[data-skin="2"]');
  await b.locator('#scene[data-model="fox_bl"]').waitFor();
  await b.waitForTimeout(1750);
  await shot(b,'invite');
  await b.click('#join');
  await b.locator('#ready').waitFor();
  await b.click('#ready');
  await a.locator('#players').getByText('小熊').waitFor();
  assert.deepEqual(await a.locator('#players .avatar').allTextContents(),['01','02']);
  await a.click('#bioTab');
  await a.locator('[data-bio="4"][aria-pressed="true"]').waitFor();
  await a.click('[data-bio="1"]');
  await a.locator('#scene[data-model="titan_b"]').waitFor();
  await b.locator('#players li[title*="绿巨人·笑脸"]').waitFor();
  await shot(a,'bio-room');
  await a.click('#humanTab');
  await a.locator('#scene[data-model="yun"]').waitFor();
  await a.waitForTimeout(700);
  await a.click('[data-stage="3"]');
  await b.locator('[data-stage="3"][aria-pressed="true"]:disabled').waitFor();
  await a.waitForTimeout(350);
  await shot(a,'village-room');
  await a.click('[data-stage="1"]');
  await a.click('[data-skin="5"]');
  await a.locator('#scene[data-model="swat"]').waitFor();
  await b.waitForTimeout(850);
  await shot(a,'room');
  console.log('Invite opened with separate storage, two players');
  await a.click('#start');
  await a.locator('#hud').waitFor();
  await b.locator('#hud').waitFor();
  await a.waitForTimeout(220);
  if(await a.isVisible('#resume'))await a.click('#resume');
  await a.locator('#overlay').waitFor({state:'hidden'});
  await a.keyboard.down('w');
  await a.waitForTimeout(640);
  await a.keyboard.up('w');
  await a.keyboard.press('2');
  await a.waitForTimeout(600);
  await shot(a,'live');
  await a.keyboard.press('v');
  await a.waitForTimeout(350);
  await shot(a,'third');
  await a.keyboard.press('v');
  await b.click('#resume');
  await b.waitForTimeout(550);
  await shot(b,'guest');
  await b.keyboard.down('Tab');
  await b.locator('#scoreboard').waitFor();
  assert.equal(await b.locator('#scoreRows tr').count(),12);
  assert.equal(await b.locator('#scoreRows tr.bot').count(),10);
  assert.equal(await b.innerText('#scoreRows tr.me th'),'小熊');
  await shot(b,'scores');
  await b.keyboard.up('Tab');
  await b.locator('#scoreboard').waitFor({state:'hidden'});
  await b.evaluate(()=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:-362})));
  await b.locator('.teammates').getByText('青柠').waitFor({timeout:3200});
  await b.waitForTimeout(240);
  await shot(b,'friends');
  console.log('Both gameplay views active',changes.map(c=>c.at(-1)));
  assert.ok(changes[0].length>2&&changes[1].length>2);
  const [player,guest]=changes;
  const joined=new Map(guest.map(x=>[x[0],x]));
  assert.ok(player.some(v=>v[2]===1&&Math.abs(v[1]-player[0][1])>.2&&joined.has(v[0])&&joined.get(v[0])[1]===v[1]&&joined.get(v[0])[2]===v[2]));
  assert.ok(guest.some(v=>v[4]===1));
  await b.reload();
  await b.locator('#hud').waitFor();
  await b.waitForTimeout(330);
  assert.equal(guest.at(-1)[4],1);
  assert.equal(b.url(),link);
  await b.click('#resume');
  await b.waitForFunction(()=>Number(document.getElementById('infected').textContent)>0,null,{timeout:30000});
  await b.waitForTimeout(770);
  await shot(b,'outbreak');
  assert.ok(changes.every(c=>c.some(v=>v[3]==='fight')));
  await b.keyboard.press('Escape');
  await b.locator('#pause [data-act="leave"]').click();
  await b.locator('#create:enabled').waitFor();
  assert.equal(b.url(),address);
  await b.click('[data-stage="3"]');
  await b.locator('[data-stage="3"][aria-pressed="true"]').waitFor();
  await b.waitForTimeout(520);
  await shot(b,'village-lobby');
  await b.click('#create');
  await b.click('#start');
  await b.locator('#hud').waitFor();
  await b.waitForFunction(()=>document.getElementById('location').textContent==='寂静村');
  if(await b.isVisible('#resume'))await b.click('#resume');
  await b.locator('#overlay').waitFor({state:'hidden'});
  await b.waitForTimeout(750);
  await shot(b,'village-first');
  await b.keyboard.press('v');
  await b.waitForTimeout(500);
  await shot(b,'village-third');
  // Move through the live room. Leave all camera collision and jump physics
  // with the server, including the raised loading platform in front of spawn.
  await b.keyboard.down('w');
  await b.waitForTimeout(820);
  await b.keyboard.press('Space');
  await b.waitForTimeout(500);
  await b.keyboard.up('w');
  await b.waitForTimeout(280);
  await shot(b,'village-platform');
  for(const [movementX,shotName] of [[-423,'village-sign'],[750,'village-clock']]){
    await b.evaluate(movementX=>document.dispatchEvent(new MouseEvent('mousemove',{movementX})),movementX);
    await b.waitForTimeout(320);
    await shot(b,shotName);
  }
  await b.keyboard.press('Escape');
  await b.locator('#pause [data-act="leave"]').click();
  await b.locator('#create:enabled').waitFor();
  // The large town is built by a worker after it is chosen.
  await b.click('[data-stage="4"]');
  await b.waitForTimeout(6500);
  await shot(b,'harbor-lobby');
  await b.click('#create');
  await b.click('#start');
  await b.locator('#hud').waitFor();
  await b.waitForFunction(()=>document.getElementById('location').textContent==='风车港');
  if(await b.isVisible('#resume'))await b.click('#resume');
  await b.locator('#overlay').waitFor({state:'hidden'});
  for(const [key,name] of [['5','三连发步枪'],['g','风暴'],['g','旋风'],['g','三连发步枪'],['g','风暴']]){
    await b.keyboard.press(key);
    await b.waitForFunction(name=>document.getElementById('gear').textContent.includes(name),name);
    // A model is only changed once the last one is up.
    await b.waitForTimeout(420);
  }
  await b.waitForTimeout(500);
  await shot(b,'harbor-first');
  await b.keyboard.press('v');
  await b.waitForTimeout(450);
  await shot(b,'harbor-third');
  await b.keyboard.press('Escape');
  await b.locator('#pause [data-act="leave"]').click();
  await b.locator('#create:enabled').waitFor();
  await b.click('[data-stage="0"]');
  await b.click('#create');
  await b.click('#start');
  await b.locator('#hud').waitFor();
  await b.waitForTimeout(250);
  if(await b.isVisible('#resume'))await b.click('#resume');
  await b.locator('#overlay').waitFor({state:'hidden'});
  await b.waitForTimeout(500);
  await shot(b,'day');
  // This page has an in-memory lock shim. Neither the real cursor nor
  // foreground window focus is touched while testing denial and focus loss.
  await b.evaluate(async()=>{
    const canvas=document.querySelector('#scene'),resume=document.querySelector('#resume');
    const drag=document.querySelector('#dragMode'),request=canvas.requestPointerLock;
    const esc=()=>document.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));
    const blur=()=>window.dispatchEvent(new Event('blur'));
    const check=(pointer,reticle,paused)=>{
      if(!!document.pointerLockElement!==pointer||!document.querySelector('#crosshair').hidden!==reticle||
        (getComputedStyle(canvas).cursor==='none')!==reticle||!document.querySelector('#overlay').hidden!==paused)
        throw Error('Unexpected cursor, crosshair or pause state');
    };
    for(let i=0;i<10;i++){
      check(true,true,false);
      esc();await Promise.resolve();check(false,false,true);
      canvas.requestPointerLock=i%2?()=>Promise.reject(Error('Denied')):
        ()=>{document.dispatchEvent(new Event('pointerlockerror'));};
      resume.click();await Promise.resolve();check(false,false,true);
      if(drag.hidden)throw Error('Missing manual fallback');
      drag.click();check(false,false,false);
      canvas.dispatchEvent(new MouseEvent('mousedown',{button:1,bubbles:true}));
      check(false,true,false);
      canvas.dispatchEvent(new MouseEvent('mouseup',{button:1,bubbles:true}));
      check(false,false,false);
      esc();check(false,false,true);
      // A pending grant arriving after blur must be declined.
      canvas.requestPointerLock=()=>{};
      resume.click();blur();await request.call(canvas);await Promise.resolve();check(false,false,true);
      canvas.requestPointerLock=request;
      resume.click();await Promise.resolve();check(true,true,false);
      blur();await Promise.resolve();check(false,false,true);
      window.dispatchEvent(new Event('focus'));check(false,false,true);
      resume.click();await Promise.resolve();
    }
  });
  assert.deepEqual(errors,[]);
  console.log('Browser test passed. Same room, independent views, synchronized movement and equipment, reload restored the guest seat.');
} catch(e){
  for(const ctx of browser?.contexts()??[])for(const p of ctx.pages())await p.screenshot({path:join(shots,'failed-'+browser.contexts().indexOf(ctx)+'.png')}).catch(()=>{});
  throw e;
}finally{
  await browser?.close();
  if(child&&child.exitCode===null)child.kill();
}

