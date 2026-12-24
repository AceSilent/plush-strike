import type {Arena,Block,Spot} from './arena.ts';
import {flight,type Flight} from './stair-view.ts';
import {harborScene} from './harbor-scene.ts';
import type {Put} from './presentation.ts';

// A 96 m harbour town. The sea bed and the canal are the floor of the field.
// The streets stand one metre above it, the mill hill climbs in two terraces.
// x runs east and z runs south, towards the water.
export type Matter='land'|'hill'|'step'|'plank'|'deck'|'rail'|'fence'|'wall'|'pier'|'home'|'mill'|'church'|
  'roof'|'crate'|'barrel'|'hedge'|'trunk'|'hull'|'cabin'|'rock'|'dune'|'stall'|'fountain'|'crane'|'light'|'hut'|'boat'|'lamp'|'bale'|'bench';
export type Lot=Block & {kind:Matter;bottom:number;tint:number;face?:0|1|2|3};
export const ground=1,half=48;
const lots:Lot[]=[];
const flights:Flight[]=[];
function solid(kind:Matter,x0:number,x1:number,z0:number,z1:number,h:number,bottom=0,tint=0,face?:Lot['face']){
  const lot:Lot={kind,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,h,bottom,tint};
  if(face!==undefined)lot.face=face;
  lots.push(lot);
}
// From the middle of the low edge. The landing itself is the last riser.
function stair(x:number,z:number,dx:number,dz:number,width:number,base:number,count:number,tint=0){
  flights.push(flight(x,z,dx,dz,width,base,count));
  for(let i=1;i<count;i++){
    const a=x+dx*(i*.5-.25),b=z+dz*(i*.5-.25),w=dx?.25:width/2,d=dz?.25:width/2;
    solid('step',a-w,a+w,b-d,b+d,base+i*.25,base,tint);
  }
}
type Gap={a:number;b:number;sill?:number;head?:number};
// A wall along one axis, cut by doors and windows. Every remaining part is
// an ordinary solid, so a shot passes through exactly what looks open.
function wall(along:'x'|'z',line:number,from:number,to:number,base:number,top:number,gaps:Gap[],thick=.5,tint=0){
  const part=(a:number,b:number,y0:number,y1:number)=>{
    if(b-a<.01||y1-y0<.01)return;
    if(along==='x')solid('wall',a,b,line-thick/2,line+thick/2,y1,y0,tint);
    else solid('wall',line-thick/2,line+thick/2,a,b,y1,y0,tint);
  };
  let at=from;
  for(const g of gaps){
    part(at,g.a,base,top);
    if(g.sill)part(g.a,g.b,base,base+g.sill);
    if(g.head)part(g.a,g.b,base+g.head,top);
    at=g.b;
  }
  part(at,to,base,top);
}

// Streets on both sides of the canal, and the closed end of the basin.
solid('land',-48,9,-48,20,ground);
solid('land',14,48,-48,20,ground);
solid('land',9,14,-48,-30,ground);

// Three crossings. The canal bed stays walkable below each of them.
for(const [i,[z0,z1]] of ([[-2.5,2.5],[-19.5,-16.5],[12,15]] as const).entries()){
  const z=(z0+z1)/2,w=z1-z0;
  solid(i?'plank':'deck',9,14,z0,z1,2.25,2.02,i);
  stair(7,z,1,0,w,ground,5,i);stair(16,z,-1,0,w,ground,5,i);
  solid('rail',9,14,z0,z0+.25,2.75,2.25,i);solid('rail',9,14,z1-.25,z1,2.75,2.25,i);
}
// Steps down to the water, each with a landing level with the quay.
stair(9.75,7.5,0,-1,1.5,0,4);solid('deck',9,10.5,4.5,6,ground,0,9);
stair(13.25,-10.5,0,1,1.5,0,4);solid('deck',12.5,14,-9,-7.5,ground,0,9);
stair(9.75,-24,0,-1,1.5,0,4);solid('deck',9,10.5,-27,-25.5,ground,0,9);

