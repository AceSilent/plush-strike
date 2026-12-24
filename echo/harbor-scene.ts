import type {Lot} from './harbor.ts';
import type {Put} from './presentation.ts';

// Everything that is drawn for the harbour. Each piece names its surface, so
// the offline builder can give it a real material. The plain mesh field is
// the closest primitive, for a client without that asset.
export type Skin='street'|'plaza'|'grass'|'sand'|'water'|'plaster'|'brick'|'tile'|'wood'|'stone'|'leaf'|'paint'|'glass'|'cloth';
export type Shape='cube'|'cylinder'|'sphere'|'cone'|'prism'|'blob'|'patch';
export type Piece=Parameters<Put>[0]&{skin:Skin;shape:Shape;taper?:number;sides?:number};
type Turn={yaw?:number;pitch?:number;roll?:number;glow?:number;taper?:number;sides?:number};
type Add=(shape:Shape,skin:Skin,color:number,x:number,y:number,z:number,w:number,h:number,d:number,turn?:Turn)=>void;
const {PI,sin,cos,floor,max,min,abs,hypot,atan2,sqrt}=Math;
const fract=(x:number)=>x-floor(x);
const dice=(n:number,salt=0)=>fract(sin(n*127.1+salt*311.7)*43758.5453);
const pick=<T,>(list:readonly T[],n:number)=>list[((floor(n)%list.length)+list.length)%list.length]!;
const mix=(a:number,b:number,t:number)=>{
  const c=(k:number)=>Math.round((a>>k&255)+((b>>k&255)-(a>>k&255))*t)<<k;
  return c(16)|c(8)|c(0);
};
// Above every other fixed or moving part, so no client confuses the two.
export const firstId=40000;
const shades={cube:'cube',cylinder:'cylinder',sphere:'sphere',cone:'cylinder',prism:'cube',blob:'sphere',patch:'cube'} as const;
export function pose(x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,pitch=0,roll=0){
  const a=sin(yaw/2),b=cos(yaw/2),c=sin(pitch/2),e=cos(pitch/2),f=sin(roll/2),g=cos(roll/2);
  // yaw, then pitch, then roll in the turned frame.
  const qx=b*c,qy=a*e,qz=-a*c,qw=b*e;
  return [x,y,z,qx*g+qy*f,qy*g-qx*f,qz*g+qw*f,qw*g-qz*f,w,h,d];
}

const cream=0xf4ead6,white=0xfaf5ea,iron=0x33383f,gold=0xe6ae3c,oak=0x8a5f3b,plank=0xb58755,darkOak=0x5d4030;
const walls=[0xc65b41,0xefc97d,0x86ada6,0xf2e3c6,0xa9523c,0x9db9d2,0xd98c86,0xe0a05a,0x7d9a78,0xb9694a,0xf0d9b0,0x6f8fae];
const roofs=[0xb9543a,0x9c4634,0x59616f,0xc26a42,0x6d4a44];
const paints=[0x2b6a5b,0x285480,0x9c2f36,0x3d4350,0xd59a34,0x7b4b7d];
const bloom=[0xe8483f,0xf6b93b,0xf08bb0,0xfff2d8,0xb14fc0,0xff7a3c];
const stone=0xb8ab95,quay=0x9a9184,coping=0xcfc4ae;

type Local=(shape:Shape,skin:Skin,color:number,u:number,v:number,n:number,w:number,h:number,d:number,turn?:Turn)=>void;
function frame(add:Add,x:number,y:number,z:number,yaw:number):Local{
  const s=sin(yaw),c=cos(yaw);
  return (shape,skin,color,u,v,n,w,h,d,turn={})=>
    add(shape,skin,color,x+u*c+n*s,y+v,z-u*s+n*c,w,h,d,{...turn,yaw:yaw+(turn.yaw??0)});
}
const facing=[0,PI/2,PI,-PI/2];

function pane(put:Local,u:number,v:number,n:number,w:number,h:number,shutter:number,box:number){
  put('cube','paint',white,u,v,n+.05,w+.2,h+.2,.12);
  put('cube','glass',0x5d83a3,u,v,n+.1,w,h,.05);
  put('cube','paint',white,u,v,n+.135,.06,h,.03);
  put('cube','paint',white,u,v+h*.18,n+.135,w,.06,.03);
  put('cube','stone',coping,u,v-h/2-.13,n+.12,w+.34,.1,.26);
  if(shutter)for(const s of [-1,1])put('cube','paint',shutter,u+s*(w/2+.27),v,n+.07,.32,h+.1,.07);
  if(box>=0){
    put('cube','wood',darkOak,u,v-h/2-.03,n+.29,w+.1,.2,.24);
    for(let i=0;i<4;i++)put('blob','leaf',i%2?0x5c8c3d:pick(bloom,box),u+(i-1.5)*w*.27,v-h/2+.13,n+.3,.3,.25,.27);
  }
}
function awning(put:Local,u:number,v:number,n:number,w:number,color:number){
  const count=max(4,Math.round(w/.42));
  for(let i=0;i<count;i++){
    const x=u-w/2+(i+.5)*w/count,c=i%2?white:color;
    put('cube','cloth',c,x,v-.21,n+.56,w/count,.06,1.18,{pitch:.36});
    put('cube','cloth',c,x,v-.53,n+1.1,w/count,.26,.05);
  }
}
function door(put:Local,u:number,n:number,color:number,h=2.15){
  put('cube','stone',coping,u,.09,n+.3,1.6,.18,.62);
  put('cube','paint',white,u,h/2+.18,n+.06,1.35,h+.3,.14);
  put('cube','paint',color,u,h/2+.12,n+.12,1.04,h,.08);
  for(const y of [.62,1.42])for(const s of [-1,1])put('cube','paint',mix(color,0x000000,.22),u+s*.24,y+.14,n+.165,.34,.6,.03);
  put('cube','glass',0x7ba1b8,u,h+.02,n+.165,.86,.2,.03);
  put('sphere','paint',gold,u+.4,1.13,n+.2,.09,.09,.09);
}

