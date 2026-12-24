// Run after echo:online-build. Only the browser's private replay frame changes.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {decodeMessage,encodeFrame} from '../online/frames.mjs';
import {lookOf} from '../online/roster.mjs';
const {chromium}=createRequire(resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine','package.json'))('playwright-core');
const folder=resolve('.echo/Online'),shots=join(folder,'check');
mkdirSync(shots,{recursive:true});
const port='4398',origin='http://127.0.0.1:'+port;
const host=spawn(process.execPath,['rooms.cjs','--host','127.0.0.1','--port',port],
  {cwd:folder,stdio:['ignore','pipe','inherit'],windowsHide:true});
let browser,socket;
try{
  await Promise.race([once(host.stdout,'data'),once(host,'exit').then(()=>{throw Error('Host unavailable');})]);
  socket=new WebSocket('ws://127.0.0.1:'+port+'/play',{origin});
  const sample=await new Promise((resolve,reject)=>{
    const send=msg=>socket.send(JSON.stringify(msg));
    socket.on('error',reject);
    socket.on('message',data=>{
      const msg=decodeMessage(data.toString());
      if(msg.type==='welcome')send({type:'create',stage:0,name:'试装',skin:0});
      if(msg.type==='seat')send({type:'start'});
      if(msg.type==='frame')resolve(msg);
      if(msg.type==='error')reject(Error(msg.message));
    });
    setTimeout(()=>reject(Error('No room frame')),10000).unref();
  });
  socket.close();
  browser=await chromium.launch({headless:true,channel:process.env.ECHO_BROWSER||'msedge',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',e=>{if(e.type()==='error'||e.text().includes('载入失败'))errors.push(e.text());});
  await p.addInitScript(()=>{
    window.WebSocket=class {
      static OPEN=1;
      readyState=1;
      constructor(){
        window.playRecord=o=>this.onmessage({data:JSON.stringify(o)});
        queueMicrotask(()=>window.playRecord({type:'welcome',invite:''}));
      }
      send(){}
    };
  });
  await p.goto(origin);
  await p.locator('#scene[data-model="yun"]').waitFor();
  await p.addStyleTag({content:'#overlay{display:none!important}'});
  let tick=1200;
  for(const [watch,mother] of [[0,true],[1,true],[0,false],[1,false],[2,false]]){
    await p.evaluate(id=>{
      const players=[{id,online:true,ready:true,skin:0,name:'试装'}];
      window.playRecord({type:'seat',id,code:'STUDIO',token:'test'});
      window.playRecord({type:'room',host:id,stage:0,players,running:true,serial:1});
    },watch);
    const key=lookOf({id:watch,mother,infected:true});
    const loaded=p.waitForResponse(r=>r.url().includes('/assets/'+key+'-')&&r.ok());
    for(const swing of [0,10]){
      const hp=mother?5000:2000;
      // Keep the same camera and spawn for comparison. Swap only the seat
      // numbers, including the former occupant of the camera position.
      const members=sample.frame.members.map(m=>m.id!==0?{...m,id:m.id===watch?0:m.id}:
        {...m,id:watch,infected:true,mother,hp,maxHp:hp,swing}).sort((a,b)=>a.id-b.id);
      const frame=encodeFrame({...sample.frame,tick:tick+=15,phase:'fight',left:9000,members});
      const personal={...sample.personal,watch,first:true,cues:[],notice:''};
      await p.evaluate(o=>window.playRecord(o),{...sample,frame,personal,serial:1});
      if(!swing)await (await loaded).finished();
      await p.waitForTimeout(swing?130:720);
      await p.screenshot({path:join(shots,'hands-'+key+(swing?'-reach':'')+'.png')});
      assert.deepEqual(errors,[]);
    }
    console.log('Verified first-person replay',key);
  }
}finally{
  socket?.terminate();
  await browser?.close();
  if(host.exitCode===null)host.kill();
}