// Market hall: an open arcade below, a trading floor above, two stairs.
solid('deck',-12,2,-20,-11,4.25,3.9,3);
for(const x of [-11.6,-7.2,-2.8,1.6])for(const z of [-19.6,-11.4])solid('pier',x-.4,x+.4,z-.4,z+.4,3.9,ground);
for(const x of [-7.2,-2.8])solid('pier',x-.35,x+.35,-15.85,-15.15,3.9,ground);
stair(-13,-11,0,-1,2,ground,13,3);solid('deck',-14,-12,-20,-17,4.25,3.9,3);
stair(3,-20,0,1,2,ground,13,3);solid('deck',2,4,-14,-11,4.25,3.9,3);
solid('rail',-14,-13.8,-20,-17,4.75,4.25);solid('rail',-13.8,-12,-20,-19.8,4.75,4.25);
solid('rail',3.8,4,-14,-11,4.75,4.25);solid('rail',2,3.8,-11.2,-11,4.75,4.25);
// Cheek walls where a tread would pass under the edge of a floor. A body fits
// there but cannot take the step, so the side of the flight is closed.
for(const [x,z0,z1,h] of [[-12,-14,-12,3.9],[2,-19,-17,3.9],[35,-20.5,-18.5,4.4]] as const)solid('pier',x-.1,x+.1,z0,z1,h,ground,2);
const bays=(a:number,n:number,step:number,w:number):Gap[]=>
  Array.from({length:n},(_,i)=>({a:a+i*step,b:a+i*step+w,sill:.95,head:2.3}));
wall('x',-11.25,-12,2,4.25,7.25,bays(-11,5,2.6,1.6).map((g,i)=>i===2?{a:g.a,b:g.b,head:2.5}:g),.5,1);
wall('x',-19.75,-12,2,4.25,7.25,bays(-11,5,2.6,1.6),.5,1);
wall('z',-11.75,-19.5,-11.5,4.25,7.25,[{a:-19.4,b:-17.2,head:2.5},{a:-15.6,b:-14,sill:.95,head:2.3}],.5,1);
wall('z',1.75,-19.5,-11.5,4.25,7.25,[{a:-17,b:-15.4,sill:.95,head:2.3},{a:-13.8,b:-11.6,head:2.5}],.5,1);
solid('roof',-12.5,2.5,-20.5,-10.5,11,7.25,2);
solid('crate',-9.5,-8.25,-13.5,-12.25,5.4,4.25);solid('crate',-1.5,-.25,-19,-17.75,5.4,4.25);

// Around the square: the balcony of the hall, a gatehouse between the houses
// on the south side and a bandstand to the west. They see each other.
solid('deck',-8.5,-1.5,-11,-8,4.25,3.9,3);
for(const x of [-8.1,-1.9])solid('pier',x-.3,x+.3,-8.7,-8.1,3.9,ground);
solid('rail',-8.5,-1.5,-8.2,-8,4.7,4.25);solid('rail',-8.5,-8.3,-11,-8.2,4.7,4.25);solid('rail',-1.7,-1.5,-11,-8.2,4.7,4.25);
solid('deck',-8,1,8.5,12.5,4,3.65,3);
for(const x of [-7.6,.6])for(const z of [10.4,12.1])solid('pier',x-.35,x+.35,z-.35,z+.35,3.65,ground);
stair(6.5,9.25,-1,0,1.5,ground,12,3);stair(-13.5,9.25,1,0,1.5,ground,12,3);
solid('rail',-7,0,8.5,8.7,4.5,4);solid('rail',-8,1,12.3,12.5,4.5,4);
solid('rail',-8,-7.8,10,12.3,4.5,4);solid('rail',.8,1,10,12.3,4.5,4);
solid('deck',-19,-14.5,-2.5,2.5,2.5,ground,3);
stair(-21.5,1.25,1,0,2,ground,6,3);stair(-16.75,-5,0,1,2,ground,6,3);
solid('rail',-14.7,-14.5,-2.5,2.5,3,2.5);solid('rail',-19,-18.8,-2.5,0,3,2.5);

// Mill hill. Each terrace has a south, an east and a north way up.
solid('hill',-40,-19,-35,-7,2.5,0);
solid('hill',-38,-22,-30.5,-11.5,4,0);
stair(-16.5,-17,-1,0,4,ground,6);stair(-19.5,-17,-1,0,4,2.5,6);
stair(-34,-4.5,0,-1,3,ground,6);stair(-34.5,-9,0,-1,3,2.5,6);
stair(-25.5,-37.5,0,1,3,ground,6);stair(-28.5,-33,0,1,3,2.5,6);
solid('mill',-32.25,-27.75,-23.25,-18.75,14,4);
solid('plank',-34,-26,-18.75,-16.5,6.5,6.2,4);solid('plank',-34,-26,-25,-23.25,6.5,6.2,4);
solid('plank',-34,-32.25,-23.25,-18.75,6.5,6.2,4);solid('plank',-27.75,-26,-23.25,-18.75,6.5,6.2,4);
stair(-27,-12,0,-1,2,4,10,4);stair(-33,-29.5,0,1,2,4,10,4);
for(const [x,z] of [[-33.75,-16.75],[-26.25,-24.75],[-30,-16.75],[-30,-24.75]] as const)
  solid('pier',x-.2,x+.2,z-.2,z+.2,6.2,4,1);