function home(add:Add,b:Lot,n:number){
  const face=b.face??0,across=face%2?b.d:b.w,depth=face%2?b.w:b.d;
  const put=frame(add,b.x,b.bottom,b.z,facing[face]!);
  const front=depth/2,h=b.h-b.bottom,color=pick(walls,n*5+floor(n/7)),brick=n%3===0;
  const trim=pick(paints,n*7+2),roof=pick(roofs,n*3+floor(n/4)),rise=across*.56;
  const skin:Skin=brick?'brick':'plaster';
  put('cube',skin,color,0,h/2+.2,0,across-.02,h-.4+.02,depth);
  put('cube','stone',0x8f867a,0,.24,0,across+.06,.5,depth+.12);
  const floors=max(1,floor((h-.6)/2.45)),step=(h-.35)/floors;
  const columns=max(2,floor((across-.5)/1.62)),pitch=(across-.55)/columns;
  for(let f=1;f<floors;f++)put('cube','stone',brick?coping:mix(color,white,.5),0,.32+f*step,front+.05,across,.14,.14);
  for(let f=0;f<floors;f++)for(let c=0;c<columns;c++){
    const u=(c-(columns-1)/2)*pitch,v=.45+f*step+step*.52;
    if(!f)continue;
    pane(put,u,v,front,.86,min(1.45,step*.62),(n+f)%3?trim:0,dice(n*9+c,f)>.52?n+c:-1);
  }
  const shop=n%2===0,side=dice(n,3)>.5?1:-1;
  if(shop){
    const w=across-2.35,u=-side*.85;
    put('cube','paint',trim,u,1.35,front+.05,w+.24,2.1,.12);
    put('cube','glass',0x86a9b8,u,1.5,front+.1,w,1.55,.06);
    for(let i=1;i<3;i++)put('cube','paint',trim,u-w/2+i*w/3,1.5,front+.14,.07,1.55,.04);
    awning(put,u,2.86,front,w+.35,pick([0xc9463c,0x2f7f74,0x2f5f94,0xd8932f],n));
    for(let i=0;i<5;i++)put('sphere','paint',pick(bloom,i+n),u-w*.38+i*w*.19,.92,front+.17,.24,.2,.1);
  }else pane(put,-side*across*.2,1.5,front,1.25,1.4,trim,n);
  door(put,side*(across/2-1),front,trim);
  put('cube','paint',iron,side*(across/2-.25),2.75,front+.3,.05,.05,.6);
  put('cube','paint',iron,side*(across/2-.25),2.5,front+.5,.2,.32,.2);
  put('cube','paint',0xffe3a4,side*(across/2-.25),2.5,front+.5,.15,.24,.21,{glow:1.6});

  // Houses away from the outer rows are seen from every side.
  if(max(abs(b.x),abs(b.z))<40){
    const back=frame(add,b.x,b.bottom,b.z,facing[face]!+PI);
    for(let f=1;f<floors;f++)for(let c=0;c<columns;c++)
      pane(back,(c-(columns-1)/2)*pitch,.45+f*step+step*.52,front,.86,min(1.45,step*.62),(n+f)%3?trim:0,dice(n*7+c,f)>.6?n+c+1:-1);
    if(n%2)awning(back,across*.12,2.86,front,across*.62,pick([0x2f7f74,0xd8932f,0xc9463c],n));
    pane(back,across*.12,1.5,front,across*.5,1.4,0,n%2?-1:n);door(back,-across/2+.95,front,pick(paints,n+3));
    pane(back,0,h+rise*.36,front-.06,.72,.85,0,-1);
    for(const s of [-1,1]){
      const wall=frame(add,b.x,b.bottom,b.z,facing[face]!+s*PI/2),rows=max(1,Math.round((depth-1.2)/2.4));
      for(let f=0;f<floors;f++)for(let c=0;c<rows;c++)pane(wall,(c-(rows-1)/2)*2.3,.45+f*step+step*.52,across/2-.01,.8,min(1.4,step*.6),(n+f)%2?trim:0,-1);
    }
  }

  // The gable faces the street. Its roof runs back between the party walls.
  const angle=atan2(rise,across/2),slope=hypot(rise,across/2)+.12,style=n%4;
  put('prism',skin,color,0,h+rise/2,0,across,rise,depth-.1);
  for(const s of [-1,1])put('cube','tile',roof,s*(across/4+.03),h+rise/2+.07,style===2?.1:-.16,slope,.16,depth+(style===2?.34:-.2),{roll:-s*angle});
  put('cylinder','tile',mix(roof,0,.15),0,h+rise+.1,-.1,.24,depth-.1,.24,{pitch:PI/2});
  if(style===0||style===3){
    const steps=5,coped=brick?coping:white;
    for(let i=0;i<steps;i++){
      const w=across*(1-i/steps)-(i?0:.0),top=(i+1)*rise/steps+.16;
      put('cube',skin,color,0,h+top-rise/steps/2,front-.16,w,rise/steps+.02,.4);
      for(const s of [-1,1])put('cube','stone',coped,s*(w/2-across/steps/4),h+top+.04,front-.16,across/steps/2+.1,.12,.5);
    }
  }else if(style===1){
    put('cube',skin,color,0,h+rise*.29,front-.16,across*.72,rise*.58,.4);
    put('cube',skin,color,0,h+rise*.67,front-.16,across*.4,rise*.6,.4);
    put('cylinder',skin,color,0,h+rise*.97,front-.16,across*.4,.4,across*.4,{pitch:PI/2});
    for(const s of [-1,1]){
      put('cylinder','stone',white,s*across*.37,h+.42,front-.12,.72,.44,.72,{pitch:PI/2});
      put('cylinder','stone',white,s*across*.23,h+rise*.62,front-.12,.6,.44,.6,{pitch:PI/2});
    }
    put('cube','stone',white,0,h+rise*1.36,front-.16,.5,.18,.5);put('sphere','paint',gold,0,h+rise*1.36+.26,front-.16,.32,.32,.32);
  }else for(const s of [-1,1])put('cube','paint',white,s*(across/4+.06),h+rise/2-.04,front+.18,slope+.1,.24,.1,{roll:-s*angle});
  pane(put,0,h+rise*.36,front+(style===2?-.05:.04),.72,.85,0,-1);
  put('cube','wood',darkOak,0,h+rise*.72,front+.45,.14,.16,1.1);
  put('cube','stone',brick?coping:white,0,h+.02,front+.08,across,.16,.24);
  const smoke=dice(n,8)>.5?1:-1;
  put('cube','brick',0x9b5140,smoke*across*.24,h+rise*.86,-depth*.2,.62,1.5,.62);
  put('cube','stone',coping,smoke*across*.24,h+rise*.86+.8,-depth*.2,.76,.13,.76);
  put('cylinder','tile',0xb9613f,smoke*across*.24,h+rise*.86+1.04,-depth*.2,.26,.4,.26);
}

function gable(add:Add,b:Lot,along:'x'|'z',roof:number,skin:Skin,end:number,over=.5){
  const put=frame(add,b.x,b.bottom,b.z,along==='x'?PI/2:0),across=along==='x'?b.d:b.w,run=along==='x'?b.w:b.d,rise=b.h-b.bottom;
  const angle=atan2(rise,across/2),slope=hypot(rise,across/2)+over;
  put('prism',skin,end,0,rise/2,0,across-.5,rise-.25,run-.8);
  for(const s of [-1,1]){
    put('cube','tile',roof,s*(across/4+.12),rise/2-.02,0,slope,.2,run+.3,{roll:-s*angle});
    for(const k of [-1,1])put('cube','paint',white,s*(across/4+.12),rise/2-.12,k*(run/2+.16),slope+.05,.3,.1,{roll:-s*angle});
    put('cube','wood',darkOak,s*(across/2-.14),-.06,0,.3,.24,run);
  }
  put('cylinder','tile',mix(roof,0,.12),0,rise+.13,0,.34,run+.35,.34,{pitch:PI/2});
  return {put,across,run,rise,angle};
}

function tree(add:Add,x:number,y:number,z:number,n:number,size=1){
  const kind=n%5,h=(3.4+dice(n,1)*1.1)*size,lean=(dice(n,2)-.5)*.06;
  add('cone','wood',kind===3?0xcfc3b0:0x7a5538,x,y+h*.45,z,.5*size,h*.95,.5*size,{taper:.55,roll:lean,sides:9});
  for(let i=0;i<4;i++){
    const a=i*PI/2+n;
    add('cone','wood',0x6d4a31,x+cos(a)*.24,y+.12,z+sin(a)*.24,.3,.42,.3,{taper:.3,sides:7,yaw:-a,roll:.7});
  }
  const pal=pick([[0x4f8a3c,0x76ad47,0x9cc75a],[0xe58fae,0xf4b4c6,0xfbdbe0],[0x3f7d46,0x5f9f50,0x88bf62],[0xd98a2f,0xeeb044,0xf5cf69],[0x5a9440,0x86b84c,0xb2d264]],kind);
  if(kind===2){
    for(let i=0;i<5;i++)add('blob','leaf',pick(pal,i>2?1:0),x+(dice(n,i)-.5)*.35,y+h*.5+i*.95*size,z+(dice(n,i+9)-.5)*.35,(2.35-i*.38)*size,1.75*size,(2.35-i*.38)*size,{yaw:i*2.1});
    return;
  }
  add('blob','leaf',pal[0]!,x,y+h+.35,z,3.3*size,2.5*size,3.3*size,{yaw:n});
  for(let i=0;i<6;i++){
    const a=i*PI/3+dice(n,i)*.7,r=(1.02+dice(n,i+4)*.35)*size;
    add('blob','leaf',pal[i%2]!,x+cos(a)*r,y+h+(.12+dice(n,i+7)*.75)*size,z+sin(a)*r,(1.75+dice(n,i+2)*.5)*size,1.6*size,(1.75+dice(n,i+3)*.5)*size,{yaw:a});
  }
  add('blob','leaf',pal[2]!,x+.2,y+h+1.4*size,z-.15,2*size,1.5*size,2*size,{yaw:n*2});
}
function crate(add:Add,b:Lot,n:number){
  const h=b.h-b.bottom,yaw=0,put=frame(add,b.x,b.bottom,b.z,yaw),c=pick([0xb88552,0xa9713f,0xc99a63],b.tint);
  put('cube','wood',c,0,h/2,0,b.w-.08,h-.06,b.d-.08);
  const batten=mix(c,0x3a2412,.36),t=.13;
  for(const s of [-1,1]){
    for(const v of [t/2,h-t/2]){
      put('cube','wood',batten,0,v,s*(b.d/2-.04),b.w,t,.09);
      put('cube','wood',batten,s*(b.w/2-.04),v,0,.09,t,b.d);
    }
    for(const k of [-1,1])put('cube','wood',batten,s*(b.w/2-t/2),h/2,k*(b.d/2-.035),t,h,.09);
    put('cube','wood',batten,0,h/2,s*(b.d/2-.03),hypot(b.w,h)-.3,.12,.06,{roll:(n%2?1:-1)*atan2(h,b.w)});
    put('cube','wood',batten,s*(b.w/2-.03),h/2,0,.06,.12,hypot(b.d,h)-.3,{pitch:(n%2?1:-1)*atan2(h,b.d)});
  }
}
function barrel(add:Add,x:number,y:number,z:number,w:number,h:number){
  add('cone','wood',0xa06c3e,x,y+h*.25,z,w*.86,h*.5,w*.86,{taper:1.16,sides:14});
  add('cone','wood',0xa06c3e,x,y+h*.75,z,w,h*.5,w,{taper:.86,sides:14});
  for(const v of [.12,.36,.64,.88])add('cylinder','paint',0x4a4d52,x,y+h*v,z,w*(1.03-.42*abs(v-.5)*abs(v-.5)*2),.07,w*(1.03-.42*abs(v-.5)*abs(v-.5)*2));
}
function rail(add:Add,b:Lot,style:'stone'|'wood'|'iron'){
  const along=b.w>b.d,run=along?b.w:b.d,h=b.h-b.bottom,put=frame(add,b.x,b.bottom,b.z,along?0:PI/2),thick=min(b.w,b.d);
  if(style==='stone'){
    put('cube','stone',coping,0,h-.09,0,run,.18,thick+.14);
    put('cube','stone',stone,0,.1,0,run,.2,thick+.06);
    const count=max(1,Math.round(run/.62));
    for(let i=0;i<count;i++)put('cone','stone',cream,(i+.5)*run/count-run/2,h/2,0,.25,h-.3,.25,{taper:.62,sides:10});
    return;
  }
  const wood=style==='wood',c=wood?oak:iron,skin:Skin=wood?'wood':'paint',count=max(1,Math.round(run/(wood?1.3:1.6)));
  put('cube',skin,c,0,h-.06,0,run,wood?.13:.07,wood?.16:.09);
  put('cube',skin,c,0,h*.5,0,run,wood?.1:.045,.07);
  if(!wood)put('cube',skin,c,0,.1,0,run,.045,.05);
  for(let i=0;i<=count;i++)put('cube',skin,c,i*run/count*(1-.1/run)-run/2+.05,h/2,0,wood?.14:.07,h,wood?.14:.07);
  if(!wood){
    const bars=floor(run/.2);
    for(let i=1;i<bars;i++)put('cube',skin,c,i*run/bars-run/2,h*.5,0,.028,h-.12,.028);
  }
}

