import {noticeDistance,turnDelay} from './opening.ts';
import type {Star} from './stardust.ts';
import {bonus,bloomTicks,collect,grow,life,shed} from './evolution.ts';
import {cameraRotation,math,pushCue,rng,rotateAngles,type PlushBioView} from '../.echo/sdk.ts';
import {fieldFor,dist2,radius,type Arena,type Field,type Spot} from './arena.ts';
import {stairY,stairReach} from './stair-view.ts';
import {fabricTicks,soundWindow,readContacts,type Contact} from './contact.ts';
import {bioModels} from './bio-looks.ts';
import {sunCourt} from './sun-court.ts';
import {bellStreet} from './bell-street.ts';
import {moonHouse} from './moon-house.ts';
import {silentVillage,village36} from './silent-village.ts';
import {harbor} from './harbor.ts';
import {firstArrival,interval} from './delivery.ts';
import {createKit,refill,updateKit,type Input,type Kit,type World} from './kit.ts';
import {copyRack,createRack,slots,weaponId,weaponIn,weapons} from './equipment.ts';
import type {View} from './game.ts';

// Stage IDs are saved and sent over the wire. Append new stages to retain
// existing recordings and preserve the priority of earlier map shortcuts.
export const stages=[sunCourt,moonHouse,bellStreet,silentVillage,harbor] as const;
export type Stage=0|1|2|3|4;
export function isStage(value:unknown):value is Stage{
  return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<stages.length;
}
export function selectedStage(input:Input):Stage|undefined{
  return input.harbor?4:input.silentVillage?3:input.bellStreet?2:input.moonHouse?1:input.sunCourt?0:undefined;
}
export const players=12, rounds=9, preparation=20*60, survival=160*60, breakTicks=6*60;
// The two previous layouts are only for replaying historical matches in tests.
// Seat IDs that share an initial hold differ by the number of holds, so
// each has a stable corner even when a client takes over another seat.
type Formation='patrol'|'triangle'|'legacy';
const positions=new Map([...stages,village36].map(a=>[a,a.holds.map(h=>[
  {x:h.x-.8,y:h.y,z:h.z-.46},
  {x:h.x+.8,y:h.y,z:h.z-.46},
  {x:h.x,y:h.y,z:h.z+.92},
])]));
// Guards need the crossfire of the next hold. On a small map that covers all
// of them. A town is too wide, so each round is fought over one district.
const muster=(a:Arena,id:number,offset:number)=>{
  const n=a.district??a.holds.length;
  return offset-offset%n+(id+offset)%n;
};
type Phase='prepare'|'fight'|'result'|'end';
const root={yawW:1,yawY:0,pitchX:-.031};
const at=(a:Spot,h:number):Spot=>({x:a.x,y:a.y+h,z:a.z});
const delta=(b:Spot,a:Spot)=>math.sub(b,a);
const length=(x:number,z:number)=>Math.sqrt(x*x+z*z);
const between=(a:Spot,b:Spot)=>Math.sqrt(dist2(a,b)+(a.y-b.y)**2);
const humanHealth=100;
function participant(p:Spot,id:number,goal:number){
  return {id,x:p.x,y:p.y,z:p.z,vy:0,grounded:true,fx:0,fz:-1,speed:0,goal,
    infected:false,mother:false,hp:humanHealth,maxHp:humanHealth,frags:0,tags:0,score:0,losses:0,
    path:[] as number[],repath:0,stuck:0,cool:0,wind:0,flash:0,slow:0,driftX:0,driftZ:0,
    dash:0,sprint:0,immobile:0,change:0,dead:0,step:0,shield:0,swing:0,
    target:-1,heat:0,stock:14+id%5,away:0};
}
export type Actor=ReturnType<typeof participant> & {growth?:number;bloom?:number};
// The stage number stays stable. Older village saves contain navigation
// indices for the 36 m field, so those matches retain that field across rounds.
export function matchArena(m:{stage:Stage;villageWidth?:54}){
  return m.stage===3&&!m.villageWidth?village36:stages[m.stage];
}
function initial(stage:Stage,modern=true,staggered=modern,corners=staggered,expanded=true){
  const layout=stage===3&&expanded?{villageWidth:54 as const}:{};
  const a=matchArena({stage,...layout});
  return {stage,phase:'prepare' as Phase,round:1,blue:0,red:0,left:preparation,age:0,
    ...layout,
    ...(modern?{stars:[] as Star[]}:{}),
    ...(staggered?{opening:'staggered' as const}:{}),
    ...(corners?{pursuit:'corners' as const}:{}),
    members:a.spawns.map((p,i):Actor=>{
      const member:Actor=participant(p,i,muster(a,i,0));
      if(modern){member.growth=0;member.bloom=0;}
      return member;
    }),aim:{...root},
    focus:false,drop:-1,nextDrop:0,dropTime:0,events:[] as {from:number;to:number;time:number}[],
    notice:'',noticeTime:0,reason:'',watch:0,playerHit:0};
}
export type Match=ReturnType<typeof initial> & {fx?:Contact[];bio?:number};
// Offline records retain the original player fields on Match. A room gives
// each occupied seat its own copy of just these fields, sharing all actors.
export type Panel=Pick<Match,'aim'|'watch'|'focus'|'notice'|'noticeTime'|'playerHit'>;
export type Controller={panel:Panel;kit:Kit;cues?:string[]};
type Seats=readonly (Controller|null)[];
function cue(w:World,c:Controller,kind:Parameters<typeof pushCue>[1],at:Spot){
  pushCue(w,kind,at);
  c.cues?.push(kind);
}
export function roundKit(old?:Kit){
  const kit:Kit=createKit();
  kit.first=old?.first??true;
  if(old){kit.slot=old.slot;kit.last=old.last;}
  // The chosen models carry over. Every magazine starts the round full.
  if(old?.rack){kit.rack={...createRack(),pick:[...old.rack.pick]};refill(kit);}
  return kit;
}

