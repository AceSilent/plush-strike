// Poses the soft portrait dolls. Pure geometry: the same inputs always give the
// same bones, and all smoothing lives in dollMotion. Feet are planted by a
// two-bone solve, so the hips can bob, dip and sway without sliding the shoes.
import {bones,boneIndex as B} from './cast-bones.ts';
import type {dollMotion} from './doll-motion.ts';

export type V={x:number;y:number;z:number};
export type Q=V&{w:number};
type Motion=ReturnType<ReturnType<typeof dollMotion>>;
type Bone={q:Q;at:V;s?:V|undefined;axis?:V|undefined;stretch?:number|undefined};
const {sin,cos,PI,abs,hypot,max,min,sqrt}=Math;
const v=(x=0,y=0,z=0):V=>({x,y,z});
const add=(a:V,b:V)=>v(a.x+b.x,a.y+b.y,a.z+b.z);
const sub=(a:V,b:V)=>v(a.x-b.x,a.y-b.y,a.z-b.z);
const mul=(a:V,k:number)=>v(a.x*k,a.y*k,a.z*k);
const dot=(a:V,b:V)=>a.x*b.x+a.y*b.y+a.z*b.z;
const cross=(a:V,b:V)=>v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
const size=(a:V)=>hypot(a.x,a.y,a.z);
const unit=(a:V)=>mul(a,1/max(1e-9,size(a)));
const clamp=(x:number,a=-1,b=1)=>max(a,min(b,x));
const ease=(x:number,a:number,b:number)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const blend=(a:V,b:V,t:number)=>add(mul(a,1-t),mul(b,t));
export const identity:Q={x:0,y:0,z:0,w:1};
export function times(a:Q,b:Q):Q{
  return {x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,
    z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w,w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z};
}
export const spin=(q:Q,a:V)=>{const c=cross(q,add(cross(q,a),mul(a,q.w)));return add(a,mul(c,2));};
const rx=(a:number):Q=>({x:sin(a/2),y:0,z:0,w:cos(a/2)});
const ry=(a:number):Q=>({x:0,y:sin(a/2),z:0,w:cos(a/2)});
const rz=(a:number):Q=>({x:0,y:0,z:sin(a/2),w:cos(a/2)});
export const euler=(x:number,y:number,z:number)=>times(ry(y),times(rx(x),rz(z)));
function align(from:V,to:V):Q{
  const a=unit(from),b=unit(to),w=1+dot(a,b);
  if(w<1e-5){
    const n=unit(cross(a,abs(a.x)<.9?v(1):v(0,1)));
    return {...n,w:0};
  }
  const c=cross(a,b),k=1/hypot(c.x,c.y,c.z,w);
  return {x:c.x*k,y:c.y*k,z:c.z*k,w:w*k};
}

export type Rig={pivots:V[];height:number;leg:[number,number];tall:number};
/** Read the bind pose from the GLB's own skeleton nodes. */
export function readRig(nodes:readonly {name:string;parent:number|null;translation:readonly number[]}[]):Rig{
  const world:V[]=[],pivots:V[]=[];
  for(const [i,n] of nodes.entries()){
    const t=v(n.translation[0],n.translation[1],n.translation[2]);
    world[i]=n.parent===null?t:add(world[n.parent]!,t);
    const bone=B[n.name];
    if(bone!==undefined)pivots[bone]=world[i]!;
  }
  if(pivots.length!==bones.length||pivots.filter(Boolean).length!==bones.length)throw Error('Incomplete doll skeleton');
  const at=(name:string)=>pivots[B[name]!]!;
  const leg=(['L','R'] as const).map(s=>size(sub(at('shin'+s),at('thigh'+s)))+size(sub(at('foot'+s),at('shin'+s)))) as [number,number];
  return {pivots,height:at('thighL').y,leg,tall:at('head').y};
}

/** Hands placed by the weapon solver, relative to the chest pivot. */
export type Hands={main:{target:V};support:{target:V}};
export type Stance={
  motion:Motion;
  /** Direction the gun or claws point. The hips may lag behind it. */
  aim:number;time:number;seat:number;infected:boolean;lean:number;
  look?:{yaw?:number;pitch?:number;twist?:number;lean?:number;trail?:number}|undefined;
  flinch?:{bend:number;roll:number;squash:number;side:number}|undefined;
  /** 0 to 1 through a claw swing, or negative when idle. */
  swing:number;fold:number;flash:number;
};