function fountain(add:Add,b:Lot){
  const top=b.h-b.bottom,put=frame(add,b.x,b.bottom,b.z,0);
  for(const s of [-1,1]){
    put('cube','stone',cream,0,top/2,s*(b.d/2-.2),b.w,top,.4);put('cube','stone',cream,s*(b.w/2-.2),top/2,0,.4,top,b.d-.8);
    put('cube','stone',coping,0,top+.02,s*(b.d/2-.2),b.w+.12,.12,.56);put('cube','stone',coping,s*(b.w/2-.2),top+.02,0,.56,.12,b.d-1);
  }
  put('patch','water',0x4fa9b8,0,top-.2,0,b.w-.8,.1,b.d-.8);
  put('cylinder','stone',cream,0,1.05,0,1,1.6,1);
  put('cone','stone',coping,0,1.8,0,1.1,.36,1.1,{taper:1.9});
  put('cylinder','stone',cream,0,2.05,0,.8,.42,.8);
  // A gilded bear, the town's mascot.
  const g=0xe0a942;
  put('sphere','paint',g,0,2.72,0,.86,.96,.78);put('sphere','paint',g,0,3.45,.04,.72,.66,.66);
  put('sphere','paint',mix(g,white,.25),0,3.36,.33,.34,.26,.26);put('sphere','paint',0x4d3517,0,3.42,.46,.1,.08,.07);
  for(const s of [-1,1]){
    put('sphere','paint',g,s*.27,3.74,0,.26,.26,.16);put('sphere','paint',0x3d2a14,s*.13,3.52,.34,.07,.08,.05);
    put('cone','paint',g,s*.5,2.95,.12,.25,.62,.25,{taper:.8,roll:s*(s>0?2.5:.75)});
    put('sphere','paint',g,s*.27,2.4,.32,.34,.3,.62);
  }
  put('cone','paint',0xf3ead2,.7,3.3,.14,.16,.7,.16,{taper:1.7});
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    put('sphere','glass',0xcdeef6,cos(a)*.9,1.75,sin(a)*.9,.09,.5,.09,{glow:.12});
  }
}

function mill(add:Add,b:Lot){
  const x=b.x,z=b.z,y=b.bottom;
  add('cone','brick',0xb45e44,x,y+1.35,z,4.75,2.7,4.75,{taper:.93,sides:8,yaw:PI/8});
  add('cone','paint',white,x,y+2.8,z,4.6,.24,4.6,{taper:1,sides:8,yaw:PI/8});
  add('cone','wood',0x43645a,x,y+6.7,z,4.4,7.8,4.4,{taper:.66,sides:8,yaw:PI/8});
  for(let i=0;i<8;i++){
    const a=i*PI/4+PI/8;
    add('cube','paint',white,x+cos(a)*1.84,y+6.7,z+sin(a)*1.84,.13,7.8,.13,{yaw:-a,roll:.094});
  }
  add('cone','paint',white,x,y+10.7,z,3.15,.3,3.15,{taper:1.05,sides:8,yaw:PI/8});
  add('sphere','tile',0x77463a,x,y+11.1,z,3.5,3,3.5);
  const yaw=millYaw,put=frame(add,x,y,z,yaw);
  put('cube','wood',darkOak,0,11.35,1.3,.5,.5,2.6);
  put('cube','wood',darkOak,0,11.2,-2.3,.24,.24,3.6,{pitch:-.32});
  for(const f of [0,1,2,3]){
    const wall=frame(add,x,y,z,facing[f]!);
    if(f%2===0)door(wall,0,2.14,0x9c2f36);
    if(f%2)pane(wall,0,1.6,2.12,.7,.9,0xc0392b,-1);
    pane(wall,0,5.2,1.93,.7,.95,0,-1);pane(wall,0,8.1,1.62,.6,.8,0,-1);
  }
}
export const millYaw=.92,millHub=[-30,15.35,-21] as const;

function church(add:Add,body:Lot,tower:Lot){
  const h=body.h-1,put=frame(add,body.x,1,body.z,0),w=body.w,d=body.d;
  put('cube','brick',0xb7694c,0,h*.36,0,w,h*.72,d);put('cube','stone',stone,0,.35,0,w+.3,.7,d+.3);
  put('cube','stone',cream,0,h*.72,0,w+.34,.26,d+.3);
  const rise=5.6,angle=atan2(rise,w/2),slope=hypot(rise,w/2)+.5;
  put('prism','brick',0xb7694c,0,h*.72+rise/2,0,w-.1,rise,d-.1);
  for(const s of [-1,1]){
    put('cube','tile',0x59616f,s*(w/4+.1),h*.72+rise/2+.12,0,slope,.22,d+.5,{roll:-s*angle});
    for(let i=0;i<4;i++){
      const n=-d/2+1.6+i*(d-3.2)/3;
      put('cube','stone',cream,s*(w/2+.02),h*.36,n,.2,4.6,1.25);
      put('cube','glass',pick([0x4f7fb8,0xb8574f,0x5a9c6e,0xd2a03f],i+(s>0?2:0)),s*(w/2+.1),h*.36,n,.14,4.1,.9);
      put('cylinder','glass',0x7f9fc8,s*(w/2+.1),h*.36+2.05,n,.9,.14,.9,{roll:PI/2});
      for(const v of [-1.1,.2,1.4])put('cube','paint',iron,s*(w/2+.18),h*.36+v,n,.04,.06,.9);
      if(i<3){put('cube','brick',0xa65c43,s*(w/2+.35),h*.3,n+(d-3.2)/6,.8,h*.6,.7);put('cube','stone',coping,s*(w/2+.35),h*.6+.02,n+(d-3.2)/6,.95,.2,.85,{roll:-s*.4});}
    }
  }
  put('cylinder','tile',0x4c5360,0,h*.72+rise+.2,0,.34,d+.5,.34,{pitch:PI/2});
  const t=frame(add,tower.x,1,tower.z,0),r=tower.h-1,q=tower.w,e=tower.d;
  t('cube','brick',0xb7694c,0,r/2,0,q,r,e);
  for(const v of [.35,3.75,8.6,12.6,r-.1])t('cube','stone',cream,0,v,0,q+.3,v<1?.7:.3,e+.3);
  for(const s of [-1,1])for(const k of [-1,1])t('cube','stone',coping,s*(q/2-.2),r/2,k*(e/2-.2),.56,r,.56);
  for(const f of [0,1,3]){
    const side=frame(add,tower.x,1,tower.z,facing[f]!),n=(f%2?q:e)/2;
    side('cube','stone',cream,0,14.05,n+.04,2.1,2.4,.14);
    for(let i=0;i<7;i++)side('cube','wood',0x3f3a38,0,13.1+i*.31,n+.12,1.7,.09,.2,{pitch:.6});
    side('cylinder','stone',white,0,10.6,n+.05,2.5,.2,2.5,{pitch:PI/2});side('cylinder','paint',0x244a6b,0,10.6,n+.13,2.15,.12,2.15,{pitch:PI/2});
    for(let i=0;i<12;i++)side('cube','paint',gold,sin(i*PI/6)*.86,10.6+cos(i*PI/6)*.86,n+.2,.08,i%3?.14:.24,.04,{roll:-i*PI/6});
    side('cube','paint',gold,.16,10.88,n+.22,.08,.68,.04,{roll:-.55});side('cube','paint',gold,-.36,10.7,n+.23,.07,.86,.04,{roll:1.28});
  }
  const south=frame(add,tower.x,tower.bottom+3.75,tower.z,0);
  door(south,0,e/2,0x7a2c30,2.35);south('cylinder','stone',white,0,3.35,e/2+.06,1.9,.2,1.9,{pitch:PI/2});south('cylinder','glass',0xd99a45,0,3.35,e/2+.12,1.5,.16,1.5,{pitch:PI/2});
  t('cone','tile',0x5a6472,0,r+.9,0,q*1.14,1.8,q*1.14,{taper:.55,sides:4,yaw:PI/4});
  t('cone','tile',0x5a6472,0,r+5.3,0,2.95,7.2,2.95,{taper:.03,sides:8});
  t('sphere','paint',gold,0,r+9,0,.5,.5,.5);t('cube','paint',gold,0,r+9.8,0,.09,1.4,.09);t('cube','paint',gold,0,r+10,0,.8,.09,.09);
}

