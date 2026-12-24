import {math,type Scene,type SceneGraph} from '../.echo/sdk.ts';
import {bones,boneIndex} from './cast-bones.ts';
import {chestPose,poseRig,readRig,writeRows,type Stance} from './cast-rig.ts';
import {dollMotion} from './doll-motion.ts';
import {botWeapon,weapons} from './equipment.ts';
import {yunGaze} from './yun-gaze.ts';
import type {Attention} from './attention.ts';
import type {View} from './game.ts';
import {flinch} from './fabric.ts';
import {shoulderMount} from './native-props.ts';
import {bioModel} from './bio-looks.ts';

const team=['yun','fox_gr','fox_bl','rose','zero','swat','omoh'] as const;
const changed=['red','nurse','nurse_b'] as const;
export const portraitNames=[...team,'titan','titan_b',...changed];
const path=(name:string)=>'cast/'+name+'.glb';
export const portraits=portraitNames.map(path);

export const infectedCostume=bioModel;
export const costumeFor=(seat:number,skin:number,bio?:number)=>skin>=4&&skin<=6?
  infectedCostume(seat,skin===4,bio):team[seat%team.length]!;
const even=(s:number)=>({x:s,y:s,z:s});
const human=(name:string)=>team.includes(name as typeof team[number]);

// One loaded doll type. Its skeleton is read once, its figures are drawn together.
function kind(scene:Scene,name:string){
  const asset=path(name),model=scene.model(asset);
  if(!model?.nodes)throw Error('Missing character '+asset);
  const bit=(part:string)=>{const i=model.parts.indexOf(part);return i<0?0:(1<<i)>>>0;};
  const eyes=['gaze','gazePeer'].map(part=>({node:model.nodes!.findIndex(n=>n.name===part),bit:bit(part)}));
  // The renderer counts each rigid arm (kept for the first-person claws) as one
  // more joint after the skeleton. Their rows stay zero, which hides them here.
  const joints=bones.length+model.nodes.filter(n=>n.hasMesh&&n.name.endsWith('Arm')).length;
  return {name,id:model.id,rig:readRig(model.nodes),joints,skin:bit('doll'),eyes};
}
type Kind=ReturnType<typeof kind>;
function mount(graph:SceneGraph,type:Kind){
  // The weapon stays a rigid scene object. It hangs from an empty node that
  // follows the chest bone.
  const root=graph.create(),chest=graph.create(root),P=(name:string)=>type.rig.pivots[boneIndex[name]!]!;
  const prop=human(type.name)?shoulderMount(graph,chest,type.name,
    math.sub(P('upperL'),P('chest')),math.sub(P('upperR'),P('chest'))):undefined;
  return {type,root,chest,prop,motion:dollMotion(),release(){
    prop?.release();
    graph.destroy(chest);graph.destroy(root);
  }};
}
type Figure={at:[number,number,number];mask:number;rows:Float32Array};
export function portraitCast(scene:Scene,graph:SceneGraph){
  const kinds=new Map<string,Kind>(),queue=new Map<Kind,Figure[]>();
  const active=new Map<number,ReturnType<typeof mount>>(),seen=new Set<number>();
  let fresh=true;
  return {
    draw(view:View,id:number,skin:number,x:number,y:number,z:number,angle:number,size:number,
         _lift:number,stride:number,lean:number,flash:number,_reach:boolean,look?:Attention){
      const seat=id===0?0:id-40;
      const spec=costumeFor(seat,skin,view.match?.bio);
      const p=view.match?.members[seat];
      let type=kinds.get(spec);
      if(!type){type=kind(scene,spec);kinds.set(spec,type);queue.set(type,[]);}
      let actor=active.get(seat);
      if(actor?.type!==type){
        actor?.release();
        actor=mount(graph,type);
        active.set(seat,actor);
      }
      seen.add(seat);
      const infected=skin>=4&&skin<=6,t=view.tick/60;
      // Without a live actor (lobby, art review) stand still and face the angle.
      const motion=actor.motion(p?{...p,x,y,z,fx:Math.sin(angle),fz:Math.cos(angle)}:
        {x,y,z,fx:Math.sin(angle),fz:Math.cos(angle),speed:Math.abs(stride)*4.8,step:t*2},t,seat);
      const stance:Stance={motion,aim:angle,time:t,seat,infected,lean,look,flash,
        flinch:p&&infected?flinch(view.match?.fx,seat,view.tick,p.fx,p.fz):undefined,
        swing:p?.swing?1-p.swing/21:-1,
        fold:Math.sin(Math.PI*Math.min(1,(p?.change??0)/(skin===4?39:47)))};
      const frame=chestPose(type.rig,stance);
      graph.setTransform(actor.root,{x,y,z},math.IDENTITY,even(size));
      graph.setTransform(actor.chest,frame.chest.at,frame.chest.q,even(1));
      const model=botWeapon(seat,view.match?.round);
      const hands=actor.prop?.draw(seat===0&&view.kit?view.kit:{slot:weapons[model]!.slot,model,kick:p?.flash?9:0},
        frame.stride,frame.breath);
      const rows=new Float32Array(bones.length*12);
      writeRows(type.rig,poseRig(type.rig,stance,hands,frame),size,rows);
      const eye=type.eyes[seat===0?0:1]!;
      if(eye.node>=0)scene.setMorphWeights?.(type.id,eye.node,
        new Float32Array(yunGaze(t,seat,look,0,Math.min(1,(p?.flash??0)/6))));
      queue.get(type)!.push({at:[x,y,z],mask:(type.skin|eye.bit)>>>0,rows});
    },
    end(){
      for(const [seat,actor] of active)if(!seen.has(seat)){
        actor.release();
        active.delete(seat);
      }
      seen.clear();
      if(!scene.figuresPosed){
        if(kinds.size)throw Error('Soft dolls require native skinned figure support');
        return;
      }
      if(fresh){
        // Posed figures belong to the renderer, not to the scene graph. Clear
        // whatever an earlier painter on the same renderer left standing.
        fresh=false;
        for(const name of portraitNames)if(!kinds.has(name)&&scene.model(path(name))){
          const type=kind(scene,name);
          kinds.set(name,type);queue.set(type,[]);
        }
      }
      // Types nobody wears any more still submit, with no figures.
      for(const [type,figures] of queue){
        const n=figures.length,at=new Float64Array(3*n),rows=new Float32Array(n*type.joints*12),masks=new Uint32Array(n);
        figures.forEach((f,i)=>{at.set(f.at,3*i);rows.set(f.rows,i*type.joints*12);masks[i]=f.mask;});
        scene.figuresPosed({model:type.id,joints:type.joints,at,rows,masks});
        figures.length=0;
      }
    },
  };
}
