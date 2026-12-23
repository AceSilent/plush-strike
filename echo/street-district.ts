import type {Put} from './presentation.ts';
import {outerHouse,streetSites} from './bell-street.ts';
import {streetShops} from './street-shops.ts';

type Mesh=Parameters<Put>[0]['mesh'];
export type StreetPart=(color:number,x:number,y:number,z:number,w:number,h:number,d:number,
  yaw?:number,glow?:number,shape?:Mesh,roll?:number)=>void;

// Shared presentation only. Generate once per client, never on each frame of
// the room protocol. The other two maps are not resident in this instance set.
export function streetDistrict(put:Put){
  let id=30005;
  const add:StreetPart=(color,x,y,z,w,h,d,yaw=0,glow=0,mesh='cube',roll=0)=>{
    const a=Math.sin(yaw/2),b=Math.cos(yaw/2),c=Math.sin(roll/2),e=Math.cos(roll/2);
    put({id:id++,color,glow,material:'tint',mesh},[x,y,z,a*c,a*e,b*c,b*e,w,h,d]);
  };
  town(add);
  tiles(add);
  windows(add);
  stairSides(add);
  streetShops(add,streetSites.houses,streetSites.bridges);
  crossings(add);
  cargo(add);
  stairSigns(add);
}

const {PI,sin,cos}=Math;
const signs=[-1,1];
const rail=0x26223c, plum=0x392b44, clay=0xa2685a, slate=0x4f4b6c;
const bronze=0xb47d51,stone=0xa08080;
function town(add:StreetPart){
  // Three ranges of silhouetted hills, steep roofs and trees. Leave the
  // moon and belfry in clear sky when looking north from the start.
  for(let i=0;i<27;i++){
    const a=i*2*PI/27, r=53+3*sin(5*a);
    const h=11.3+3.4*sin(6*a)+3*cos(9*a)+2.4*sin(3*a);
    add(i%2?0x393757:0x313b5c,sin(a)*r,-2.3,cos(a)*r,31,h*2,19,a,0,'sphere');
  }
  for(let i=0;i<55;i++){
    const a=i*2*PI/55+.13,r=39.5+1.7*cos(11*a);
    const x=r*sin(a),z=r*cos(a);
    const y=8.5+2.4*cos(5*a)+2.6*cos(13*a+1)+sin(i*6.86);
    const color=[0x393252,0x43344f,0x253053,0x354562][i%4]!;
    add(color,x,y/2,z,4.7,y,5.2,a);
    const gap=i%5===0;
    if(gap){
      for(let j=0;j<3;j++)add(rail,x,y+.55+j*.99,z,5.4-1.48*j,1.08,5.8-j*1.72,a);
      add(plum,x,y+3.6,z,.13,1.75,.13,a);
    }else{
      for(const s of signs){
        add(rail,x+s*1.23*cos(a),y+.48,z-s*1.23*sin(a),3.22,.52,5.63,a,0,'cube',-s*.512);
      }
      add(color,x,y+.39,z,2.82,.88,5.2,a);
    }
    for(let k=-1;k<=1;k++)if((i*3+k+4)%5>1){
      add(i%3===0?0xff9e53:0xea8251,x-2.65*sin(a)+1.18*k*cos(a),y-1.5,
        z-2.65*cos(a)-1.18*k*sin(a),.43,.71,.08,a,1.06);
    }
  }
  for(let side=0;side<4;side++){
    const yaw=side*PI/2,c=cos(yaw),s=sin(yaw);
    // Offsets are local to the inner edge of the perimeter walk.
    const f=(color:number,u:number,y:number,v:number,w:number,h:number,d:number,
      glow=0,roll=0,mesh:Mesh='cube')=>
      add(color,c*u+s*(v-18.19),y,c*(v-18.19)-s*u,w,h,d,yaw,glow,mesh,roll);
    f(slate,0,.01,-2.06,36,.054,3.87);
    f(plum,0,.08,-.54,36,.18,.62);
    for(let i=-4;i<=4;i++){
      const {k,u,y,v}=outerHouse(side,i),front=v+2.625;
      const shutter=[0x284053,0x693449,0x275562,0x502f49][k%4]!;
      // Sills in relief, painted shutters, slender ironwork and copper
      // brackets break up the repeated flat windows of the outer ring.
      f(plum,u,.42,front,5.59,.89,.18);
      f(stone,u,y-.235,front,5.58,.15,.33);
      f(rail,u,y-.39,front,5.62,.133,.26);
      for(const t of signs){
        const p=u+1.28*t;
        f(rail,p,y-1.43,front+.17,.064,1.53,.068);
        f(stone,p,y-.616,front+.103,1.48,.111,.29);
        f(rail,p,y-2.22,front+.112,1.38,.13,.33);
        for(const b of signs){
          f(shutter,p+b*.712,y-1.426,front+.073,.248,1.516,.159);
          f(bronze,p+b*.703,y-1.942,front+.173,.245,.061,.044);
        }
        if(y>6.8){
          f(rail,p,y-4.31,front+.134,.845,.078,.084);
          f(rail,p,y-4.31,front+.127,.058,1.191,.057);
          for(const b of signs)f(rail,p+b*.438,y-4.31,front+.08,.137,1.27,.15);
          f(stone,p,y-3.699,front+.082,1.19,.146,.268);
          f(rail,p,y-4.921,front+.082,1.19,.156,.385);
        }
      }
      if(k%3!==0){
        f(plum,u,y-2.372,front+.366,4.86,.204,.82);
        f(bronze,u,y-1.64,front+.756,4.84,.068,.073);
        for(let j=-5;j<=5;j++)f(rail,u+.473*j,y-1.988,front+.762,.061,.686,.061);
        for(const b of signs)f(rail,u+2.385*b,y-1.653,front+.395,.073,.074,.748);
      }
      if(y>5.23){
        f(rail,u,.99,front+.025,1.364,2.128,.18);
        f(shutter,u,.937,front+.134,1.109,1.86,.055);
        f(clay,u,2.161,front+.19,1.83,.192,.68);
        f(0xffaf67,u,1.57,front+.202,.813,.439,.052,1.13);
      }
      if(k%4>1){
        f(rail,u,y+1.36,v, .294,.285,5.992);
        f(0xd0a07c,u,y+.605,front+.062,.472,.472,.16,.12,PI*.25);
        f(shutter,u,y+.605,front+.15,.297,.297,.059,0,PI*.25);
        for(const t of signs)f(clay,u+t*1.41,y+.615,v+2.889,3.35,.107,.18,0,-t*.407);
      }
    }
    // A few pools of lamplight along the lane outside the rail. Strings
    // are entirely over the promenade, never across a jump or camera path.
    for(let i=-3;i<=3;i++){
      const u=i*5.61,h=3.2+.42*cos(i*3.41+side);
      const v=-1.27;
      f(rail,u,h*.5,v,.093,h,.093);
      f(rail,u,.495,v,.21,.955,.21);
      f(bronze,u,h-.419,v,.29,.116,.29);
      f(0xffac57,u,h-.128,v,.256,.525,.256,2.06,0,'sphere');
      f(rail,u,h+.171,v,.53,.119,.524);
      f(rail,u,h+.294,v,.246,.195,.246);
      if(i===3)continue;
      const dy=3.2+.42*cos((i+1)*3.41+side)-h;
      const cord=(t:number)=>h+.14+dy*t-1.93*t*(1-t);
      for(let j=0;j<7;j++){
        const y1=cord(j/7),y2=cord((j+1)/7),p=u+5.61*(j+.5)/7;
        f(rail,p,(y1+y2)/2,v,Math.hypot(5.61/7,y2-y1)+.018,.029,.028,0,Math.atan2(y2-y1,5.61/7));
        f(j%3?0xffb657:0xff8151,p,(y1+y2)/2-.085,v,.084,.141,.084,2.12,0,'sphere');
      }
      const yy=4.42+1.31*cos(4.32*i+.641*side),ux=u+2.81;
      f(plum,ux,.644,v-.55,.254,1.335,.254,0,0,'cylinder');
      for(let k=0;k<4;k++){
        f([0x14334b,0x164355,0x205866,0x386676][k]!,ux+.064*sin(k+side),yy*(.38+.157*k),v-.609,
          1.93-.35*k,yy*(.432-.042*k),1.74-.26*k,0,0,'sphere');
      }
    }
  }
}

