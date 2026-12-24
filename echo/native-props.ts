import {math,type Scene,type SceneGraph,type Entity} from '../.echo/sdk.ts';
import type {View} from './game.ts';
import type {Put,desktop} from './presentation.ts';
import {carry,eyePose,holds,modelOf,type EquipmentState} from './hand-pose.ts';
import {weapons} from './equipment.ts';

const path=(i:number)=>'gear/kit'+i+'.glb';
export const equipmentAssets=[...weapons.map((_,i)=>path(i)),'gear/mitts.glb'];
const even=(n:number)=>({x:n,y:n,z:n});
const zero=even(0),one=even(1);
type Pose={at:typeof zero;q:typeof math.IDENTITY;factor:number};
type Panel=NonNullable<ReturnType<typeof desktop>>;
type V=typeof zero;

// A single root holds the receiver, the sliding part and (when looking
// through the player's eyes) both glove meshes. Retain the same entities
// until an actual equipment change. Never approximate the mesh with boxes.
function holder(graph:SceneGraph,parent:Entity|null,first:boolean){
 const root=graph.create(parent),receiver=graph.create(root),action=graph.create(root);
 // A short-range bounce card so the metal edge is legible in cool locations.
 // It is camera-relative, never inherits weapon kick, and disappears on stow.
 const bounce=first?graph.create():undefined;
 if(bounce!==undefined)graph.Light.set(bounce,{kind:'point',color:0xffdfbc,intensity:.081,range:.282});
 const mitts=[graph.create(root),graph.create(root)];
 let last=-1,rate=0,angle=0;
 for(const [node,entity] of mitts.entries())graph.MeshRenderer.set(entity,{asset:'gear/mitts.glb',node:first?node:node+2});
 return {
  /** Barrel cluster angle. It spins up with the trigger and coasts down after it. */
  rotor(kick=0){
    rate+=((kick>0?.62:0)-rate)*(kick>0?.16:.045);
    if(rate<.002)rate=0;
    return angle=(angle+rate)%(2*Math.PI);
  },
  set(index:number,pose:Pose,travel:V,turn:typeof math.IDENTITY=math.IDENTITY){
    if(index!==last){
      const asset=path(index);
      graph.MeshRenderer.set(receiver,{asset,node:0});
      graph.MeshRenderer.set(action,{asset,node:1});
      last=index;
    }
    graph.setTransform(root,pose.at,pose.q,even(pose.factor));
    graph.setTransform(action,travel,turn,one);
  },
  bounce(at:V){if(bounce!==undefined)graph.setTransform(bounce,at,math.IDENTITY,one);},
  hands(p:ReturnType<typeof eyePose>|ReturnType<typeof carry>['gloves']){
    const scale='size' in p?even(p.size):one;
    graph.setTransform(mitts[0]!,p.main,math.IDENTITY,scale);
    graph.setTransform(mitts[1]!,p.support,p.supportTurn,scale);
  },
  release(){
    if(bounce!==undefined)graph.destroy(bounce);
    for(const e of [...mitts,receiver,action,root])graph.destroy(e);
  },
 };
}
export function shoulderMount(graph:SceneGraph,body:Entity,key:string,left:V,right:V){
 const prop=holder(graph,body,false);
 return {
  draw(state:EquipmentState,stride:number,wave:number){
   const pose=carry(key,{...state,rotor:prop.rotor(state.kick)},left,right,stride,wave);
   prop.set(pose.model,pose,pose.travel,pose.turn);
   prop.hands(pose.gloves);
   return pose;
  },
  release:prop.release,
 };
}
export function nearEquipment(scene:Scene,graph:SceneGraph){
 let active:ReturnType<typeof holder>|undefined,first=false;
 for(const name of equipmentAssets){
   const model=scene.model(name);
   if(model?.nodes?.length!==(name.endsWith('mitts.glb')?4:2))throw Error('Missing equipment tracks in '+name);
 }
 return (view:View,panel:Panel|undefined,put:Put,grips?:ReadonlyMap<number,Pose>)=>{
   const lens=view.lens,k=view.kit,m=view.match,me=m?.members[0];
   const visible=lens&&k&&view.hp>0&&!me?.infected&&(!m||lens.first&&m.watch===0);
   if(!visible||first!==lens.first){active?.release();active=undefined;}
   if(!visible||!lens||!k)return;
   first=lens.first;
   active??=holder(graph,null,first);
   if(!first){
     const grip=grips?.get(0);
     if(grip)active.set(panel?.gear?.[0]??modelOf(k),grip,zero);
     return;
   }
   const p=eyePose({...k,focus:m?.focus,rotor:active.rotor(k.kick)},view.tick/60,view.speed,me?.step??view.tick/12,me?.dash??0);
   const factor=.38;
   const pose={at:math.add(lens.eye,math.rotate(lens.q,math.scale(p.at,factor))),
     q:math.qmul(lens.q,p.q),factor};
   active.set(p.model,pose,p.travel,p.turn);
   active.hands(p);
   active.bounce(math.add(lens.eye,math.rotate(lens.q,{x:-.052,y:.058,z:-.14})));
   if(k.kick>8){
     const depth=holds[p.model]!.end;
     const at=math.add(pose.at,math.rotate(pose.q,{x:0,y:0,z:-depth*factor}));
     const q=pose.q;
     put({id:25100,mesh:'sphere',color:0xffc278,material:'tint',glow:4.4},
       [at.x,at.y,at.z,q.x,q.y,q.z,q.w,.019,.018,.046]);
   }
 };
}