export function startMatch(w:World,stage:Stage,previous?:Match,modern=!previous||!!previous.stars,
    staggered=previous?previous.opening==='staggered':modern,
    corners=previous?previous.pursuit==='corners':staggered,
    expanded=previous?previous.villageWidth===54:corners){
  const m:Match=initial(stage,modern,staggered,corners,expanded),a=matchArena(m);
  if(w.match?.bio!==undefined)m.bio=w.match.bio;
  if(previous){
    m.round=previous.round+1;m.red=previous.red;m.blue=previous.blue;
    for(const p of m.members){
      const old=previous.members[p.id]!;
      p.frags=old.frags;p.tags=old.tags;p.score=old.score;p.losses=old.losses;
    }
  }
  // Spread the squad across multiple accessible perches each round.
  const offset=Math.floor(rng.nextRandom(w)*a.holds.length);
  m.nextDrop=Math.floor(rng.nextRandom(w)*a.drops.length);
  for(const p of m.members)p.goal=muster(a,p.id,offset);
  w.match=m;
  w.kit=roundKit(w.kit);
  w.cues=[];
  pushCue(w,'wave',m.members[0]!);
  return m;
}
function notice(m:Panel,text:string,duration=112){
  m.notice=text;m.noticeTime=duration;
}
function gain(w:World,seats:Seats,p:Actor,star:boolean){
  const c=seats[p.id];
  if(!c)return;
  notice(c.panel,p.growth===2?'进化成功  ·  生命 +1000':(star?'拾取星星':'同化成功')+'  ·  进化 1/2',110);
  cue(w,c,'alert',p);
}
function convert(w:World,seats:Seats,v:Actor,source?:Actor){
  v.infected=true;v.mother=!source;v.maxHp=v.mother?5000:2000;v.hp=v.maxHp;
  v.path=[];v.target=-1;v.repath=0;v.slow=0;v.wind=0;v.dash=0;v.cool=0;
  v.change=v.mother?39:47;v.shield=v.change;v.swing=0;v.immobile=0;
  if(source){
    source.tags++;source.score++;v.losses++;
    for(const [id,c] of seats.entries())if(c){
      if(id===source.id)notice(c.panel,'同化成功  +1');
      else if(id===v.id)notice(c.panel,'阵营转换  ·  追上幸存者',155);
      else if(!c.panel.noticeTime)notice(c.panel,'第 '+(v.id+1)+' 号队员已被同化',72);
    }
  }
  if(source&&grow(source))gain(w,seats,source,false);
  const c=seats[v.id];
  if(c){c.panel.focus=false;c.kit.kick=0;c.kit.sound='';cue(w,c,'bite',v);}
}
function outbreak(w:World,m:Match,seats:Seats){
  m.phase='fight';m.left=survival;
  const i=Math.floor(rng.nextRandom(w)*players);
  let j=Math.floor(rng.nextRandom(w)*(players-1));
  if(j>=i)j++;
  convert(w,seats,m.members[i]!);convert(w,seats,m.members[j]!);
  for(const [id,c] of seats.entries())if(c){
    const p=m.members[id]!;
    notice(c.panel,p.infected?'你成为了母体':'两名母体已经出现',134);
    cue(w,c,'alert',p);
  }
}
function finish(w:World,m:Match,seats:Seats,blue:boolean,reason:string){
  if(blue)m.blue++;else m.red++;
  m.reason=reason;m.left=breakTicks;
  m.phase=m.round===rounds?'end':'result';
  for(const p of m.members){
    if(p.infected!==blue)p.score+=blue?2:1;
    p.speed=0;p.dash=0;p.sprint=0;p.flash=0;p.change=0;p.swing=0;
  }
  m.events=[];
  delete m.fx;
  if(m.stars)m.stars.length=0;
  for(const [id,c] of seats.entries())if(c){
    const p=m.members[id]!;
    c.panel.focus=false;c.panel.notice='';c.panel.noticeTime=0;
    c.kit.sound='';c.kit.kick=0;
    cue(w,c,p.infected!==blue?'won':'lost',p);
  }
}
export function matchCamera(m:Match,k:Kit,f:Field,panel:Panel=m,id=0){
  const p=m.members[panel.watch]!,q=cameraRotation(panel.aim);
  const dir=math.rotate(q,{x:0,y:0,z:-1});
  const lift=p.infected?1.44:1.39;
  const head={x:p.x,y:stairY(f.arena,p)+lift,z:p.z};
  if(k.first && panel.watch===id)return {eye:head,dir,q,first:true};
  const offset=math.rotate(q,{x:.59,y:.57,z:3.54});
  const reach=f.clip(head,offset,stairReach(f.arena,p,offset,lift,.16),.16);
  if(reach<.28)return {eye:head,dir,q,first:true};
  return {eye:math.add(head,math.scale(offset,reach)),dir,q,first:false};
}
// Each model has a distinct arcade response (equipment.ts). Team shots use
// the same world occlusion and hit events as the local player's pulse.
// Contacts carry the weapon ID. For the six original models it is the slot.
function shot(w:World,m:Match,a:Actor,slot:number){
  if(!m.pursuit||w.legacyContact)return;
  (m.fx??=[]).push({tick:w.tick,kind:'shot',from:a.id,to:-1,slot,strong:false,
    x:a.x,y:a.y+1.35,z:a.z,nx:0,ny:0,nz:0});
}
function tag(w:World,m:Match,seats:Seats,a:Actor,b:Actor,power:number,point?:Spot,pivot=1.15){
  if(b.hp<=0||!b.infected||b.shield)return;
  const source=seats[a.id],victim=seats[b.id];
  b.hp=Math.max(0,b.hp-power);b.flash=6;b.slow=Math.min(14,b.slow+6);
  let shove=(source ? 1 : .52)*Math.min(4.4,1.2+power/120);
  const span=Math.max(.01,Math.sqrt(dist2(a,b)));
  if(m.pursuit&&!w.legacyContact){
    const slot=source?weaponId(source.kit):0,strong=!!source&&power>=300;
    // Isolated player hits have a distinct first step. Sustained hits and
    // simultaneous teammates cannot compound this into a permanent stun.
    const repeat=m.fx?.some(e=>e.to===b.id&&seats[e.from]&&w.tick-e.tick<12);
    if(source)shove=repeat?Math.min(3.1,shove):strong?(b.mother?8.4:9.4):(b.mother?4.7:5.4);
    const hit=point??{x:b.x+(a.x-b.x)/span*.48,y:b.y+pivot,z:b.z+(a.z-b.z)/span*.48};
    const normal=delta(hit,at(b,pivot)),n=Math.max(.001,math.length(normal));
    (m.fx??=[]).push({tick:w.tick,kind:'impact',from:a.id,to:b.id,slot,strong,...hit,
      nx:normal.x/n,ny:normal.y/n,nz:normal.z/n});
  }
  // A smaller simultaneous impulse should not erase the larger response.
  if(!m.pursuit||shove>=length(b.driftX,b.driftZ)||!m.fx?.some(e=>e.to===b.id&&e.tick===w.tick&&e.from!==a.id&&seats[e.from])){
    b.driftX=(b.x-a.x)/span*shove;b.driftZ=(b.z-a.z)/span*shove;
  }
  b.immobile=0;
  m.events.push({from:a.id,to:b.id,time:5});
  if(source){
    source.panel.playerHit=9;w.facts.hits++;
    cue(w,source,'hit',at(b,1.15));
  }
  if(victim&&!b.heat){cue(w,victim,'bite',b);b.heat=21;}
  if(!b.hp){
    if(m.stars)shed(m,b,fieldFor(matchArena(m)));
    b.dead=42;b.losses+=2;b.speed=0;b.path=[];a.frags++;a.score++;
    if(source){notice(source.panel,'击败感染者  +1');w.facts.defeats++;cue(w,source,'defeat',b);}
    if(victim)notice(victim.panel,'本轮出局  ·  正在观战',160);
  }
}
function pulse(w:World,m:Match,seats:Seats,me:Actor,f:Field){
  const c=seats[me.id]!,k=c.kit;
  const {eye,dir}=matchCamera(m,k,f,c.panel,me.id);
  w.facts.shots++;cue(w,c,'shot',at(me,1.35));
  shot(w,m,me,weaponId(k));
  const item=weaponIn(k);
  const stop=f.clip(eye,dir,52);
  let closest=stop,chosen:Actor|undefined,pivot=0;
  for(const a of m.members){
    if(!a.infected||!a.hp||a.shield)continue;
    for(const h of [.53,1.24]){
      const v=delta(at(a,h),eye),l=math.dot(v,dir);
      const r=(a.mother?.57:.51)+item.spread;
      const disc=r*r-math.dot(v,v)+l*l;
      if(disc<0||l<0)continue;
      const depth=Math.max(0,l-Math.sqrt(disc));
      if(depth>=closest)continue;
      const shoulder=at(me,1.34);
      if(f.clip(shoulder,delta(math.add(eye,math.scale(dir,depth)),shoulder))<.999)continue;
      closest=depth;chosen=a;pivot=h;
    }
  }
  if(chosen)tag(w,m,seats,me,chosen,item.impact,math.add(eye,math.scale(dir,closest)),pivot);
}
function visible(f:Field,p:Spot,q:Spot){
  const eye=at(p,1.32);
  return f.clip(eye,delta(at(q,1.15),eye))>=.999;
}
function swipe(w:World,m:Match,seats:Seats,p:Actor,f:Field){
  if(p.change||p.cool)return;
  p.cool=39;p.swing=21;
  let target:Actor|undefined,near=1.78;
  for(const q of m.members){
    if(q.infected||!q.hp)continue;
    const d=between(p,q);
    if(d>near || ((q.x-p.x)*p.fx+(q.z-p.z)*p.fz)<.25*d || !visible(f,p,q))continue;
    target=q;near=d;
  }
  if(target)convert(w,seats,target,p);
}
function travel(p:Actor,f:Field,x:number,z:number,speed:number,jump:boolean,partner?:Actor){
  const beforeX=p.x,beforeZ=p.z;
  const size=Math.max(1,length(x,z));
  const pace=speed/size*(p.slow?.72:1)*(p.dash?1.52:1);
  let dx=(x*pace+p.driftX)/60,dz=(z*pace+p.driftZ)/60;
  if(partner){
    // Preserve the tangential motion when two large dolls share a stair.
    // Never push an actor backwards or teleport it through a side wall.
    const u=partner.x-p.x,v=partner.z-p.z,r=length(u,v);
    if(r>0){
      const excess=(dx*u+dz*v)/r-Math.max(0,r-.77);
      if(excess>0){dx-=excess*u/r;dz-=excess*v/r;}
    }
  }
  f.move(p,dx,dz,jump,p.infected);
  p.driftX*=.81;p.driftZ*=.81;
  if(Math.abs(p.driftX)<.001)p.driftX=0;
  if(Math.abs(p.driftZ)<.001)p.driftZ=0;
  p.speed=60*length(p.x-beforeX,p.z-beforeZ);
  p.step=(p.step+p.speed/60)%20;
  p.immobile=p.speed<.025?p.immobile+1:0;
  if(p.infected && p.immobile>180 && p.immobile%30===0)p.hp=Math.min(p.maxHp,p.hp+125);
}
function user(w:World,m:Match,seats:Seats,p:Actor,f:Field,input:Input){
  const c=seats[p.id]!,k=c.kit,panel=c.panel;
  if(input.camera){k.first=!k.first;panel.focus=false;}
  if(input.focus&&!p.infected&&p.hp>0){panel.focus=!panel.focus;k.first=true;}
  const sensitivity=panel.focus?.0016:.003;
  panel.aim=rotateAngles(panel.aim,-input.lookX*sensitivity,-input.lookY*sensitivity);
  if(!p.hp){
    if(panel.watch===p.id||!m.members[panel.watch]!.hp||input.fire&&!k.held){
      for(let i=1;i<=players;i++){
        const j=(panel.watch+i)%players;
        if(m.members[j]!.hp){panel.watch=j;break;}
      }
    }
    k.held=!!input.fire;
    return;
  }
  const heading=math.rotate({x:0,y:panel.aim.yawY,z:0,w:panel.aim.yawW},{x:0,y:0,z:-1});
  p.fx=heading.x;p.fz=heading.z;
  if(input.dash&&!p.sprint&&!p.change){
    p.dash=p.infected?45:14;p.sprint=p.infected?390:216;panel.focus=false;
    cue(w,c,'dash',p);
  }
  const u=input.moveX,v=-input.moveZ || (p.dash&&!u?1:0);
  const prev=p.step;
  travel(p,f,-p.fz*u+p.fx*v,p.fx*u+p.fz*v,p.infected?5.84:panel.focus?3.3:5,!!input.jump);
  if(p.grounded&&Math.floor(prev/.96)!==Math.floor(p.step/.96))cue(w,c,p.infected?'mutant-step':'footstep',p);
  if(p.infected){
    if(input.fire)swipe(w,m,seats,p,f);
  }else{
    updateKit(w,k,input,()=>pulse(w,m,seats,p,f));
    if(k.sound)c.cues?.push(k.sound);
    if(k.swap||k.reload)panel.focus=false;
  }
}
const routeCost=(p:Spot,q:Spot)=>dist2(p,q)+4*(q.y-p.y)**2;

