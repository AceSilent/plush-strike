import type {Attention} from './attention.ts';
import {expression,faceWeights} from './expression.ts';
import type {LoadedModel,Scene} from '../.echo/sdk.ts';
import type {View} from './game.ts';
import {dollMotion} from './doll-motion.ts';

export type Grip={at:{x:number;y:number;z:number};q:{x:number;y:number;z:number;w:number};factor:number};

type V=[number,number,number];
type Q=[number,number,number,number];
type Bind={pivot:V;parent:number};
type Bone={q:Q;t:V};
type Figure={id:number;x:number;y:number;z:number;facing:number;size:number;lift:number;
  stride:number;lean:number;flash:number;reaching:boolean;look?:Attention|undefined};
const origin:V=[0,0,0],identity:Bone={q:[0,0,0,1],t:origin};
const {sin,cos}=Math;
const add=([a,b,c]:V,[x,y,z]:V):V=>[a+x,b+y,c+z];
const sub=([a,b,c]:V,[x,y,z]:V):V=>[a-x,b-y,c-z];
const mul=([x,y,z,w]:Q,[a,b,c,d]:Q):Q=>[
  w*a+x*d+y*c-z*b,w*b-x*c+y*d+z*a,w*c+x*b-y*a+z*d,w*d-x*a-y*b-z*c,
];
function rotate(q:Q,[x,y,z]:V):V{
  const [a,b,c,d]=q;
  const p=mul(mul(q,[x,y,z,0]),[-a,-b,-c,d]);
  return [p[0],p[1],p[2]];
}
function readBind(model:LoadedModel){
  // Read local rest offsets from the GLB. Scene nodes are topologically
  // ordered, whereas skinning rows follow the original palette indices.
  const palette:Bind[]=[];
  const indices:number[]=[];
  for(const [i,n] of (model.nodes??[]).entries()){
    if(n.hasMesh)continue;
    const bone=Number(n.name.split('-')[0]);
    const parent=n.parent===null?-1:indices[n.parent]!;
    if(!Number.isInteger(bone)||bone<0||bone>=20||parent>=bone||parent===undefined)
      throw new Error('Invalid Violet hierarchy');
    indices[i]=bone;
    palette[bone]={parent,pivot:add([ ...n.translation ],palette[parent]?.pivot??origin)};
  }
  if(palette.length!==20||palette.filter(Boolean).length!==20)throw new Error('Incomplete Violet rig');
  return palette;
}
function matrix(out:Float32Array,i:number,{q:[x,y,z,w],t}:Bone,scale:number){
  const row=[
    1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),t[0],
    2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),t[1],
    2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y),t[2],
  ];
  for(let j=0;j<12;j++)out[i*12+j]=row[j]!*scale;
}

