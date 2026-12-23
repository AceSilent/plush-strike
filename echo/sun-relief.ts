import type {Block} from './arena.ts';
import {sunCourt} from './sun-court.ts';
import type {SunPart} from './sun-horizon.ts';

const {PI,cos,sin}=Math;
const lapis=0x164369, turquoise=0x13726e, madder=0xa1392a, plum=0x75496b;
const gold=0xe7a73b, straw=0xffdf8d, copper=0x9d572e, patina=0x31575c;
const shadow=0x513133, ochre=0xc2915d, pale=0xfde4b2;
const sides=[-1,1] as const;

function tint(b:Block){
  if(Math.abs(b.x)<1)return lapis;
  if(b.x>0)return madder;
  if(b.z< -7.5)return plum;
  return b.x<= -7?turquoise:lapis;
}

// Local coordinates on a vertical face. Inset panels anchor back into
// the tapered masonry, with only the gold leaf proud of the outer course.
function face(add:SunPart,b:Block,side:number){
  const a=side*PI/2,c=cos(a),s=sin(a);
  const width=side%2?b.d:b.w, edge=(side%2?b.w:b.d)*.5;
  const put=(color:number,u:number,y:number,v:number,w:number,h:number,d:number,r=0)=>
    add(color,b.x+c*u+s*(edge+v),y,b.z-s*u+c*(edge+v),w,h,d,a,0,'cube',r);
  const disc=(color:number,y:number,v:number,w:number,depth:number)=>
    add(color,b.x+s*(edge+v),y,b.z+c*(edge+v),w,depth,w,a+PI/2,0,'cylinder',PI/2);
  return {width,put,disc};
}

function terrace(add:SunPart,b:Block){
  const {x,z,h}=b,w=b.w*.5,d=b.d*.5,color=tint(b);
  // Shallow alternating limestone seams. Leave the original mosaic and
  // its surrounding field clear, even on the smaller aqueduct landing.
  for(const s of sides){
    if(w>2)for(const n of [-1,1])
      add(n<0?ochre:pale,x+s*1.278+n*.013,h+.001,z,.024,.006,2*d-.825);
    if(d>2)for(const n of [-1,1])
      add(n<0?ochre:pale,x,h+.002,z+s*1.278+n*.013,2*w-.825,.007,.024);
    add(ochre,x+s*(w-.37),h+.002,z,.047,.008,b.d-.7);
    add(ochre,x,h+.002,z+s*(d-.37),b.w-.8,.008,.047);
    for(const t of sides){
      const u=x+s*(w-.592),v=z+t*(d-.592);
      // Inlaid kites fold into each corner of the original enamel rule.
      add(copper,u,h+.001,v,.251,.009,.251,PI/4);
      add(color,u,h+.006,v,.181,.008,.181,PI/4);
      add(straw,u,h+.01,v,.075,.007,.075,PI/4);
      add(gold,x+s*(w-.25),h+.006,z+t*(d-.25),.217,.009,.217,PI/4);
      add(color,x+s*(w-.25),h+.011,z+t*(d-.25),.133,.008,.133,PI/4);
      if(d>=2){
        add(color,u-s*.36,h+.001,v,.298,.009,.062);
        add(color,u,h+.001,v-t*.36,.062,.009,.298);
      }
    }
  }
  if(d>=2)for(let j=0;j<8;j++){
    const a=j*PI/4;
    add(j%2?copper:color,x+1.143*sin(a),h+.001,z+1.143*cos(a),.117,.009,.117,a+PI/4);
  }

  const levels=Math.round((h-.4)/.66),rise=(h-.394)/levels;
  const y=h-.394-rise*.5;
  for(let k=0;k<4;k++){
    const {width,put,disc}=face(add,b,k);
    // The last corner stones project further than the centre courses.
    for(const s of sides){
      const u=s*(width*.5-.43);
      put(copper,u,y,-.046,.287,.287,.047,PI/4);
      put(gold,u,y,-.011,.223,.223,.038,PI/4);
      put(color,u,y,.014,.121,.121,.029,PI/4);
    }
    // Reserve the stair mouths, bridge joints and the twin entrance panels.
    const open=b.x===0 ? k%2===1 : b.x===-12.5 ? k===1||k===2 :
      b.x===-10 ? k===0 : b.z===-5.5 ? k===1||k===3 : k===2;
    if(!open)continue;
    // Three nested solar discs with a five-leaf papyrus fan. The wings
    // follow the cornice, tying the side panel to the terrace above it.
    const reach=Math.min(1.67,width*.5-.89);
    put(shadow,0,y,-.057,reach*2,.329,.227);
    put(color,0,y,.066,reach*2-.088,.249,.052);
    for(const s of sides){
      put(gold,s*(reach-.262),y,.105,.397,.053,.044);
      for(let j=0;j<3;j++){
        const u=s*(.444+j*.162);
        put(j===1?straw:gold,u,y-.024+j*.03,.117,.113,.34-j*.041,.062,s*.462);
      }
    }
    put(shadow,0,y-.12,.031,.679,.79,.161);
    put(color,0,y-.114,.117,.602,.719,.042);
    for(let i=-2;i<=2;i++)
      put(i%2?straw:gold,.124*i,y-.241+.056*Math.abs(i),.152+.005*Math.abs(i),.089,.364,.049,-i*.465);
    disc(copper,y+.041,.16,.572,.103);
    disc(gold,y+.041,.211,.463,.048);
    disc(color===madder?patina:madder,y+.041,.231,.309,.051);
    disc(straw,y+.041,.253,.171,.041);
  }
}

