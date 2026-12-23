import type {Arena,Block,Spot} from './arena.ts';
import {flight,type Flight} from './stair-view.ts';
import type {Put} from './presentation.ts';
import {villageScene} from './village-scene.ts';
import {villageGrid,villageLayout} from './village-grid.ts';

// The supplied view looks from +X,+Z toward the two stair towers. All
// dimensions are in the same units as Field. Unknown depths are estimates.
export type Surface='wall'|'shop'|'house'|'slab'|'box'|'roof'|'step'|'deck'|'rail'|'tower'|'shed'|'vent';
export type Site=Block & {kind:Surface; bottom:number};
const sites:Site[]=[];
const flights:Flight[]=[];
function solid(kind:Surface,x0:number,x1:number,z0:number,z1:number,h:number,bottom=0){
  sites.push({kind,x:(x0+x1)*.5,z:(z0+z1)*.5,w:x1-x0,d:z1-z0,h,bottom});
}
// From the low end, in half-unit treads. Extending the last landing over
// the stair by one riser leaves the ground lane open under the landing.
function stair(x:number,z:number,dx:number,dz:number,width:number,base:number,count:number){
  flights.push(flight(x,z,dx,dz,width,base,count));
  for(let i=1;i<count;i++){
    const a=x+dx*(i*.5-.25),b=z+dz*(i*.5-.25);
    const w=dx?.25:width/2,d=dz?.25:width/2;
    solid('step',a-w,a+w,b-d,b+d,base+i*.25);
  }
}
// Outer walls and staggered factory backs frame the lower circuit.
solid('wall',-18,-17,-18,18,8.5);
solid('wall',-17,-11,-18,-5.5,6.5);
solid('wall',-11,-5,-18,-12.5,7);
solid('wall',-5,6,-18,-13.5,8);
solid('wall',6,13,-18,-12,6.75);
solid('wall',13,18,-18,-11,7.5);
solid('wall',17,18,-11,18,4.25);
solid('wall',-17,17,14,18,4.25);
solid('wall',-17,-13,8,14,5.75);

// Neon building. A return stair climbs out of the back alley. The projecting
// compressor plinth makes the short crossing onto the central stair possible.
solid('shop',-15,-8.5,-3.5,3.5,4.5);
solid('shed',-14.5,-11.5,-3,-.5,6.15,4.5);
solid('vent',-13.5,-12,1,2.25,5.25,4.5);
solid('roof',-8.5,-6.5,-3.5,-2,4.25);
stair(-7.5,6,0,-1,2,0,17);

solid('deck',-10.5,-8.5,-5.5,-3.5,3.5,3.15);
solid('deck',-8.5,-6.5,-6.75,-3.5,3.5,3.15);
solid('vent',-8.5,-6.5,-6.75,-5.5,4,3.5);
// The rear stair has no intermediate landings. Fit five rises in each
// short section so both joins stay at 25 cm, without moving either end.
const rear=flight(-9.5,-11.5,0,1,2,0,18);
flights.push(rear);
for(const [i,r] of rear.risers.entries()){
  r.at=i<5?i*.4:i<9?2+(i-5)*.5:i<14?4+(i-9)*.4:6+(i-14)*.5;
}
function rearStep(i:number){
  const r=rear.risers[i]!,end=rear.risers[i+1]?.at??8;
  solid('step',-10.5,-8.5,rear.z+r.at,rear.z+end,r.y,i>=14?3.5:0);
}
// Site order seeds the neighbouring facades. Append the two new treads last.
for(let i=0;i<18;i++)if(i!==4&&i!==13)rearStep(i);

// Central roof, switchback with a halfway landing, and the low loading bay.
solid('house',-2,4,-8,0,4.25);
stair(3.5,.75,-1,0,1.5,0,9);
solid('deck',-4,-.5,0,1.5,2.25,2.05);
solid('deck',-4,-2,-3,0,2.25,2.05);
stair(-3,-3,0,-1,2,2.25,8);
solid('roof',-4,-2,-8,-6.5,4.25);
solid('rail',-2,2,-8,-7.85,5.25,4.25);
solid('rail',3.85,4,-8,-4,5.25,4.25);
solid('rail',-2,1.5,-.15,0,5.19,4.25);
solid('rail',-15,-14.85,-3.5,3.5,5.55,4.5);
solid('rail',-14.85,-8.5,3.35,3.5,5.55,4.5);
solid('rail',-8.65,-8.5,-1.5,3.35,5.55,4.5);
solid('rail',-15,-11,-3.5,-3.35,5.55,4.5);
solid('slab',-4.5,4,2.75,6,1.125);
solid('slab',-11,-6.5,6.75,8.25,1.05);
solid('box',-12.5,-11,6.5,8,2.1);
solid('box',-4,-3.2,.24,1.27,2.96,2.25);
solid('step',4,4.5,3.5,5.5,.875);
solid('step',4.5,5,3.5,5.5,.625);
solid('step',5,5.5,3.5,5.5,.3125);
const loading=flight(5.5,4.5,-1,0,2,0,4);
loading.risers.forEach((r,i)=>{r.y=[.3125,.625,.875,1.125][i]!;});
flights.push(loading);