function ship(add:Add){
  const x=-5.25,side=2.62,hull=0x7a4b30,strip=0xe9d6a8;
  for(let i=0;i<7;i++){
    const y=.12+i*.33,out=side+.16-(i-4)*(i-4)*.028,c=i===5?0x24597a:i===6?strip:mix(hull,0x3a2014,i%2*.2);
    for(const s of [-1,1]){
      add('cube','wood',c,x+s*out,y,32.6,.22,.34,17);
      // Three straight strakes close each side of the bow.
      const px=[out,out*.8,out*.42,.02],pz=[24.1,22.3,20.95,20.25-i*.07];
      for(let k=0;k<3;k++){
        const dx=px[k+1]!-px[k]!,dz=pz[k+1]!-pz[k]!;
        add('cube','wood',c,x+s*(px[k]!+px[k+1]!)/2,y,(pz[k]!+pz[k+1]!)/2,.22,.34,hypot(dx,dz)+.12,{yaw:atan2(s*dx,dz)});
      }
    }
    add('cube','wood',c,x,y,41.1,out*2+.1,.34,.24);
  }
  add('cube','wood',plank,x,1.12,32.6,5.3,2.2,17);
  for(let i=0;i<4;i++)add('cube','wood',plank,x,3.13-.01*i,22.9-i*.62,[4.6,3.9,2.8,1.3][i]!,.2,.66);
  // Raised bow and stern bulwarks, then the captain's windows.
  for(const s of [-1,1]){
    for(const y of [2.62,2.96])add('cube','wood',y>2.8?strip:0x24597a,x+s*2.66,y,25.3,.2,.34,2.6);
    for(let i=0;i<7;i++)add('cube','wood',i===6?strip:i===3?0x24597a:mix(hull,white,.08),x+s*(2.72+i*.02),2.42+i*.3,38,.2,.31,6.2);
    for(let i=0;i<3;i++){add('cube','paint',gold,x+s*2.9,3.35,36.3+i*1.7,.08,.7,.8);add('cube','glass',0xf5cf83,x+s*2.95,3.35,36.3+i*1.7,.06,.54,.62);}
  }
  for(let i=0;i<7;i++)add('cube','wood',i===6?strip:i===3?0x24597a:mix(hull,white,.08),x,2.42+i*.3,41.12,5.6,.31,.22);
  for(let i=0;i<4;i++){add('cube','paint',gold,x-1.95+i*1.3,3.35,41.26,.95,.8,.08);add('cube','glass',0xf5cf83,x-1.95+i*1.3,3.35,41.32,.76,.62,.06);}
  add('cube','wood',mix(hull,white,.12),x+.62,3.2,35,4.2,1.9,.2);
  door(frame(add,x+.7,2.25,35,PI),0,0,0x24597a,1.7);
  add('cone','wood',oak,x,3.2,18.7,.32,4.4,.32,{taper:.5,pitch:-1.2});
  for(const [z,h,low] of [[32.8,13.6,2.25],[25.35,10.8,3.25]] as const){
    add('cone','wood',0xa97843,x,low+h/2,z,.44,h,.44,{taper:.6,sides:12});
    for(const [k,w] of [[.58,6.4],[.86,4.2]] as const){
      add('cylinder','wood',oak,x,low+h*k,z-.28,.18,w,.18,{roll:PI/2});
      add('cylinder','cloth',0xf3e8cf,x,low+h*k-.2,z-.3,.46,w*.9,.42,{roll:PI/2});
      for(let i=0;i<5;i++)add('cylinder','cloth',0xc8b48c,x-w*.36+i*w*.18,low+h*k-.17,z-.3,.51,.07,.47,{roll:PI/2});
    }
    add('cone','wood',plank,x,low+h*.74,z,.95,.55,.95,{taper:1.25,sides:12});
    for(const s of [-1,1])for(const dz of [-1.5,0,1.5]){
      const dx=s*2.5,up=h*.74,l=sqrt(dx*dx+up*up+dz*dz);
      add('cylinder','paint',0x4b3a2a,x+dx/2,low+.75+up/2,z+dz/2+.3,.045,l,.045,{yaw:atan2(dx,dz),pitch:-Math.acos(up/l)*-1});
    }
  }
  for(let i=0;i<3;i++)add('cube','paint',0xffdf9b,x-1.9+i*1.9,5.55,41,.3,.42,.3,{glow:1.4});
}
function dinghy(add:Add,b:Lot){
  const c=pick([0xc9463c,0x2f7f9a,0xe6b23f,0xf2ece0],b.tint),put=frame(add,b.x,0,b.z,0),w=b.w,d=b.d;
  for(const s of [-1,1]){
    put('cube','wood',c,s*(w/2-.12),.42,-.1,.13,.66,d*.62,{roll:-s*.16});put('cube','paint',white,s*(w/2-.05),.77,-.1,.2,.1,d*.63);
    for(const k of [-1,1]){
      put('cube','wood',c,s*w*.29,.44,k*d*.39-.1,.13,.68,d*.3,{yaw:-s*k*.62});put('cube','paint',white,s*w*.3,.79,k*d*.39-.1,.2,.1,d*.31,{yaw:-s*k*.62});
    }
  }
  put('cube','wood',plank,0,.2,-.1,w*.8,.14,d*.72);
  for(const k of [-.28,.04,.3])put('cube','wood',plank,0,.58,k*d,w*.86,.09,.36);
  put('cylinder','wood',oak,.2,.72,0,.08,d*.8,.08,{pitch:PI/2,yaw:.12});
}
function lighthouse(add:Add,b:Lot){
  const x=b.x,z=b.z,y=b.bottom,tall=11.6,n=6;
  add('cylinder','stone',stone,x,y+.3,z,3.9,.6,3.9);
  for(let i=0;i<n;i++){
    const r=(k:number)=>3.3-k*1.25/n;
    add('cone','plaster',i%2?0xd04a3c:white,x,y+.6+(i+.5)*tall/n,z,r(i),tall/n+.01,r(i),{taper:r(i+1)/r(i),sides:24});
  }
  add('cylinder','stone',coping,x,y+tall+.75,z,3.1,.3,3.1);
  for(let i=0;i<14;i++)add('cube','paint',iron,x+cos(i*PI/7)*1.42,y+tall+1.4,z+sin(i*PI/7)*1.42,.05,1,.05);
  for(const v of [1.4,1.9])for(let i=0;i<14;i++){const a=(i+.5)*PI/7;add('cube','paint',iron,x+cos(a)*1.4,y+tall+v,z+sin(a)*1.4,.045,.045,.65,{yaw:-a});}
  add('cylinder','glass',0xbfdbe4,x,y+tall+1.75,z,1.6,1.7,1.6);
  add('sphere','paint',0xffe9ad,x,y+tall+1.75,z,.8,.9,.8,{glow:3});
  add('cone','tile',0xb93f34,x,y+tall+3.2,z,2.3,1.3,2.3,{taper:.08,sides:16});add('sphere','paint',gold,x,y+tall+3.95,z,.3,.3,.3);
  door(frame(add,x,y,z,PI),0,1.6,0x285480);
  for(const v of [4.2,7.6])pane(frame(add,x,y,z,PI),0,v,1.42-v*.045,.6,.85,0,-1);
}
function stall(add:Add,b:Lot){
  const along=b.d>b.w,run=max(b.w,b.d),put=frame(add,b.x,b.bottom,b.z,along?PI/2:0),h=b.h-b.bottom;
  put('cube','wood',oak,0,h/2-.05,0,run,h-.2,1.1);put('cube','wood',plank,0,h-.06,0,run+.1,.1,1.24);
  for(let i=0;i<floor(run/.3);i++)put('cube','wood',mix(oak,0,.2),-run/2+.15+i*.3,h/2,.56,.05,h-.2,.03);
  const c=pick([0xc9463c,0x2f7f74,0xd8932f,0x2f5f94,0x9a4a84],b.tint);
  for(const s of [-1,1])for(const k of [-1,1])put('cylinder','wood',darkOak,s*(run/2-.06),1.25,k*.62,.09,2.5,.09);
  const count=9;
  for(let i=0;i<count;i++)for(const s of [-1,1]){
    const u=(i+.5)*(run+.5)/count-(run+.5)/2,k=i%2?white:c;
    put('cube','cloth',k,u,2.66,s*.47,(run+.5)/count,.05,1.06,{pitch:s*.42});put('cube','cloth',k,u,2.35,s*.96,(run+.5)/count,.22,.04);
  }
  const goods=[[0xd9402f,0xe8842c,0x86b03a],[0xf0c23b,0xe06a2d,0x9a3c5b],[0xd8a25c,0xc98744,0xe9c68b],[0x9fb9c4,0xc3d3d6,0x7a98a8],[0xf29ab8,0xffe07a,0xe5503f]][b.tint%5]!;
  for(let t=0;t<3;t++){
    const u=(t-1)*run*.31;
    put('cube','wood',0xc79a62,u,h+.08,0,run*.27,.16,.86);
    for(let i=0;i<8;i++)put('sphere','paint',goods[t]!,u+((i%4)-1.5)*run*.06,h+.2+(i%3)*.02,(i>3?.2:-.2),.21,.19,.21);
  }
}