solid('rail',-34,-28,-16.7,-16.5,7,6.5,4);solid('rail',-32,-26,-25,-24.8,7,6.5,4);
solid('rail',-34,-33.8,-24.8,-16.7,7,6.5,4);solid('rail',-26.2,-26,-24.8,-16.7,7,6.5,4);
solid('bale',-25.5,-24,-28.5,-27,5.2,4);solid('bale',-36.5,-35,-15.5,-14,5.2,4);
solid('bale',-24.5,-23,-22,-20.5,5.2,4);

// Café with a roof terrace, reached from both side lanes.
solid('home',-32,-24,3.5,13,4.5,ground,7,1);
stair(-23,12,0,-1,2,ground,14,1);solid('deck',-24,-22,3.5,5.5,4.5,ground,4);
stair(-33,4.5,0,1,2,ground,14,1);solid('deck',-34,-32,11,13,4.5,ground,4);
solid('rail',-32,-22,3.5,3.7,5,4.5,5);solid('rail',-22.2,-22,3.7,5.5,5,4.5,5);
solid('rail',-24.2,-24,5.5,13,5,4.5,5);solid('rail',-34,-24.2,12.8,13,5,4.5,5);
solid('rail',-34,-33.8,11,12.8,5,4.5,5);solid('rail',-32,-31.8,3.7,11,5,4.5,5);
solid('crate',-26.2,-25,10.6,11.8,5.6,4.5,1);
solid('home',-32,-24,13,19,9.5,ground,2,0);

// Church. The parvis is an upper court on arches under the bell tower.
solid('church',24,33,-37,-24,11,ground,0,0);solid('church',26,31,-24,-18.5,17,ground,1,2);
solid('deck',22,35,-22,-13,4.75,4.4,5);
for(const x of [22.5,34.5])for(const z of [-21.5,-17.5,-13.5])solid('pier',x-.4,x+.4,z-.4,z+.4,4.4,ground);
for(const x of [26,31])solid('pier',x-.4,x+.4,-13.9,-13.1,4.4,ground);
stair(28.5,-6,0,-1,4,ground,15,5);
stair(36,-22,0,1,2,ground,15,5);solid('deck',35,37,-15,-13,4.75,4.4,5);
solid('rail',22,22.2,-22,-13,5.25,4.75);solid('rail',22.2,26.5,-13.2,-13,5.25,4.75);
solid('rail',30.5,36.8,-13.2,-13,5.25,4.75);solid('rail',34.8,35,-22,-15,5.25,4.75);
solid('rail',36.8,37,-15,-13,5.25,4.75);solid('rail',22.2,26,-22,-21.8,5.25,4.75);solid('rail',31,34.8,-22,-21.8,5.25,4.75);
solid('bench',23.5,24.1,-20,-18,5.2,4.75);solid('bench',32.9,33.5,-20,-18,5.2,4.75);

