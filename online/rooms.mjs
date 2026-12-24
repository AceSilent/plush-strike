import {randomBytes,randomInt} from 'node:crypto';
import {RoomGame} from '../echo/room.ts';
import {isStage} from '../echo/classic.ts';
import {encodeFrame,practiceSkins} from './frames.mjs';
import {wireSkin,validSkin,validBio} from './roster.mjs';

const capacity=12;
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const neutral=()=>({live:true,moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0});
const actions=['fire','jump','dash','last','focus','camera','reload','slot1','slot2','slot3','slot4','slot5','slot6','nextModel'];
const validInt=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const bound=(n,limit)=>Number.isFinite(n)?Math.max(-limit,Math.min(limit,n)):0;
const cleanName=value=>typeof value==='string'?[...value.normalize('NFC').replace(/[^\p{L}\p{N} _-]/gu,'').trim()].slice(0,12).join(''):'';
const send=(ws,payload)=>{
  if(ws?.readyState===1 && ws.bufferedAmount<256*1024)ws.send(JSON.stringify(payload));
};
const fail=(ws,message)=>send(ws,{type:'error',message});
function resetInput(seat){
  seat.state=neutral();seat.buttons={};seat.cues=[];seat.ack=0;seat.inputAt=0;
}
function receive(seat,p){
  if(!validInt(p.seq,2147483647)||p.seq<=seat.ack)return;
  seat.ack=p.seq;seat.inputAt=performance.now();
  const v=seat.state;
  v.moveX=Math.sign(bound(p.x,1));v.moveZ=Math.sign(bound(p.z,1));
  v.lookX=bound(v.lookX+bound(p.dx,800),1024);
  v.lookY=bound(v.lookY+bound(p.dy,800),1024);
  v.zoom=Math.sign(bound(v.zoom+bound(p.zoom,1),1));
  v.fire=!!p.fire;
  for(const key of actions)if(p.keys?.[key]===true)seat.buttons[key]=true;
}
function next(seat,now){
  // Movement is held. Mouse motion and button edges are consumed exactly once.
  if(now-seat.inputAt>420)return neutral();
  const result={...seat.state,...seat.buttons};
  seat.state.lookX=seat.state.lookY=seat.state.zoom=0;
  seat.buttons={};
  return result;
}
function publicSeat(p){
  return {id:p.id,name:p.name,skin:p.skin,bio:p.bio,ready:p.ready,online:!!p.ws};
}
export function createHub(){
  const rooms=new Map();
  function code(){
    let c='';
    do{c=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('');}while(rooms.has(c));
    return c;
  }
  function broadcast(r){
    const packet={type:'room',code:r.code,stage:r.stage,host:r.host,players:[...r.seats.values()].map(publicSeat),
      running:!!r.game,serial:r.serial};
    for(const p of r.seats.values())send(p.ws,packet);
  }
  function chooseHost(r){
    const live=[...r.seats.values()].filter(p=>p.ws);
    r.host=live[0]?.id??r.seats.keys().next().value??-1;
    if(r.host>=0)r.seats.get(r.host).ready=true;
  }
  function remove(r,p){
    if(p.ws)p.ws.place=null;
    r.seats.delete(p.id);p.ws=null;
    if(!r.seats.size){r.game?.dispose();rooms.delete(r.code);return;}
    if(r.host===p.id)chooseHost(r);
    broadcast(r);
  }
  function attach(ws,r,p){
    p.ws=ws;p.expiry=0;
    ws.place={r,p};
    resetInput(p);
    if(!r.seats.get(r.host)?.ws)chooseHost(r);
    send(ws,{type:'seat',id:p.id,token:p.token,code:r.code});
    broadcast(r);
    if(r.ended)publish(r,r.game.frame());
  }
  function enter(ws,data){
    if(ws.place)return fail(ws,'请先离开当前房间');
    const creating=data.type==='create';
    if(creating&&rooms.size>=24)return fail(ws,'房间已满，请稍后再试');
    const id=creating?code():String(data.code??'').toUpperCase();
    const r=creating?{code:id,stage:isStage(data.stage)?data.stage:0,host:0,game:null,seats:new Map(),serial:0,steps:0,ended:false}:rooms.get(id);
    if(!r)return fail(ws,'房间不存在或已关闭，请检查房间码');
    if(data.type==='resume'){
      const p=[...r.seats.values()].find(s=>s.token===data.token);
      if(!p)return fail(ws,'重连已过期，请重新加入房间');
      if(p.ws){p.ws.place=null;p.ws.close(4001,'resumed');}
      return attach(ws,r,p);
    }
    if(r.seats.size>=capacity)return fail(ws,'12 个位置都已有人，请稍后再试');
    let index=0;
    const snapshot=r.game?.frame();
    if(snapshot&&!r.ended){
      const open=snapshot.members.filter(q=>!r.seats.has(q.id));
      // Prefer a living player for late joins, without changing teams or
      // resurrecting a defeated avatar.
      index=(open.find(q=>q.hp>0&&!q.infected)??open.find(q=>q.hp>0)??open[0]).id;
    }else while(r.seats.has(index))index++;
    const p={id:index,name:cleanName(data.name)||'队员 '+(index+1),skin:wireSkin(data.skin),
      bio:validBio(data.bio)?data.bio:undefined,
      ready:creating||!!r.game,token:randomBytes(24).toString('hex')};
    if(creating)rooms.set(r.code,r);
    r.seats.set(index,p);
    attach(ws,r,p);
  }
  function message(ws,data){
    if(!data||typeof data!=='object'||Array.isArray(data))return;
    if(data.type==='ping')return send(ws,{type:'pong',at:bound(data.at,1e13)});
    if(data.type==='preview'&&!ws.place){
      const room=rooms.get(data.code);
      return send(ws,{type:'preview',code:data.code,invitation:room?{
        count:room.seats.size,stage:room.stage,running:!!room.game&&!room.ended,
      }:null});
    }
    if(['create','join','resume'].includes(data.type))return enter(ws,data);
    if(!ws.place)return;
    const {r,p}=ws.place;
    if(data.type==='leave'){remove(r,p);return send(ws,{type:'left'});}
    if(data.type==='input'){
      if(r.game&&!r.ended && data.serial===r.serial)receive(p,data);
      return;
    }
    if(r.game&&!r.ended)return fail(ws,'比赛进行中');
    if(data.type==='ready' && p.id!==r.host)p.ready=data.ready===true;
    else if(data.type==='bio'){
      if(!validBio(data.bio))return fail(ws,'生化角色不可用');
      p.bio=data.bio;
    }else if(data.type==='skin'){
      if(!validSkin(data.skin))return fail(ws,'该外观已下架');
      p.skin=data.skin;
    }
    else if(r.host!==p.id)return fail(ws,'只有房主可以操作');
    else if(data.type==='select'&&isStage(data.stage))r.stage=data.stage;
    else if(data.type==='start'){
      const game=new RoomGame(r.stage,randomInt(0x100000000));
      r.game?.dispose();r.game=game;r.ended=false;r.steps=0;r.serial++;
      for(const seat of r.seats.values()){resetInput(seat);seat.ready=true;}
    }else return;
    broadcast(r);
  }
  function publish(r,frame){
    const members=frame.members.map(p=>{
      const seat=r.seats.get(p.id);
      return {...p,skin:seat?.skin??practiceSkins[p.id],name:seat?.name??'陪练 '+(p.id+1)};
    });
    const view=encodeFrame({...frame,members});
    for(const p of r.seats.values()){
      if(!p.ws)continue;
      const me=r.game.personal(p.id);
      send(p.ws,{type:'frame',serial:r.serial,frame:view,personal:{...me,cues:p.cues},ack:p.ack});
      p.cues=[];
    }
  }
  function step(r,now){
    if(!r.game||r.ended)return;
    const commands=new Map();
    for(const p of r.seats.values())if(p.ws)commands.set(p.id,next(p,now));
    if(!commands.size)return;
    r.game.step(commands);
    for(const id of commands.keys()){
      const p=r.seats.get(id);
      for(const cue of r.game.personal(id).cues)if(p.cues.length<12)p.cues.push(cue);
    }
    if(++r.steps%3===0){
      const f=r.game.frame();
      r.ended=f.phase==='end';
      publish(r,f);
    }
  }
  let last=performance.now(),accumulator=0,cleanup=last;
  const timer=setInterval(()=>{
    const now=performance.now();
    accumulator+=Math.min(150,now-last);last=now;
    if(now>=cleanup){
      cleanup=now+1000;
      for(const r of rooms.values())for(const p of r.seats.values())if(!p.ws){
        if(now>p.expiry)remove(r,p);
        else if(p.id===r.host && now>p.expiry-52000&&[...r.seats.values()].some(s=>s.ws)){
          chooseHost(r);broadcast(r);
        }
      }
    }
    while(accumulator>=1000/60){
      for(const r of rooms.values()){
        try{step(r,now);}
        catch(e){
          console.error('Room simulation failed',e);
          for(const p of r.seats.values())fail(p.ws,'本局遇到错误，已返回等候室');
          r.game?.dispose();r.game=null;r.ended=false;
          broadcast(r);
        }
      }
      accumulator-=1000/60;
    }
  },8);
  return {
    connect(ws,invite){
      ws.place=null;ws.alive=true;
      send(ws,{type:'welcome',invite});
      let epoch=performance.now(),count=0;
      ws.on('pong',()=>{ws.alive=true;});
      ws.on('error',()=>ws.terminate());
      ws.on('message',(buf,binary)=>{
        if(binary)return ws.close(1003);
        const now=performance.now();
        if(now-epoch>1000){epoch=now;count=0;}
        if(++count>180)return ws.close(1008,'slow down');
        let data;
        try{data=JSON.parse(buf.toString());}catch{return ws.close(1007);}
        try{message(ws,data);}catch(e){console.error('Room request failed',e);fail(ws,'请求未完成，请重试');}
      });
      ws.on('close',()=>{
        if(!ws.place)return;
        const {r,p}=ws.place;
        if(p.ws!==ws)return;
        p.ws=null;p.expiry=performance.now()+60000;ws.place=null;resetInput(p);
        broadcast(r);
      });
    },
    close(){clearInterval(timer);for(const r of rooms.values())r.game?.dispose();rooms.clear();},
  };
}