function ground(add:Add,lots:readonly Lot[]){
  // Half-metre cells, merged into long strips of one paving each.
  const n=192,cells:string[]=Array(n*n).fill('street'),at=(x:number,z:number)=>floor((x+48)*2)+floor((z+48)*2)*n;
  const fill=(k:string,x0:number,x1:number,z0:number,z1:number)=>{for(let z=z0+.25;z<z1;z+=.5)for(let x=x0+.25;x<x1;x+=.5)cells[at(x,z)]=k;};
  fill('grass',-42.5,-34.5,-6,18);fill('street',-42.5,-34.5,-.5,1.5);fill('street',-39.5,-37.5,-6,18);
  fill('grass',-43,-15.5,-42,-37.5);fill('street',-28,-23,-41,-35);fill('street',-43,-15.5,-40.5,-38.5);
  fill('grass',34,42.5,-42,-23);fill('street',37,39,-42,-23);fill('grass',38,42.5,-22,2);fill('street',38,42.5,-11,-9);
  fill('grass',16.5,21.5,-12,-6);fill('street',18.5,19.5,-12,-6);fill('grass',-21.5,-16.5,-14.5,-5);fill('street',-21.5,-16.5,-11.5,-10.5);
  fill('grass',22.5,34.5,-41,-37);fill('grass',-15,7,-42,-36);fill('street',-15,7,-39.5,-38);
  fill('plaza',-14,7,-10.5,9.5);
  for(const [r,k] of [[9.5,'band'],[9,'plaza'],[6,'band'],[5.5,'plaza'],[3.5,'band'],[3,'plaza']] as const)fill(k,max(-14,-3.5-r),min(7,-3.5+r),max(-10.5,-r),min(9.5,r));
  fill('plaza',22,35,-13,-6);fill('plaza',-12,2,-20,-10.5);fill('floor',20.5,37.5,4.5,16.5);
  fill('band',-48,48,19.5,20);fill('band',8.5,9,-30,20);fill('band',14,14.5,-30,20);fill('band',8.5,14.5,-30.5,-30);
  fill('',9,14,-30,20);fill('',-48,48,20,48);
  for(const b of lots)if(b.bottom<=1&&b.h>2.4&&b.w>3&&b.d>3)for(let z=b.z-b.d/2+.75;z<b.z+b.d/2-.5;z+=.5)for(let x=b.x-b.w/2+.75;x<b.x+b.w/2-.5;x+=.5)cells[at(x,z)]='';
  const look:Record<string,[Skin,number]>={street:['street',0xbfae93],plaza:['plaza',0xdcc9a6],grass:['grass',0x86b34e],band:['stone',0xc8b999],floor:['wood',0x9c7450]};
  const done=new Uint8Array(n*n);
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const k=cells[x+z*n]!;
    if(!k||done[x+z*n])continue;
    let w=1,d=1;
    while(x+w<n&&w<48&&cells[x+w+z*n]===k&&!done[x+w+z*n])w++;
    grow:while(z+d<n&&d<48){for(let i=0;i<w;i++)if(cells[x+i+(z+d)*n]!==k||done[x+i+(z+d)*n])break grow;d++;}
    for(let j=0;j<d;j++)for(let i=0;i<w;i++)done[x+i+(z+j)*n]=1;
    const [skin,c]=look[k]!;
    add('patch',skin,c,-48+(x+w/2)/2,1-.05,-48+(z+d/2)/2,w/2,.1,d/2);
  }
  // Quay walls with a dark tide line and timber fenders.
  const edge=(x0:number,x1:number,z0:number,z1:number,face:number)=>{
    const along=x1-x0>z1-z0,run=along?x1-x0:z1-z0,put=frame(add,(x0+x1)/2,0,(z0+z1)/2,facing[face]!);
    put('cube','stone',quay,0,.44,-.2,run,.88,.4);put('cube','stone',coping,0,.91,-.16,run,.16,.5);
    put('cube','stone',0x5f6a5b,0,.16,.02,run,.3,.05);
    for(let u=-run/2+1.5;u<run/2;u+=3){put('cube','wood',darkOak,u,.5,.09,.24,1,.16);put('cylinder','paint',iron,u+1.4,.62,.05,.3,.05,.3,{pitch:PI/2});}
  };
  edge(-48,9,20,20.01,0);edge(14,48,20,20.01,0);edge(9,9.01,-30,20,1);edge(14,14.01,-30,20,3);edge(9,14,-30,-29.99,0);
  for(const x of [-44,-30,-24,-15,-1.5,3,7.6,15.4,20.5,30.5,42])add('cone','paint',iron,x,1.3,19.55,.42,.6,.42,{taper:.72});
}

function hill(add:Add,b:Lot,n:number){
  const base=n?2.5:1,h=b.h-base,put=frame(add,b.x,base,b.z,0);
  put('patch','grass',n?0x8fbc52:0x83b14a,0,h-.05,0,b.w-.5,.1,b.d-.5);
  for(let f=0;f<4;f++){
    const run=f%2?b.d:b.w,out=(f%2?b.w:b.d)/2,side=frame(add,b.x,base,b.z,facing[f]!);
    side('cube','stone',0xa89b86,0,h/2-.08,out-.22,run,h-.16,.44);side('cube','stone',coping,0,h-.07,out-.2,run+.06,.16,.56);
    for(let i=0;i<run/3.4;i++){
      const u=-run/2+1+i*3.4+dice(i,f)*1.3;
      if(dice(i,f+n*4+11)>.42)side('blob','leaf',pick([0x5f9440,0x74a848,0x4d8240],i),u,h-.3-dice(i,f)*.4,out+.03,1.1+dice(i,f+2),.9,.36);
    }
  }
}