// Warehouse. Four wide doors, a loading floor and a gallery of cargo.
const loading={a:0,b:0,head:3.4};
wall('z',20.25,4,17,ground,7.5,[{...loading,a:8,b:12.5},{a:13.5,b:15,sill:3.6,head:5}],.5,2);
wall('z',37.75,4,17,ground,7.5,[{a:5.5,b:7,sill:3.6,head:5},{...loading,a:8.5,b:11.5,head:2.7},{a:13.5,b:15,sill:3.6,head:5}],.5,2);
wall('x',4.25,20.5,37.5,ground,7.5,[{...loading,a:20.9,b:23.3},{a:25.5,b:27,sill:3.6,head:5},{a:31.75,b:33.25,sill:3,head:5.5},{a:34.5,b:36,sill:3.9,head:5.3}],.5,2);
wall('x',16.75,20.5,37.5,ground,7.5,[{...loading,a:20.9,b:23.3},{a:25.5,b:27,sill:3.6,head:5},{a:30,b:31.5,sill:3.9,head:5.3},{a:34,b:35.5,sill:3.9,head:5.3}],.5,2);
solid('roof',19.5,38.5,3.5,17.5,11.5,7.5,1);
solid('plank',29,37.5,4.5,16.5,4,3.7,6);
stair(23.5,5.5,1,0,2,ground,12,6);stair(23.5,15.5,1,0,2,ground,12,6);
// A loading platform outside, towards the church, with its own stair.
solid('plank',28,37,1.25,4,4,3.7,6);stair(22.5,2.25,1,0,1.5,ground,12,6);
for(const x of [28.4,32.5,36.6])solid('pier',x-.2,x+.2,1.4,1.8,3.7,ground,1);
solid('rail',28,37,1.25,1.45,4.5,4,6);solid('rail',36.8,37,1.45,4,4.5,4,6);
// Lookout of the canal watch.
solid('deck',15.5,19.5,-13.5,-9.5,4.25,ground,3);
stair(18.5,-3.5,0,-1,2,ground,13,3);
solid('rail',15.5,15.7,-13.5,-9.5,4.75,4.25);solid('rail',19.3,19.5,-13.5,-9.5,4.75,4.25);
solid('rail',15.7,19.3,-13.5,-13.3,4.75,4.25);solid('rail',15.7,17.5,-9.7,-9.5,4.75,4.25);
solid('rail',29,29.2,6.5,14.5,4.5,4,6);
for(const z of [7.5,13.5])solid('pier',29.2,29.7,z-.25,z+.25,3.7,ground,1);
solid('crate',35.6,37.2,4.8,6.4,5.5,4);solid('crate',35.9,37.2,14.8,16.2,6.2,4,1);
solid('crate',31,32.4,14.9,16.2,5.2,4,2);
solid('crate',26.6,28,12.4,13.8,2.3,ground);solid('crate',24.6,26,9.6,11,2.3,ground,1);
solid('crate',33.5,35,12.6,14.1,2.4,ground,2);solid('crate',33.5,34.8,7.2,8.5,2.2,ground);

// Terraces of houses. The outer rows close the town on three sides.
let hue=0;
function row(axis:'x'|'z',from:number,widths:number[],near:number,far:number,face:Lot['face']){
  let at=from;
  for(const w of widths){
    const wide=Math.abs(w);
    if(w>0){
      const h=ground+5.4+((hue*5)%4)*.75;
      if(axis==='x')solid('home',at,at+wide,Math.min(near,far),Math.max(near,far),h,ground,hue,face);
      else solid('home',Math.min(near,far),Math.max(near,far),at,at+wide,h,ground,hue,face);
      hue++;
    }
    at+=wide;
  }
}
row('x',-43,[6,5.5,6.5,5,6,5.5,6,5,6.5,5.5,6,5,6,5.5,6],-42,-48,0);
row('z',-42,[5.5,6,5,6.5,5.5,6,5,6,5.5,5,6],-43,-48,1);
row('z',-42,[6,5,6.5,5.5,5,6,5.5,6,5,6,5.5],43,48,3);
row('x',-15.5,[5.5,5,-2.5,5,5],-26.5,-34,0);
row('z',-35,[5.5,5,5.5],21.5,16.75,3);
row('x',-14,[3.5,3.5],10,15.5,2);row('x',0,[3.25,3.25],10,15.5,2);
row('z',3.5,[5,5.5],-14.75,-19.5,1);