// Narrow, sloping limestone cheeks join the vertical planks of each
// flight. The wall edge remains inside the stair clearance.
function stairSides(add:StreetPart){
  for(const b of streetSites.stairs){
    const {x,z,h,w,d}=b;
    const across=w===.5;
    const next=streetSites.stairs.find(t=>t.h===h-.25&&Math.hypot(t.x-x,t.z-z)<.51);
    const prev=streetSites.stairs.find(t=>t.h===h+.25&&Math.hypot(t.x-x,t.z-z)<.51);
    const near=next??prev;
    if(!near)continue;
    const a=Math.atan2((near.z-z)*(next?-1:1),(near.x-x)*(next?1:-1));
    for(const s of signs){
      const xx=across?x:x+(w*.5+.019)*s,zz=across?z+(d*.5+.019)*s:z;
      if(h>=.75){
        add(0x66374a,xx,h-.247,zz,.555,.175,.061,a,0,'cube',-Math.atan(.5));
        add(0xc28765,xx,h-.247,zz,.557,.083,.077,a,0,'cube',-Math.atan(.5));
      }
      if(h>=1&&h%1===0){
        add(0xe9b37a,xx,h-.253,zz,.119,.119,.084,a,.13,'cube',PI*.25);
      }
    }
  }
}

// Painted trim sits inside the existing window reveals. Each room has
// either a cafe curtain or a small quatrefoil in the upper pane.
function windows(add:StreetPart){
  for(const [i,b] of streetSites.houses.entries()){
    for(let face=0;face<4;face++){
      const a=face*PI/2,c=cos(a),s=sin(a),n=face%2?b.d:b.w,m=face%2?b.w:b.d;
      const front=face===0||face===3&&b.x>0||face===1&&b.x<0;
      const levels=b.h>5?2:1;
      for(let level=0;level<levels;level++)for(const side of signs){
        const u=side*n*.247;
        const put=(color:number,p:number,y:number,v:number,w:number,h:number,d:number,r=0)=>
          add(color,b.x+c*(u+p)+s*(v+m*.5),y,b.z-s*(u+p)+c*(v+m*.5),
            w,h,d,a,.065,'cube',r);
        if(front&&side===-1&&level===0){
          put(plum,0,.451,.17,.764,.712,.027);
          put(i%2?0x9e4a49:0x226774,0,.452,.194,.671,.61,.027);
          put(0x915641,0,1.46,.211,.729,.043,.027);
          for(const q of signs)put(plum,.187*q,1.46,.214,.031,.395,.027);
          put(0xefad54,0,.51,.216,.136,.136,.025,PI/4);
          continue;
        }
        const y=(level+.5)*(b.h-.45)/levels+.03;
        const h=Math.min(1.49,b.h*.39);
        const shade=i%3===0?0x7e3d4a:0x2b565c;
        for(const q of signs){
          put(shade,q*.363,y+.06,.167,.143,h-.246,.021,q*.102);
          put(bronze,q*.343,y-.036,.18,.223,.049,.018);
          if(front){
            put(rail,q*.645,y-.25*h,.151,.243,.056,.035);
            put(rail,q*.645,y+.25*h,.151,.243,.056,.035);
          }
        }
        if(h>1.2)put(plum,0,y-.167,.167,.933,.039,.042);
      }
    }
  }
}

