import type {Put} from './presentation.ts';
import {moonPath} from './moon-path.ts';
import {moonFacade} from './moon-facade.ts';

type Mesh=Parameters<Put>[0]['mesh'];
export type MoonPart=(color:number,x:number,y:number,z:number,w:number,h:number,d:number,
  yaw?:number,glow?:number,mesh?:Mesh,roll?:number)=>void;

const {PI,sin,cos,atan2}=Math;
const deep=0x192239,ink=0x222f50,night=0x273c61,heather=0x4a4b75,stone=0x646389;
const gild=0xbc875c,lit=0xf6b06c,sky=0x5f8aab,green=0x246268,slate=0x34456b;
const sides=[-1,1];

// Warm bounce just in front of the low windows and pools of light under
// perimeter lanterns. Same format as the baked sconces, in Echo metres.
// Light is a presentation detail and is not included in room messages.
export const moonLights=[
   -9.2,1.73,-9.16, 0xffae66,13,4.4,.86,
    3.25,4.03,-8.81,0xffc77a,10,4.1,.93,
   15.98,1.69,10.86,0xffb770,17,4.8,1.08,
   12.83,4.2,5.14, 0xff9552,14,4.1,.86,
  -16.41,2.04,6.91, 0xffac64,14,4.6,.77,
  -17.51,3.06,11.4, 0xffba72,19,5.4,.79,
  -10.05,2.54,17.39,0xffa958,16,5.1,.89,
    9.65,2.51,-17.4,0xffbe7e,16,5.1,.86,
   17.43,2.52,-6.16,0xffaf60,18,5.1,1,
];

// Local architecture is rebuilt once on map entry by both clients. The
// mansion already uses 33000+; the other two ranges are free on this map.
export function moonGarden(put:Put){
  let id=30005;
  const add:MoonPart=(color,x,y,z,w,h,d,yaw=0,glow=0,mesh='cube',roll=0)=>{
    if(id===33000)id=26500;
    if(id===29500)throw Error('Too many static pieces on the manor');
    const a=sin(yaw/2),b=cos(yaw/2),c=sin(roll/2),e=cos(roll/2);
    put({id:id++,color,glow,mesh,material:'tint'},[x,y,z,a*c,a*e,b*c,b*e,w,h,d]);
  };
  distantHouses(add);
  formalGarden(add);
  moonFacade(add);
  moonPath(add);
}

function front(add:MoonPart,x:number,z:number,yaw:number):MoonPart{
  const s=sin(yaw),c=cos(yaw);
  return (color,u,y,v,w,h,d,turn=0,glow=0,mesh='cube',roll=0)=>
    add(color,x+u*c+v*s,y,z-u*s+v*c,w,h,d,turn+yaw,glow,mesh,roll);
}

// A wing seen from the courtyard. The lapped roof projects past the
// diagonal infill, leaving the stone bargeboards visible from a low angle.
function gable(f:MoonPart,x:number,z:number,eave:number,width:number,tone:number,bay:boolean,chimney=0){
  const foot=-.21-width*.07, depth=3.82, roof=width*.5, slab=width*Math.SQRT1_2;
  f(tone,x,(eave+foot)*.5,z-depth/2,width,eave-foot,depth,0,.33);
  f(tone,x,eave,z-depth/2,slab,slab,depth-.086,0,.33,'cube',PI/4);
  f(ink,x,eave-.06,z-depth/2,width+.18,.24,depth+.23,0,.3);
  for(const s of sides){
    const u=x+s*(roof+.25)*.5,y=eave+(roof-.25)*.5+.1;
    f(deep,u,y,z-depth/2+.02*s,slab+.48,.35,depth+.73,0,.26,'cube',-s*PI/4);
    f(0x4b6483,u,y+.02,z+.403+.019*s,slab+.56,.134,.117,0,.44,'cube',-s*PI/4);
    f(ink,x+s*width*.388,eave-1.84,z+.052,.19,3.74,.148,0,.32);
  }
  f(ink,x,eave+roof+.105,z-depth/2,.28,.32,depth+.87,0,.3);
  if(chimney){
    const u=x+chimney*.3*width;
    f(tone,u,eave+roof*.48,z-2.41,.569,roof+1.26,.62,0,.42);
    f(heather,u,eave+roof*.98+.66,z-2.41,.77,.22,.81,0,.43);
  }
  // Upper lights are deliberately sparse so the nearer arched
  // windows and the pursuit silhouettes carry the brightest contrast.
  const pane=(u:number,y:number,v:number,w:number,h:number,warm:boolean)=>{
    f(deep,u,y,v,w+.205,h+.21,.161,0,.32);
    f(warm?0xf8b77e:sky,u,y,v+.109,w,h,.105,0,warm?1.08:.39);
    f(ink,u,y+.125,v+.183,w+.063,.098,.06,0,.22);
  };
  pane(x,eave+roof*.36,z+.019,.47,roof*.34,!bay);
  if(bay){
    f(heather,x,eave-1.36,z+.295,2.17,2.21,.89,0,.36);
    f(ink,x,eave-.34,z+.294,2.54,.257,1.13,0,.26);
    f(stone,x,eave-2.343,z+.333,2.46,.192,1.13,0,.36);
    for(let k=-1;k<=1;k++)pane(x+k*.669,eave-1.312,z+.747,.446,1.25,k!==chimney);
    for(const s of sides)f(ink,x+s*.816,eave-2.7,z+.214,.205,.616,.55,0,.24);
  }else{
    for(const s of sides)pane(x+s*.19*width,eave-1.264,z+.045,.593,1.213,s===chimney);
    f(0x716582,x,eave-2.226,z+.008,width+.14,.205,.42,0,.34);
  }
}