/** Ankle path of one leg over a stride, in units along and above the ground. */
export function footfall(phase:number,pace:number){
  const c=((phase/(2*PI))%1+1)%1,duty=.52-.12*pace;
  if(c<duty){
    const s=c/duty;
    // Heel lands first, then the sole rolls and pushes off from the toe.
    return {x:1-2*s,y:0,pitch:-.30*(1-ease(s,0,.22))+.62*ease(s,.62,1),plant:1};
  }
  const s=(c-duty)/(1-duty),k=s*s*(3-2*s);
  return {x:-1+2*k,y:sin(PI*s)**1.2,pitch:mix(.62,-.30,ease(s,.12,.95))+.34*sin(PI*min(1,s*1.6)),plant:0};
}

export function chestPose(rig:Rig,s:Stance){
  const {motion:m,look={},flinch}=s,{pace,jump,land}=m,P=(name:string)=>rig.pivots[B[name]!]!;
  const {bend=0,roll=0,squash=0}=flinch??{};
  const leg=rig.height,breath=sin(s.time*1.86+s.seat*1.7),slow=sin(s.time*.83+s.seat*2.1);
  const idle=1-pace,stride=sin(m.phase)*pace*(1-jump);
  const yawGap=Math.atan2(sin(s.aim-m.heading),cos(s.aim-m.heading));
  // Two hops per stride, highest while both feet are off the ground.
  const hop=.050*leg*pace*(1-jump)*cos(2*m.phase+.5);
  const dip=leg*(.028+.050*pace+.17*land-.02*jump+.055*abs(flinch?.squash??0));
  const base=ry(m.heading);
  const shift=v(.016*slow*idle+.020*cos(m.phase)*pace*(1-jump),hop-dip+.003*breath*idle,.0);
  const hips:Bone={at:add(spin(base,add(P('hips'),shift)),v()),
    q:times(base,euler(.30*s.lean+.10*land-.05*jump*m.up,-.13*stride*(m.along>=0?1:-1),
      .055*cos(m.phase)*pace*(1-jump)-.10*pace*m.across+.022*slow*idle))};
  const q=times(ry(m.heading+yawGap),euler(
    s.lean+.15*s.fold-(look.lean??0)-.34*bend+.13*land+.014*breath*idle,
    (look.twist??0)-.14*roll+.09*stride*(s.infected?1.5:.45),
    -.060*pace*m.across+.31*roll-.016*slow*idle));
  const chest:Bone={at:add(hips.at,spin(hips.q,sub(P('chest'),P('hips')))),q,
    s:v(1+.055*s.fold+.083*squash+.006*breath,1-.115*s.fold-.123*squash-.05*land+.008*breath,1+.04*s.fold-.096*squash+.010*breath)};
  return {hips,chest,yawGap,stride,breath,slow,idle};
}

