// Renderer-only pose solver. Character space faces +Z. Gear uses -Z.
// Sleeve ends were measured relative to each illustrated model's arm joint.
// The names on these front-facing models follow the viewer's left and right.
import {swapTicks,weaponId,weapons,type Rack} from './equipment.ts';
type V={x:number;y:number;z:number};
type Q=V&{w:number};
/** `model` names a weapon directly. Otherwise the rack decides which model fills the slot. */
export type EquipmentState={slot:number;last?:number;swap?:number;reload?:number;kick?:number;
 rack?:Pick<Rack,'pick'|'from'>;model?:number;ammo?:readonly number[];rotor?:number};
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
export const modelOf=(view:EquipmentState,slot=view.slot)=>
 view.model!==undefined&&slot===view.slot?view.model:weaponId({slot,rack:view.rack});
export function poseAt(view:EquipmentState){
 const swap=(view.swap??0)/swapTicks,exit=swap>.5;
 const from=view.rack?.from??-1;
 const model=exit?(from>=0?from:modelOf(view,view.last??view.slot)):modelOf(view);
 const slot=weapons[model]!.slot;
 const dip=ease(exit?1-swap:swap,0,.5);
 const catchUp=!exit?Math.sin(Math.PI*ease(swap,.015,.34)):0;
 const progress=view.reload&&!swap?1-view.reload/weapons[model]!.reload:0;
 const roll=ease(progress,0,.26)-ease(progress,.68,1);
 const wrist=ease(progress,.07,.33)-ease(progress,.71,.97);
 const pull=ease(progress,.29,.49)-ease(progress,.51,.70);
 const spring=Math.sin(Math.PI*ease(progress,.61,.83));
 const open=ease(progress,.08,.27)-ease(progress,.73,.88);
 const kick=((view.kick??0)/10)**2;
 return {model,slot,dip,exit,catchUp,progress,roll,wrist,pull,spring,open,kick,
  rounds:view.ammo?.[view.slot]??0,rotor:view.rotor??0};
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
// Contact points of each model, in its own space. `palm` is where the
// first-person mitten sits. `reach` is the distance from the eye, `end` the
// muzzle. `upright` turns the support wrist for a vertical fore-grip.
type Action='magazine'|'pump'|'slide'|'break'|'rotor'|'cylinder';
type Hold={grip:V;forward:V;mag:V;palm:V;reach:number;end:number;action?:Action;drop?:V;upright?:number;heft?:number;low?:number};
export const holds:readonly Hold[]=[
 {grip:mm(0,-97,-3),forward:mm(0,-16,-301),mag:mm(0,-154,-155),palm:mm(0,-30,-301),reach:.535,end:.64},
 {grip:mm(0,-103,0),forward:mm(0,-20,-269),mag:mm(0,-151,-147),palm:mm(0,-34,-269),reach:.583,end:.411},
 {grip:mm(0,-49,-4),forward:mm(0,-39,-365),mag:mm(0,-36,-340),palm:mm(0,-65,-365),reach:.528,end:.644,action:'pump'},
 {grip:mm(0,-69,19),forward:mm(0,-30,-336),mag:mm(0,-65,-227),palm:mm(0,-48,-336),reach:.63,end:.81},
 {grip:mm(0,-86,-5),forward:mm(0,-39,-329),mag:mm(0,-89,162),palm:mm(-13,-62,-329),reach:.676,end:.46,upright:1},
 {grip:mm(0,-102,3),forward:mm(0,-81,-29),mag:mm(0,-158,10),palm:mm(17,-119,-19),reach:.436,end:.271,action:'slide'},
 {grip:mm(0,-90,8),forward:mm(0,-20,-322),mag:mm(0,-128,-172),palm:mm(0,-34,-322),reach:.56,end:.665,heft:1.2,drop:mm(-34,-150,-34)},
 {grip:mm(0,-98,8),forward:mm(0,-26,-346),mag:mm(0,-128,-120),palm:mm(0,-40,-346),reach:.555,end:.637,heft:1.35},
 {grip:mm(0,-74,14),forward:mm(0,-74,-108),mag:mm(0,58,-96),palm:mm(0,-88,-108),reach:.575,end:.32,heft:.7,upright:.9,drop:mm(-8,128,52)},
 {grip:mm(0,-88,30),forward:mm(0,-66,-300),mag:mm(0,-128,-124),palm:mm(0,-84,-300),reach:.59,end:.488,heft:.85,upright:.9},
 {grip:mm(0,-92,16),forward:mm(0,-40,-238),mag:mm(0,-136,-116),palm:mm(0,-55,-238),reach:.565,end:.497,heft:1.5},
 {grip:mm(0,-48,24),forward:mm(0,-40,-226),mag:mm(0,6,-64),palm:mm(0,-62,-226),reach:.545,end:.595,heft:2,action:'break'},
 {grip:mm(0,-96,16),forward:mm(0,-38,-318),mag:mm(0,-98,-106),palm:mm(0,-54,-318),reach:.665,end:.962,heft:2.3},
 {grip:mm(0,-88,30),forward:mm(0,-30,-318),mag:mm(0,-84,-134),palm:mm(0,-46,-318),reach:.615,end:.748,heft:1.5},
 {grip:mm(0,-96,18),forward:mm(0,-38,-372),mag:mm(-20,-140,-138),palm:mm(0,-54,-372),reach:.62,end:.678,heft:.9,low:.018,drop:mm(-58,-172,10)},
 {grip:mm(0,-108,16),forward:mm(0,-94,-240),mag:mm(-52,-14,20),palm:mm(0,-108,-240),reach:.63,end:.646,heft:.5,low:.05,upright:.9,action:'rotor'},
 {grip:mm(0,-98,20),forward:mm(0,-84,-18),mag:mm(0,-158,28),palm:mm(17,-119,-6),reach:.45,end:.309,heft:1.8,action:'slide'},
 {grip:mm(0,-98,46),forward:mm(0,-82,6),mag:mm(-22,14,-46),palm:mm(17,-119,18),reach:.475,end:.396,heft:2,action:'cylinder'},
];
const mix=(a:V,b:V,t:number)=>plus(times(a,1-t),times(b,t));
const still={x:0,y:0,z:0,w:1};
// Turn the moving part about a hinge that is not at its own origin.
const about=(hinge:V,q:Q)=>({travel:plus(hinge,times(spin(q,hinge),-1)),turn:q});
export function handles(p:ReturnType<typeof poseAt>,portrait=false){
 const {model,slot,pull,kick,wrist,spring,open}=p;
 const hold=holds[model]!,kind=hold.action??'magazine';
 const pump=kind==='pump',short=slot===5;
 const drop=hold.drop??mm(-46,-149,36);
 let turn:Q=still;
 let travel=pump?v(0,0,.078*(pull+kick)):kind==='slide'?v(0,0,.035*(pull+kick)):
   v(drop.x*pull,drop.y*pull+(drop.y<0?.008*spring:0),drop.z*pull);
 let hand=travel;
 if(kind==='break'){
   // Barrels fall open about the hinge pin. The off hand feeds both chambers.
   ({travel,turn}=about(mm(0,-31,-92),axis(v(1),-.66*open)));
   hand=v(-.01*open,.052*open-.02*pull,.055*open-.075*pull);
 }else if(kind==='rotor'){
   turn=axis(v(0,0,1),p.rotor);travel=v();
   hand=v(-.05*pull,.03*pull,.05*pull);
 }else if(kind==='cylinder'){
   // One sixth of a turn per shot, then the crane swings out to the left.
   const size=weapons[model]!.size,step=(size-p.rounds-kick)*Math.PI/3;
   const roll=about(mm(0,12,0),axis(v(0,0,1),-step));
   const crane=about(mm(-6,-24,0),axis(v(0,0,1),1.12*open));
   travel=plus(crane.travel,spin(crane.turn,roll.travel));
   turn=mul(crane.turn,roll.turn);
   hand=v(-.034*open,-.022*open,.05*pull);
 }
 const main=hold.grip,rest=hold.forward;
 // The pocket of a mitten cradles the underside instead of passing through the barrel.
 const palm=portrait?plus(rest,v(-.016,-.027,!short?.064:0)):hold.palm;
 let support=pump?plus(palm,travel):mix(palm,plus(hold.mag,kind==='slide'?v(0,-.125*pull,0):hand),wrist);
 if(short)support=plus(support,portrait?v(-.047,-.027,.028):v(-.024,.006,.03));
 if(portrait&&model===4)support.z-=.12*wrist;
 return {main,support,travel,turn};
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
 const p=poseAt(view),{model,slot,dip,roll,catchUp,pull}=p,short=slot===5;
 const {heft=1,low=0,upright=0}=holds[model]!,kick=p.kick*Math.min(1.5,heft);
 const {main,support,travel,turn}=handles(p,true);
 const palm=cuffs[key]??cuffs.standIn!;
 const broad=key==='swat'||key==='omoh'||key==='standIn';
 const factor=short?1.08:broad?.99:.94;
 const pitch=-.069-.77*dip+.086*roll+.158*kick+.028*stride+.06*catchUp;
 const yaw=Math.PI+(short?.105:broad?.47:.285)+.46*dip+.22*roll;
 const q=angles(pitch,yaw,.048+.58*dip-.59*roll-.105*catchUp-.068*stride);
 const a=v((short?-.04:broad?-.059:-.052)+.058*roll+.079*dip,
   (left.y+right.y)*.5-(short?.091:.135)-low-.081*dip+.036*roll+.012*breath+.016*kick-.024*pull,
   (short?.312:broad?.253:.229)-.095*dip-.026*kick+.032*roll);
 const at=plus(a,spin(q,times(main,-factor)));
 // Move the support palm along the fore-end as the stock is lowered.
 // The body joint must not follow the hand out of the shoulder socket.
 const ray=spin(q,v(0,0,1));
 const size=(broad?1.34:1.12)/factor;
 const tilt=angles(.37*upright*(1-p.wrist)+.39*p.wrist+.12*pull-.64*dip,-.09*p.wrist,.20*p.wrist-.07*pull);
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
 return {model,slot,at,q,factor,travel,turn,gloves,main:reach(left,palm[0],target),support:reach(right,palm[1],b)};
}
type Eyes=EquipmentState&{swayX?:number;swayY?:number;focus?:boolean;zoom?:number};
export function eyePose(view:Eyes,time:number,speed:number,step:number,dash:number){
 const p=poseAt(view),{model,slot,dip,roll,wrist,pull,catchUp,spring}=p;
 const {main,support,travel,turn}=handles(p),{reach:depth,upright=0,heft=1,low=0}=holds[model]!;
 const kick=p.kick*heft;
 const pace=Math.min(1,speed/5),phase=step*Math.PI;
 const run=Math.sin(Math.PI*clamp(dash/14,0,1)),zoom=view.zoom??Number(!!view.focus);
 const vx=view.swayX??0,vy=view.swayY??0;
 const drift=.007*Math.cos(phase)*pace*(1-.77*zoom);
 const at=v(depth*(.364-.19*zoom)+drift-.014*vx+.052*roll+.112*dip+.034*run,
    -(.302+.015*Number(slot===3))*depth-low*.6+.055*roll-.018*pull+.007*spring+.003*Math.sin(time*3.7)+.008*pace*Math.sin(phase*2)
      -.522*dip+.026*catchUp+.011*kick-.068*run+.009*vy,
    -depth+.048*kick-.081*roll+.033*run+.035*dip);
 const q=angles(.066+.096*kick-.86*dip+.071*roll-.21*run+.039*catchUp-.024*vy,
    .216-.113*zoom+.49*roll+.025*vx+.29*dip+.28*run,
    -.52*roll+.68*dip+.021*pace*Math.sin(phase)-.071*catchUp+.017*vx-.086*run-.06*spring);
 return {model,slot,at,q,main,support,travel,turn,supportTurn:angles(.62*upright*(1-wrist)+.52*wrist+.14*pull,-.09*wrist,.24*wrist-.07*pull)};
}
