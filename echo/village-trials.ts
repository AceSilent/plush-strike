import type {Arena} from './arena.ts';
import {village36} from './silent-village.ts';
import {villageGrid,villageLayout,type VillageWidth} from './village-grid.ts';

// Offline greyboxes only. Both alternatives copy the playable landmarks,
// adding space between blocks instead of multiplying jump arcs and stairs.
export type TrialWidth=VillageWidth;
export function villageTrial(width:TrialWidth){
  const {arcade}=villageGrid(width),layout=villageLayout(village36,width);
  const colors={wall:0x364052,shop:0xbb7996,house:0x7586a3,slab:0x7c838f,box:0x906756,
    roof:0x778eac,step:0xb8bec8,deck:0x6f9c9d,rail:0x444957,tower:0xc09968,shed:0x605b6a,vent:0x586881};
  const arena:Arena={name:'寂静村 · '+width+' m',...layout,daylight:[...village36.daylight],
    draw(put){
      const box=(id:number,color:number,x:number,y:number,z:number,w:number,h:number,d:number)=>
        put({id,mesh:'cube',material:'tint',color,glow:0},[x,y,z,0,0,0,1,w,h,d]);
      box(30000,0x555e69,0,-.1,0,width,.2,width);
      for(const [i,b] of layout.blocks.entries())
        box(30001+i,colors[b.kind],b.x,(b.h+b.bottom)/2,b.z,b.w,b.h-b.bottom,b.d);
    }};
  return {arena:width===36?village36:arena,arcade};
}