export function poseRig(rig:Rig,s:Stance,hands:Hands|undefined,frame=chestPose(rig,s)):Bone[]{
  const {motion:m,look={},flinch}=s,{hips,chest,stride,breath,slow,idle}=frame,{pace,jump,land,trail,rootSwing,heave}=m;
  const P=(name:string)=>rig.pivots[B[name]!]!,out:Bone[]=[];
  const {bend=0,roll=0,squash=0}=flinch??{};
  const set=(name:string,b:Bone)=>out[B[name]!]=b;
  const local=(parent:Bone,from:string,to:string)=>{
    const d=sub(P(to),P(from));
    return add(parent.at,spin(parent.q,parent.s?v(d.x*parent.s.x,d.y*parent.s.y,d.z*parent.s.z):d));
  };
  set('hips',hips);set('chest',chest);

  const wave=sin(s.time*1.86+s.seat*1.7);
  const head=set('head',{at:local(chest,'chest','head'),q:times(chest.q,euler(
    .018*wave-.56*s.lean-.06*s.flash+(look.pitch??0)+.16*bend-.07*land-.05*m.up*jump,
    (look.yaw??0)+.05*wave-.10*stride*(s.infected?1:.4)-.18*roll+.10*frame.yawGap,
    .025*cos(s.time*1.3+s.seat)-.05*stride+.12*roll+.07*pace*m.across)),
    s:v(1+.035*land,1-.05*land+.012*heave,1+.035*land)});
  // Hair is dragged by turns, falls after a hop and settles on its own spring.
  set('hair',{at:local(head,'head','hair'),q:times(head.q,euler(
    .10*heave-.11*pace*m.along+.05*land+.012*wave,-.46*trail-.05*stride,.40*rootSwing+.10*pace*m.across+.016*slow)),
    s:v(1,1-.035*heave,1)});
  set('tail',{at:local(head,'head','tail'),q:times(head.q,euler(
    -.031*cos(s.time*1.86)-.17*pace*m.along+.16*heave,.075*wave-.55*trail+(look.trail??0)*.4,
    .052*sin(s.time*1.86-.7)-.09*stride+.42*rootSwing+.14*pace*m.across))});
  set('hem',{at:local(hips,'hips','hem'),q:times(hips.q,euler(-.12*pace*m.along,-.30*trail+.10*stride,.10*stride+.12*pace*m.across)),
    s:v(1+.10*jump*max(0,-m.up)+.03*pace,1-.10*heave,1+.10*jump*max(0,-m.up)+.03*pace)});

  // Legs.
  const base=ry(m.heading),forward=spin(base,v(0,0,1)),across=spin(base,v(1));
  const walk=pace*(1-jump);
  for(const [L,side] of [['L',-1],['R',1]] as const){
    const hip=local(hips,'hips','thigh'+L),rest=P('foot'+L),length=rig.leg[side<0?0:1];
    const step=footfall(m.phase+(side>0?0:PI),pace);
    const reach=min(.29,.62*length)*sqrt(walk),lift=.30*length*walk;
    const roll=step.pitch*walk*m.along;
    // Turning on the spot: the feet take small alternate steps.
    const shuffle=idle*(1-jump)*min(1,abs(frame.yawGap)*2.2)*max(0,side*sin(s.time*15));
    const toe=.105,up=max(0,sin(roll))*toe+max(0,-sin(roll))*.05;
    const planted=add(add(rest,v(0,step.y*lift+up+shuffle*.045,0)),v(step.x*reach*m.across*.72,0,step.x*reach*m.along));
    // In the air the leading leg tucks and both reach down before landing.
    const lead=side===m.lead?1:0,tuck=jump*(.36+.20*(1-abs(m.up))+(m.up<0?.22*m.up:0));
    const air=add(rest,v(side*.03,length*tuck*(lead?1.05:.72),(lead?.42:-.34)*length*(.6+.4*(1-abs(m.up)))));
    const target=spin(base,blend(planted,air,jump));
    // Widen the stance under a hard landing.
    const ankle=add(target,mul(across,side*.05*land*length));
    const a=size(sub(P('shin'+L),P('thigh'+L))),b=size(sub(P('foot'+L),P('shin'+L)));
    const limb=solve(hip,ankle,a,b,add(forward,mul(across,side*.22)),1.05);
    limbs(rig,out,hips.q,'thigh'+L,'shin'+L,limb);
    const pitch=mix(roll,lead?-.28:.62,jump);
    set('foot'+L,{at:limb.end,q:times(times(base,ry(side*-.0)),rx(pitch))});
  }

  // Arms.
  for(const [L,side] of [['L',-1],['R',1]] as const){
    const shoulder=local(chest,'chest','upper'+L);
    const rest=sub(P('hand'+L),P('upper'+L));
    let target:V,pole:V,slack=1.62;
    if(hands){
      target=add(chest.at,spin(chest.q,(side<0?hands.main:hands.support).target));
      pole=spin(chest.q,v(side*.62,-1,-.38));
    }else{
      const length=size(rest),alt=side*stride;
      const t=s.swing<0?-1:clamp(s.swing-(side>0?0:.10),0,1);
      const wind=t<0?0:ease(t,0,.30)-ease(t,.30,.52),strike=t<0?0:ease(t,.30,.55)-ease(t,.66,1);
      const share=side>0?1:.72;
      // Forward angle from straight down: a loose reach, a raise, then a rake.
      const angle=(s.infected?.50:.06)+.42*alt+.05*breath+share*(1.55*wind+.62*strike)+.30*jump-.55*s.fold;
      const open=side*((s.infected?.30:.16)+.10*wind+.30*max(0,squash)+.22*jump+.12*s.fold)-side*share*.42*strike;
      target=add(shoulder,spin(chest.q,mul(unit(v(open,-cos(angle),sin(angle))),length*(s.infected?.90-.10*wind+.09*strike:.97))));
      pole=spin(chest.q,v(side*.8,-.35,-.8));
      slack=1.12;
    }
    const a=size(sub(P('fore'+L),P('upper'+L))),b=size(sub(P('hand'+L),P('fore'+L)));
    // A stuffed shoulder gives a little before the sleeve has to stretch.
    const far=size(sub(target,shoulder)),give=clamp(far-(a+b)*1.12,0,.055);
    const limb=solve(add(shoulder,mul(unit(sub(target,shoulder)),give)),target,a,b,pole,slack);
    limbs(rig,out,chest.q,'upper'+L,'fore'+L,limb);
    const fore=out[B['fore'+L]!]!;
    set('hand'+L,{at:limb.end,q:fore.q});
  }
  return out;
}

