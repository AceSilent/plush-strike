import {createUI,locations} from './ui.js';
import {interpolatePose} from './motion.js';
import {createRenderer} from './render.js';
import {sound,matchAudio} from './match-audio.js';
import {decodeMessage} from '../online/frames.mjs';
import {skinOrDefault,bioOrDefault,validBio} from '../online/roster.mjs';

const canvas=document.getElementById('scene');
const query=new URLSearchParams(location.search);
const load=(name,d='')=>{try{return localStorage.getItem(name)??d;}catch{return d;}};
const save=(name,value)=>{try{localStorage.setItem(name,value);}catch{}};
const savedSeat=value=>{try{
  if(value===undefined)return JSON.parse(sessionStorage.getItem('echo-seat')||'null');
  if(value)sessionStorage.setItem('echo-seat',JSON.stringify(value));else sessionStorage.removeItem('echo-seat');
}catch{}return null;};
const state={page:'home',online:false,reconnecting:false,locked:false,lockFailed:false,dragMode:false,dragging:false,
  name:load('echo-player',''),skin:skinOrDefault(Number(load('echo-skin','0'))),stage:Number(load('echo-stage','0')),
  bio:bioOrDefault(Number(load('echo-bio','0'))),previewBio:false,
  code:(location.pathname.match(/^\/r\/([a-z0-9]{6})\/?$/i)?.[1]||query.get('room')||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6),
  players:[],id:-1,host:-1,running:false,frame:null,personal:null,latency:0,map:null};