function pier(add:SunPart,b:Block){
  const {x,z,h}=b,color=tint(b);
  const number=z< -7?0:x< -6?1:x<0?2:3;
  for(let k=0;k<4;k++){
    const {width,put}=face(add,b,k),a=k*PI/2;
    // Only the corners get enamel on the landing. The original directional
    // chevrons in the circular centre are visible from both approaches.
    const u=width*.5-.128,v=(k%2?b.w:b.d)*.5-.128;
    const dx=(offset:number)=>x+sin(a)*v+cos(a)*(u-offset);
    const dz=(offset:number)=>z+cos(a)*v-sin(a)*(u-offset);
    add(color,dx(.254),h+.001,dz(.254),.376,.009,.079,a);
    add(color,dx(0)-sin(a)*.254,h+.001,dz(0)-cos(a)*.254,.079,.009,.376,a);
    add(copper,dx(0),h+.002,dz(0),.168,.008,.168,a+PI/4);
    add(straw,dx(0),h+.006,dz(0),.103,.008,.103,a+PI/4);
    // A bronze collar and two recessed joints break the broad stone face.
    put(copper,0,h-.447,.044,width-.122,.077,.067);
    for(const s of sides){
      const loc=s*(width*.5-.189);
      put(copper,loc,h-.338,.056,.166,.372,.062);
      put(gold,loc,h-.307,.093,.088,.257,.038);
      put(pale,loc,h-.287,.118,.059,.059,.033,PI/4);
    }
    if(!number)continue;
    // Read the crossing sequence on the side of each pier: one, two,
    // then three lozenges. Never raise an obstacle on the walking plane.
    const span=.284*number+.151;
    put(shadow,0,h-.593,.069,span,.468,.085);
    put(color,0,h-.604,.121,span-.074,.368,.043);
    for(let j=0;j<number;j++){
      const p=(j-(number-1)*.5)*.264;
      put(gold,p,h-.594,.152,.174,.174,.038,PI/4);
      put(straw,p,h-.594,.173,.081,.081,.026,PI/4);
    }
  }
}

function gallery(add:SunPart,b:Block){
  const {x,z,h,d}=b;
  for(const s of sides){
    const u=x+s*(b.w*.5-.186);
    add(copper,u,h+.001,z,.176,.009,d-.179);
    add(madder,u,h+.006,z,.117,.007,d-.221);
    for(let i=0;i<6;i++){
      const v=z+(i-2.5)*(d-.086)/6;
      add(gold,u,h+.01,v,.157,.007,.157,PI/4);
      add(patina,u,h+.014,v,.089,.007,.089,PI/4);
      add(copper,u+.229*s,h-.224,v,.071,.198,.181);
      add(straw,u+.269*s,h-.219,v,.044,.088,.088,PI/4);
    }
  }
}

// Derive the diagonal from consecutive 25 cm risers. Fit both strips
// below the lower corner of each tread, leaving its full width untouched.
function stairs(add:SunPart,steps:Block[]){
  for(const b of steps){
    if(b.h<.5||b.w===3.5)continue;
    const next=steps.find(t=>t.h===b.h-.25&&Math.hypot(t.x-b.x,t.z-b.z)<.501);
    if(!next)continue;
    const a=Math.atan2(b.z-next.z,next.x-b.x),width=b.w===.5?b.d:b.w;
    const slope=-Math.atan(.5);
    for(const s of sides){
      const y=b.h-.27;
      const x=b.x+sin(a)*width*.5*s,z=b.z+cos(a)*width*.5*s;
      add(copper,x,y,z,.55,.174,.084,a,0,'cube',slope);
      add(b.h%1===0?gold:pale,x,y,z,.552,.076,.121,a,0,'cube',slope);
      if(b.h%1===0)add(tint(b),x,y,z,.131,.131,.153,a,0,'cube',PI/4);
    }
  }
}

export function sunRelief(add:SunPart):void{
  const {blocks,holds}=sunCourt;
  for(const b of blocks){
    if(holds.some(p=>p.x===b.x&&p.z===b.z&&p.y===b.h))terrace(add,b);
    else if(b.bottom)gallery(add,b);
    else if(b.w>=1.5&&b.w<=2.5&&b.d>=2&&b.h>1.5&&b.h<4)pier(add,b);
  }
  stairs(add,blocks.filter(b=>b.w===.5||b.d===.5));
}