// The clock building, an open lane under the rear footbridge and a long
// narrow return along the east wall. There is a break before the south stairs.
solid('tower',8,12,-10.5,-6.5,2.5);
solid('shed',8.5,11.5,-10.5,-8,7.75,2.5);
solid('deck',-5,8,-12,-10,2.5,2.15);
solid('deck',8,12,-12,-10.5,2.5,2.15);
solid('box',2.25,3.75,-11.5,-10,3.55,2.5);
solid('deck',12,16.5,-10.5,-8,2.5,2.15);
solid('deck',14.5,16.5,-8,1.5,2.5,2.15);
solid('rail',16.4,16.5,-7.67,1.39,3.35,2.5);
stair(-5.75,-5.5,0,-1,1.5,0,10);
solid('deck',-6.5,-5,-12,-10,2.5,2.15);
solid('box',8.5,10,-6.5,-5,1.05);
solid('box',10,11.5,-6.5,-5,1.85);
solid('box',6.5,8,-6.5,-5,1);
solid('box',12.5,14.5,-4,-2,1.05);
solid('step',14,14.5,-4,-2,1.35,1.05);
solid('deck',14.5,16.5,3.5,5.5,2.5,2.15);
stair(15.5,10,0,-1,2,0,10);
// Foreground gallery and warm-lit spawn terrace. Two distinct floor layers.
solid('deck',-10,6,11.5,14,2.5,2.15);
solid('deck',6,14.5,10,14,2.5,2.15);
solid('deck',14.5,17,11.5,14,2.5,2.15);
solid('shed',-12.5,-10,10,14,4.35);
stair(-5.5,7,0,1,2,0,10);
solid('box',8,9.5,8.5,10,1.2);
solid('box',9.5,11,8.5,10,1.95);
solid('box',-2.5,-1,10,11.5,1.125);
solid('box',-4,-2.5,10,11.5,2.15);
solid('box',-15,-13,4.5,6,1.2);
rearStep(4);
rearStep(13);

const at=(x:number,z:number,y=0):Spot=>({x,z,y});
const holds=[at(1,-4,4.25),at(-10.2,1.15,4.5),at(10.75,11.9,2.5),
  at(15.2,-6.25,2.5),at(-2.25,-11,2.5),at(-5.5,12.75,2.5)];
const spawns=[at(.5,9),at(6,7),at(-3.5,8),at(-15.5,7),at(11,3),at(6,-2),
  at(3,-11),at(-7.5,-8),at(-16,-2),at(13,-9,2.5),at(-1,12.5),at(6.5,12,2.5)];
const drops=[at(8,2),at(-2,4.5,1.125),at(1,-4,4.25),at(-10.5,.85,4.5)];
const lamps36=[
  [-11.6,3.4,4.1,0xff548a,36,5.5,1.1],[-8.1,2.9,3.55,0xff866e,9,3.7,.5],
  [10,4.6,-7.55,0xffb990,53,6.8,1.3],[12,3,-11,0xffd5ae,29,5,.7],
  [10,4.65,13.55,0xffac79,61,7,1.3],[1,4.65,13.55,0xffb288,38,6,1],
  [-5.8,2.8,9.5,0xf79875,13,4,.5],[-10.5,2.9,-7.1,0xffce9d,18,4,.6],
  [3.1,3.35,.5,0x94caff,13,5,.6],[4.4,3.5,-5,0xb2baff,27,6,1],
  [-5.8,3.4,-11,0xf49168,17,4.3,.6],[16.5,4.7,-8.8,0xffcd9a,33,5.6,.7],
  [-16.55,3.9,4.2,0x74b7ff,22,6,.7],[-2.5,1.7,-12.9,0xffd6a8,9,3.4,.6],
];
let scenery:Parameters<Put>[]|undefined;
export const village36:Arena={name:'寂静村',blocks:sites,flights,holds,spawns,drops,
  daylight:[-.81,3.49,4.05,0,0,0,5.6,125,43,1.15],sconces:lamps36.flat(),
  draw(put){for(const [spec,pose] of scenery??=villageScene(sites))put(spec,pose);}
};

const live=villageLayout(village36,54);
// Seat zero keeps its recorded two-jump approach. Start the longest
// detours near their stairs so every seat reaches its hold in 20 seconds.
live.spawns[0]={...spawns[0]!};
live.spawns[1]=at(7,10);
live.spawns[4]=at(13,3);
live.spawns[9]=at(8,-11,2.5);
live.spawns[10]=at(-5.5,11);
live.spawns[11]=at(1,18,2.5);
const {X,Z,outer,margin}=villageGrid(54);
export const villageLamps=lamps36.map(([x,y,z,...rest])=>{
  const px=x===-11.6?x-outer/2:x===16.5?x+margin:X(x!);
  const pz=z===13.55?z+margin:z===-12.9?z-2*outer:z===-11&&x===-5.8?z-outer:Z(z!);
  return [px,y!,pz,...rest];
});
let streets:Parameters<Put>[]|undefined;
export const silentVillage:Arena={name:'寂静村',...live,
  daylight:[...village36.daylight],sconces:villageLamps.flat(),
  draw(put){for(const [spec,pose] of streets??=villageScene(live.blocks,54))put(spec,pose);}
};