let seat=savedSeat(),invite='',socket,retry=0,serial=0,renderer;
if(seat&&state.code&&seat.code!==state.code){savedSeat(null);seat=null;}
const maps=locations.map(async (_,i)=>{
  const r=await fetch('/maps/'+i+'.json');
  if(!r.ok)throw Error('无法加载场景 '+i);
  return r.json();
});
let lastPreview='',lastFrame=null,received=0,latestInput=0,lockRequest=null,lastUI=0;
let seq=0,holding=false,dx=0,dy=0,zoom=0,edges={},pending=[];
const keys=new Set();
const style=()=>state.stage+'-'+state.skin+'-'+(state.previewBio?state.bio:'human');
const redraw=()=>{
  if(renderer&&(state.page!=='game'||!state.frame)&&lastPreview!==style()){
    lastPreview=style();renderer.preview(state.stage,state.skin,state.previewBio?state.bio:undefined);
  }
  ui.render(state);
};
function setMap(stage){
  stage=Number.isInteger(stage)&&maps[stage]?stage:0;
  state.stage=stage;
  save('echo-stage',String(state.stage));
  maps[state.stage].then(map=>{if(state.stage===stage)state.map=map;}).catch(()=>{});
}
const transmit=packet=>{
  if(socket?.readyState===WebSocket.OPEN){socket.send(JSON.stringify(packet));return true;}
  return false;
};
function unlockAudio(){try{sound.init();}catch{}}
function profile(data){
  state.name=data.name?.trim()||'绒球队员';state.skin=skinOrDefault(data.skin);
  save('echo-player',state.name);save('echo-skin',String(state.skin));unlockAudio();
  return {name:state.name,skin:state.skin,bio:state.bio};
}
function release(){
  lockRequest=null;
  state.dragMode=state.dragging=state.locked=state.lockFailed=false;
  if(document.pointerLockElement===canvas)document.exitPointerLock();
  clearInput();
}
function lockFailed(request){
  if(!request||request!==lockRequest||document.pointerLockElement===canvas)return;
  lockRequest=null;
  state.lockFailed=true;
  clearInput();redraw();
}
function play(){
  unlockAudio();
  if(document.pointerLockElement===canvas||lockRequest||!state.online||state.reconnecting)return;
  const request=lockRequest={};
  state.lockFailed=false;
  try{
    if(!canvas.requestPointerLock)return lockFailed(request);
    canvas.requestPointerLock()?.catch(()=>lockFailed(request));
  }catch{lockFailed(request);}
}
function clearInput(){
  ui.scores(false);
  keys.clear();edges={};holding=false;dx=0;dy=0;zoom=0;pending=[];
  if(state.running)transmit({type:'input',serial,seq:++seq,x:0,z:0});
}
function home(code=''){
  release();
  seat=null;savedSeat(null);
  lastFrame=null;serial=0;lastPreview='';
  Object.assign(state,{page:'home',frame:null,personal:null,running:false,id:-1,host:-1,
    players:[],reconnecting:false,code,invitation:null});
  history.replaceState(null,'',code?'/r/'+code:'/');
  redraw();
}
async function copy(){
  const base=invite||(location.hostname==='localhost'?location.origin:'');
  const url=base?base+'/r/'+state.code:state.code;
  let ok=false;
  try{await navigator.clipboard.writeText(url);ok=true;}catch{
    const field=document.createElement('textarea');
    field.value=url;field.style.position='fixed';field.style.top='-30px';
    document.body.append(field);field.select();
    try{ok=document.execCommand('copy');}finally{field.remove();}
  }
  if(ok)ui.message((invite?'邀请链接已复制':base?'本机试玩链接已复制':'房间码已复制')+'  ·  '+state.code);
  else window.prompt(base?'复制以下链接邀请朋友':'复制房间码',url);
}
const ui=createUI({
  preview(stage){setMap(stage);redraw();},
  wardrobe(previewBio){state.previewBio=previewBio;redraw();},
  bio(bio){
    if(!validBio(bio))return;
    if(state.page==='room')return transmit({type:'bio',bio});
    if(state.page!=='home')return;
    state.bio=bio;save('echo-bio',String(bio));redraw();
  },
  skin(value){
    const skin=skinOrDefault(value);
    if(state.page==='room')return transmit({type:'skin',skin});
    if(state.page!=='home')return;
    state.skin=skin;
    save('echo-skin',String(skin));
    redraw();
  },
  create(data){setMap(data.stage);transmit({type:'create',...profile(data),stage:state.stage});},
  join(data){transmit({type:'join',...profile(data),code:data.code.trim().toUpperCase()});},
  select(stage){transmit({type:'select',stage});},
  ready(value){unlockAudio();transmit({type:'ready',ready:!!value});},
  start(){play();transmit({type:'start'});},
  drag(){
    if(!state.lockFailed||!state.running||!state.online||state.reconnecting)return;
    release();state.dragMode=true;redraw();
    ui.message('按住鼠标中键转向和瞄准，松开显示指针，Esc 返回菜单');
  },
  play,copy,
  leave(){transmit({type:'leave'});home();},
});
setMap(state.stage);
redraw();
const ready=createRenderer(canvas,maps).then(r=>{
  renderer=r;lastPreview='';redraw();
}).catch(e=>{console.error(e);ui.message('3D 初始化失败，请启用浏览器硬件加速后刷新');});
let playMatch;
function audio(me,frame){
  if(!sound.ctx||sound.muted)return;
  playMatch??=matchAudio(sound.ctx,sound.masterGain);
  playMatch(frame,me,state.id,state.map?.blocks,serial);
}
function packet(msg){
  switch(msg.type){
    case 'welcome':
      invite=msg.invite;retry=0;state.online=true;
      if(seat){state.reconnecting=true;transmit({type:'resume',...seat});}
      else {
        state.reconnecting=false;
        if(state.code)transmit({type:'preview',code:state.code});
      }
      break;
    case 'preview':
      if(seat||state.page!=='home'||state.code!==msg.code)return;
      state.invitation=msg.invitation;
      if(msg.invitation)setMap(msg.invitation.stage);
      else ui.message('这个房间已关闭，可以更换房间码或新建房间');
      break;
    case 'seat':
      state.id=msg.id;state.code=msg.code;
      state.reconnecting=false;
      seat={code:msg.code,token:msg.token};savedSeat(seat);
      history.replaceState(null,'','/r/'+state.code);
      break;
    case 'room':{
      const myself=msg.players.find(p=>p.id===state.id);
      if(!myself)return;
      state.host=msg.host;state.players=msg.players;
      if(state.stage!==msg.stage)setMap(msg.stage);
      state.name=myself.name;state.skin=skinOrDefault(myself.skin);save('echo-skin',String(state.skin));
      if(validBio(myself.bio)){state.bio=myself.bio;save('echo-bio',String(state.bio));}
      state.running=msg.running;
      if(serial!==msg.serial||!msg.running){
        serial=msg.serial;state.frame=null;state.personal=null;lastFrame=null;pending=[];
        if(!msg.running&&state.page==='game')release();
      }
      state.page=msg.running?'game':'room';
      break;
    }
    case 'frame':{
      if(!seat||!state.running||msg.serial!==serial)return;
      const f=msg.frame,me=msg.personal;
      if(state.frame&&state.frame.phase!=='end'&&f.phase==='end')release();
      if(!state.frame&&f.phase==='end')release();
      try{audio(me,f);}catch{}
      const previous=state.frame, priorView=state.personal;
      lastFrame=previous&&previous.round===f.round&&previous.tick+12>=f.tick?
        {frame:previous,personal:state.personal}:null;
      state.frame=f;state.personal=me;received=performance.now();
      pending=pending.filter(p=>p.seq>msg.ack);
      // Keep the refresh limit for routine motion, but show changes in the
      // round or the surviving teams on the same snapshot as the action.
      if(received-lastUI<55 && previous && previous.phase===f.phase &&
         previous.round===f.round && priorView?.notice===me.notice && priorView?.watch===me.watch &&
         previous.members.length===f.members.length && previous.members.every((p,i)=>{
           const next=f.members[i];
           return p.id===next.id && p.infected===next.infected && !!p.hp===!!next.hp;
         }))return;
      lastUI=received;break;
    }
    case 'pong':state.latency=Math.round(performance.now()-msg.at);break;
    case 'error':
      if(state.reconnecting){home(seat?.code);state.online=true;}
      if(state.page!=='game')release();
      ui.message(msg.message);break;
    default:return;
  }
  redraw();
}
function connect(){
  socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/play');
  socket.onmessage=e=>packet(decodeMessage(e.data));
  socket.onclose=e=>{
    state.online=false;
    if(e.code===4001){home();ui.message('该位置已在另一页恢复，请刷新后重新加入');return;}
    state.reconnecting=!!seat;
    release();redraw();
    setTimeout(connect,Math.min(4000,350*2**Math.min(4,retry++)));
  };
}
connect();
setInterval(()=>transmit({type:'ping',at:performance.now()}),2000);
setInterval(()=>{
  if(!seat&&state.online&&state.page==='home'&&state.code&&state.invitation){
    transmit({type:'preview',code:state.code});
  }
},5000);
const captured=()=>state.locked&&document.pointerLockElement===canvas;
const active=()=>state.running&&(captured()||state.dragMode)&&state.online&&!state.reconnecting&&state.frame?.phase!=='end';
const bindings={KeyQ:'last',KeyR:'reload',KeyV:'camera',KeyE:'focus',Space:'jump',ShiftLeft:'dash',ShiftRight:'dash',
  KeyG:'nextModel',Digit1:'slot1',Digit2:'slot2',Digit3:'slot3',Digit4:'slot4',Digit5:'slot5',Digit6:'slot6'};