export function harborScene(lots:readonly Lot[]):Parameters<Put>[]{
  const out:Parameters<Put>[]=[];
  const add:Add=(shape,skin,color,x,y,z,w,h,d,{yaw=0,pitch=0,roll=0,glow=0,taper,sides}={})=>{
    const id=firstId+out.length;
    const piece:Piece={id,mesh:shades[shape],material:'tint',color,glow,skin,shape,...(taper===undefined?{}:{taper}),...(sides?{sides}:{})};
    out.push([piece,pose(x,y,z,w,h,d,yaw,pitch,roll)]);
  };
  // The sea first: one broad sheet out to the horizon, and the canal.
  add('patch','water',0x1f7186,0,.03,96,420,.08,152);add('patch','water',0x25798a,11.5,.03,-5,5,.08,50);
  add('patch','sand',0xe9d3a0,-37,.02,34,22,.16,28);
  for(let i=0;i<9;i++)add('blob','sand',0xe6cf9a,-46+i*2.7,0,21.4+dice(i)*1.2,3.6,.5,2.2,{yaw:i});
  ground(add,lots);
  let homes=0,trees=0,hills=0,count=0;
  const bodies:Lot[]=[];
  for(const b of lots){
    count++;
    const h=b.h-b.bottom,y=b.bottom+h/2;
    if(b.kind==='home'){
      if(b.h===4.5)cafe(add,b);
      else{home(add,b,homes++);if(b.h===9.5){const back=frame(add,b.x,1,b.z,PI);for(const u of [-2.4,0,2.4])pane(back,u,5.4,b.d/2,.9,1.5,0x285480,3);}}
    }else if(b.kind==='hill')hill(add,b,hills++);
    else if(b.kind==='step'){
      const wood=b.tint===4||b.tint===6||b.tint===8,along=b.w<b.d;
      add('cube',wood?'wood':'stone',wood?plank:b.tint===5?cream:0xc3b69e,b.x,y-.03,b.z,b.w,h-.06,b.d);
      add('cube',wood?'wood':'stone',wood?mix(plank,white,.12):coping,b.x,b.h-.04,b.z,b.w+(along?.05:0),.08,b.d+(along?0:.05));
    }else if(b.kind==='plank'||b.kind==='deck'){
      const wood=b.kind==='plank'||b.tint===8;
      if(!wood)add('cube','stone',b.tint===4?0xd8b48a:0xcfc1a6,b.x,y,b.z,b.w,h,b.d);
      else{
        const along=b.w>b.d,run=along?b.w:b.d,wide=along?b.d:b.w,put=frame(add,b.x,b.bottom,b.z,along?0:PI/2),n=Math.round(run/.5);
        for(let i=0;i<n;i++)put('cube','wood',mix(plank,i%3?oak:white,.12+dice(i,b.x)*.2),(i+.5)*run/n-run/2,h-.06,0,run/n-.03,.12,wide);
        for(const s of [-1,1])put('cube','wood',darkOak,0,h/2-.08,s*(wide/2-.14),run,h-.12,.24);
        if(b.h===1)for(let u=-run/2+.4;u<run/2;u+=3)for(const s of [-1,1]){put('cylinder','wood',darkOak,u,.05,s*(wide/2+.02),.34,2.5,.34);put('cylinder','paint',white,u,h+.36,s*(wide/2+.02),.36,.08,.36);}
      }
      if(b.kind==='deck'&&!b.tint)arch(add,b);
    }else if(b.kind==='rail')rail(add,b,b.tint===4||b.tint===6||b.tint===8||b.tint===1||b.tint===2?'wood':b.tint===5?'iron':'stone');
    else if(b.kind==='wall'){
      add('cube',b.tint===2?'brick':'plaster',b.tint===2?0xb2624a:0xf0dcb4,b.x,y,b.z,b.w,h,b.d);
      if(h<4&&b.bottom<5&&h>.8&&h<3.7){const along=b.w>b.d;add('cube','stone',coping,b.x,b.h+.03,b.z,b.w+(along?0:.16),.1,b.d+(along?.16:0));}
    }else if(b.kind==='pier'){
      if(b.tint===2){add('cube','stone',stone,b.x,y,b.z,b.w,h,b.d);continue;}
      if(b.tint){add('cube','wood',darkOak,b.x,y,b.z,b.w,h,b.d);continue;}
      add('cube','stone',cream,b.x,y,b.z,b.w*.84,h,b.d*.84);
      add('cube','stone',coping,b.x,b.bottom+.2,b.z,b.w+.06,.4,b.d+.06);add('cube','stone',coping,b.x,b.h-.18,b.z,b.w+.1,.36,b.d+.1);
      for(const s of [-1,1])for(const k of [0,1])add('cube','stone',cream,b.x+(k?0:s*.52),b.h-.36,b.z+(k?s*.52:0),k?b.w*.5:.24,.85,k?.24:b.d*.5,k?{pitch:s*.78}:{roll:-s*.78});
    }else if(b.kind==='mill')mill(add,b);
    else if(b.kind==='church'){bodies.push(b);if(bodies.length===2)church(add,bodies[0]!,bodies[1]!);}
    else if(b.kind==='roof')roofed(add,b);
    else if(b.kind==='crate')crate(add,b,count);
    else if(b.kind==='barrel'){
      barrel(add,b.x,b.bottom,b.z,b.w,h);
    }else if(b.kind==='hedge'){
      add('cube','leaf',0x4d8240,b.x,y-.06,b.z,b.w-.08,h-.12,b.d-.08);
      const along=b.w>b.d,run=along?b.w:b.d;
      for(let i=0;i<run/.62;i++){const u=-run/2+.34+i*.62;add('blob','leaf',i%2?0x5b9345:0x6aa34c,b.x+(along?u:0),b.h-.16-dice(i)*.1,b.z+(along?0:u),along?.86:b.w+.06,.5,along?b.d+.06:.86,{yaw:0});}
    }else if(b.kind==='trunk'){if(!b.tint)tree(add,b.x,b.bottom,b.z,trees++*7+3,1+dice(trees)*.22);}
    else if(b.kind==='hull'){if(b.h===2.25)ship(add);}
    else if(b.kind==='rock'){
      if(b.w>6||b.d>6){for(let i=0;i<9;i++)add('blob','stone',pick([0x8f8b84,0x7d7a76,0xa19a8c],i),b.x+(dice(i)-.5),b.h*.42,b.z-b.d/2+(i+.5)*b.d/9,3.4,b.h*1.5+dice(i,3)*.8,3.7,{yaw:i*1.7});continue;}
      const c=pick([0x8f8b84,0x7d7a76,0xa19a8c],b.tint);
      add('blob','stone',c,b.x,b.h*.4,b.z+.1,b.w*1.16,b.h*1.35,b.d*1.05,{yaw:b.tint*1.3});add('blob','stone',mix(c,white,.12),b.x+1,b.h*.3,b.z-1,1.7,b.h*1.1,1.4,{yaw:b.tint*2.1});
    }else if(b.kind==='dune'){
      for(let i=0;i<8;i++)add('blob','sand',i%2?0xe6cf9a:0xdcc488,b.x-.4,b.h*.35,b.z-b.d/2+(i+.5)*b.d/8,4.4,b.h*1.55,4.6,{yaw:i});
      for(let i=0;i<14;i++)add('blob','leaf',0xa9b868,b.x+(dice(i)-.6)*2,b.h*.98,b.z-b.d/2+1+i*1.9,.8,.7,.7,{yaw:i});
    }else if(b.kind==='stall')stall(add,b);
    else if(b.kind==='fountain'){if(!b.tint)fountain(add,b);}
    else if(b.kind==='crane')crane(add,b);
    else if(b.kind==='light')lighthouse(add,b);
    else if(b.kind==='hut')hut(add,b);
    else if(b.kind==='boat')dinghy(add,b);
    else if(b.kind==='lamp')post(add,b,count);
    else if(b.kind==='bale'){
      add('cylinder','grass',0xdcb95a,b.x,y+.04,b.z,b.w*.98,b.d*.94,h*1.02,{pitch:PI/2});
      for(const s of [-1,1])add('cylinder','cloth',0xb98f3c,b.x,y+.04,b.z+s*b.d*.24,b.w*1.01,.07,h*1.05,{pitch:PI/2});
    }else if(b.kind==='bench'){
      const along=b.w>b.d,run=max(b.w,b.d),put=frame(add,b.x,b.bottom,b.z,along?0:PI/2);
      for(const s of [-1,0,1])put('cube','wood',0xa8713f,0,h-.04,s*.19,run,.07,.16);
      for(const s of [-1,1])put('cube','paint',iron,s*(run/2-.2),h/2-.04,0,.08,h-.08,.5);
    }else if(b.kind==='land'&&b.h>1.1){
      add('cube','stone',quay,b.x,.55,b.z,b.w,1.1,b.d);add('patch','stone',0xc8b999,b.x,1.2,b.z,b.w,.1,b.d);
      for(let i=0;i<7;i++)for(const s of [-1,1])add('blob','stone',pick([0x8f8b84,0x7d7a76],i),b.x+s*(b.w/2+.25),.35,b.z-b.d/2+1.8+i*3.3,1.6,1.3,2.4,{yaw:i+s});
    }
  }
  flora(add);
  horizon(add);
  return out;
}