// Each span runs from one actual hillside into the next. The abutments
// descend into the slopes, the interior piers down through the valley.
function viaduct(add:MoonPart,x:number,z:number,toX:number,toZ:number,level:number,bays:number){
  const f=front(add,x,z,atan2(z-toZ,toX-x)), length=Math.hypot(toX-x,toZ-z),pitch=length/bays;
  const radius=pitch*.5, spring=level-radius-.38;
  f(ink,length*.5,level,0,length+.2,.751,1.69,0,.32);
  f(0x4e5c7c,length*.5,level+.42,0,length+.31,.173,1.83,0,.5);
  f(deep,length*.5,level+.72,.73,length+.16,.089,.12,0,.32);
  for(let i=0;i<=bays;i++){
    const px=i*pitch, width=(i===0||i===bays)?1.72:.762;
    f(ink,px,spring*.5,0,width,spring+1.1,1.54,0,.31);
    f(slate,px,level-1.709,0,width*.82,2.24,1.57,0,.24);
    f(slate,px,spring,0,width+.127,.267,1.97,0,.4);
    f(ink,px,level+.823,.716,.159,1.13,.189,0,.37);
    if(i>0&&i<bays){
      f(lit,px,level+1.473,.716,.237,.338,.251,0,1.24);
      f(deep,px,level+1.672,.716,.383,.114,.381,0,.3);
    }
    if(i===bays)continue;
    for(let j=-4;j<=4;j++){
      const a=j*PI/9,w=radius*.364;
      f(j===0?stone:slate,px+radius*(1+sin(a)),spring+radius*cos(a),.017,
        w,.654,1.922-.058*Math.abs(j)+.022*Math.sign(j),0,.41,'cube',-a);
    }
    for(const s of sides)
      f(ink,px+radius*(1+s*.805),level-radius*.446,0,radius*.374,radius*.676,1.45,0,.24);
  }
}

function observatory(f:MoonPart){
  // A single blue copper dome on the western hill. The windows below it
  // alternate warm and shaded panes, following the round drum.
  const band=(color:number,y:number,d:number,h:number)=>
    f(color,0,y,0,d,h,d,0,.37,'cylinder');
  band(ink,5.02,6.8,10.6);
  band(heather,9.25,7.48,.57);
  band(slate,11.18,6.55,3.47);
  band(deep,12.64,7.44,.58);
  band(0x82a8b5,12.96,7.61,.148);
  for(let k=-4;k<=4;k++){
    const a=k*PI/8;
    f(ink,3.252*sin(a),11.021,3.252*cos(a),.89,2.29,.34,a,.27);
    f(k%3?lit:sky,3.426*sin(a),11.012,3.426*cos(a),.486,1.66,.102,a,k%3?1.08:.45);
  }
  f(0x246579,0,13,0,7.15,6.81,7.15,0,.56,'sphere');
  band(0x397d89,13.4,7.23,.319);
  for(const s of sides)for(let j=0;j<6;j++){
    const a=(j+.58)*PI/12;
    f(0x7a99ac,.5*s,13+3.41*sin(a),3.54*cos(a),.153,.957,.155+.009*j,PI*.5,.59,'cube',-a);
  }
  band(gild,16.44,1.31,.357);
  band(deep,17.14,.18,1.34);
  f(0xffdca3,0,17.893,0,.692,.692,.225,0,1.26,'cube',PI/4);
  gable(f,-5.24,-.27,9.871,4.04,night,false,-1);
  gable(f,5.06,.423,8.86,3.81,heather,true);
}

