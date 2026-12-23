import {clipBlocks,type Block,type Spot} from './arena.ts';

type Person=Spot&{id:number; fx:number; fz:number; hp:number; infected:boolean; mother:boolean;
  change:number; speed:number; flash:number};
const {atan2,hypot,min,max,abs}=Math;
const clamp=(x:number,n=1)=>max(-n,min(n,x));
const smooth=(t:number)=>{const s=max(0,min(1,t));return s*s*(3-2*s);};
const mix=(value:number,to:number,k:number,dt:number)=>value+(to-value)*(-Math.expm1(-dt*k));
const height=(p:Person)=>p.mother?1.61:p.infected?1.41:1.277;
const rest={target:-1,yaw:0,pitch:0,eyes:0,focus:0,danger:0,startle:0,lean:0,twist:0,trail:0};
export type Attention=typeof rest;
type Memory=Attention&{time:number;round:number;stage:number;infected:boolean;lastX:number;lastZ:number;neck:number;follow:number};

// Only read fields present in the public snapshot. A recently changed actor
// is salient even in the periphery, but never through a solid deck or wall.
function choose(p:Person,people:readonly Person[],blocks:readonly Block[],previous:number){
  const origin={x:p.x,y:p.y+height(p),z:p.z};
  let best=0,selected:Person|undefined,angle=0,pitch=0,distance=0;
  for(const q of people){
    if(!q.hp||q.id===p.id||(p.infected&&q.infected))continue;
    const threat=q.infected!==p.infected;
    const dx=q.x-p.x,dz=q.z-p.z,dy=q.y+height(q)-origin.y;
    const sq=dx*dx+dz*dz;
    if(sq<.035||sq+dy*dy>(threat?42.25:12.25))continue;
    const flat=Math.sqrt(sq),forward=(dx*p.fx+dz*p.fz)/flat;
    if(forward<(threat?.015:.26)||abs(dy)>.95*flat+.16)continue;
    const r=hypot(flat,dy);
    const mutual=max(0,-(q.fx*dx+q.fz*dz)/flat);
    const score=(threat?5+(q.change>0?1.72:0):0)+2.3*forward+.67*mutual+
      (q.id===previous?.29:0)+(threat?3.2:2.8)/(r+.44);
    if(score<best||(score===best&&selected&&q.id>=selected.id))continue;
    // Both faces are already inside the active map's boundary.
    if(clipBlocks(blocks,origin,{x:dx,y:dy,z:dz},1,0,Infinity)<1)continue;
    best=score;selected=q;distance=r;
    angle=atan2(p.fz*dx-p.fx*dz,forward*flat);
    pitch=-atan2(dy,flat);
  }
  return {selected,distance,angle,pitch};
}

// One small visual filter per seat. It runs after network interpolation and
// never drives the camera, player inputs, target selection or saved state.
export function attention(){
  const seats=new Map<number,Memory>();
  return (p:Person,people:readonly Person[],blocks:readonly Block[],time:number,stage:number,round:number):Attention=>{
    if(!p.hp){seats.delete(p.id);return rest;}
    let s=seats.get(p.id);
    const reset=!s||s.stage!==stage||s.round!==round||s.infected!==p.infected||
      time<s.time||time-s.time>.185||hypot(p.x-s.lastX,p.z-s.lastZ)>1.8;
    if(reset||!s){
      s={...rest,time,stage,round,infected:p.infected,lastX:p.x,lastZ:p.z,neck:0,follow:0};
      seats.set(p.id,s);
    }
    const dt=time-s.time;
    const {selected:q,angle,pitch,distance}=choose(p,people,blocks,s.target);
    const threat=!!q&&p.infected!==q.infected;
    const danger=threat&&!p.infected;
    const focus=q?(threat?1-.5*smooth((distance-4)/2.5):1-smooth((distance-2.2)/1.3)):0;
    const moving=min(1,p.speed/5);
    const gaze=focus*(1-moving*(threat?.23:.65));
    const desired=clamp(angle*(threat?.58:.5),threat?.65:.42)*gaze;
    // The eyes lead a turn, then settle back towards the centre as the
    // shoulders catch up. The slower strand follows the change in head yaw.
    const ease=(a:number,b:number,k:number)=>reset?b:mix(a,b,k,dt);
    const oldNeck=s.neck,oldYaw=s.yaw,oldChest=s.twist;
    s.focus=ease(s.focus,gaze,q?18:9);
    s.neck=ease(oldNeck,desired,q?15:9);
    s.yaw=ease(s.yaw,(s.neck+oldNeck)*.5,21);
    if(reset)s.yaw=desired;
    const midYaw=reset?s.yaw:(oldYaw+s.yaw)*.5;
    s.eyes=ease(s.eyes,clamp(1.35*angle-.92*midYaw,.87)*gaze,39);
    s.pitch=ease(s.pitch,clamp(pitch,.29)*gaze*.61,12);
    s.twist=ease(s.twist,(oldYaw+s.yaw)*.109,9);
    if(reset)s.twist=s.yaw*.218;
    s.follow=ease(s.follow,(oldYaw+s.yaw+oldChest+s.twist)*.5,7.8);
    if(reset)s.follow=s.yaw+s.twist;
    s.trail=clamp(s.follow-s.yaw-s.twist,.46);
    s.danger=ease(s.danger,danger?focus:0,danger?20:6);
    // Use the actual conversion countdown, including on a late join. The
    // shoulders pull back only once, even for a repeated display frame.
    const age=danger&&q&&q.change>0?(q.mother?39:47)-q.change:100;
    const flinch=smooth((age-2)/7)*(1-smooth((age-12)/25))*focus;
    s.startle=ease(s.startle,flinch,flinch>s.startle?32:18);
    s.lean=ease(s.lean,.114*s.startle+.051*s.danger+.042*min(1,p.flash/6),19);
    s.target=q?.id??-1;s.time=time;s.lastX=p.x;s.lastZ=p.z;
    return s;
  };
}
