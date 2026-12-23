import type {Arena,Spot} from './arena.ts';
import type {Site} from './silent-village.ts';

// Widen lanes in half-metre strips. Each flight, its approach and both
// takeoff/landing edges of the four shortcuts keep their authored spacing.
export type VillageWidth=36|45|54;
export function villageGrid(width:VillageWidth){
  const edge=width/2,margin=edge-18,outer=margin/3;
  const tower=Math.round(margin*1.1)/2;
  const arcade=margin-Math.round(margin*.4)/2;
  const X=(x:number)=>x+(x<=-15.25?-margin:x<-11.75?-outer:
    x>=16.75?margin:x>=12.25?arcade:x>=6?tower:0);
  const Z=(z:number)=>z+(z<=-18?-margin:z<=-13?-outer*2:z<=-12?-outer:
    z>=14?margin:z>=6.5?outer*2:0);
  return {width,edge,margin,outer,tower,arcade,X,Z};
}
export function villageLayout(base:Arena,width:VillageWidth){
  const {edge,X,Z}=villageGrid(width);
  const move=(p:Spot):Spot=>({...p,x:X(p.x),z:Z(p.z)});
  const blocks=(base.blocks as Site[]).map(b=>{
    const east=X(b.x+b.w/2);
    // Keep the west cargo crate flush against the short slab.
    const west=b.kind==='box'?east-b.w:X(b.x-b.w/2);
    const along=b.kind==='step'&&b.x===15.5?(z:number)=>z:Z;
    const north=along(b.z-b.d/2),south=along(b.z+b.d/2);
    return {...b,x:(east+west)/2,z:(north+south)/2,w:east-west,d:south-north};
  });
  const flights=base.flights!.map(f=>({...f,x:X(f.x),z:f.x===15.5?f.z:Z(f.z)}));
  return {halfExtent:edge,blocks,flights,spawns:base.spawns.map(move),
    holds:base.holds.map(move),drops:base.drops.map(move)};
}