// Overlapping clay barrel caps. Their high points stay below the chevrons
// and the raised part of each lip is only a few millimetres high.
function tiles(add:StreetPart){
  const clay=[0xc56849,0xaf533f,0xb95643,0xcb6346,0xa84e40,0xb85543,0xbb5748];
  for(const [i,b] of streetSites.houses.entries()){
    const count=Math.round(b.w*2.5),rows=Math.round(b.d*1.55),span=(b.d+.24)/rows;
    for(let j=0;j<count;j++){
      const x=b.x+(j+.5)*b.w/count-b.w*.5;
      for(let k=0;k<rows;k++){
        const tone=clay[(j*5+k*3+j*k+i*3)%clay.length]!;
        const z=b.z+(k+.5-rows*.5)*span;
        add(tone,x,b.h-.058,z,.179,span+.002,.316,PI*.5,0,'cylinder',PI*.5);
        if(i<4||i===6){
          add(0xa64a39,x,b.h-.058,z+span*.5-.024,.194,.048,.321,PI*.5,0,'cylinder',PI*.5);
        }
      }
    }
  }
}

// Match the two landing areas to the shop signs below. The corners sit
// just above the clay caps, leaving the centre open for feet and shadows.
function crossings(add:StreetPart){
  const honey=0xffc25a, thread=0xffeac0;
  for(const [i,a] of [[1,0],[2,-PI*.5]] as const){
    const b=streetSites.houses[i]!, {x,z,h}=b;
    const c=cos(a),s=sin(a), lip=i===1?b.d/2:b.w/2;
    const accent=i===1?0x983746:0x243067;
    const patch=(col:number,u:number,v:number,y:number,w:number,d:number,angle=0,light=0)=>
      add(col,x+u*c+v*s,h+y,z-u*s+v*c,w,.011,d,a+angle,light);
    const centre=lip-.911;
    // Painted caps wrap over the eave so both faces are visible in a jump.
    add(accent,x+(lip+.124)*s,h-.103,z+(lip+.124)*c,2.446,.207,.032,a);
    add(honey,x+(lip+.141)*s,h-.042,z+(lip+.141)*c,2.29,.053,.029,a,.36);
    for(const k of signs){
      patch(accent,1.07*k,centre,.044,.249,1.56);
      patch(honey,1.07*k,centre,.057,.092,1.556,0,.34);
      for(const side of signs){
        const v=centre+side*.665;
        patch(accent,k*.628,v,.046,.616,.223);
        patch(thread,k*.631,v,.059,.633,.083,0,.21);
        patch(rail,k*1.07,v,.068,.306,.306,PI/4);
        patch(honey,k*1.07,v,.081,.221,.221,PI/4,.3);
        patch(accent,k*1.07,v,.094,.121,.121,PI/4);
        for(let j=0;j<3;j++)patch(thread,k*(.076+.091*j),v,.049,.058,.065,0,.19);
      }
      for(let j=-2;j<=2;j++)patch(thread,k*.895,centre+.174*j,.05,.072,.104,0,.16);
    }
  }
  for(const {x,z,h,w,d} of streetSites.bridges){
    // Flat bronze shoes join the cheeks of each bridge to the plank ends.
    // No handrail, posts or collision project into the crossing.
    for(const side of signs){
      const edge=z+side*(d*.5-.116);
      add(rail,x,h+.031,edge,w-.29,.018,.211);
      add(bronze,x,h+.044,edge,w-.324,.014,.128);
      add(honey,x,h+.055,edge,w-.396,.009,.042,0,.213);
      for(let j=0,count=Math.round(w*1.5);j<count;j++){
        const dx=(j+.5)*w/count-w/2;
        add(rail,x+dx,h+.059,edge,.124,.024,.124,PI/4);
        add(thread,x+dx,h+.074,edge,.074,.015,.074,0,.22,'cylinder');
      }
    }
    // Bell-shaped brass inlay at mid-span. Local north points to the left
    // when arriving at the larger bridge from the inn.
    add(rail,x,h+.031,z,.927,.015,.927,PI/4);
    add(honey,x,h+.043,z,.859,.013,.859,PI/4,.17);
    add(0x155660,x,h+.056,z,.78,.014,.78,PI/4);
    add(honey,x,h+.067,z,.438,.012,.438,0,.35,'cylinder');
    add(honey,x-.148,h+.068,z,.205,.011,.419,0,.36);
    add(thread,x-.236,h+.08,z,.081,.012,.558,0,.26);
    add(honey,x-.307,h+.069,z,.127,.018,.127,0,.31,'cylinder');
    add(thread,x+.239,h+.071,z,.104,.016,.104,PI/4,.27);
  }
}

