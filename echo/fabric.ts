import type {Contact} from './contact.ts';
import {fabricTicks} from './contact.ts';
import type {Spot} from './arena.ts';
import type {Put} from './presentation.ts';

// Analytic motion, in simulation ticks. Replaying, seeking, and catching up
// after a dropped packet all show the same fibres at the same world points.
export function flinch(events:readonly Contact[]|undefined,id:number,tick:number,fx:number,fz:number){
  if(!events)return;
  for(let i=events.length-1;i>=0;i--){
    const e=events[i]!,age=tick-e.tick;
    if(e.to!==id||age<0||age>18)continue;
    const t=(age+1)/19,side=e.nx*fz-e.nz*fx;
    const kick=Math.sin(t*2*Math.PI)*Math.exp(-t*2.3)*(e.strong?1.5:1);
    return {bend:kick*(e.nx*fx+e.nz*fz),roll:kick*side,squash:kick,side:side>=0?1:-1};
  }
}

// A zero tangent denotes one puff. Yarn segments supply their full tangent.
export type Fibre=(x:number,y:number,z:number,dx:number,dy:number,dz:number,r:number,color:number)=>void;
export const fibreLimit=720;
export function lint(events:readonly Contact[]|undefined,tick:number,eye:Spot,hidden:number,
                     color:(seat:number)=>number,emit:Fibre){
  if(!events?.length)return;
  let groups=0;
  const cost=new Map<number,number>();
  for(let i=events.length-1;i>=0&&groups<10;i--){
    const e=events[i]!,age=tick-e.tick;
    if(e.kind!=='impact'||e.to===hidden||age<0||age>=fabricTicks)continue;
    const dist=Math.hypot(eye.x-e.x,eye.y-e.y,eye.z-e.z);
    const count=cost.get(e.to)??0;
    if(dist>30||count>=2)continue;
    cost.set(e.to,count+1);groups++;
    let seed=((e.tick*131+e.to*347+e.from*977)*2654435761)>>>0;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const n=Math.hypot(e.nx,e.nz),nx=n>.01?e.nx/n:0,nz=n>.01?e.nz/n:1;
    // Bias the fan towards the visible edge of the plush, away from its face.
    const offAxis=nx*(eye.z-e.z)-nz*(eye.x-e.x);
    const hand=Math.abs(offAxis)>.06?(offAxis>0?1:-1):random()<.5?-1:1;
    const t=(age+1)/fabricTicks,spread=1-Math.exp(-t*4.6);
    const fade=Math.min(1,(1-t)*2.6),strength=e.strong?1.24:1;
    const dye=color(e.to),puffs=e.strong?5:3;
    // Tufts are dragged by air. Finer lint disperses faster than rolled yarn.
    for(let j=0;j<(dist>16?puffs:puffs+12);j++){
      const puff=j<puffs,curl=j>=puffs&&j<puffs+2;
      const sign=!puff&&j%4===2?-hand:hand;
      const v=(.48+random()*.58)*spread*strength;
      const side=v*sign*(.50+.72*random()),out=v*(.18+.44*random());
      const rise=v*(random()*.95-.24+e.ny*.36)-t*t*(curl?1.12:.68);
      const x=e.x+nx*out+nz*side,y=e.y+rise,z=e.z+nz*out-nx*side;
      const a=6.28*random()+t*sign*5;
      const tint=j%3===1?0xffe1bd:0xfff5e7;
      if(puff){
        const r=(.021+random()*.023)*strength*fade;
        emit(x,y,z,0,0,0,r,tint);
        for(let k=0;k<3;k++){
          const u=Math.cos(a+k*2.1)*r;
          emit(x+u*nz,y+Math.sin(a+k*2.1)*r*.75,z-u*nx,0,0,0,r*(.36+.31*random()),k===2?0xe4c4bd:tint);
        }
        // Loose filaments keep the rim broken up, even without transparency.
        for(let k=0;k<5;k++){
          const b=a+k*1.26,tu=Math.cos(b)*r,tv=Math.sin(b)*r;
          emit(x+tu*nz,y+tv,z-tu*nx,nz*(tu-.7*tv),tv+.7*tu,-nx*(tu-.7*tv),.0022*fade,tint);
        }
      }else if(curl){
        const radius=.026*strength;
        for(let k=0;k<7;k++){
          const b=a+.82*k,cos=Math.cos(b),sin=Math.sin(b);
          const u=cos*radius+.009*(k-3);
          const d=(.009-.82*radius*sin);
          emit(x+nz*u,y+radius*sin,z-nx*u,nz*d,.82*radius*cos,-nx*d,.0058*fade,dye);
        }
      }else{
        const d=(.042+.107*random())*fade;
        emit(x,y,z,d*nz*sign,d*Math.sin(a)*.65,-d*nx*sign,.0028*fade,j%4?tint:dye);
      }
    }
  }
}

export function yarnTint(model:string){
  return model.startsWith('titan')?0xcdd438:model==='red'?0xe5604f:0x8fdcf9;
}
export function drawLint(put:Put,events:Contact[]|undefined,tick:number,eye:Spot,hidden:number,color:(id:number)=>number){
  let id=37100;
  lint(events,tick,eye,hidden,color,(x,y,z,dx,dy,dz,r,tint)=>{
    const len=Math.hypot(dx,dy,dz),d=Math.hypot(dx,dy,dz+len);
    const q=d>1e-7?[-dy/d,dx/d,0,(dz+len)/d]:[0,0,0,1];
    put({id:id++,mesh:'sphere',material:'tint',color:tint,glow:len?.45:.28},
      [x,y,z,...q,2*r,1.65*r,len?len+2*r:2.25*r]);
  });
}
