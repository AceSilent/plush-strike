// Run the packaged server outside both checkouts. No network traffic leaves loopback.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {existsSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createServer,connect} from 'node:net';
import {createServer as createTLS} from 'node:tls';
import {get} from 'node:http';
import WebSocket from 'ws';

const zip=resolve(process.argv[2]),browser=process.argv.includes('--browser');
const root=mkdtempSync(join(tmpdir(),'echo-domain-'));
const ip='127.0.0.1';
const sockets=new Set();
let child,exit,tls;
async function listen(server){
  server.listen(0,ip);
  await once(server,'listening');
  return server.address().port;
}
function deadline(ms=15000){return {signal:AbortSignal.timeout(ms)};}
function http(port,host,path){
  return new Promise((resolve,reject)=>{
    get({host:ip,port,path,headers:{Host:host},...deadline()},response=>{
      const data=[];
      response.on('data',b=>data.push(b));
      response.on('end',()=>resolve({status:response.statusCode,text:Buffer.concat(data).toString()}));
      response.on('error',reject);
    }).on('error',reject);
  });
}
async function open(port,host,origin){
  const ws=new WebSocket('ws://'+ip+':'+port+'/play',{headers:{Host:host},origin,handshakeTimeout:6000});
  sockets.add(ws);
  const receive=async()=>JSON.parse((await once(ws,'message',deadline()))[0].toString());
  const hello=await receive();
  assert.deepEqual(hello,{type:'welcome',invite:origin});
  return async command=>{
    ws.send(JSON.stringify(command));
    const seat=await receive();
    assert.equal(seat.type,'seat');
    return seat;
  };
}
async function testGateway(){
  // A short-lived TLS terminator. Edge resolves the reserved test domain
  // locally, and only the isolated browser contexts trust the test cert.
  let openssl=process.env.OPENSSL||'openssl';
  if(process.platform==='win32'&&!process.env.OPENSSL){
    const git=execFileSync('where.exe',['git.exe'],{encoding:'utf8'}).split(/\r?\n/)[0];
    const candidate=resolve(dirname(git),'../usr/bin/openssl.exe');
    if(existsSync(candidate))openssl=candidate;
  }
  execFileSync(openssl,['req','-new','-x509','-newkey','rsa:2048','-nodes','-days','1',
    '-subj','/CN=play.example.test','-addext','subjectAltName=DNS:play.example.test',
    '-keyout','local.key','-out','local.crt'],{cwd:root,stdio:'pipe',windowsHide:true});
  return createTLS({cert:readFileSync(join(root,'local.crt')),key:readFileSync(join(root,'local.key'))},front=>{
    const backend=connect(port,ip);
    front.once('error',()=>backend.destroy());backend.once('error',()=>front.destroy());
    front.once('close',()=>backend.destroy());backend.once('close',()=>front.destroy());
    front.pipe(backend).pipe(front);
  });
}
let port;
try{
  execFileSync(process.platform==='win32'?'tar.exe':'unzip',process.platform==='win32'?['-xf',zip]:['-q',zip],
    {cwd:root,windowsHide:true});
  const probe=createServer();
  port=await listen(probe);
  await new Promise(done=>probe.close(done));
  let host='play.example.test';
  if(browser){tls=await testGateway();host+=':'+await listen(tls);}
  const origin='https://'+host;
  child=spawn(process.execPath,['rooms.cjs','--port',String(port),'--host',ip,'--origin',origin],
    {cwd:root,stdio:['ignore','pipe','inherit'],windowsHide:true});
  exit=once(child,'exit');
  const [line]=await Promise.race([once(child.stdout,'data',deadline(30000)),exit.then(()=>{throw Error('Startup failed');})]);
  assert.equal(line.toString().trim(),'Echo rooms ready '+origin);
  const page=await http(port,host,'/r/ABCD23');
  assert.equal(page.status,200);assert.match(page.text,/毛绒反击/);
  assert.equal(page.text,(await http(port,host,'/')).text);
  for(const path of ['/rooms.cjs','/.env','/gear/6.json','/r/ABC','/../tools/echo.mjs']){
    assert.equal((await http(port,host,path)).status,404,path);
  }
  for(const alt of [ip,'localhost','other.example.test']){
    assert.equal((await http(port,alt,'/')).status,403);
  }
  for(const stage of [0,1,2,3]){
    const map=JSON.parse((await http(port,host,'/maps/'+stage+'.json')).text);
    assert.ok(map.parts.length>20&&map.blocks.length>5&&map.holds.length>2);
  }
  for(let i=0;i<6;i++)assert.equal((await http(port,host,'/gear/'+i+'.json')).status,200);
  for(const [name,from] of [[host,'https://other.example.test'],[ip,origin],[host,'http://'+host],[host,undefined]]){
    await assert.rejects(open(port,name,from),/socket hang up|ECONNRESET|closed before/i);
  }
  const a=await open(port,host,origin),b=await open(port,host,origin);
  const own=await a({type:'create',name:'A',stage:0});
  const guest=await b({type:'join',name:'B',code:own.code});
  assert.equal(guest.code,own.code);assert.notEqual(guest.id,own.id);
  console.log('Isolated ZIP passed: domain, room routes, host/origin rejection, maps, equipment and two seats.');
  if(browser){
    const edge=spawn(process.execPath,['tools/test-web.mjs',origin+'/','--local-tls'],{stdio:'inherit',windowsHide:true});
    assert.equal((await once(edge,'exit'))[0],0);
    console.log('Local TLS browser test passed: HTTPS room invitation and same-domain WSS.');
  }
}finally{
  for(const s of sockets)s.terminate();
  tls?.close();
  if(child&&child.exitCode===null)child.kill();
  if(exit)await exit;
  if(dirname(root)===resolve(tmpdir())&&root.startsWith(join(tmpdir(),'echo-domain-'))){
    rmSync(root,{recursive:true,force:true,maxRetries:3});
  }
}