// Low-relief shop seals shared by the cargo and the staircase signs.
function seal(add:StreetPart,x:number,y:number,z:number,a:number,scale:number,moon:boolean){
  const tone=moon?0x283675:0xa53945;
  const put=(color:number,u:number,v:number,q:number,w:number,h:number,r=0,shape:Mesh='cube',lit=0)=>
    add(color,x+scale*(cos(a)*u+sin(a)*q),y+scale*v,z+scale*(-sin(a)*u+cos(a)*q),
      w*scale,h*scale,.015*scale,a,lit,shape,r);
  put(rail,0,0,0,.66,.55);
  put(0xe6a34c,0,0,.014,.62,.51);
  put(tone,0,0,.027,.56,.45);
  if(moon){
    put(0xffce69,-.042,0,.042,.328,.328,0,'sphere',.3);
    put(tone,.018,.046,.053,.253,.249,0,'sphere');
    put(0xffefbf,.128,.092,.066,.095,.095,PI/4,'cube',.26);
  }else{
    put(0xf8ad52,0,0,.041,.456,.235,.18,'sphere',.26);
    for(const i of [-1,0,1])put(0xffecaf,i*.106,.046+.021*i,.054,.036,.103,-.52,'cube',.2);
  }
}

function cargo(add:StreetPart){
  for(const [i,b] of streetSites.crates.entries()){
    const {x,z,w,h,d}=b;
    for(const k of signs){
      // Two iron straps on each original crate remain above the timber.
      for(const t of [-.176,.176]){
        add(0x784539,x,h*(.5+t),z+k*(.5*d+.014),w-.019,.024,.015);
        add(0x784539,x+k*(.5*w+.014),h*(.5+t),z,.015,.024,d-.024);
      }
      for(const s of signs){
        const u=x+k*.335*w,v=z+s*(.5*d+.045);
        for(const edge of [.133,h-.133]){
          add(0xc68144,u,edge,v,.168,.141,.023);
          add(0xffca81,u,edge,v+s*.022,.059,.059,.021,0,.12,'sphere');
        }
      }
      for(const s of signs)
        add(0x5e3742,x+k*.5*(w+.03),h*.5,z+s*.384*d,.022,h-.038,.109);
    }
    seal(add,x,h*.505,z+.5*d+.017,0,1,i%2===0);
    const side=i===5||i===2||i===3?1:-1;
    seal(add,x+side*(.5*w+.016),h*.505,z,side*PI*.5,.885,i%2===0);
    for(let j=-1;j<=1;j++)
      add(0x945841,x,h+.003,z+d*j*.233,w-.049,.008,.023);
  }
}