function arch(add:Add,b:Lot){
  // Voussoirs under the main bridge. The clearance stays that of the deck.
  const count=13;
  for(const s of [-1,1])for(let i=0;i<count;i++){
    const a=PI*(i+.5)/count,u=-2.62*sin(a),v=.88*cos(a);
    add('cube','stone',i===6?cream:i%2?coping:stone,b.x+cos(a)*2.62,1.14+sin(a)*.88,b.z+s*(b.d/2+.04),hypot(u,v)*PI/count+.05,i===6?.52:.36,.24,{roll:atan2(-v,-u)});
  }
}
function cafe(add:Add,b:Lot){
  const h=b.h-1,put=frame(add,b.x,1,b.z,PI),n=b.d/2,w=b.w;
  put('cube','plaster',0xf1c877,0,h/2-.02,0,w,h-.04,b.d);put('cube','stone',0x8f867a,0,.24,0,w+.06,.5,b.d+.08);
  put('patch','tile',0xc98a62,0,h-.05,0,w,.1,b.d);put('cube','stone',white,0,h-.15,n+.05,w,.24,.2);
  door(put,0,n,0x2b6a5b,2.2);
  for(const s of [-1,1]){
    put('cube','paint',0x2b6a5b,s*2.35,1.4,n+.05,2.5,2,.12);put('cube','glass',0x9ebfc6,s*2.35,1.5,n+.1,2.24,1.55,.06);
    for(const k of [-1,1])put('cube','paint',0x2b6a5b,s*2.35+k*.38,1.5,n+.14,.06,1.55,.04);
    awning(put,s*2.35,2.85,n,2.7,0xc9463c);
  }
  const top=frame(add,b.x,b.h,b.z,0);
  for(const [u,v] of [[-2.6,-2.9],[2.4,-3],[-2.5,3]] as const){
    top('cylinder','wood',plank,u,.74,v,1.1,.07,1.1);top('cylinder','paint',iron,u,.37,v,.09,.74,.09);top('cylinder','paint',white,u,1.4,v,.07,2.8,.07);
    for(let i=0;i<8;i++){const a=i*PI/4;top('cube','cloth',i%2?white:pick([0xc9463c,0x2f7f74,0xd8932f],floor(abs(u)+v+4)),u+cos(a)*.66,2.62,v+sin(a)*.66,1.3,.05,1.02,{yaw:-a,roll:-.32});}
    top('sphere','paint',gold,u,2.92,v,.14,.14,.14);
    for(const s of [-1,1]){top('cube','wood',oak,u+s*.92,.44,v,.42,.06,.42);top('cube','wood',oak,u+s*1.11,.74,v,.05,.6,.42);for(const k of [-1,1])top('cube','wood',oak,u+s*.92+k*.16,.22,v,.05,.44,.38);}
  }
  for(let i=0;i<5;i++){top('cube','wood',darkOak,-3.4+i*1.7,.22,-b.d/2+.42,1.1,.4,.36);top('blob','leaf',0x5c8c3d,-3.4+i*1.7,.56,-b.d/2+.42,1.1,.45,.45);for(let k=0;k<3;k++)top('blob','leaf',pick(bloom,i+k),-3.75+i*1.7+k*.35,.72,-b.d/2+.42,.24,.22,.24);}
}
function roofed(add:Add,b:Lot){
  if(b.tint===2){
    const {put,rise,run,across}=gable(add,b,'x',0xb9543a,'plaster',0xf0dcb4);
    add('cube','wood',0xa87c50,b.x,b.bottom+.06,b.z,b.w-.6,.14,b.d-.6);
    for(let i=0;i<6;i++)add('cube','wood',darkOak,b.x-6+i*2.4,b.bottom-.1,b.z,.24,.24,b.d-1);
    // Dormers and the clock turret over the south front.
    for(const n of [-4.6,4.6])for(const s of [-1,1]){
      const f=frame(add,b.x+n,b.bottom,b.z,s>0?0:PI);
      f('cube','plaster',0xf0dcb4,0,1,3.3,1.3,1.6,1.6);pane(f,0,1.05,4.1,.7,.95,0x2b6a5b,-1);
      f('prism','plaster',0xf0dcb4,0,2.1,3.3,1.3,.6,1.6);for(const k of [-1,1])f('cube','tile',0x9c4634,k*.38,2.16,3.3,.96,.12,1.9,{roll:-k*.75});
    }
    const t=frame(add,b.x,b.h,b.z,0);
    t('cube','plaster',cream,0,.7,0,2.1,2.8,2.1);t('cube','stone',coping,0,2.1,0,2.5,.22,2.5);
    for(let f=0;f<4;f++){const c=frame(add,b.x,b.h,b.z,facing[f]!);c('cylinder','paint',0x244a6b,0,1.2,1.05,1.4,.12,1.4,{pitch:PI/2});c('cylinder','paint',white,0,1.2,1.1,1.15,.12,1.15,{pitch:PI/2});c('cube','paint',iron,.1,1.38,1.18,.06,.42,.03,{roll:-.5});c('cube','paint',iron,-.2,1.25,1.18,.05,.5,.03,{roll:1.3});}
    for(const s of [-1,1])for(const k of [-1,1])t('cylinder','paint',white,s*.8,2.8,k*.8,.2,1.3,.2);
    t('cone','paint',gold,0,2.75,0,.75,.75,.75,{taper:.55});t('cone','tile',0x4f7f78,0,4.3,0,2.7,1.9,2.7,{taper:.12,sides:8});t('sphere','paint',gold,0,5.35,0,.34,.34,.34);
    void put;void rise;void run;void across;
    return;
  }
  gable(add,b,'x',0x6d4a44,'brick',0xb2624a);
  add('cube','wood',0x8a6442,b.x,b.bottom+.06,b.z,b.w-.6,.14,b.d-.6);
  for(let i=0;i<7;i++)add('cube','wood',darkOak,b.x-8.1+i*2.7,b.bottom-.14,b.z,.3,.3,b.d-1.2);
  for(const s of [-1,1]){
    const f=frame(add,b.x+s*(b.w/2-.6),b.bottom,b.z,s*PI/2);
    f('cylinder','stone',white,0,1.5,.3,2,.2,2,{pitch:PI/2});f('cylinder','glass',0x86a9b8,0,1.5,.36,1.6,.2,1.6,{pitch:PI/2});
    f('cube','paint',white,0,1.5,.5,1.6,.09,.04);f('cube','paint',white,0,1.5,.5,.09,1.6,.04);
  }
  // Sliding doors parked beside each opening, and a painted sign.
  const west=frame(add,20,1,b.z,-PI/2),north=frame(add,b.x,1,4,PI);
  for(const [f,u,w] of [[west,3.65,2.2],[north,-4.5,2.1]] as const){f('cube','wood',0x2f6f66,-u,1.7,.09,w,3.4,.14);for(const s of [-1,1])f('cube','wood',0x24564f,-u,1.7,.18,3.4,.16,.05,{roll:s*1.05});f('cube','paint',iron,-u,3.5,.14,w+.4,.1,.1);}
  west('cube','paint',0x24597a,0,4.5,.1,4.2,1,.14);west('cube','paint',gold,0,4.5,.16,4.3,.07,.1);for(let i=0;i<4;i++)west('sphere','paint',white,-1.35+i*.9,4.55,.2,.46,.42,.12);
}
function crane(add:Add,b:Lot){
  const put=frame(add,b.x,0,b.z,.5);
  put('cube','stone',stone,0,.6,0,1.7,1.2,1.7);put('cone','wood',oak,0,4,0,.75,6.4,.75,{taper:.7});
  put('cube','wood',oak,0,7.6,2.2,.4,.4,7,{pitch:-.5});put('cube','wood',darkOak,0,5.9,1.6,.26,.26,3.6,{pitch:-1});
  put('cylinder','wood',darkOak,0,2.6,0,1.8,.24,1.8,{roll:PI/2});put('cylinder','paint',0x6b5a45,0,6.4,5.1,.06,5.4,.06);put('cube','wood',0xb88552,0,3.2,5.1,1.2,1,1.2);
}
function hut(add:Add,b:Lot){
  const c=pick([0x3f86a8,0xe0574a,0xf0b843,0x55a07c,0xe08aa6],b.tint),h=b.h-.35,put=frame(add,b.x,0,b.z,0);
  for(let i=0;i<9;i++)put('cube','paint',i%2?white:c,(i-4)*b.w/9,h/2+.2,0,b.w/9,h,b.d);
  put('prism','paint',c,0,b.h+.32,0,b.w,1,b.d);
  for(const s of [-1,1]){put('cube','wood',mix(c,0x222222,.35),s*b.w*.27,b.h+.43,0,b.w*.68,.11,b.d+.5,{roll:-s*.72});}
  for(const f of [0,PI]){const p=frame(add,b.x,.2,b.z,f);p('cube','paint',white,0,.95,b.d/2+.03,1.15,2,.08);p('cube','paint',c,0,.92,b.d/2+.07,.9,1.8,.08);p('sphere','paint',gold,.3,.9,b.d/2+.14,.08,.08,.08);p('cube','wood',plank,0,-.02,b.d/2+.5,b.w,.16,1);}
}
function post(add:Add,b:Lot,n:number){
  const put=frame(add,b.x,b.bottom,b.z,dice(n)>.5?0:PI/2);
  put('cone','paint',iron,0,.25,0,.36,.5,.36,{taper:.5});put('cylinder','paint',iron,0,1.8,0,.12,3.2,.12);
  put('cube','paint',iron,0,3.05,0,1.15,.06,.06);
  for(const s of [-1,1]){put('cone','wood',0x6b4a30,s*.5,2.72,0,.3,.24,.3,{taper:1.3});put('blob','leaf',pick(bloom,n+(s>0?1:0)),s*.5,2.92,0,.5,.36,.5);put('blob','leaf',0x5c8c3d,s*.5,2.74,0,.46,.34,.46);}
  put('cone','paint',iron,0,3.42,0,.22,.16,.22,{taper:1.6,sides:6});put('cone','glass',0xffe6ae,0,3.72,0,.3,.44,.3,{taper:1.3,sides:6,glow:.9});put('cone','paint',iron,0,4.05,0,.52,.24,.52,{taper:.2,sides:6});
}

