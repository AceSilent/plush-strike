import {descending,type Flight} from './stair-view.ts';
import type { Arena, Block, Spot } from './arena.ts';
import type { Put } from './presentation.ts';

// West stairs → dyer's roof → bakery → blue inn → eastern arcade.
// The tram lane goes under the arcade. Keep the short jumps over the
// two lanes optional: each half of town also has a walkable route.
const blocks:Block[]=[];
const solid=(x:number,z:number,w:number,d:number,h:number,bottom=0)=>{
  const b={x,z,w,d,h,bottom};
  blocks.push(b);
  return b;
};
const houses=[
  solid(-5,2.5,6,5,3.25), solid(-5,-4.5,6,5,3.75),
  solid(3,-4.5,6,5,4), solid(12.5,-4.5,5,6,4),
  solid(-13.5,2.5,5,6,5.75),solid(-12.5,-10,5,7,3),
  solid(7.5,9,5,5,2.5),solid(-11.5,11,5,5,2.5),
  solid(-1,-16.75,3,2.5,7.5),solid(13,-14,6,4,5.25),
  solid(15.5,10,5,4,5.75),solid(-16,14.5,4,4,6.5)
];
const bridges=[solid(8,-4.5,4,2.5,4,3.15),solid(-9.5,2,3,2,3.25,2.74)];
export function outerHouse(side:number,i:number){
  const k=i+4+side*7;
  const u=i*5.62,y=3.1+6.64*Math.cos(k*5.27+.54)**2;
  const v=-5.75-1.32*(k%4);
  return {k,u,y,v};
}
const stairs:Block[]=[];
const flights:Flight[]=[];
function steps(x:number,z:number,h:number,dx:number,dz:number,width=2.5) {
  flights.push(descending(x,z,dx,dz,width,h));
  for(let i=1;i<h*4;i++){
    const run=i*.5-.25;
    stairs.push(solid(x+dx*run,z+dz*run,dx?.5:width,dz?.5:width,h-i*.25));
  }
}
steps(-4.75,5,3.25,0,1);
steps(-4.75,-7,3.75,0,-1);
steps(12.75,-1.5,4,0,1);
steps(2.75,-7,4,0,-1);
steps(-12.75,-6.5,3,0,1);
steps(7.25,6.5,2.5,0,-1);
steps(-9,12.75,2.5,1,0,1.5);
const crates=[solid(3,3,2,2,1),solid(5.25,4.5,1.5,2,1.75),
  solid(-8.75,-8.75,1.5,2.5,2),solid(-8.75,-6,1.5,1.5,1),
  solid(8,-10.5,2,2.5,1),solid(-1,5,1.5,2,1)];
export const streetSites={houses,bridges,stairs,crates};
const spot=(x:number,z:number,y=0):Spot=>({x,z,y});
const holds=[spot(-5,2,3.25),spot(-5,-4.5,3.75),spot(3,-4.5,4),spot(12.5,-4.5,4)];
const spawns=[spot(0,14),spot(-7,15),spot(8,14),spot(-15,8),spot(3,8),
  spot(-9.5,3),spot(1,.5),spot(8,-3),spot(-10,-15.5),spot(-1,-10),spot(7,-14),spot(15,-9)];
const drops=[spot(1,10),spot(-7,15.5),spot(8,-.25),spot(5.75,-14)];
type Draw=Parameters<Put>;
let scenery:Draw[]|undefined;
const sconces:number[]=[];
const lanterns=[
  [-1.8,2.23,4.25],[-1.8,2.23,.68],[-5,2.29,-1],[.3,2.36,-1.67],
  [6.33,2.37,-3.7],[9.65,2.35,-5.32],[4.68,2.12,8.2],[7.4,2.1,11.77],
  [-8.7,2.18,9.24],[-9.37,2.11,2.6],[-9.8,2.38,-11.2],
  [-.97,3.9,-15.16],[10.4,2.3,-11.66],[15.35,2.5,-5.5],[12.66,2.5,9.6],
] as const;
for(const [x,y,z] of lanterns)sconces.push(x,y,z,0xffab61,20,4.2,.47);
for(const h of holds)sconces.push(h.x,h.y+3,h.z,0x8cdfff,17,7,1.3);
const pi=Math.PI, half=pi/2;
const peach=0xe59063,blue=0x367d90,coral=0xb95649,lemon=0xf5c46a,cream=0xffdeb0,
  jade=0x2a9897,ink=0x272340,oak=0x753d3b,roof=0x844453,gold=0xfbb54b,slate=0x514b66;