// Two staircases flanking the tram tracks. The offset of the raised
// panelling is below the edge trim of the existing stair cheeks.
function stairSigns(add:StreetPart){
  for(const [index,s] of [[3,-1],[0,1]] as const){
    const b=streetSites.houses[index]!;
    const flight=streetSites.stairs.filter(t=>t.w>2&&t.z>b.z+b.d*.5&&Math.abs(t.x-b.x)<.3);
    const top=flight[0]!,x=top.x+s*top.w*.5, start=top.z-.25;
    const panel=(c:number,u:number,y:number,v:number,w:number,h:number,r=0)=>
      add(c,x+s*v,y,start+u,w,h,v===.018 ? .038 : .024,-PI/2,0,'cube',r);
    const tint=index===3?0x28506a:0x704057;
    for(let j=0;j<flight.length-3;j+=3){
      const a=flight[j+2]!,height=a.h-.574;
      if(height<.21)continue;
      const u=.75+j*.5;
      panel(0x543048,u,.188+height*.5,.018,1.47,height);
      panel(tint,u,.188+height*.5,.042,1.34,height-.094);
      for(const side of signs)
        panel(0xc48854,u+side*.589,.188+height*.5,.057,.042,height-.161);
      panel(0xeda658,u,.172+height,.058,1.28,.061);
      if(j===0)seal(add,x+s*.064,.188+height*.5,start+u,s*PI/2,1.476,index===3);
      else if(height>.59){
        panel(0xcc9055,u,.188+height*.5,.061,.326,.326,PI/4);
        panel(rail,u,.188+height*.5,.077,.213,.213,PI/4);
      }
    }
    for(let j=0;j<flight.length-1;j+=2){
      const t=flight[j]!;
      for(const k of signs)
        add(tint,t.x+k*(t.w/2-.16),t.h+.006,t.z,.126,.012,.476);
    }
  }
}