function pose(palette:Bind[],f:Figure,v:View,at:Float64Array,rows:Float32Array,index:number,
              motion:ReturnType<typeof dollMotion>,grips:Map<number,Grip>){
  const bones:Bone[]=[];
  const joint=(i:number,x:number,y=0,z=0,offset=origin)=>{
    const {parent,pivot}=palette[i]!;
    const base=bones[parent]??identity;
    const q=mul(base.q,mul([sin(x/2),0,0,cos(x/2)],mul(
      [0,sin(y/2),0,cos(y/2)],[0,0,sin(z/2),cos(z/2)])));
    bones[i]={q,t:sub(add(base.t,rotate(base.q,add(pivot,offset))),rotate(q,pivot))};
  };

  const id=f.id===0?0:f.id-40;
  const actor=v.match?.members[id];
  const time=v.tick/60;
  const state=motion(actor??{
    x:f.x,y:f.y,z:f.z,fx:sin(f.facing),fz:cos(f.facing),speed:Math.abs(f.stride)*4.8,step:time*2
  },time,id);
  const {heading,hip,bend,sway,wave,air,glance,head,nod,stride,pace,jump,heave,land}=state;
  const mood=expression(time,id,pace,state.turn,jump,land,false,f.look);
  const {yaw=0,pitch=0,twist=0,lean=0,trail=0}=f.look??{};
  joint(0,0,heading);
  joint(1,bend+.16*f.lean,.093*stride+.16*sway,.039*stride-.075*sway,[0,hip,0]);
  joint(2,.009*wave-.04*f.flash+.18*f.lean-lean,-.136*stride+.04*glance-.15*sway+twist,-.022*wave-.032*state.rootSwing+lean*yaw*.58);
  joint(3,nod+.41*pitch,.32*(head+yaw),.029*glance);
  joint(4,-.038+.014*air-.052*f.flash+.59*pitch+.52*lean,.68*(head+yaw),.029*glance-.019*wave+mood.tilt);
  const hold=Number(f.reaching);
  const raise=hold*Number(v.match?.phase==='fight');
  const swing=hold*(.02*wave+.045*stride+.047*heave+.12*land-.055*jump);
  joint(5,-.038*wave-.44*hold-.35*raise+swing+.23*stride*(1-hold),.15*hold,.30*hold-.02*air);
  joint(6,-1.51*hold+.69*raise,.70*hold-.21*raise,.60*hold-.22*raise);
  joint(7,0);
  joint(8,.029*wave-.91*hold-.12*raise+swing-.23*stride*(1-hold),-.54*hold,-.38*hold+.023*air);
  joint(9,-.48*hold,-.52*hold,-.5*hold);
  joint(10,0);
  state.curls.forEach(([x,y,z],i)=>joint(i+11,x,
    y+(i===2?.49:i===3?.72:0)*trail,z+(i===0?.4:i===1?.36:0)*trail));
  for(const leg of [16,18]){
    const foot=leg===16?state.left:state.right;
    joint(leg,foot.flex,0,foot.spread,[0,foot.offset,0]);
    joint(leg+1,foot.knee);
  }
  const scale=f.size*(1.035/1.13);
  const originY=f.y+scale*.006;
  at.set([f.x,originY,f.z],3*index);
  if(f.reaching && actor){
    // Read the posed wrist in world space so a carried prop follows the
    // leading arm, even when turning, taking a side step, or landing.
    const wrist=bones[7]!;
    const p=add(wrist.t,rotate(wrist.q,add(palette[7]!.pivot,[.016,-.038,.044])));
    const rx=.041-.06*raise,ry=(Math.PI+1.09-.86*raise)/2,rz=-.07+.018*stride;
    const [x,y,z,w]=mul(bones[2]!.q,mul([sin(rx),0,0,cos(rx)],mul([0,sin(ry),0,cos(ry)],[0,0,sin(rz),cos(rz)])));
    grips.set(f.id,{at:{x:f.x+p[0]*scale,y:originY+p[1]*scale,z:f.z+p[2]*scale},q:{x,y,z,w},factor:scale*.90});
  }
  bones.forEach((b,i)=>matrix(rows,index*palette.length+i,b,scale));

  return new Float32Array(faceWeights(mood));
}

export function violetCast(scene:Scene,asset:string){
  const model=scene.model(asset);
  if(!model||!scene.figuresPosed)throw new Error('Violet requires native skinned figure support');
  const palette=readBind(model);
  const mask=(name:string)=>1<<model.parts.indexOf(name);
  const body=mask('attire');
  const portraits=['portrait','companion'].map(name=>({
    node:model.nodes!.findIndex(n=>n.name===name),bit:mask(name),
  }));
  if(body<1||portraits.some(p=>p.node<0||p.bit<1))throw new Error('Incomplete Violet portrait');
  const queue:Figure[]=[];
  const movements=new Map<number,ReturnType<typeof dollMotion>>();
  const grips=new Map<number,Grip>();
  return {
    draw(f:Figure){queue.push(f);},
    submit(v:View){
      grips.clear();
      const n=queue.length;
      const at=new Float64Array(3*n),rows=new Float32Array(12*n*palette.length),masks=new Uint32Array(n);
      for(const [i,f] of queue.entries()){
        // Morph weights belong to a model node. Mask the other copy so the
        // player and companion can glance and blink independently.
        const portrait=portraits[f.id===0?0:1]!;
        masks[i]=body|portrait.bit;
        if(!movements.has(f.id))movements.set(f.id,dollMotion());
        const face=pose(palette,f,v,at,rows,i,movements.get(f.id)!,grips);
        scene.setMorphWeights?.(model.id,portrait.node,face);
      }
      scene.figuresPosed!({model:model.id,joints:palette.length,at,rows,masks});
      queue.length=0;
      return grips;
    },
  };
}
