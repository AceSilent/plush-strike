import {createServer} from 'node:http';
import {isIP} from 'node:net';
import {extname,join} from 'node:path';
import {readdirSync,readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {WebSocketServer} from 'ws';
import {initSim} from '../.echo/sdk.ts';
import {stages} from '../echo/classic.ts';
import {weapons} from '../echo/equipment.ts';
import {harbor} from '../echo/harbor.ts';
import {createHub} from './rooms.mjs';

const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png',
  '.webp':'image/webp','.jpg':'image/jpeg','.glb':'model/gltf-binary','.ico':'image/x-icon','.bin':'application/octet-stream'};
const option=(name,def)=>{const i=process.argv.indexOf('--'+name);return i<0?def:process.argv[i+1];};
const port=Number(option('port',process.env.PORT||4396));
const host=option('host',process.env.PLUSH_HOST||'127.0.0.1');
function publicOrigin(value){
  if(value==='')return '';
  const u=new URL(value);
  if(u.protocol!=='https:'||u.pathname!=='/'||u.search||u.hash||u.username||u.password||
     isIP(u.hostname.replace(/^\[|\]$/g,''))||!u.hostname.includes('.')||u.hostname.endsWith('.localhost')||
     !u.hostname.split('.').every(s=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(s))){
    throw new Error('PLUSH_ORIGIN requires a public https domain without a path.');
  }
  return u.origin;
}
const origin=publicOrigin(option('origin',process.env.PLUSH_ORIGIN||''));
const hosts=new Set(origin?[new URL(origin).host]:['localhost','127.0.0.1','[::1]'].map(s=>port===80?s:s+':'+port));
function files(){
  // Only serve the build directory from this release, never a workspace path.
  const root=join(process.cwd(),'www'),cache=new Map();
  function put(path,raw){
    cache.set(path,{raw,gzip:raw.length>900?gzipSync(raw):null,type:mime[extname(path)]});
  }
  for(const file of readdirSync(root,{recursive:true})){
    if(!Object.hasOwn(mime,extname(file)))continue;
    put('/'+file.replaceAll('\\','/'),readFileSync(join(root,file)));
  }
  for(const [stage,a] of stages.entries()){
    const parts=[];
    // The browser builds the harbour itself from the same factory.
    if(a!==harbor)a.draw((spec,pose)=>parts.push([spec,pose]));
    put('/maps/'+stage+'.json',Buffer.from(JSON.stringify({parts,daylight:a.daylight,sconces:a.sconces,holds:a.holds,drops:a.drops,blocks:a.blocks,halfExtent:a.halfExtent})));
  }
  for(let i=0;i<weapons.length;i++)put('/gear/'+i+'.json',readFileSync(join(process.cwd(),'Gear',i+'.json')));
  return cache;
}
async function start(){
  await initSim();
  const bundle=files();
  function validHost(req){return hosts.has(req.headers.host?.toLowerCase());}
  const server=createServer((req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; connect-src 'self' ws: wss: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
    if(!validHost(req)||!['GET','HEAD'].includes(req.method)){res.writeHead(403);return res.end();}
    const path=req.url.split('?')[0];
    if(path==='/favicon.ico'){res.writeHead(204);return res.end();}
    const file=bundle.get(path==='/'||/^\/r\/[a-z0-9]{6}\/?$/i.test(path)?'/index.html':path);
    if(!file){res.writeHead(404);return res.end();}
    const gzip=file.gzip&&/\bgzip\b/.test(req.headers['accept-encoding']??'');
    const body=gzip?file.gzip:file.raw;
    res.writeHead(200,{'Content-Type':file.type,'Content-Length':body.length,'Cache-Control':path.startsWith('/assets/')?
      'public, max-age=86400, immutable':'no-cache',Vary:'Accept-Encoding',...(gzip?{'Content-Encoding':'gzip'}:{})});
    res.end(req.method==='HEAD'?undefined:body);
  });
  const sockets=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:{
    clientNoContextTakeover:true,serverNoContextTakeover:true,threshold:640,
    zlibDeflateOptions:{level:2},concurrencyLimit:6,
  }});
  const hub=createHub();
  server.on('upgrade',(req,socket,head)=>{
    const from=req.headers.origin;
    if(req.url!=='/play'||sockets.clients.size>=200||!validHost(req)||
       from!==(origin||'http://'+req.headers.host)){
      socket.destroy();return;
    }
    sockets.handleUpgrade(req,socket,head,ws=>hub.connect(ws,origin));
  });
  const ping=setInterval(()=>{
    for(const ws of sockets.clients){
      if(!ws.alive){ws.terminate();continue;}
      ws.alive=false;ws.ping();
    }
  },12500);
  server.on('error',err=>{console.error(err.message);process.exit(1);});
  server.listen(port,host,()=>{
    console.log('Echo rooms ready',origin||'http://localhost:'+port);
  });
  function close(){
    clearInterval(ping);hub.close();
    for(const ws of sockets.clients)ws.terminate();
    sockets.close();server.close();
  }
  process.once('SIGINT',close);process.once('SIGTERM',close);
}
start().catch(e=>{console.error(e);process.exit(1);});