function flush(force=false){
  if(!active())return;
  const now=performance.now();
  if(!force&&now-latestInput<15)return;
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  const x=axis('KeyD','KeyA'),z=axis('KeyS','KeyW');
  if(!force&&!dx&&!dy&&!x&&!z&&!holding&&!zoom&&!Object.keys(edges).length&&now-latestInput<150)return;
  if(socket.bufferedAmount>8192)return;
  const event={type:'input',serial,seq:++seq,x,z,dx,dy,zoom,fire:holding,keys:edges};
  if(transmit(event)){
    if(dx||dy)pending.push({seq,dx,dy});
    if(pending.length>120)pending.shift();
    latestInput=now;dx=0;dy=0;zoom=0;edges={};
  }
}
setInterval(()=>flush(),16);
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===canvas){
    // A late grant after blur, disconnect or Esc must not retake the pointer.
    if(!lockRequest&&!state.locked){document.exitPointerLock();return;}
    lockRequest=null;
    state.locked=true;
    state.lockFailed=state.dragMode=state.dragging=false;
  }else if(state.locked)release();
  redraw();
});
document.addEventListener('pointerlockerror',()=>lockFailed(lockRequest));
document.addEventListener('keydown',e=>{
  if(e.code==='Escape'&&(lockRequest||state.locked||state.dragMode)){release();redraw();return;}
  if(!active())return;
  if(e.code==='Tab'&&['prepare','fight'].includes(state.frame?.phase)){
    e.preventDefault();if(!e.repeat)ui.scores(true);return;
  }
  if(e.code==='KeyM'&&!e.repeat){ui.message(sound.toggleMute()?'声音已关闭':'声音已开启');return;}
  const action=bindings[e.code];
  if(!action&&!['KeyW','KeyA','KeyS','KeyD'].includes(e.code))return;
  e.preventDefault();
  if(e.repeat)return;
  keys.add(e.code);
  if(action)edges[action]=true;
  flush(true);
});
document.addEventListener('keyup',e=>{
  if(e.code==='Tab')ui.scores(false);
  if(keys.delete(e.code))flush(true);
});
document.addEventListener('mousemove',e=>{
  if(active()&&(captured()||state.dragging)){
    dx=Math.max(-800,Math.min(800,dx+e.movementX));dy=Math.max(-800,Math.min(800,dy+e.movementY));
  }
});
document.addEventListener('mousedown',e=>{
  if(!active())return;
  if(e.button===1&&state.dragMode){
    e.preventDefault();state.dragging=true;redraw();return;
  }
  if(state.dragMode&&!state.dragging)return;
  if(e.button===0){holding=true;edges.fire=true;}
  if(e.button===2)edges.focus=true;
  flush(true);
});
function stopDrag(){
  if(!state.dragging)return;
  state.dragging=false;holding=false;flush(true);redraw();
}
document.addEventListener('mouseup',e=>{
  if(e.button===1)stopDrag();
  if(e.button===0&&holding){holding=false;flush(true);}
});
canvas.addEventListener('mouseleave',stopDrag);
document.addEventListener('contextmenu',e=>{if(active())e.preventDefault();});
document.addEventListener('wheel',e=>{if(active()){e.preventDefault();zoom=-Math.sign(e.deltaY);flush(true);}}, {passive:false});
function lostFocus(){if(lockRequest||state.locked||state.dragMode){release();redraw();}}
window.addEventListener('blur',lostFocus);
document.addEventListener('visibilitychange',()=>{if(document.hidden)lostFocus();});
const mix=(a,b,t)=>a+(b-a)*t;
const point=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)});
function paint(now){
  requestAnimationFrame(paint);
  if(!renderer||!state.frame||state.page!=='game')return;
  lastPreview='';
  const frame=state.frame,me=state.personal;
  const t=Math.min(1,Math.max(0,(now-received)/50));
  const old=lastFrame?.personal;
  const members=frame.members.map((b,i)=>{
    const a=lastFrame?.frame.members[i];
    if(!a||a.infected!==b.infected||a.hp<=0||b.hp<=0)return b;
    // A turn can cross ±π between packets. Keep a unit direction even
    // when the two received headings happen to be exactly opposite.
    const turn=Math.atan2(a.fz*b.fx-a.fx*b.fz,a.fx*b.fx+a.fz*b.fz);
    const heading=Math.atan2(a.fx,a.fz)+turn*t;
    return {...interpolatePose(a,b,t),...point(a,b,t),fx:Math.sin(heading),fz:Math.cos(heading),
      grounded:t<.9?a.grounded:b.grounded,vy:mix(a.vy??0,b.vy??0,t),speed:mix(a.speed,b.speed,t),
      step:mix(a.step,b.step<a.step?20+b.step:b.step,t)%20,change:mix(a.change,b.change,t)};
  });
  const eye=old&&old.watch===me.watch&&old.first===me.first?point(old.eye,me.eye,t):me.eye;
  const dir=me.dir,s=me.focus?.0016:.003;
  let x=dx,y=dy;
  for(const sent of pending){x+=sent.dx;y+=sent.dy;}
  // Apply the outstanding local mouse deltas to this visual frame only.
  // The next server acknowledgement replaces them with its camera pose.
  const angle=Math.atan2(dir.x,-dir.z)+s*x;
  const pitch=Math.max(-1.43,Math.min(1.43,Math.asin(Math.max(-1,Math.min(dir.y,1)))-s*y));
  const c=Math.cos(pitch);
  const personal=interpolatePose(old,me,t);
  const incoming=frame.incoming,prior=lastFrame?.frame.incoming;
  const air=incoming&&prior&&incoming.index===prior.index?
    {...incoming,eta:mix(prior.eta,incoming.eta,t)}:incoming;
  if(old&&old.watch===me.watch&&old.first===me.first)personal.fov=mix(old.fov,me.fov,t);
  const visualTick=old?mix(Math.max(frame.tick-3,lastFrame.frame.tick),frame.tick,t):frame.tick;
  renderer.draw({...frame,visualTick,members,incoming:air},{...personal,eye,dir:{x:c*Math.sin(angle),y:Math.sin(pitch),z:-c*Math.cos(angle)}},state.id,state.players);
}
ready.then(()=>requestAnimationFrame(paint));