type Limb={root:V;joint:V;end:V;stretch:number};
/** Two-bone reach. The limb stretches a little before it lets go of the target. */
export function solve(root:V,target:V,a:number,b:number,pole:V,slack:number):Limb{
  const to=sub(target,root),d=max(1e-5,size(to)),dir=mul(to,1/d);
  const stretch=clamp(d/((a+b)*.9995),1,slack),A=a*stretch,C=b*stretch;
  const reach=clamp(d,abs(A-C)+1e-4,(A+C)*.99999);
  const along=(A*A-C*C+reach*reach)/(2*reach),off=sqrt(max(0,A*A-along*along));
  let side=sub(pole,mul(dir,dot(pole,dir)));
  if(size(side)<1e-4)side=cross(dir,abs(dir.x)<.9?v(1):v(0,0,1));
  return {root,joint:add(root,add(mul(dir,along),mul(unit(side),off))),end:add(root,mul(dir,reach)),stretch};
}
function limbs(rig:Rig,out:Bone[],parent:Q,upper:string,lower:string,limb:Limb){
  const i=B[upper]!,j=B[lower]!,a=sub(rig.pivots[j]!,rig.pivots[i]!),b=sub(rig.pivots[j+1]!,rig.pivots[j]!);
  // Turn as little as possible from the parent, so cloth never wrings.
  const q=times(align(spin(parent,a),sub(limb.joint,limb.root)),parent);
  const r=times(align(spin(q,b),sub(limb.end,limb.joint)),q);
  const stretch=limb.stretch>1.0001?limb.stretch:undefined;
  out[i]={at:limb.root,q,axis:unit(a),stretch};
  out[j]={at:limb.joint,q:r,axis:unit(b),stretch};
}

/** Write 3x4 skinning rows. A bone maps its bind pivot onto its posed position. */
export function writeRows(rig:Rig,pose:readonly Bone[],scale:number,out:Float32Array,offset=0){
  for(let i=0;i<bones.length;i++){
    const {q:{x,y,z,w},at,s,axis,stretch}=pose[i]!,p=rig.pivots[i]!;
    const m=[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)];
    if(s)for(let r=0;r<3;r++){m[r*3]!*=s.x;m[r*3+1]!*=s.y;m[r*3+2]!*=s.z;}
    else if(axis&&stretch)for(let r=0;r<3;r++){
      const k=(m[r*3]!*axis.x+m[r*3+1]!*axis.y+m[r*3+2]!*axis.z)*(stretch-1);
      m[r*3]!+=k*axis.x;m[r*3+1]!+=k*axis.y;m[r*3+2]!+=k*axis.z;
    }
    const t=[at.x,at.y,at.z],o=offset+i*12;
    for(let r=0;r<3;r++){
      out[o+r*4]=m[r*3]!*scale;out[o+r*4+1]=m[r*3+1]!*scale;out[o+r*4+2]=m[r*3+2]!*scale;
      out[o+r*4+3]=(t[r]!-m[r*3]!*p.x-m[r*3+1]!*p.y-m[r*3+2]!*p.z)*scale;
    }
  }
}
