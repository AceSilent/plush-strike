import {clipBlocks,type Block,type Spot} from './arena.ts';

type Actor=Spot&{id:number;hp:number;infected:boolean};
type Frame={phase:string;members:readonly Actor[]};
type Lens={watch:number;first:boolean};
const {hypot,cos,sin,atan2}=Math;
const face=(a:Actor)=>({x:a.x,y:a.y+1.43,z:a.z});
const delta=(from:Spot,to:Spot)=>({x:to.x-from.x,y:to.y-from.y,z:to.z-from.z});

// A tag can leave two dolls less than one head apart for the entire
// intermission. Frame the pair from the side once play has stopped. Never
// reposition a live camera, an observer, or a chosen third-person view.
export function finishView(frame:Frame,lens:Lens,blocks:readonly Block[],halfExtent=18){
  if(frame.phase!=='result'||!lens.first)return;
  const a=frame.members.find(p=>p.id===lens.watch);
  if(!a?.hp||!a.infected)return;
  let b:Actor|undefined,range=Infinity;
  for(const p of frame.members){
    if(!p.hp||!p.infected||p===a||Math.abs(p.y-a.y)>.86)continue;
    const r=hypot(p.x-a.x,p.z-a.z);
    if(r<.15||r>1.65||r>=range)continue;
    if(clipBlocks(blocks,face(a),delta(face(a),face(p)),1,.08,halfExtent)<1)continue;
    b=p;range=r;
  }
  if(!b)return;
  const ux=(b.x-a.x)/range,uz=(b.z-a.z)/range;
  const middle={x:(a.x+b.x)*.5,y:(a.y+b.y)*.5+1.34,z:(a.z+b.z)*.5};
  // Reserve the upper portion of the shot for the existing round banner.
  // Keep both heads and feet in view under bridges and at the map edges.
  for(const height of [1.04,.19]){
    for(const offset of [0,.31,-.31,.57,-.57]){
      for(const side of [-1,1]){
        const arm={x:3.75*(side*uz*cos(offset)+ux*sin(offset)),y:height,
          z:3.75*(-side*ux*cos(offset)+uz*sin(offset))};
        const reach=clipBlocks(blocks,middle,arm,1,.26,halfExtent);
        if(reach<.78)continue;
        const eye={x:middle.x+arm.x*reach,y:middle.y+arm.y*reach,z:middle.z+arm.z*reach};
        const clear=[a,b].every(p=>{
          for(const y of [.28,1.1,1.54]){
            const ray=delta(eye,{x:p.x,y:p.y+y,z:p.z});
            if(clipBlocks(blocks,eye,ray,1,.17,halfExtent)<1)return false;
          }
          const d=delta(eye,face(p));
          return !frame.members.some(o=>{
            if(!o.hp||o===a||o===b)return false;
            const f=((o.x-eye.x)*d.x+(o.z-eye.z)*d.z)/(d.x*d.x+d.z*d.z);
            return f>-.15&&f<.94&&hypot(eye.x+f*d.x-o.x,eye.z+f*d.z-o.z)<.63&&
              eye.y+f*d.y<o.y+2.18&&eye.y+f*d.y>o.y-.1;
          });
        });
        if(!clear)continue;
        const n=hypot(arm.x,arm.y,arm.z);
        const dir={x:-arm.x/n,y:-arm.y/n,z:-arm.z/n};
        // Yaw followed by local pitch, for the native camera and minimap.
        const yaw=atan2(-dir.x,-dir.z)*.5,pitch=Math.asin(dir.y)*.5;
        const q={x:cos(yaw)*sin(pitch),y:sin(yaw)*cos(pitch),
          z:-sin(yaw)*sin(pitch),w:cos(yaw)*cos(pitch)};
        return {eye,dir,q,first:false as const,fov:59,pair:[a.id,b.id]};
      }
    }
  }
}

// At the cut, the two winners turn towards the lens for the round portrait.
// Keep the exact foot positions, world headings, and other seats untouched.
export function portraitPose<T extends Actor&{fx:number;fz:number}>(actor:T,camera:ReturnType<typeof finishView>){
  if(!camera?.pair.includes(actor.id))return actor;
  const dx=camera.eye.x-actor.x,dz=camera.eye.z-actor.z;
  const length=hypot(dx,dz);
  return {...actor,fx:dx/length,fz:dz/length};
}