function flora(add:Add){
  // Tulips in rows on the lower terrace, each row one colour.
  let row=0;
  const bed=(x0:number,x1:number,z0:number,z1:number,y:number)=>{
    const along=x1-x0>z1-z0,rows=floor((along?z1-z0:x1-x0)/.62);
    for(let r=0;r<rows;r++,row++){
      const u=(r+.5)*.62,c=pick(bloom,row),run=along?x1-x0:z1-z0;
      add('cube','sand',0x7a563a,along?(x0+x1)/2:x0+u,y+.02,along?z0+u:(z0+z1)/2,along?run:.42,.1,along?.42:run);
      for(let k=.2;k<run;k+=.34){
        const x=along?x0+k:x0+u,z=along?z0+u:z0+k,j=(dice(k*7,row)-.5)*.12,h=.34+dice(k,row)*.09;
        add('cone','leaf',0x5a8f3e,x+j,y+h*.4,z+j,.2,h*.8,.2,{taper:.15,sides:4,yaw:k});
        add('cone','leaf',c,x+j,y+h,z+j,.12,.17,.12,{taper:1.3,sides:6});
      }
    }
  };
  bed(-31.5,-20.5,-9.8,-7.8,2.5);bed(-21.3,-19.7,-29,-21.5,2.5);
  for(let i=0;i<150;i++){
    const zone=pick([[-42,-35,-5.5,17],[-42,-17,-41.5,-38],[34.5,42,-41,-24],[38.5,42,-21,1],[-37,-23,-30,-12],[-39.5,-20,-34.5,-31],[17,21,-11.5,-6.5],[-14,6,-41,-37]] as const,i);
    const x=zone[0]+dice(i,1)*(zone[1]-zone[0]),z=zone[2]+dice(i,2)*(zone[3]-zone[2]),y=zone[0]===-37?4:zone[0]===-39.5?2.5:1;
    const c=i%3?0x7fb04a:pick(bloom,i);
    for(let k=0;k<3;k++)add('cone','leaf',k?0x6fa043:c,x+(dice(i,k+4)-.5)*.5,y+.13,z+(dice(i,k+8)-.5)*.5,.16,.3,.16,{taper:.1,sides:4,yaw:k,roll:(dice(i,k)-.5)*.5});
  }
}
function horizon(add:Add){
  // Rooftops behind the outer rows, then hills, mills and islands.
  for(let i=0;i<34;i++){
    const north=i<18,x=north?-51+i*6:i%2?-55.5:55.5,z=north?-55:-46+floor((i-18)/2)*8.2,w=6,h=6.4+dice(i)*3.2,c=pick(walls,i*3);
    add('cube','plaster',c,x,1+h/2,z,w-.2,h,w-.2);add('prism','plaster',c,x,1+h+1.5,z,w-.2,3,w-.2,{yaw:north?0:PI/2});
    for(const s of [-1,1])add('cube','tile',pick(roofs,i),x+(north?s*w/4:0),1+h+1.6,z+(north?0:s*w/4),4.5,.18,w+.2,north?{roll:-s*.78}:{yaw:PI/2,roll:s*.78});
  }
  for(let i=0;i<15;i++){
    const a=PI+.08+i*(PI-.16)/14,r=104+dice(i)*22;
    add('blob','grass',pick([0x7fa65a,0x8db266,0x6f9a5b],i),cos(a)*r,-3,sin(a)*r-4,56+dice(i,2)*20,24+dice(i,3)*20,44,{yaw:i});
  }
  for(let i=0;i<26;i++){const a=PI+.1+i*(PI-.2)/25,r=72+dice(i,5)*18;add('blob','leaf',pick([0x5f9550,0x4f8748,0x7aa758],i),cos(a)*r,2.5,sin(a)*r,9+dice(i)*5,8+dice(i,1)*4,8,{yaw:i});}
  add('blob','grass',0x7d9f78,-96,-2,118,64,17,30,{yaw:.3});add('blob','grass',0x86a883,88,-2,136,74,21,34,{yaw:-.2});
}

// Moving parts. They follow the tick, so a replay shows the same picture.
export function harborLife(put:Put,tick:number){
  let id=9000;
  const add=(mesh:'cube'|'sphere'|'cylinder',color:number,p:number[])=>put({id:id++,mesh,material:'tint',color,glow:0},p);
  const [hx,hy,hz]=millHub,s=sin(millYaw),c=cos(millYaw),spin=tick*.0072;
  // Points in the plane of the sails: u to the side, v up.
  const wheel=(u:number,v:number,n:number,w:number,h:number,d:number,roll:number,color:number)=>
    add('cube',color,pose(hx+(2.75+n)*s+u*c,hy+v,hz+(2.75+n)*c-u*s,w,h,d,millYaw,0,roll));
  add('sphere',0x9c2f36,pose(hx+2.8*s,hy,hz+2.8*c,.72,.72,.72));
  for(let i=0;i<4;i++){
    const a=spin+i*PI/2,u=sin(a),v=cos(a);
    wheel(u*3.3,v*3.3,0,.2,6.4,.16,-a,0x6b4a30);
    for(let k=0;k<9;k++){const r=1.35+k*.6;wheel(u*r+v*.52,v*r-u*.52,.03,1.05,.07,.06,-a,0x8a6342);}
    for(let k=0;k<4;k++){const r=1.72+k*1.28;wheel(u*r+v*.56,v*r-u*.56,.07,.86,1.14,.035,-a,k%2?0xf6ecd6:0xefe0c0);}
    wheel(u*3.75+v*1.02,v*3.75-u*1.02,.03,.08,5.2,.08,-a,0x8a6342);
  }
  const flags=[[-5.25,15.9,32.8,0xc9463c],[-5.25,14.1,25.35,0x24597a],[-5,16.5,-15.5,0xe6ae3c],[36.25,17,40,0xf4ead6]] as const;
  for(const [n,[x,y,z,color]] of flags.entries())for(let k=0;k<6;k++){
    const wave=sin(tick*.085-k*.85+n*2)*.055*(k+1);
    add('cube',k%2?mix(color,0xffffff,.16):color,pose(x+.18+k*.3,y-.05+wave*.4,z+wave,.31,.72-.03*k,.035,-sin(tick*.085-k*.85+n*2+1)*.28));
  }
  for(let i=0;i<7;i++){
    const r=11+i*2.6,a=tick*(.0042+.0006*(i%3))*(i%2?-1:1)+i*1.9,x=6+cos(a)*r,z=30+sin(a)*r*.8,y=15+i*.8+sin(tick*.011+i)*.8;
    const yaw=-a+(i%2?PI:0),flap=sin(tick*.13+i*1.7)*(sin(tick*.009+i)>-.2?.52:.08);
    add('sphere',0xf7f5ef,pose(x,y,z,.26,.24,.8,yaw));
    for(const q of [-1,1])add('cube',0xe5e6e6,pose(x+q*cos(yaw)*.5*cos(flap),y+.05+sin(flap)*.5,z-q*sin(yaw)*.5*cos(flap),1,.04,.3,yaw,0,q*flap));
  }
}