// Harbour: two jetties, a merchant ship, a mole with the lighthouse.
solid('plank',-13,-10,20,40,ground,.75,8);solid('plank',18,21,20,36,ground,.75,8);
solid('plank',12,18,31,33.5,ground,.75,8);
stair(-10,29,1,0,2,ground,5,8);
solid('hull',-8,-2.5,26.5,35,2.25);solid('hull',-7.5,-3,23,26.5,3.25);solid('hull',-8,-2.5,35,41,4.25);
stair(-7.25,31.5,0,1,1.5,2.25,8,8);
stair(-3.75,28,0,-1,1.5,2.25,4,8);
for(const x of [-8,-2.7]){
  if(x<-5){solid('rail',x,x+.2,26.5,28,3.1,2.25,8);solid('rail',x,x+.2,30,35,3.1,2.25,8);}
  else solid('rail',x,x+.2,26.5,35,3.1,2.25,8);
  solid('rail',x,x+.2,35,41,4.75,4.25,8);
}
solid('rail',-7.8,-2.7,40.8,41,4.75,4.25,8);solid('rail',-6.5,-2.7,35,35.2,4.75,4.25,8);
solid('trunk',-5.45,-5.05,32.6,33,13,2.25,1);solid('trunk',-5.4,-5.1,25.2,25.5,10,3.25,1);
solid('crate',-4.1,-2.9,29.4,30.6,3.4,2.25);solid('barrel',-6.2,-5.4,27.1,27.9,3.2,2.25);
solid('land',34,38.5,20,43,1.25);
solid('light',34.75,37.75,38.5,41.5,14,1.25);
solid('boat',4,6,24.5,29,.8,0,0);solid('boat',22.5,24.5,29,33.5,.8,0,1);solid('boat',28.5,30.5,23.5,28,.8,0,2);
solid('boat',-34,-32,33,37.5,.8,0,3);solid('boat',-27.5,-25.5,38,42.5,.8,0,1);
stair(-18.5,21.5,0,-1,3,0,4);stair(-36,21.5,0,-1,4,0,4);stair(28,21.5,0,-1,3,0,4);
for(let i=0;i<5;i++)solid('hut',-44+i*3.25,-41.75+i*3.25,26,28.5,3,0,i,0);
solid('dune',-48,-45,20,48,1.75,0);
for(let i=0;i<31;i++){
  const x=-45+i*3;
  solid('rock',x,x+3,45.25+(i*7%4)*.25,48,1.4+((i*5)%7)*.2,0,i);
}
solid('rock',45,48,20,45,2.4,0,3);

// Street furniture: cover, landmarks and trees.
solid('fountain',-5.5,-1.5,-2,2,1.85,ground);solid('fountain',-4,-3,-.5,.5,3.6,1.85,1);
for(const [x,z,tint,turn] of [[-11.5,-6.5,0,0],[-11.5,-1,1,0],[-11.5,4.5,2,0],[3.5,-7.5,3,0],[3.5,6.5,4,0],
  [-19,17.5,1,1],[-9.5,17.75,3,1],[3.25,17.75,0,1]] as const){
  const w=turn?1.5:.6,d=turn?.6:1.5;
  solid('stall',x-w,x+w,z-d,z+d,1.95,ground,tint);
}
for(const [x,z] of [[-9.5,-7.5],[.25,-7],[-7.75,7],[.25,7],[5.5,-12.5],[5.5,-22.5],[16.5,-15.5],[21.25,-9],[24,-4.5],[33.5,-4.5],
  [21.25,-5.5],[-17.5,-23],[-20.5,-3.5],[-38,-2],[-41,8],[-38,15],[-36.5,-32.5],[-20.75,-32.5],[-20.75,-9],[-38.75,-20],
  [-10,-37.5],[1,-37.5],[17,-39],[38,-38],[36,-31],[40.5,-27],[39.5,-19],[40.5,-9],[36.5,-3],[40.5,1.5],[40.5,14],[-41.5,-38.5],[-33,-39.5]] as const)
  solid('trunk',x-.3,x+.3,z-.3,z+.3,4.6+(x<-19.5&&x>-39.5&&z<-7?1.5:0),x<-19.5&&x>-39.5&&z<-7&&z>-35?2.5:ground);
for(const [x0,x1,z0,z1,h] of [[-42.5,-39.5,2.25,3,2.2],[-39,-36.5,5.5,6.25,2.2],[-42.5,-40,11,11.75,2.2],
  [38,38.75,-36,-32.5,2.3],[34.5,37,-29,-28.25,2.3],[39,42,-23.5,-22.75,2.3],[38.5,39.25,-14.5,-11.5,2.3],
  [20,22.5,-1.75,-1,2.1],[-19.75,-19,-6,-4,2.1]] as const)solid('hedge',x0,x1,z0,z1,h,ground);