function distantHouses(add:MoonPart){
  function hill(x:number,z:number,h:number,w:number){
    const f=front(add,x,z,atan2(-x,-z));
    f(0x1b3150,0,.04,-.311,w,2*h,10.3,0,.29,'sphere');
    f(0x213953,-.21*w,-.19,2.85,w*.689,h*1.68,7.93,0,.3,'sphere');
    return f;
  }
  observatory(hill(-34,-10,8.85,19));
  // The northeast crossing passes below the moon in the entrance view.
  viaduct(add,14,-31,28,-24,7.57,3);
  const gate=hill(29,-24,7.24,15.7);
  gable(gate,-2.43,1.268,9.65,4.312,slate,false,-1);
  gable(gate,2.115,1.842,10.61,5.06,0x3c435e,true,1);
  const north=hill(-13,-33,8.04,12);
  gable(north,0,.5,10.61,5.54,0x454663,true,-1);
  // Step the southern inn down the hillside, framing the chase with
  // lower rooflines. The bridge lights remain well above the stair.
  viaduct(add,3,35,-18.5,29,7.53,4);
  const inn=hill(5,35,6.45,18.1);
  gable(inn,-4.17,1.64,7.471,4.762,0x44415f,false,-1);
  gable(inn,.64,2.134,8.935,5.461,slate,true,1);
  gable(inn,5.1,1.253,7.889,4.12,night,false);
  const west=hill(-20,29,7.23,15.2);
  gable(west,-2.27,1.27,7.85,4.133,night,false,-1);
  gable(west,2.017,1.846,9.341,5.29,0x4c425a,true,-1);
  const east=hill(33,17,7.69,16.64);
  gable(east,-3.65,1.24,8.64,4.6,0x334662,false,1);
  gable(east,1.21,1.91,11.4,5.82,slate,true,1);
}

// Use the same post spacing as the wrought iron railing. Bright buds
// stay behind it. The terrace remains clear at player height.
function formalGarden(add:MoonPart){
  for(const [a,l,r] of [[0,-18,-11],[0,5,18],[PI/2,-18,-6],[PI/2,-1,18],
    [-PI/2,-18,-2],[-PI/2,10,18],[PI,-18,18]] as const){
    const f=front(add,-18*sin(a),-18*cos(a),a);
    const count=Math.ceil((r-l)/4),span=(r-l)/count;
    for(let i=0;i<=count;i++){
      const x=l+i*span;
      f(deep,x,.22,-.337,.712,.396,.68);
      f(slate,x,1.28,-.012,.431,1.324,.062);
      f(gild,x,1.481,.031,.213,.213,.051,0,.23,'cube',PI/4);
      f(ink,x,1.916,-.333,.69,.118,.684);
      if(i%2){
        f(gild,x,2.168,-.335,.542,.068,.536,0,.19);
        for(const k of sides)f(deep,x+.149*k,2.471,-.187,.037,.451,.04);
      }
      if(i===count)continue;
      const centre=x+span/2;
      f(0x1b3b4c,centre,.282,-1.498,span+.04,.59,1.736);
      f(0x372d47,centre,.538,-.804,span+.038,.271,.36);
      for(let j=0;j<5;j++){
        const px=x+span*(j+.5)/5;
        const top=1.25+.31*sin(13.2*px+a);
        f(j%2?0x1b5260:green,px,top*.65,-1.084,.923,top,.785,0,.16,'sphere');
        if(j===2||j===4){
          for(const k of sides)
            f(k<0?0x2e756b:0x305b69,px+.143*k,top-.076,-.72,.238,.566,.234,0,.11,'sphere',-.81*k);
          f((i+j)%2?0xe390a7:0xae98dc,px,top+.21,-.731,.319,.368,.324,0,.4,'sphere');
          f(0xf4cb9c,px-.061,top+.253,-.607,.133,.13,.142,0,.61,'sphere');
        }
      }
      for(const s of sides){
        f(0x273751,centre+s*.221,1.259,-.128,.099,.714,.081,0,.22,'cube',s*.702);
        f(0xa8826c,centre+s*.221,1.264,-.072,.041,.656,.036,0,.18,'cube',s*.702);
      }
    }
  }
}
