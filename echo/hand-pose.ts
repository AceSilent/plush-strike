// Renderer-only pose solver. Character space faces +Z. Gear uses -Z.
// Sleeve ends were measured relative to each illustrated model's arm joint.
// The names on these front-facing models follow the viewer's left and right.
import {loadout,swapTicks} from './equipment.ts';
type V={x:number;y:number;z:number};
type Q=V&{w:number};
export type EquipmentState={slot:number;last?:number;swap?:number;reload?:number;kick?:number};
const v=(x=0,y=0,z=0)=>({x,y,z});
const plus=(a:V,b:V)=>v(a.x+b.x,a.y+b.y,a.z+b.z);
const times=(a:V,k:number)=>v(a.x*k,a.y*k,a.z*k);
const length=(p:V)=>Math.hypot(p.x,p.y,p.z);
const cross=(a:V,b:V)=>v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
const dot=(a:V,b:V)=>a.x*b.x+a.y*b.y+a.z*b.z;
const norm=(a:V)=>times(a,1/Math.max(1e-10,length(a)));
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(x,b));
const ease=(x:number,a:number,b:number)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u);};
function mul(a:Q,b:Q){
 return {...plus(plus(times(a,b.w),times(b,a.w)),cross(a,b)),w:a.w*b.w-dot(a,b)};
}
export function spin(q:Q,a:V){
 return plus(a,times(cross(q,plus(cross(q,a),times(a,q.w))),2));
}
const axis=(a:V,rad:number)=>({...times(a,Math.sin(rad/2)),w:Math.cos(rad/2)});
export const angles=(x:number,y:number,z:number)=>mul(axis(v(0,1),y),mul(axis(v(1),x),axis(v(0,0,1),z)));
export function poseAt(view:EquipmentState){
 const swap=(view.swap??0)/swapTicks,exit=swap>.5;
 const slot=exit?(view.last??view.slot):view.slot;
 const dip=ease(exit?1-swap:swap,0,.5);
 const catchUp=!exit?Math.sin(Math.PI*ease(swap,.015,.34)):0;
 const progress=view.reload&&!swap?1-view.reload/loadout[slot]!.reload:0;
 const roll=ease(progress,0,.26)-ease(progress,.68,1);
 const wrist=ease(progress,.07,.33)-ease(progress,.71,.97);
 const pull=ease(progress,.29,.49)-ease(progress,.51,.70);
 const spring=Math.sin(Math.PI*ease(progress,.61,.83));
 const kick=((view.kick??0)/10)**2;
 return {slot,dip,exit,catchUp,progress,roll,wrist,pull,spring,kick};
}
const mm=(x:number,y:number,z:number)=>v(x*.001,y*.001,z*.001);
// Points on the actual end of each sleeve, relative to its shoulder.
export const cuffs:Record<string,[V,V]>={
 yun:[mm(-82,-218,49),mm(36,-253,82)],
 fox_gr:[mm(-78,-241,27),mm(43,-242,27)],
 fox_bl:[mm(-64,-232,25),mm(64,-238,27)],
 rose:[mm(36,-287,170),mm(-23,-278,169)],
 zero:[mm(-112,-241,44),mm(82,-262,51)],
 swat:[mm(-80,-260,85),mm(64,-243,58)],
 omoh:[mm(-79,-302,33),mm(111,-254,29)],
 standIn:[mm(0,-385,47),mm(0,-385,47)],
};
const grip=[mm(0,-97,-3),mm(0,-103,0),mm(0,-49,-4),mm(0,-69,19),mm(0,-86,-5),mm(0,-102,3)];
const forward=[mm(0,-16,-301),mm(0,-20,-269),mm(0,-39,-365),mm(0,-30,-336),mm(0,-39,-329),mm(0,-81,-29)];
const mag=[mm(0,-154,-155),mm(0,-151,-147),mm(0,-36,-340),mm(0,-65,-227),mm(0,-89,162),mm(0,-158,10)];
const mix=(a:V,b:V,t:number)=>plus(times(a,1-t),times(b,t));
export function handles(p:ReturnType<typeof poseAt>,portrait=false){
 const {slot,pull,kick,wrist,spring}=p;
 const pump=slot===2,short=slot===5;
 const travel=pump?v(0,0,.078*(pull+kick)):short?v(0,0,.035*(pull+kick)):
   v(-.046*pull,-.149*pull+.008*spring,.036*pull);
 const main=grip[slot]!,rest=forward[slot]!;
 // The pocket of a mitten cradles the underside instead of passing through the barrel.
 const palm=portrait?plus(rest,v(-.016,-.027,!short?.064:0)):
   [mm(0,-30,-301),mm(0,-34,-269),mm(0,-65,-365),mm(0,-48,-336),mm(-13,-62,-329),mm(17,-119,-19)][slot]!;
 let support=pump?plus(palm,travel):mix(palm,plus(mag[slot]!,short?v(0,-.125*pull,0):travel),wrist);
 if(short)support=plus(support,portrait?v(-.047,-.027,.028):v(-.024,.006,.03));
 if(portrait&&slot===4)support.z-=.12*wrist;
 return {main,support,travel};
}
function align(source:V,target:V):Q{
 const a=norm(source),b=norm(target),c=cross(a,b),w=1+dot(a,b);
 if(w<1e-6)return axis(norm(cross(a,Math.abs(a.x)<.9?v(1):v(0,1))),Math.PI);
 const k=1/Math.hypot(c.x,c.y,c.z,w);
 return {...times(c,k),w:w*k};
}
function reach(base:V,hand:V,target:V){
 // Stretch only along the sleeve, keeping the mitten width nearly constant.
 const to=plus(target,times(base,-1)),dist=length(to);
 const breadth=clamp(.9+.1*dist/length(hand),.92,1.08);
 const vertical=Math.sqrt(Math.max(0,dist*dist-(hand.x**2+hand.z**2)*breadth**2));
 const sy=clamp(vertical/Math.abs(hand.y),.72,1.49);
 const scaled=v(hand.x*breadth,hand.y*sy,hand.z*breadth);
 const q=align(scaled,to);
 return {at:plus(target,times(spin(q,scaled),-1)),q,s:v(breadth,sy,breadth),target};
}
export function carry(key:string,view:EquipmentState,left:V,right:V,stride=0,breath=0){
 const p=poseAt(view),{slot,dip,roll,catchUp,kick,pull}=p,short=slot===5;
 const {main,support,travel}=handles(p,true);
 const palm=cuffs[key]??cuffs.standIn!;
 const broad=key==='swat'||key==='omoh'||key==='standIn';
 const factor=short?1.08:broad?.99:.94;
 const pitch=-.069-.77*dip+.086*roll+.158*kick+.028*stride+.06*catchUp;
 const yaw=Math.PI+(short?.105:broad?.47:.285)+.46*dip+.22*roll;
 const q=angles(pitch,yaw,.048+.58*dip-.59*roll-.105*catchUp-.068*stride);
 const a=v((short?-.04:broad?-.059:-.052)+.058*roll+.079*dip,
   (left.y+right.y)*.5-(short?.091:.135)-.081*dip+.036*roll+.012*breath+.016*kick-.024*pull,
   (short?.312:broad?.253:.229)-.095*dip-.026*kick+.032*roll);
 const at=plus(a,spin(q,times(main,-factor)));
 // Move the support palm along the fore-end as the stock is lowered.
 // The body joint must not follow the hand out of the shoulder socket.
 const ray=spin(q,v(0,0,1));
 const size=(broad?1.34:1.12)/factor;
 const tilt=angles((slot===4?.37*(1-p.wrist):0)+.39*p.wrist+.12*pull-.64*dip,-.09*p.wrist,.20*p.wrist-.07*pull);
 const rightWrist=times(mm(41,-28,46),size);
 const leftWrist=spin(tilt,times(mm(-40,-28,46),size));
 const dist=length(palm[1])*1.49;
 const other=plus(support,v(.009,.006,0));
 let b=plus(at,spin(q,times(plus(other,leftWrist),factor)));
 if(!short){
   const shaft=plus(b,times(right,-1)),along=dot(shaft,ray);
   const radial2=Math.max(0,dot(shaft,shaft)-along*along);
   const slide=clamp(-along-Math.sqrt(Math.max(0,dist*dist-radial2)),0,
     Math.max(0,-support.z-.138+.07*dip)*factor);
   other.z+=slide/factor;
   b=plus(b,times(ray,slide));
 }
 const target=plus(a,spin(q,times(rightWrist,factor)));
 const gloves={main,support:other,supportTurn:tilt,size};
 return {slot,at,q,factor,travel,gloves,main:reach(left,palm[0],target),support:reach(right,palm[1],b)};
}
type Eyes=EquipmentState&{swayX?:number;swayY?:number;focus?:boolean;zoom?:number};
export function eyePose(view:Eyes,time:number,speed:number,step:number,dash:number){
 const p=poseAt(view),{slot,dip,roll,wrist,pull,catchUp,spring,kick}=p;
 const {main,support,travel}=handles(p);
 const pace=Math.min(1,speed/5),phase=step*Math.PI;
 const run=Math.sin(Math.PI*clamp(dash/14,0,1)),zoom=view.zoom??Number(!!view.focus);
 const vx=view.swayX??0,vy=view.swayY??0;
 const depth=[.535,.583,.528,.63,.676,.436][slot]!;
 const drift=.007*Math.cos(phase)*pace*(1-.77*zoom);
 const at=v(depth*(.364-.19*zoom)+drift-.014*vx+.052*roll+.112*dip+.034*run,
    -(.302+.015*Number(slot===3))*depth+.055*roll-.018*pull+.007*spring+.003*Math.sin(time*3.7)+.008*pace*Math.sin(phase*2)
      -.522*dip+.026*catchUp+.011*kick-.068*run+.009*vy,
    -depth+.048*kick-.081*roll+.033*run+.035*dip);
 const q=angles(.066+.096*kick-.86*dip+.071*roll-.21*run+.039*catchUp-.024*vy,
    .216-.113*zoom+.49*roll+.025*vx+.29*dip+.28*run,
    -.52*roll+.68*dip+.021*pace*Math.sin(phase)-.071*catchUp+.017*vx-.086*run-.06*spring);
 return {slot,at,q,main,support,travel,supportTurn:angles((slot===4?.62*(1-wrist):0)+.52*wrist+.14*pull,-.09*wrist,.24*wrist-.07*pull)};
}
