// No live browser, desktop cursor or external resources.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium}=createRequire(resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine','package.json'))('playwright-core');
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:640,height:400}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{if(!request.url().startsWith('file:'))errors.push(request.url());});
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  // Render on demand while exercising the HTML's own input handlers.
  await page.addInitScript(()=>{
    let next,elapsed=0;
    window.requestAnimationFrame=f=>{next=f;return 1;};
    window.advance=n=>{do{const ticks=Math.min(n,12);elapsed+=ticks;next(elapsed*1000/60);n-=ticks;}while(n>0);};
  });
  await page.goto(pathToFileURL(resolve('docs/quality/scale-walk.html')).href);
  const runs=await page.evaluate(()=>{
    const log=[],el=id=>document.getElementById(id);
    const key=(code,pressed)=>window.dispatchEvent(new KeyboardEvent(pressed?'keydown':'keyup',{code,bubbles:true}));
    const press=code=>{key(code,true);key(code,false);};
    const station=i=>el('stops').children[i].click();
    const height=()=>Number(el('telemetry').textContent.match(/([\d.]+) m$/)[1]);
    if(document.querySelector('nav button[aria-pressed=true]').dataset.width!=='45')throw Error('Default width');
    for(const digit of [1,2,3]){
      press('Digit'+digit);advance(1);
      const w=document.querySelector('nav button[aria-pressed=true]').dataset.width;
      if(document.pointerLockElement)throw Error('Unexpected pointer lock');
      const ys=[];
      for(const [i,t] of [[2,110],[7,101],[3,37],[4,39],[5,37],[1,52]]){
        station(i);key('KeyW',true);
        if(i!==2&&i!==7)press('Space');
        advance(t);ys.push(height());
        if(i===1){press('Space');advance(29);ys.push(height());}
        key('KeyW',false);
      }
      press('KeyR');advance(1);ys.push(height());
      log.push({w,ys});
    }
    return log;
  });
  console.log(runs);
  for(const r of runs)assert.deepEqual(r.ys,[4.25,4.5,4.25,2.5,4.25,1.125,2.25,0].map(y=>Number(y.toFixed(2))));
  assert.deepEqual(runs.map(r=>r.w),['36','45','54']);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