const paint=[peach,lemon,blue,coral,blue,jade,lemon,peach,peach,blue,jade,coral];
const sides=[-1,1];
function build(){
  const parts:Draw[]=[];
  function add(color:number,x:number,y:number,z:number,w:number,h:number,d:number,
      yaw=0,glow=0,shape:Draw[0]['mesh']='cube',roll=0){
    const id=parts.length<5?30000+parts.length:26500+parts.length-5;
    const a=Math.sin(yaw/2),b=Math.cos(yaw/2),c=Math.sin(roll/2),e=Math.cos(roll/2);
    parts.push([{id,color,glow,mesh:shape,material:'tint'},[x,y,z,a*c,a*e,b*c,b*e,w,h,d]]);
  }
  const drum=(color:number,x:number,y:number,z:number,w:number,h:number,glow=0)=>
    add(color,x,y,z,w,h,w,0,glow,'cylinder');
  const pearl=(color:number,x:number,y:number,z:number,w:number,h:number,d:number,glow=0)=>
    add(color,x,y,z,w,h,d,0,glow,'sphere');
  const body=(b:Block,c:number)=>add(c,b.x,(b.h+b.bottom!)/2,b.z,b.w,b.h-b.bottom!,b.d);
  add(0x030815,0,75,0,276,1,160,0,26);
  for(const s of sides){
    add(0x030815,0,20,s*74,270,120,1,0,26);
    add(0x030815,s*134,20,0,1,120,150,0,26);
  }
  // Limestone setts, offset courses, and copper tram rails in the low lanes.
  // The roof camera looks down beyond the rail. Continue the paving under
  // the outer blocks, with the same sunken top as the mortar between setts.
  add(0x433849,0,-.13,0,118,.21,118);
  for(let i=0;i<29;i++)for(let j=0;j<19;j++){
    const x=j*2-18+(i%2),z=(i-14)*1.25;
    if(houses.some(b=>Math.abs(x-b.x)<b.w/2-1&&Math.abs(z-b.z)<b.d/2-.65))continue;
    add([0xa5887c,0xb69886,0x947e81,0xb89683,0xa18b8c][(i*i+j*17+i*j)%5]!,
      x,-.051,z,1.982,.101,1.232);
  }
  for(const x of [-1,8])for(const s of sides){
    add(slate,x+s*.55,.004,x<0?-5:0,.1,.012,x<0?16:20);
    add(0xc18a54,x+s*.55,.011,x<0?-5:0,.046,.009,x<0?16:20);
  }
  // Local front is +z. Windows stay inset within the player's wall clearance.
  function facade(x:number,z:number,a:number){
    const c=Math.cos(a),s=Math.sin(a);
    return (col:number,u:number,y:number,v:number,w:number,h:number,d:number,glow=0,roll=0)=>
      add(col,x+c*u+s*v,y,z-s*u+c*v,w,h,d,a,glow,'cube',roll);
  }
  for(const [i,b] of houses.entries()){
    const {x,z,w,d,h}=b,painted=paint[i]!,trim=i%3===0?blue:i%3===1?coral:jade;
    body(b,painted);
    add(ink,x,.2,z,w+.052,.4,d+.052);
    add(cream,x,.445,z,w+.082,.1,d+.082);
    add(cream,x,h-.31,z,w+.125,.14,d+.125);
    add(ink,x,h-.183,z,w+.175,.115,d+.175);
    add(roof,x,h-.06,z,w+.237,.125,d+.237);
    // Low terracotta barrel tiles. Keep the entire roof traversable.
    for(let j=0;j<Math.round(w*2.5);j++){
      add([0xba5841,0xb24d40,0xac4937,0xb95542,0xb45139][(j+i)%5]!,x+(j+.5)*w/Math.round(w*2.5)-w*.5,h-.045,z,
        .275,.103,d+.214);
    }
    for(let j=0;j<4;j++)add(0x773843,x,h+.005,z+d*((j+.5)/4-.5),w,.012,.052);
    for(let face=0;face<4;face++){
      const a=face*half,n=face%2?d:w,m=face%2?w:d;
      const f=facade(x+Math.sin(a)*m/2,z+Math.cos(a)*m/2,a);
      const hero=face===0||face===3&&x>0||face===1&&x<0;
      const floors=h>5?2:1;
      for(let level=0;level<floors;level++){
        const y=(level+.5)*(h-.45)/floors+.03;
        for(const s of sides){
          const u=s*n*.247;
          const door=level===0&&s===-1&&hero;
          const cy=door?1:y,ht=door?2:Math.min(1.49,h*.39);
          f(cream,u,cy,.033,1.27,ht+.16,.08);
          f(ink,u,cy,.091,1.045,ht,.079);
          const lit=(face+level+i+s+1)%3!==0;
          const glass=(i+face+level)%2?0xff9849:0xffbf6d;
          f(door?trim:lit?glass:0x446784,u,cy,.136,.904,ht-.116,.035,door||!lit?0:1.07);
          f(oak,u,cy,.162,.059,ht,.039);
          f(oak,u,cy+.155,.162,1.07,.063,.042);
          if(!hero)continue;
          f(cream,u,cy+ht/2+.14,.08,1.47,.103,.29);
          if(door){
            f(0xffbb66,u,cy+.46,.189,.65,.38,.033,1.11);
            f(gold,u+.338,.94,.203,.093,.093,.071);
          }else{
            f(oak,u,cy-ht/2-.052,.095,1.28,.13,.327);
            for(const sign of sides)f(trim,u+sign*.657,cy,.089,.238,ht,.098);
          }
        }
      }
      if(hero&&h>3){
        // Scalloped canvas shop awning, hung well below the jump path.
        for(let j=-4;j<=4;j++){
          f(j%2?cream:trim,-.247*n+j*.203,2.31,.215,.202,.19,.453);
        }
        f(ink,-.247*n,2.429,.13,1.94,.064,.25);
      }
    }
  }
  for(const b of stairs){
    body(b,0xb38272);
    add(cream,b.x,b.h-.046,b.z,b.w+.01,.092,b.d+.01);
    if(b.h%.75===0)add(blue,b.x,b.h-.116,b.z,b.w+.02,.067,b.d+.02);
  }
  for(const b of bridges){
    const {x,z,w,d,h}=b;
    body(b,oak);
    add(cream,x,h-.135,z,w,.1,d+.084);
    for(let i=0;i<w*3;i++)add(i%2?0xc37a4d:0xa36249,x-w/2+(i+.5)/3,h,z,.319,.041,d);
    for(const s of sides){
      const f=facade(x,z+s*d/2,s<0?pi:0);
      for(let j=-7;j<=7;j++){
        const a=j*.131;
        f(cream,w*.53*Math.sin(a),h-2.09+1.765*Math.cos(a),.059,.25,.248,.15,0,-a);
      }
      for(const u of sides)f(ink,u*(w/2-.113),(h-.9)/2,0,.184,h-.9,.174);
    }
  }
  for(const b of crates){
    body(b,oak);
    add(0xc88a51,b.x,b.h*.5,b.z,b.w+.022,b.h-.22,b.d+.022);
    for(const s of sides)add(ink,b.x+s*b.w*.335,b.h*.5,b.z,.13,b.h+.018,b.d+.076);
  }
  // The open belfry is the north bearing from every roof.
  function belfry(x:number,z:number,y:number){
    add(cream,x,y+.16,z,4.1,.3,4);
    for(const a of sides)for(const b of sides){
      add(peach,x+a*1.43,y+1.84,z+b*1.33,.41,3.15,.41);
      add(cream,x+a*1.43,y+3.13,z+b*1.33,.64,.44,.64);
    }
    add(ink,x,y+3.54,z,4.16,.26,4.12);
    for(let j=0;j<8;j++){
      const d=4.64-j*.54;
      add(j===0?gold:j%2?jade:blue,x,y+3.76+j*.358,z,d,.384,d);
    }
    drum(gold,x,y+6.9,z,.106,1.4);
    pearl(gold,x,y+7.53,z,.43,.43,.43,1.33);
    drum(oak,x,y+3,z,.194,1.17);
    pearl(gold,x,y+2,z,1.67,2,1.67,.46);
    drum(gold,x,y+1.65,z,1.72,1.12,.45);
    drum(0xffca61,x,y+1.133,z,1.995,.26,1.16);
    pearl(gold,x,y+.868,z,.421,.531,.421);
    for(const k of [0,1,2,3]){
      const f=facade(x+Math.sin(k*half)*1.59,z+Math.cos(k*half)*1.51,k*half);
      for(let i=-5;i<=5;i++)f(cream,1.38*Math.sin(.244*i),y+1.86+1.37*Math.cos(.244*i),.04,.33,.33,.27,0,-.244*i);
    }
  }
  belfry(-1,-16.75,7.5);
  for(const [x,y,z] of lanterns){
    pearl(0xff9c37,x,y,z,.369,.528,.369,2.06);
    for(const s of sides)drum(ink,x,y+s*.234,z,.24,.065);
    drum(gold,x,y-.362,z,.054,.216,1.02);
    drum(ink,x,y+.355,z,.037,.189);
  }
  // Embroidered chevrons delineate the two gaps and the bridge. They
  // sit flush with the roof, below the toes of the crossing dolls.
  for(const [x,z,y,a] of [[-4.75,.85,3.25,pi],[-2.84,-4.5,3.75,half],[5.14,-4.5,4,half]] as const){
    const f=facade(x,z,a);
    f(ink,0,y+.062,0,1.44,.019,1.147);
    f(blue,0,y+.075,0,1.34,.014,1.051);
    for(const sign of sides)for(const j of [0,1]){
      add(cream,x+.226*sign*Math.cos(a)+(.37*j-.16)*Math.sin(a),y+.09,
        z-.226*sign*Math.sin(a)+(.37*j-.16)*Math.cos(a),.586,.02,.129,a+sign*.546);
    }
  }
  // Small flower boxes in the shop windows, alternating with the canvas.
  for(const [index,b] of houses.entries()){
    const f=facade(b.x,b.z+b.d/2,0);
    const u=b.w*.247,h=b.h>5?(b.h-.45)*.25:(b.h-.45)*.5;
    const y=h-Math.min(1.49,b.h*.39)*.5;
    f(0x854332,u,y-.055,.185,1.22,.237,.283);
    f(0x308060,u,y+.106,.209,1.15,.213,.267);
    for(let j=-1;j<=1;j++){
      pearl((j+index)%2?0xff5862:0xffc343,b.x+u+.34*j,y+.24+(j?0:.065),b.z+b.d/2+.236,
        .199,.208,.157,.24);
    }
  }
  // A distant second row of varied silhouettes behind the low boundary.
  for(let side=0;side<4;side++){
    const a=side*half;
    const f=facade(-Math.sin(a)*18.19,-Math.cos(a)*18.19,a);
    f(slate,0,.577,0,36.6,1.155,.38);
    f(cream,0,1.2,0,36.62,.115,.419);
    for(let i=-4;i<=4;i++){
      const {k,u,y,v}=outerHouse(side,i);
      const eaves=k%3===0?0x274962:0x543552;
      const wall=[0x716487,0x995e57,0x426480,0x81547c,0x3c6168][k%5]!;
      f(wall,u,y*.5,v,5.53,y,5.25);
      f(eaves,u,y,v,5.93,.348,5.72);
      for(const s of sides){
        const loc=u+1.28*s,glow=(k+s+1)%4;
        f(ink,loc,y-1.43,v+2.66,1.182,1.6,.088);
        f(glow?(k%2?0xff9953:0xe69764):0x395071,loc,y-1.43,v+2.721,.952,1.36,.08,glow?1.05:0);
        f(ink,loc,y-1.213,v+2.775,1,.072,.06);
        if(y>6.8)f((k+s)%3?0x324765:0xf59755,loc,y-4.31,v+2.67,.746,1.13,.095,(k+s)%3?0:1.04);
      }
      f(0x45415c,u,y-2.45,v+2.704,5.67,.158,.324);
      if(k%4===0){
        f(wall,u,y+.531,v,3.88,1.13,3.78);
        f(eaves,u,y+1.17,v,4.28,.21,4.05);
        f(ink,u-1.18,y+1.87,v,.13,1.74,.158);
        f(0xd45851,u-.63,y+2.43,v,1.18,.628,.092);
      }else if(k%4===1){
        for(let l=0;l<4;l++)f(eaves,u,y+.36+l*.61,v,5.81-l*1.36,.62,5.81-l*1.36);
        f(0xf1ab48,u,y+2.88,v,.125,.94,.14,.5);
      }else{
        f(wall,u,y+.36,v,3.39,.802,5.24);
        for(const s of sides)f(eaves,u+s*1.401,y+.61,v,3.31,.438,5.77,0,-s*.407);
        f(slate,u+(k%2?1.72:-1.7),y+1.142,v+1,.648,1.735,.661);
      }
    }
  }
  return parts;
}
export const bellStreet:Arena={
  flights,
  name:'雾铃街',blocks,spawns,holds,drops,
  daylight:[-.81,3.49,4.05,0,0,0,5.6,125,43,1.15],sconces,
  draw(put){ for(const [spec,pose] of scenery??=build())put(spec,pose); }
};
