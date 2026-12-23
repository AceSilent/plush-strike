// Presentation skeleton. Echo model space is right-handed, +Y up, +Z forward.
// The 16 bind-relative transforms map directly to the weights in tools/skin.mjs.
import { rest } from './expression-study.ts';

type V = [number,number,number];
type Q = [number,number,number,number];
type Bone = {q:Q; t:V};
const origin:V=[0,0,0];
const identity:Bone={q:[0,0,0,1],t:origin};
const plus=([x,y,z]:V,[a,b,c]:V):V=>[x+a,y+b,z+c];
const minus=([x,y,z]:V,[a,b,c]:V):V=>[x-a,y-b,z-c];
const mul=([x,y,z,w]:Q,[a,b,c,d]:Q):Q=>[
  w*a+x*d+y*c-z*b,w*b-x*c+y*d+z*a,w*c+x*b-y*a+z*d,w*d-x*a-y*b-z*c,
];
function rotate(q:Q,[x,y,z]:V):V{
  const [i,j,k,w]=q;
  const v=mul(mul(q,[x,y,z,0]),[-i,-j,-k,w]);
  return [v[0],v[1],v[2]];
}
export function projectBone(b:Bone,p:V){return plus(rotate(b.q,p),b.t);}
function joint(parent:Bone,p:V,pitch:number,yaw:number,roll:number,offset:V=origin):Bone{
  const {cos:c,sin:s}=Math;
  const q=mul(parent.q,mul([0,s(yaw/2),0,c(yaw/2)],mul(
    [s(pitch/2),0,0,c(pitch/2)],[0,0,s(roll/2),c(roll/2)])));
  return {q,t:minus(projectBone(parent,plus(p,offset)),rotate(q,p))};
}

const ease=(x:number,l:number,h:number)=>{
  const q=Math.max(0,Math.min(1,(x-l)/(h-l)));
  return q*q*q*(10+q*(-15+6*q));
};
function score(t:number){
  const pulse=(a:number,b:number,c:number,d:number)=>ease(t,a,b)-ease(t,c,d);
  const glance=pulse(23,34,102,112);
  const turn=pulse(32,65,105,144);
  const follow=pulse(47,89,116,161);
  const dip=pulse(105,125,125,147);
  const hello=pulse(126,173,206,259);
  const wave=hello*Math.sin((t-147)*Math.PI/20);
  const smile=pulse(112,150,207,265);
  const squint=pulse(107,111,116,120)+pulse(223,227,231,235);
  const settle=pulse(138,157,158,185);
  const breath=Math.sin(t/300*4*Math.PI)*pulse(0,27,273,300);
  const gaze=-.92*glance+.44*turn+.51*pulse(99,111,114,147);
  const face=[gaze,1-Math.abs(1-2*squint),squint,.39-.28*turn+.6*smile,
    (.68-.62*turn+.29*smile)*(1-.88*squint),.12+.68*glance+.31*hello];
  const yaw=-.437*turn+.088*settle-.064*hello;
  const pitch=.045*turn+.169*dip-.064*settle-.037*hello;
  const roll=-.099*pulse(58,96,105,127)+.106*hello+.024*wave;
  return {face,turn,follow,dip,hello,wave,smile,breath,yaw,pitch,roll};
}

// Solve each spring at a fixed 60 Hz with two symplectic substeps. Its
// input follows the moving attachment point, not the render frame rate.
function spring(frequency:number,damping:number){
  let v=0,x=0;
  return (target:number)=>{
    for(let i=0;i<2;i++){
      v+=((target-x)*frequency*frequency-2*damping*frequency*v)/120;
      x+=v/120;
    }
    return x;
  };
}
const bound=(x:number,m:number)=>Math.max(-m,Math.min(m,x));
function buildTake(){
  const root=spring(18,.56),end=spring(12,.47),short=spring(23,.56);
  const back=spring(16,.71),drop=spring(17,.56),tilt=spring(15,.59),hem=spring(15,.54);
  const frames=[];
  for(let tick=0;tick<=300;tick++){
    const {face,turn,follow,dip,hello,wave,breath,yaw,pitch,roll}=score(tick);
    const pelvis=joint(identity,[0,.58,0],0,-.036*follow+.027*hello,.019*follow-.018*hello,
      [-.032*follow+.026*hello,-.014*dip+.004*breath,.007*hello]);
    const chest=joint(pelvis,[0,.675,0],.043*dip+.023*follow-.021*hello-.009*breath,
      -.139*follow+.089*hello,.023*follow-.051*hello,[0,.0045*breath+.009*hello,0]);
    const neck=joint(chest,[0,.98,.032],pitch*.32,yaw*.34,roll*.32);
    const head=joint(neck,[.002,1.054,.027],pitch*.68,yaw*.66,roll*.68);
    const left=joint(chest,[-.185,.949,.018],-.09*follow-.45*hello,.055*hello,
      -.097*follow-.645*hello+.11*wave,[0,.029*hello,0]);
    const elbow=joint(left,[-.305,.75,.05],-1.22*hello-.06*turn+.18*wave,.065*hello,-.63*hello-.26*wave);
    const hand=joint(elbow,[-.358,.598,.093],-.19*hello,.34*wave,-.11*hello-.36*wave);
    const right=joint(chest,[.198,.939,.012],.073*follow-.115*hello,0,.046*follow+.127*hello);
    const other=joint(right,[.294,.752,.045],-.17*hello-.06*turn,0,-.047*hello);
    const fingers=joint(other,[.359,.596,.087],.06*hello,.03*follow,.063*hello);
    const motion=yaw-.17*follow+.115*hello;
    const first=root(motion),last=end(first),trail=short(motion);
    const sweep=tilt(roll-.026*hello)-roll;
    const nod=drop(pitch)-pitch;
    const a=bound(first-motion,.21),b=bound(last-first,.23);
    const tail=bound(trail-motion,.18),cape=bound(back(motion)-motion,.2);
    const settle=1-ease(tick,280,300);
    // Two joints carry the heavy shoulder curl. The opposite curl and the
    // nape respond independently. Limits keep the ends clear of the collar.
    const curl=joint(head,[.294,1.305,.061],(.46*nod+.41*a)*settle,.38*a*settle,
      (.52*sweep-.54*a-.34*roll)*settle);
    const tips=joint(curl,[.308,1.062,.107],(.65*nod+.8*b+.12*motion)*settle,.59*b*settle,
      (.72*sweep-.83*b-.21*roll)*settle);
    const lock=joint(head,[-.29,1.294,.093],(.57*nod-.5*tail)*settle,.61*tail*settle,
      (.57*sweep-.32*tail-.31*roll)*settle);
    const rear=joint(head,[0,1.195,-.225],.65*nod*settle,.68*cape*settle,(.67*cape+.4*sweep)*settle);
    const skirt=joint(pelvis,[0,.669,0],0,.22*(hem(motion)-motion)*settle,.016*follow);
    const bones=[identity,pelvis,chest,neck,head,left,elbow,hand,right,other,fingers,curl,tips,lock,rear,skirt];
    const transforms=bones.flatMap(b=>[...b.q,...b.t]).map(n=>Math.round(n*1e6)*1e-6);
    frames.push({face:tick===0||tick===300?rest:face,bones,transforms});
  }
  return frames;
}
const take=buildTake();
export const rigAt=(tick:number)=>take[Math.max(0,Math.min(tick,300))]!;

