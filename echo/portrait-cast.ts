import {instantiateModel,math,type Scene,type SceneGraph} from '../.echo/sdk.ts';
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

// Render the fixed-step snapshot without storing any animation state in it.
export const infectedCostume=bioModel;
export const costumeFor=(seat:number,skin:number,bio?:number)=>skin>=4&&skin<=6?
  infectedCostume(seat,skin===4,bio):team[seat%team.length]!;
const xrot=(x:number)=>({x:Math.sin(x/2),y:0,z:0,w:Math.cos(x/2)});
const yrot=(y:number)=>({x:0,y:Math.sin(y/2),z:0,w:Math.cos(y/2)});
const zrot=(z:number)=>({x:0,y:0,z:Math.sin(z/2),w:Math.cos(z/2)});
const rot=(x:number,y:number,z:number)=>math.qmul(yrot(y),math.qmul(xrot(x),zrot(z)));
const even=(s:number)=>({x:s,y:s,z:s});
function mount(scene:Scene,graph:SceneGraph,name:string,seat:number){
  const asset=path(name),model=scene.model(asset);
  if(!model?.nodes)throw Error('Missing character '+asset);
  const root=graph.create();
  const eyeName=seat===0?'gaze':'gazePeer';
  const gaze=model.nodes.findIndex(n=>n.name===eyeName);
  // Keep the node indices from the GLB, but draw only this seat's eye inset.
  const rig=name==='yun'?{...model,nodes:model.nodes.map(n=>
    n.name.startsWith('gaze')&&n.name!==eyeName?{...n,hasMesh:false}:n)}:model;
  const nodes=instantiateModel(graph,asset,rig,root);
  const joints=nodes.map((entity,i)=>{
    const n=model.nodes![i]!;
    const [x,y,z]=n.translation;
    return {entity,joint:n.name,pivot:{x,y,z}};
  });
  const joint=(label:string)=>joints.find(p=>p.joint===label)!;
  const prop=team.includes(name as typeof team[number])?shoulderMount(graph,joint('body').entity,name,
    joint('leftArm').pivot,joint('rightArm').pivot):undefined;
  return {name,root,joints,prop,model:model.id,gaze,release(){
    prop?.release();
    for(let i=nodes.length-1;i>=0;i--)graph.destroy(nodes[i]!);
    graph.destroy(root);
  }};
}
export function portraitCast(scene:Scene,graph:SceneGraph){
  const active=new Map<number,ReturnType<typeof mount>>(),seen=new Set<number>();
  return {
    draw(view:View,id:number,skin:number,x:number,y:number,z:number,angle:number,size:number,
         lift:number,stride:number,lean:number,flash:number,reach:boolean,look?:Attention){
      const seat=id===0?0:id-40;
      const spec=costumeFor(seat,skin,view.match?.bio);
      const p=view.match?.members[seat];
      let actor=active.get(seat);
      if(actor?.name!==spec){
        actor?.release();
        actor=mount(scene,graph,spec,seat);
        active.set(seat,actor);
      }
      seen.add(seat);
      const infected=skin>=4&&skin<=6;
      const t=view.tick/60,phase=t*1.86+seat*1.7,wave=Math.sin(phase);
      const swing=Math.sin(Math.PI*(p?.swing??0)/21);
      const fold=Math.sin(Math.PI*Math.min(1,(p?.change??0)/(skin===4?39:47)));
      const step=clamp(stride,-1,1);
      const twist=look?.twist??0;
      const turn=(look?.yaw??0)+.065*wave;
      if(actor.gaze>=0){
        const face=yunGaze(t,seat,look,0,Math.min(1,(p?.flash??0)/6));
        scene.setMorphWeights?.(actor.model,actor.gaze,new Float32Array(face));
      }
      const bounce=.006*(1+wave);
      const response=p&&infected?flinch(view.match?.fx,seat,view.tick,p.fx,p.fz):undefined;
      const {bend=0,roll=0,squash=0}=response??{};
      graph.setTransform(actor.root,{x,y:y+lift,z},yrot(angle),even(size));
      const hands=actor.prop?.draw(seat===0&&view.kit?view.kit:{slot:seat%6,kick:p?.flash?9:0},step,wave);
      for(const {entity,joint,pivot} of actor.joints){
        const side=joint.startsWith('left')?-1:1;
        let q=math.IDENTITY,at=pivot,s=even(1);
        if(joint==='body'){
          at={...pivot,y:pivot.y+bounce};
          q=rot(lean+.15*fold-(look?.lean??0)-.34*bend,twist-.14*roll,.046*step+.31*roll);
          s={x:1+.055*fold+.083*squash,y:1-.115*fold-.123*squash,z:1+.04*fold-.096*squash};
        }else if(joint==='head'){
          q=rot(.018*wave-.52*lean-.06*flash+(look?.pitch??0)+.16*bend,turn-.18*roll,.025*Math.cos(phase)-.047*step+.12*roll);
        }else if(joint==='hairSwing'){
          q=rot(-.031*Math.cos(phase)-.10*step,.075*wave-.16*turn+(actor.gaze>=0?(look?.trail??0)*.49:0),.052*Math.sin(phase-.7)-.09*step);
        }else if(joint.endsWith('Leg')){
          q=xrot(-side*.52*step-lean*.68+side*.38*squash);
        }else if(joint.endsWith('Arm')){
          if(hands){
            const arm=side<0?hands.main:hands.support;
            graph.setTransform(entity,arm.at,arm.q,arm.s);
            continue;
          }
          const carry=reach?(side===1?-.96:-.70):.02;
          q=rot(infected?-.22-.94*swing+.34*step*side:carry+.19*step*side,
            side*.025*wave,side*(.032+.12*fold+.016*wave+.31*squash));
          if(response&&response.side===side)s=even(1-.16*Math.max(0,squash));
        }
        graph.setTransform(entity,at,q,s);
      }
    },
    end(){
      for(const [seat,actor] of active)if(!seen.has(seat)){
        actor.release();
        active.delete(seat);
      }
      seen.clear();
    },
  };
}
function clamp(x:number,lo:number,hi:number){return Math.max(lo,Math.min(x,hi));}