// At a ledge, moving one step towards a different guard can immediately
// reveal the original one again. Don't reverse if that first step would
// undo the decision. Moving opponents, a conversion and a lost route all
// require fresh choices. No extra timers or path state survive the tick.
function wouldDoubleBack(f:Field,p:Actor,old:Actor,next:Actor){
  if(!p.grounded||!p.path.length||!old.hp||old.infected||old.speed||next.speed)return false;
  if(routeCost(p,old)>=routeCost(p,next)||visible(f,p,old)||!visible(f,p,next))return false;
  function lead(path:number[]){
    for(const i of path){
      const node=f.nodes[i]!;
      if(dist2(node,p)>.25)return node;
    }
  }
  const a=lead(p.path);
  if(!a)return false;
  const route=f.path(p,next,true),b=lead(route);
  if(!b||(a.x-p.x)*(b.x-p.x)+(a.z-p.z)*(b.z-p.z)>=-.5*Math.sqrt(dist2(p,a)*dist2(p,b)))return false;
  // Three half-metre nodes cover the next 12-tick decision interval and
  // the offset from the nearest node. Ignore remote, speculative turns.
  for(let i=0;i<Math.min(3,route.length);i++){
    const at=f.nodes[route[i]!]!;
    const value=(q:Actor)=>routeCost(at,q)+(visible(f,at,q)?0:60);
    if(value(old)<.9*value(next))return true;
  }
  return false;
}
function nearest(m:Match,p:Actor,f:Field){
  const sight=m.opening&&!p.infected?noticeDistance(p.id,m.round,survival-m.left,m.stage):480;
  let selected=-1,best=Infinity;
  for(const a of m.members){
    if(a.infected===p.infected||!a.hp)continue;
    const cost=routeCost(p,a);
    if(cost>=best)continue;
    if(!p.infected && (cost>sight||!visible(f,p,a)))continue;
    const value=(p.infected && !visible(f,p,a)?cost+60:cost)*(p.target===a.id?.9:1);
    if(value<best){selected=a.id;best=value;}
  }
  if(m.pursuit&&p.infected&&p.target>=0&&selected>=0&&selected!==p.target&&
    wouldDoubleBack(f,p,m.members[p.target]!,m.members[selected]!))return;
  if(p.target!==selected)p.repath=0;
  p.target=selected;
}
function guardPosition(m:Match,p:Actor,holdCount:number):Spot {
  const corners=positions.get(matchArena(m))![p.goal]!;
  // A retreat can bring two seats with the same preferred corner together.
  // Resolve ties in seat order using only the existing goals in the save.
  let taken=0;
  for(const q of m.members){
    if(q.infected||q.goal!==p.goal)continue;
    let slot=Math.floor(q.id/holdCount);
    if(slot>=corners.length || taken & (1<<slot))slot=corners.findIndex((_,i)=>!(taken & (1<<i)));
    if(slot<0)break; // A previous save may already have more than three here.
    if(q===p)return corners[slot]!;
    taken|=1<<slot;
  }
  return matchArena(m).holds[p.goal]!;
}
// A narrow gap can admit a body yet contain no navigation cell. If the
// closest cell lies across a wall, walk out along the floor before replanning.
function leaveGap(p:Actor,f:Field){
  const local=f.nodes[f.node(p)];
  if(local&&f.canWalk(p,local))return false;
  for(let d=.25;d<=4;d+=.25){
    for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]] as const){
      const edge={x:p.x+d*x,y:p.y,z:p.z+d*z};
      const node=f.nodes[f.node(edge)];
      if(!node||!f.canWalk(edge,node)||!f.canWalk(p,edge))continue;
      travel(p,f,x,z,3.35,false);
      const next=f.nodes[f.node(p)];
      if(next&&f.canWalk(p,next)){p.stuck=0;p.repath=0;}
      return true;
    }
  }
  return false;
}
// Only one guard leaves a hold. Real seats always retain their own controls.
function patrol(m:Match,seats:Seats,f:Field){
  let last:Actor|undefined,guard:Actor|undefined;
  for(const p of m.members)if(p.infected&&p.hp){
    if(last)return;
    last=p;
  }
  if(!last)return;
  for(const p of m.members){
    if(p.infected||!p.hp||seats[p.id])continue;
    // A hit resets immobile for regeneration. Finish an existing search as
    // long as its destination is still the same contact, away from the hold.
    if(last.immobile<=12*60){
      const end=f.nodes[p.path[p.path.length-1]!];
      if(!end||p.target!==last.id||between(end,last)>2.5||between(end,f.arena.holds[p.goal]!)<2)continue;
    }
    if(!guard||between(p,last)<between(guard,last))guard=p;
  }
  if(guard)return {guard,last};
}
function bot(w:World,m:Match,seats:Seats,p:Actor,f:Field,formation:Formation,search?:Actor){
  const a=f.arena;
  if(formation==='patrol'&&p.grounded&&p.stuck>10&&leaveGap(p,f))return;
  if(m.phase==='fight'&&((m.age+p.id)%12===0 || (p.target>=0 && (!m.members[p.target]!.hp||m.members[p.target]!.infected===p.infected))))nearest(m,p,f);
  const enemy=p.target===-1?undefined:m.members[p.target];
  const d=enemy?between(p,enemy):Infinity;
  const chasing=!!enemy && p.infected;
  const spread=formation!=='legacy' && !p.infected,group=a.district??a.holds.length;
  let goal=chasing ? enemy! : a.holds[p.goal]!;
  if(!p.infected && enemy && d<4.65 && !p.away){
    p.away=184;
    let score=-Infinity;
    const first=p.goal-p.goal%group;
    for(const [i,h] of a.holds.entries()){
      if(i<first||i>=first+group)continue;
      if(spread && m.members.filter(q=>q!==p&&!q.infected&&q.goal===i).length>=3)continue;
      const value=between(h,enemy)-.43*between(h,p);
      if(value>score){score=value;p.goal=i;goal=h;}
    }
    p.repath=0;
  }
  // Pick a new hold by its centre, then path all the way to this seat's
  // corner. Keep that target through the outbreak until the bot moves on.
  if(spread)goal=search??guardPosition(m,p,group);
  const arrive=between(p,goal);
  const direct=arrive<.76 || (chasing && d<5 && Math.abs(goal.y-p.y)<1.1 && f.canWalk(p,goal));
  if(direct){p.repath=0;p.path.length=0;}
  else if(p.grounded && --p.repath<=0){
    p.path=f.path(p,goal,chasing);
    const start=f.node(p);
    if(start>=0&&p.path.length&&!f.canWalk(p,f.nodes[p.path[0]!]!))p.path.unshift(start);
    p.repath=chasing?30+p.id:120+p.id;
  }
  // Finish the actual turn on the landing before steering across the deck.
  // A waypoint can be directly overhead on a different storey.
  while(!direct&&p.path.length){
    const waypoint=f.nodes[p.path[0]!]!,remaining=dist2(waypoint,p);
    if(Math.abs(waypoint.y-p.y)>.001 || remaining>.09)break;
    if(remaining>.0001 && (p.path.length<2||!f.canWalk(p,f.nodes[p.path[1]!]!)))break;
    p.path.shift();
  }
  const next=!direct&&p.path.length ? f.nodes[p.path[0]!]! : goal;
  let u=next.x-p.x,v=next.z-p.z;
  const norm=Math.max(.001,length(u,v));
  u/=norm;v/=norm;
  let speed=p.infected?4.58+(p.id%3)*.17:3.35+(p.id%4)*.18;
  const arrived=arrive<(chasing?.85:spread?.2:.69);
  if(arrived || (search&&enemy&&d<14&&visible(f,p,enemy)) || (!p.infected&&m.age<12+p.id*7))speed=0;
  if(p.change)speed*=.26;
  if(chasing&&d>4 && d<8 && !p.sprint && p.mother){
    p.dash=24;p.sprint=350;
  }
  if(enemy){
    const span=Math.max(.0001,Math.sqrt(dist2(p,enemy)));
    p.fx=(enemy.x-p.x)/span;p.fz=(enemy.z-p.z)/span;
    if(p.infected){
      if(d<1.66&&!p.cool&&!p.change){
        if(!p.wind)p.wind=m.opening?turnDelay(p.id,m.round,survival-m.left):13;
        else if(--p.wind===0)swipe(w,m,seats,p,f);
      }else p.wind=0;
    }else if(!p.cool&&visible(f,p,enemy)){
      // Aiming, refill and recovery have different cadences per AI slot.
      p.cool=11+p.id%6;
      if(!--p.stock){p.stock=18;p.cool=91;}
      shot(w,m,p,0);
      if(rng.nextRandom(w)<.77-d*.017)tag(w,m,seats,p,enemy,101+p.id%5*9);
    }
  }else if(speed){p.fx=u;p.fz=v;}
  else if(spread && arrived){
    // A guard looks back into the yard instead of keeping its last stair heading.
    const span=length(p.x,p.z);
    if(span>.001){p.fx=-p.x/span;p.fz=-p.z/span;}
  }
  // Spread bots over the destination and leave the local camera room.
  let repelX=0,repelZ=0,follow=1;
  let partner:Actor|undefined;
  const yielding=formation!=='legacy' && chasing && p.grounded && !p.change;
  for(const q of m.members){
    if(q===p||!q.hp||Math.abs(q.y-p.y)>1||p.infected!==q.infected)continue;
    const sep=dist2(p,q);
    // On a shared route only the trailing bot yields. Keep moving along
    // the path, rather than pushing either actor sideways off a stair.
    const pair=m.opening&&p.mother&&q.mother&&!seats[q.id];
    if(pair&&p.grounded&&q.grounded&&sep<1.21)partner=q;
    const gap=pair?2.3:1.8;
    if(yielding && sep<gap*gap && !seats[q.id] && q.target===p.target &&
        q.grounded && !q.change && q.speed>.5 && p.fx*q.fx+p.fz*q.fz>.5){
      const front=between(q,goal);
      if(front<d || (front===d && q.id<p.id)){
        follow=Math.min(follow,Math.max(.35,Math.sqrt(sep)/gap));
      }
    }
    if(sep<.96){
      const n=Math.max(.03,Math.sqrt(sep)),scale=(.98-n)/n;
      repelX+=(p.x-q.x)*scale;repelZ+=(p.z-q.z)*scale;
    }
  }
  const hop=p.grounded && (p.stuck>10 || (chasing && p.path.length>0 && f.leap(p,p.path[0]!)));
  if(!speed){
    // Slide along the outer arc of the hold. Pushing past the arrival
    // radius would make a settled line of teammates turn back every tick.
    if(arrived && arrive>(chasing?.79:spread?.14:.63)){
      const outward=Math.min(0,repelX*u+repelZ*v);
      repelX-=outward*u;repelZ-=outward*v;
    }
    const sep=length(repelX,repelZ);
    if(sep>.04 && arrive<1.1){speed=Math.min(1.6,sep*2);u=repelX/sep;v=repelZ/sep;}
  }else{
    if(!direct)speed=Math.min(speed,norm*60/(p.dash?1.52:1));
    if((repelX||repelZ)&&!p.stuck&&p.grounded&&norm>.3&&next.y===p.y){
      const x=u+repelX*.29,z=v+repelZ*.29;
      // Yield in open space without being pushed off a stair or landing.
      if(f.canWalk(p,{x:p.x+x*.2,y:p.y,z:p.z+z*.2})){u=x;v=z;}
    }
  }
  if(!hop)speed*=follow;
  travel(p,f,u,v,speed,hop,partner);
  p.stuck=speed>2&&p.speed<.28?p.stuck+1:0;
  if(p.stuck>11){p.repath=0;p.stuck=0;}
}
function supplies(w:World,m:Match,seats:Seats,f:Field,early=false){
  const elapsed=survival-m.left;
  const first=early&&elapsed===firstArrival;
  if(first||(elapsed>0&&elapsed%interval===0)){
    m.drop=m.nextDrop;
    m.nextDrop=(m.drop+1+Math.floor(rng.nextRandom(w)*(f.arena.drops.length-1)))%f.arena.drops.length;
    // Leave a clear approach window before the next parachute appears.
    m.dropTime=first?690:1170;
    for(const [id,c] of seats.entries())if(c&&!m.members[id]!.infected){
      notice(c.panel,'补给已到达  ·  寻找绿十字');cue(w,c,'wave',m.members[id]!);
    }
  }
  if(m.drop<0)return;
  if(--m.dropTime<=0){m.drop=-1;return;}
  for(const p of m.members){
    if(p.infected||between(p,f.arena.drops[m.drop]!)>1.16)continue;
    const c=seats[p.id];
    if(c){
      if(early&&slots.every((_,i)=>c.kit.reserve[i]===weaponIn(c.kit,i).size*4&&c.kit.ammo[i]===weaponIn(c.kit,i).size)
        &&(!c.kit.rack||weapons.every((t,i)=>c.kit.rack!.ammo[i]===t.size&&c.kit.rack!.reserve[i]===4*t.size)))continue;
      if(early)refill(c.kit);
      else{
        c.kit.reserve=slots.map((_,i)=>4*weaponIn(c.kit,i).size);
        if(c.kit.rack)c.kit.rack.reserve=weapons.map(t=>4*t.size);
      }
      cue(w,c,'alert',p);notice(c.panel,'补给完成  ·  储备已满');
    }else{
      if(early&&p.stock>=14)continue;
      p.stock=32;
    }
    m.drop=-1;m.dropTime=0;break;
  }
}
export function stepMatch(w:World,input:Input,formation?:Formation|'evolution'|'staggered'){
  w.tick++;
  let m=w.match;
  const stage=selectedStage(input);
  if(!m||stage!==undefined){
    m=startMatch(w,stage??0,undefined,
      formation===undefined||formation==='evolution'||formation==='staggered',
      formation===undefined||formation==='staggered',formation===undefined);
  }
  if(m.phase==='prepare'&&input.cycleBio)m.bio=((m.bio??-1)+1)%bioModels.length;
  advanceMatch(w,m,[{panel:m,kit:w.kit!}],[input],formation==='evolution'||formation==='staggered'?'patrol':formation);
}
// Resolve a single 60 Hz tick in stable actor order. All seats see the
// same movement, conversion, scoring, drops and round boundaries.
export function advanceMatch(w:World,m:Match,seats:Seats,inputs:readonly (Input|null)[],formation:Formation='patrol'){
  if(m.fx){
    m.fx=m.fx.filter(e=>w.tick-e.tick<(e.kind==='shot'?3:fabricTicks));
    if(!m.fx.length)delete m.fx;
  }
  if(m.phase==='end')return;
  if(m.phase==='result'){
    if(--m.left===0)startMatch(w,m.stage,m);
    return;
  }
  const f=fieldFor(matchArena(m));
  m.age++;
  for(const c of seats)if(c){
    const panel=c.panel;
    if(panel.noticeTime && !--panel.noticeTime)panel.notice='';
    if(panel.playerHit)panel.playerHit--;
    c.kit.sound='';
  }
  m.events=m.events.filter(e=>--e.time>0);
  for(const p of m.members){
    if(p.bloom)p.bloom--;
    if(!p.hp){if(p.dead)p.dead--;continue;}
    for(const key of ['cool','flash','slow','sprint','dash','change','shield','swing','heat','away'] as const)if(p[key])p[key]--;
  }
  const search=formation==='patrol'&&m.phase==='fight'?patrol(m,seats,f):undefined;
  for(const p of m.members){
    if(seats[p.id])user(w,m,seats,p,f,inputs[p.id]!);
    else if(p.hp)bot(w,m,seats,p,f,formation,search?.guard===p?search.last:undefined);
  }
  m.left--;
  if(m.phase==='prepare'){
    if(!m.left)outbreak(w,m,seats);
    return;
  }
  collect(m,f,p=>gain(w,seats,p,true));
  supplies(w,m,seats,f,formation==='patrol');
  if(!m.members.some(p=>!p.infected))finish(w,m,seats,false,'全员感染');
  else if(!m.members.some(p=>p.infected&&p.hp))finish(w,m,seats,true,'感染者已清空');
  else if(!m.left)finish(w,m,seats,true,'守到了最后一秒');
}
export function matchView(v:PlushBioView,m:Match,k:Kit):View{
  const arena=matchArena(m),lens=matchCamera(m,k,fieldFor(arena));
  const members=m.members.map(a=>({...a,y:stairY(arena,a),path:[...a.path]}));
  const p=members[0]!;
  return {...v,px:p.x,py:p.y+.87,pz:p.z,feetY:p.y,speed:p.speed,dashing:p.dash>0,
    facing:{x:p.fx,y:0,z:p.fz},hp:p.hp,maxHp:p.maxHp,infection:p.infected?100:0,mutants:[],spores:[],
    wave:{index:m.round,total:rounds,phase:'fight',alive:m.members.filter(p=>p.infected&&p.hp).length,timer:m.left},
    kit:{...k,ammo:[...k.ammo],cooldown:[...k.cooldown],reserve:[...k.reserve],...(k.rack?{rack:copyRack(k.rack)}:{})},lens,
    match:{...m,...(m.fx?{fx:m.fx.map(e=>({...e}))}:{}),sounds:soundWindow(m.fx,v.tick),
      ...(m.stars?{stars:m.stars.map(s=>({...s}))}:{}),aim:{...m.aim},members,events:m.events.map(e=>({...e}))}};
}

