import { math,type Scene,type SceneGraph,type Entity } from '../.echo/sdk.ts';
import type { Actor } from './classic.ts';
import type { lens } from './kit.ts';
import type { Put } from './presentation.ts';
import { standIn } from './stand-in.ts';

import {infectedCostume} from './portrait-cast.ts';
import grips from '../assets/portrait-grips.json';
import type {View} from './game.ts';

const { add,rotate,scale,qmul }=math;
const { cos,sin,PI }=Math;
const rx=(a:number)=>({x:sin(a/2),y:0,z:0,w:cos(a/2)});
const ry=(a:number)=>({x:0,y:sin(a/2),z:0,w:cos(a/2)});
const rz=(a:number)=>({x:0,y:0,z:sin(a/2),w:cos(a/2)});
function ease(t:number,from:number,to:number) {
  const x=Math.max(0,Math.min(1,(t-from)/(to-from)));
  return x*x*(3-2*x);
}

// Match the web view's local Z-X-Y wrist rotation. Scale the entire
// silhouette about the eye to fit inside the player's wall clearance.
function wristMotion(cam:ReturnType<typeof lens>,tick:number,p:Actor) {
  const factor=.37, stride=p.step*PI, pace=Math.min(1,p.speed/5);
  const air=p.grounded?0:Math.max(-1,Math.min(1,p.vy/6));
  const turn=1-p.change/(p.mother?39:47);
  const enter=1-ease(turn,0,.36), rise=ease(turn,.17,.47)-ease(turn,.52,1);
  const dash=p.dash?ease(p.dash,0,10)*(1-ease(p.dash,37,45)):0;
  return [-1,1].map(s=>{
    const breath=sin(.045*tick+s*.64);
    const t=(1-p.swing/21)+(s>0?0:-.06);
    const reach=(s>0?1:.61)*(ease(t,.07,.42)-ease(t,.5,.94));
    const wind=ease(t,0,.1)-ease(t,.1,.32);
    const roll=s*(.82+.023*breath+.094*rise-.19*reach+.056*pace*cos(stride));
    const pitch=-.78-.51*reach+.021*breath+.061*air+.083*wind;
    const twist=-s*(.39+.18*reach-.09*rise+.09*dash);
    const wrist=qmul(cam.q,qmul(rz(roll),qmul(rx(pitch),ry(twist))));
    const center=add(cam.eye,rotate(cam.q,scale({
      x:s*(.43-.09*reach+.005*breath+.019*dash+.016*wind)+.009*pace*sin(stride),
      y:(s<0?-.228:-.242)+.051*reach-.026*wind+.019*rise-.105*enter-.01*dash+.015*s*pace*sin(stride)
        -.008*pace*cos(2*stride)+.004*breath-.017*air,
      z:-.641-.078*reach+.019*wind-.012*rise-.012*s*pace*cos(stride),
    },factor)));
    return {s,center,wrist,factor,reach};
  });
}

// Primitive-only renderer used by the optional legacy presentation.
export function nativePaws(put:Put,cam:ReturnType<typeof lens>,tick:number,p:Actor) {
  for(const {s,center,wrist,factor,reach} of wristMotion(cam,tick,p)){
    let id=s<0?24500:24700;
    function oval(x:number,y:number,z:number,a:number,b:number,c:number,roll=0) {
      const at=add(center,rotate(wrist,{x:x*factor,y:y*factor,z:z*factor}));
      const q=qmul(wrist,rz(roll));
      put({id:id++,mesh:'sphere',material:'tint',color:standIn.green,glow:.055},
        [at.x,at.y,at.z,q.x,q.y,q.z,q.w,2*a*factor,2*b*factor,2*c*factor]);
    }
    oval(0,-.345,0,.107,.346,.099);
    oval(0,.015,.01,.097,.114,.074);
    oval(s*.073,.004,.025,.035,.06,.036,-s*(.67+.17*reach));
  }
}

// Use only the selected arm mesh. Position it relative to the glove so that
// changing skins cannot shift the anchor of a swing, even while spectating.
export function infectedArms(scene:Scene,graph:SceneGraph){
  const pair:Entity[]=[];
  let assigned='';
  return (view:View)=>{
    const m=view.match,p=m?.members[m.watch],cam=view.lens;
    if(!cam?.first||!p?.infected||!p.hp){
      while(pair.length)graph.destroy(pair.pop()!);
      assigned='';
      return;
    }
    const name=infectedCostume(p.id,p.mother,m?.bio);
    const asset='cast/'+name+'.glb';
    if(assigned!==name){
      const model=scene.model(asset);
      for(const [i,joint] of ['rightArm','leftArm'].entries()){
        const node=model?.nodes?.findIndex(n=>n.name===joint&&n.hasMesh)??-1;
        if(node<0)throw Error(asset+' missing '+joint);
        const entity=pair[i]??=graph.create();
        graph.MeshRenderer.set(entity,{asset,node});
      }
      assigned=name;
    }
    for(const [i,{center,wrist,factor}] of wristMotion(cam,view.tick,p).entries()){
      const grip=grips[name][1-i]!;
      const x=grip[0]!,y=grip[1]!,z=grip[2]!,k=factor*grip[3]!;
      // Align shoulder to palm with wrist local +Y, keeping the textured
      // surface facing the camera. The raised hands use a different source pose.
      const align=qmul(rz(Math.atan2(x,-Math.hypot(y,z))),rx(Math.atan2(z,-y)));
      const rot=qmul(wrist,align);
      const pos=math.sub(center,rotate(rot,{x:x*k,y:y*k,z:z*k}));
      graph.setTransform(pair[i]!,pos,rot,{x:k,y:k,z:k});
    }
  };
}