for(const [x,z,h,w,tint] of [[6.5,-15.5,2.15,1.3,0],[-16.75,-10,2.2,1.3,1],[-15.75,-10.2,3.3,1.1,2],[6.2,-26,2.2,1.3,1],[17,8,2.2,1.4,0],[18.3,9.2,2.1,1.2,2],
  [17.5,17.2,2.3,1.4,1],[26,18.6,2.2,1.3,0],[31,18.6,2.2,1.3,2],[32.3,18.7,3.2,1.2,1],[-5.5,17.8,2.1,1.2,2],[-23,17,2.2,1.4,0],[19.5,27,2.2,1.2,1],
  [-12.2,33.5,2.1,1.1,0],[40.8,8,2.2,1.4,1],[-41,-14,2.2,1.4,2],[-15.5,-39,2.2,1.4,0],[8,-36,2.2,1.4,1],[26.5,-10.5,2.2,1.3,2],[32,-9,2.2,1.3,0]] as const)
  solid('crate',x-w/2,x+w/2,z-w/2,z+w/2,h,ground,tint);
for(const [x,z] of [[7,-9.5],[7.4,5],[15,5.5],[14.8,-7.5],[-13.6,7.4],[21,.5],[39.3,5.5],[-21.4,14.5],[-35,1.5],[11.5,-31],[34.8,27],[-11,22.5]] as const)
  solid('barrel',x-.4,x+.4,z-.4,z+.4,2,ground+(x===34.8?.25:0));
for(const [x,z,w,d] of [[-7.4,-3.5,.6,2],[.4,3.5,.6,2],[6.6,1.0,.0,.0],[-20.6,-2,.6,2],[16,-22.5,.0,.0],[39.8,-32,.6,2],[-14.6,-.8,.0,.0]] as const)
  if(w)solid('bench',x-w/2,x+w/2,z-d/2,z+d/2,1.45,ground);
solid('crane',22.4,23.6,21.5,22.7,6,0);
for(const [x,z] of [[-13.5,-8.5],[6,-4.5],[6,4.5],[-13.5,2.5],[-8,16.25],[7.2,16.25],[15.2,-3.75],[15.2,18],[-16,-21.5],[-21.3,3.4],
  [7.6,-24],[15.4,-26],[27,.2],[38.6,2.8],[-42.4,-6],[41.5,-15.5],[-4.2,-24.5],[20.5,-38.5],[-24,-39],[-22,18.6]] as const)
  solid('lamp',x-.14,x+.14,z-.14,z+.14,4.4,ground);

const at=(x:number,z:number,y=ground):Spot=>({x,y,z});
// Four to a district: the square, the mill side and the church side.
const holds=[
  at(-3,-9.5,4.25),at(-3.5,9.6,4),at(-16.75,0,2.5),at(11.5,0,2.25),
  at(-28,4.75,4.5),at(-16.75,0,2.5),at(-37.75,-7.75,2.5),at(-24.75,-12.75,4),
  at(17.25,-11.25,4.25),at(28.5,-14.6,4.75),at(29.5,2.25,4),at(35.5,2.25,4)];
const spawns=[at(-3.5,4.75),at(1.5,5),at(-7.25,4),at(-6.5,-3.25),at(2,-3.25),at(4.5,1.5),
  at(-5,-8.5),at(-.5,-9.25),at(-2.5,-5.5),at(3.5,3.5),at(-4.5,7.4),at(.5,-1)];
const drops=[at(-9.25,5),at(-24,-15,4),at(25,-1.5),at(-11.5,37.5),at(24,-16,4.75),at(-28,1),at(38.5,-26)];

// Warm shop lights in the arcades and under the roofs.
const lamps=[
  [-9.6,3.2,-15.5,0xffc98a,30,6,.3],[-.4,3.2,-15.5,0xffc98a,30,6,.3],[-5,6.6,-15.5,0xffd29c,42,8,.4],
  [24.5,5.6,10.5,0xffcb8c,48,9,.4],[33,6.4,10.5,0xffcb8c,42,8,.4],[33,3.2,10.5,0xffbf7d,24,6,.3],
  [24.5,3.6,-17.5,0xffd29c,24,6,.3],[32.5,3.6,-17.5,0xffd29c,24,6,.3],
];
let scenery:Parameters<Put>[]|undefined;
export const harborLots:readonly Lot[]=lots;
export const harbor:Arena={name:'风车港',blocks:lots,flights,holds,spawns,drops,halfExtent:half,district:4,
  daylight:[.62,1.05,.52,0,0,0,3.1,60,140,1.05],sconces:lamps.flat(),
  draw(put){for(const [spec,pose] of scenery??=harborScene(lots))put(spec,pose);}
};