// Match records keep the full independent state. Only transient, static
// map acceleration structures are rebuilt, never the decisions of the bots.
export function readMatch(data:unknown):Match{
  const fail=():never=>{throw new Error('Invalid classic match');};
  const record=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:fail();
  const raw=record(data);
  const stage=raw.stage;
  if(!isStage(stage))return fail();
  const modern='stars' in raw;
  const staggered='opening' in raw;
  if(staggered&&(!modern||raw.opening!=='staggered'))fail();
  const corners='pursuit' in raw;
  if(corners&&(!staggered||raw.pursuit!=='corners'))fail();
  const expanded='villageWidth' in raw;
  if(expanded&&(stage!==3||raw.villageWidth!==54||!corners))fail();
  const sample=initial(stage,modern,staggered,corners,expanded),field=fieldFor(matchArena(sample));
  const valid=(v:unknown,shape:object)=>{
    const a=record(v);
    if(Object.keys(a).length!==Object.keys(shape).length)fail();
    for(const [k,base] of Object.entries(shape)){
      const n=a[k];
      if(typeof n!==typeof base || (typeof n==='number'&&(!Number.isFinite(n)||Math.abs(n)>2147483647))
        ||(typeof n==='string'&&n.length>80)||(Array.isArray(base)&&!Array.isArray(n)))fail();
    }
  };
  const index=(x:number,n:number)=>Number.isSafeInteger(x)&&x>=0&&x<n;
  const fx='fx' in raw?readContacts(raw.fx,players,weapons.length):undefined;
  if(fx&&!corners)fail();
  if('bio' in raw&&!index(raw.bio as number,bioModels.length))fail();
  valid(raw,{...sample,...(fx?{fx}:{}),...('bio' in raw?{bio:0}:{})});
  const m=data as Match;
  valid(m.aim,root);
  if(Math.abs(m.aim.yawW**2+m.aim.yawY**2-1)>.00001||Math.abs(m.aim.pitchX)>1||
     m.members.length!==players||m.events.length>64||!['prepare','fight','result','end'].includes(m.phase)||
     !index(m.watch,players)||!index(m.round-1,rounds)||!index(m.drop+1,field.arena.drops.length+1)||!index(m.nextDrop,field.arena.drops.length)||
     !index(m.left,survival+1)||!index(m.blue,rounds+1)||!index(m.red,rounds+1)||
     m.blue+m.red!==m.round-Number(m.phase==='fight'||m.phase==='prepare'))fail();
  for(const [i,p] of m.members.entries()){
    valid(p,sample.members[i]!);
    if(modern&&(!index(p.growth!,3)||!index(p.bloom!,bloomTicks+1)||
       (p.growth&&(!p.infected||p.mother))||(p.bloom&&p.growth!==2)))fail();
    if(p.id!==i||!index(p.goal,field.arena.holds.length)||!index(p.target+1,players+1)||
       Math.max(Math.abs(p.x),Math.abs(p.z))>field.halfExtent-radius+.001||p.y<0||p.y>25||Math.abs(p.vy)>50||
       p.hp<0||p.hp>p.maxHp||p.maxHp!==(p.infected?p.mother?5000:2000+(p.growth===2?bonus:0):100)||
       p.path.length>field.nodes.length||!p.path.every(j=>index(j,field.nodes.length)))fail();
  }
  if(m.stars){
    const owners=new Set<number>();
    if(m.stars.length>players||m.phase!=='fight'&&m.stars.length)fail();
    for(const s of m.stars){
      valid(s,{x:0,y:0,z:0,owner:0,life:0});
      if(!index(s.owner,players)||owners.has(s.owner)||!index(s.life-1,life)||
         m.members[s.owner]!.hp||!m.members[s.owner]!.infected||s.y<0||
         field.floor(s.x,s.z,s.y)!==s.y)fail();
      owners.add(s.owner);
    }
  }
  for(const e of m.events){
    valid(e,{from:0,to:0,time:0});
    if(!index(e.from,players)||!index(e.to,players)||!index(e.time,6))fail();
  }
  return {...m,...(fx?{fx}:{}),...(m.stars?{stars:m.stars.map(s=>({...s}))}:{}),aim:{...m.aim},members:m.members.map(a=>({...a,path:[...a.path]})),events:m.events.map(e=>({...e}))};
}

