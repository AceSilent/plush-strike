import {ShapeUtils,Vector2} from 'three';

// Offline surface pass for the two animated, licensed Quaternius model tracks.
// Artist coordinates below use 1000 units per scene unit. The muzzle faces -Z.
// The small parts are real geometry so edge glints follow both cameras.
const iron=[.82,.37,67,75,85],blue=[.74,.39,82,96,110],dark=[.65,.45,44,50,58],
  steel=[.85,.31,110,121,131],bright=[.88,.27,144,150,153],shadow=[.25,.63,19,23,27],
  rubber=[.03,.77,37,40,44],poly=[.18,.6,53,59,66],olive=[.26,.58,94,94,77],
  sand=[.39,.47,150,128,96],bronze=[.64,.4,125,99,69],brass=[.68,.3,208,148,68],
  walnut=[.04,.46,115,65,42],wood=[.05,.49,84,45,31],ivory=[.14,.5,205,197,175],
  lens=[.52,.12,22,78,103],bloom=[.37,.24,79,190,193],red=[.38,.29,219,68,39];
const tint=(m,k)=>[m[0],m[1],...m.slice(2).map(v=>Math.min(255,Math.round(v*k)))];
const rim=m=>[Math.min(.94,m[0]+.07),Math.max(.16,m[1]-.09),...tint(m,1.36).slice(2)];
const {cos,sin,PI,hypot}=Math;
const rect=(u,v,w,h,r=2,slope=0)=>{
  w/=2;h/=2;r=Math.min(r,w*.91,h*.91);
  return [[-w+r,-h],[w-r,-h],[w,-h+r],[w,h-r],[w-r,h],[-w+r,h],[-w,h-r],[-w,-h+r]]
    .map(([x,y])=>[x+u+y*slope,y+v]);
};
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const unit=a=>{const length=hypot(...a);return a.map(x=>x/(length||1));};
function inset(poly,d){
  return poly.map(([x,y],i)=>{
    const [a,b]=unit(sub(poly[i],poly[(i+poly.length-1)%poly.length]));
    const [c,e]=unit(sub(poly[(i+1)%poly.length],poly[i]));
    const k=d/Math.max(.45,1+a*c+b*e);
    return [x-k*(b+e),y+k*(a+c)];
  });
}
function artist(track){
  const {vertices,indices,pile}=track;
  function point([x,y,z],[a,b,c],m){
    const i=vertices.length/11;
    vertices.push(x*.001,y*.001,z*.001,a,b,c,...m);
    pile.push(0,0,0,0,0);
    return i;
  }
  function face(points,m){
    const [a,b,c]=sub(points[1],points[0]),[d,e,f]=sub(points[2],points[0]);
    const n=unit([b*f-c*e,c*d-a*f,a*e-b*d]);
    const start=vertices.length/11;
    for(const p of points)point(p,n,m);
    for(let i=2;i<points.length;i++)indices.push(start,start+i-1,start+i);
  }
  // Planar details, inset at both ends with a real light-catching bevel.
  function extrusion(poly,half,m,d,fn){
    const area=poly.reduce((s,[x,y],i)=>{const [a,b]=poly[(i+1)%poly.length];return s+x*b-y*a;},0);
    if(area<0)poly=[...poly].reverse();
    // Clamp by profile length; miniature painted strokes must not fold back.
    d=Math.min(d,half*.7);
    let ip=d?inset(poly,d):poly;
    for(let tries=0;tries<8 && d && ip.some(([x,y],i)=>{
      const j=(i+1)%ip.length,dx=poly[j][0]-poly[i][0],dy=poly[j][1]-poly[i][1];
      return (ip[j][0]-x)*dx+(ip[j][1]-y)*dy<.12*(dx*dx+dy*dy);
    });tries++)ip=inset(poly,d*=.6);
    const tris=ShapeUtils.triangulateShape(ip.map(([u,v])=>new Vector2(u,v)),[]);
    function cap(ring,sign){
      const start=vertices.length/11;
      const n=sub(fn(0,0,sign),fn(0,0,0));
      for(const p of ring)point(p,n,m);
      for(const [a,b,c] of tris)indices.push(start+a,start+(sign>0?b:c),start+(sign>0?c:b));
    }
    const layers=d?[[ip,-half],[poly,-half+d],[poly,half-d],[ip,half]]:[[poly,-half],[poly,half]];
    let prev;
    for(const [q,h] of layers){
      const ring=q.map(([a,b])=>fn(a,b,h));
      if(!prev)cap(ring,-1);
      else for(let i=0;i<ring.length;i++){
        const j=(i+1)%ring.length;
        face([prev[i],prev[j],ring[j],ring[i]],d&&Math.abs(h)===half||d&&h<0?rim(m):m);
      }
      prev=ring;
    }
    cap(prev,1);
  }
  const slab=(points,w,m,d=1,x=0)=>extrusion(points,w,m,Math.min(d,w*.75),(z,y,k)=>[x-k,y,z]);
  const pad=(z,y,sz,sy,w,m,d=1,c=2,slope=0)=>slab(rect(z,y,sz,sy,c,slope),w,m,d);
  const top=(x,y,z,sx,sy,sz,m,d=.6,c=1)=>extrusion(rect(z,x,sz,sx,c),sy/2,m,Math.min(d,sy*.35),(k,v,t)=>[v,y+t,k]);
  const body=(start,end,y,w,h,c,m,d=1)=>extrusion(rect(0,y,w*2,h*2,c),(end-start)/2,m,d,(u,v,t)=>[u,v,(start+end)/2+t]);
  // The revolved surfaces share vertices across the circular sweep but keep
  // independent normals at every profile break. Profiles may return inward.
  function lathe(profile,y,m,n=20,axis=2,x=0){
    const spin=(a,b,c)=>axis===2?[a,b,c]:axis===1?[a,c,-b]:[c,b,-a];
    for(let i=1;i<profile.length;i++){
      const [z,r]=profile[i-1],[end,R,paint=m]=profile[i];
      const [rad,nz]=unit([end-z,r-R]);
      const start=vertices.length/11;
      for(let j=0;j<n;j++){
        const a=2*PI*j/n,co=cos(a),si=sin(a),normal=spin(rad*co,rad*si,nz);
        for(const [v,w] of [[z,r],[end,R]]){
          const p=spin(co*w,si*w,v);
          point([p[0]+(axis===0?0:x),p[1]+(axis===1?0:y),p[2]+(axis===2?0:axis===0?x:y)],normal,paint);
        }
        const l=start+2*j,t=start+2*((j+1)%n);
        if(r)indices.push(l,t,l+1);
        if(R)indices.push(t,t+1,l+1);
      }
    }
  }
  const ring=(a,b,y,r,m,d=1,n=20)=>lathe([[a,r-d],[a+d,r,rim(m)],[b-d,r],[b,r-d,rim(m)]],y,m,n);
  function screw(z,y,w,r=3,m=steel){
    for(const s of [-1,1]){
      const lo=s<0?-w-1.8:w-.8,hi=s<0?-w+.8:w+1.8;
      lathe([[lo,r*.71],[lo+.5,r],[hi-.5,r],[hi,r*.71]],y,m,10,0,z);
      lathe(s>0?[[hi,r*.71],[hi,0]]:[[lo,0],[lo,r*.71]],y,m,10,0,z);
      const f=s*(w+1.84);
      lathe(s>0?[[f,r*.4],[f,0]]:[[f,0],[f,r*.4]],y,shadow,6,0,z);
    }
  }
  function vent(z,y,sz,sy,w,slope=0){
    pad(z,y,sz,sy,w,steel,.62,2,slope);
    pad(z,y,sz-2,sy-1.9,w+.18,shadow,0,1.4,slope);
  }
  function stamp(z,y,w,m=ivory){
    // A folded ribbon emblem and three engraved index strokes.
    slab([[z-4,y-2.5],[z-1,y+2.7],[z+2,y+2.7],[z-1,y-2.5]],w,m,0);
    slab([[z+1,y-2.5],[z+2,y-.3],[z+5,y-.3],[z+4,y-2.5]],w,m,0);
    for(let i=0;i<3;i++)pad(z+10+i*1.9,y-1,.7,3.2,w,m,0,.2);
  }
  return {slab,pad,top,body,lathe,ring,screw,vent,stamp};
}


// Eyepiece: recessed, coated glass and a raised focus ring, seen by the player.
function optic(a,z,y,r){
  const {lathe}=a;
  lathe([[-7,.94],[-6,1,steel],[0,1],[1,.95,steel],[1,.79,dark],
    [-3,.79,shadow],[-3,.715,blue],[-2,.68,lens],[-1,.49,tint(lens,.86)],
    [-.4,.23,tint(lens,.6)],[0,0,tint(lens,.43)]].map(([u,v,c])=>[z+u,r*v,c]),y,iron,32);
  const glint=(x,k,size,c)=>lathe([[z+.15,size*r],[z+.15,0]],y+k*r,c,14,2,x*r);
  glint(-.39,.32,.088,bloom);glint(-.23,.41,.03,ivory);glint(.31,-.32,.047,lens);
}
function rails(a,start,end,y,w,m=iron){
  a.top(0,y-3,(start+end)/2,2*w-4,7,end-start,dark,1,3);
  for(let z=start+5;z<end-1;z+=11)a.top(0,y+1.5,z,w*2,5,6,m,1,1.7);
}
function port(a,z,y,w,len){
  a.pad(z,y,len+7,21,w,iron,1,4);
  a.pad(z,y,len,15,w+.3,shadow,.35,4);
  a.pad(z-4,y,len-10,11,w+.5,steel,.6,3);
  a.pad(z-5,y+2,len-17,4,w+.7,blue,.3,1);
  a.pad(z+len/2-14,y,6,12,w+1,dark,.55,1);
}
function muzzle(a,z,y,r,len){
  a.lathe([[z,0],[z,.66*r,shadow],[z,r-1,blue],[z+1,r,steel],
    [z+len,r],[z+len+3,r*.72,steel],[z+len+3,0]],y,dark);
  for(let i=0;i<4;i++)a.ring(z+5+i*6,z+8+i*6,y,r+.7,i===3?steel:iron,.5);
  for(let i=0;i<3;i++)a.vent(z+7+i*7,y,4,9,r+1.3,-.15);
}
function grip(a,z,y,sz,sy,w,slope,m=rubber){
  a.pad(z,y,sz,sy,w,m,1.6,5,slope);
  a.pad(z,y,sz-6,sy-9,w+.9,tint(m,1.32),1,4,slope);
  for(let k=-sy/2+10;k<sy/2-6;k+=6)
    a.pad(z+k*slope,y+k,sz-10,2.6,w+1.6,m,.56,1,slope);
  for(const k of [-1,1])a.screw(z+k*sy*.35*slope,y+k*sy*.35,w+1.7,2.8,dark);
}

// Modelled end caps, visible on the near-camera side during shoulder motion.
function endCap(a,z,y,w,h){
  a.body(z-6,z+2,y,w,h,6,dark,1.15);
  a.body(z+1,z+3,y,w-2,h-3,5,poly,.65);
  for(let v=-h+11;v<h-8;v+=9)a.body(z+2,z+5,y+v,w-4,2.7,1.15,rubber,.64);
  for(const u of [-1,1])a.lathe([[z+1,4],[z+5,4],[z+6,3,blue],[z+6,1.6,dark],
    [z+6,0,shadow]],y+u*(h-18),dark,10);
}
function crown(a,z,y,r){
  a.lathe([[y-.2,r],[y+.8,r],[y+1,r-.35,steel],[y+1,r*.74],[y+1.2,r*.69,shadow],
    [y+1.2,0,iron]],z,dark,20,1);
  a.top(0,y+1.4,z+r*.52,r*.26,.8,r*.76,ivory,.15);
}

function range(a,b){
  endCap(a,260,-83,22,66);
  const {ring,body,screw,slab,pad,lathe,vent,stamp}=a;
  const h=38;
  // Enlarged front bell, neck, focus and diopter collars.
  lathe([[-290,0],[-290,23,lens],[-293,23,dark],[-293,31],[-291,33,steel],[-221,33],
    [-212,31,blue],[-183,17],[-53,17],[-35,25],[-28,26,steel],[27,26],[27,0]],h,iron,32);
  for(const [z,d,r,m] of [[-292,9,34,dark],[-263,19,34,rubber],[-232,5,34,bronze],
    [-191,5,22,steel],[-147,37,20,dark],[-59,9,19,bronze],[-31,19,27,rubber],
    [-8,6,27,bronze],[0,25,27,dark]])ring(z,z+d,h,r,m,1,32);
  for(let k=0;k<5;k++){
    ring(-261+k*3,-259+k*3,h,34.6,poly,.45,28);
    ring(-29+k*3,-27+k*3,h,27.6,poly,.45,28);
    ring(3+k*4,6+k*4,h,27.8,iron,.58,28);
  }
  optic(a,32,h,27);
  for(const z of [-165,-86]){
    pad(z,15,23,27,20,iron,1.4,4);
    ring(z-10,z+10,h,21,dark,1.25,28);
    pad(z,h,19,6,24,blue,.75);
    for(const x of [-17,17])a.top(x,h+2,z,9,4,12,dark);
    screw(z,14,20,4);
  }
  lathe([[45,14],[59,14],[60,17,steel],[64,17],[65,15,bronze],[67,15],
    [68,17,steel],[81,17],[83,15,steel],[83,12],[83,0,dark]],-128,dark,24,1);
  crown(a,-128,83,14);
  for(let j=0;j<7;j++)pad(-128+(j-3)*4,71,1,j%3===0?6:3,
    Math.sqrt(17**2-((j-3)*4)**2)+.55,ivory,0,.3);
  for(const s of [-1,1]){
    const prof=[[8,12],[20,12],[20,15],[22,16,steel],[30,16],[32,14,steel],[32,11],[31,10],[31,0,dark]];
    lathe(s<0?prof.map(([x,r,m])=>[-x,r,m]).reverse():prof,h,dark,24,0,-128);
  }
  screw(-128,h,31,6,blue);
  for(let i=0;i<7;i++)pad(-128+(i-3)*3.4,h+9,1.6,i===3?6:3,32.3,i===3?brass:ivory,0,.5);
  rails(a,-199,-46,12,15);
  muzzle(a,-804,-2.5,15,118);
  for(let i=0;i<5;i++)ring(-760+i*14,-754+i*14,-2.5,15.8,iron,.8);
  ring(-686,-662,-2.5,12,blue);
  ring(-671,-412,-2.5,9.5,iron);
  for(const z of [-642,-470,-450])ring(z,z+10,-2.5,11,blue,.85);
  ring(-428,-404,-2.5,14,dark);
  body(-428,-191,-20,23,18,7,olive,2);
  for(let k=0;k<7;k++)vent(-400+k*23,-16,16,8,24);
  pad(-335,-31,135,9,24,dark,.9);
  for(let i=0;i<10;i++)pad(-390+i*12,-31,6,8,25,poly,.7);
  // Low-profile folded outriggers, with the hinge and ribbed feet modelled
  // separately to preserve the side silhouette against dark environments.
  for(const x of [-14,14]){
    lathe([[-525,4],[-509,4],[-506,5.5],[-388,5.5],[-380,6]],-37,dark,14,2,x);
    lathe([[-531,0],[-531,6],[-529,8,blue],[-507,8],[-505,6,iron],
      [-505,0]],-37,rubber,14,2,x);
    lathe([[-472,5],[-470,6,blue],[-402,6],[-401,5]],-37,iron,14,2,x);
  }
  pad(-384,-35,38,23,23,iron,1.3,5);
  screw(-386,-36,23,6,steel);
  pad(-232,-19,83,34,25,olive,1.7,6);
  stamp(-243,-22,25.3);
  body(-201,-4,-10,22,21,6,blue);
  port(a,-113,-7,23,103);
  slab([[-201,-24],[-41,-24],[-14,-49],[-146,-50]],23,olive,1.5);
  for(const z of [-410,-274,-182,-56])screw(z,-23,24,4);
  a.body(-6,5,-12,18,18,6,dark);
  a.lathe([[3,13],[11,13],[13,11,steel],[13,9],[13,0,dark]],-10,iron);
  slab([[-21,-30],[31,-38],[74,-41],[71,-77],[28,-98],[10,-94]],20,olive,1.75);
  slab([[10,-35],[26,-38],[48,-42],[52,-73],[36,-82]],21,dark,1.1);
  screw(38,-49,21,5,blue);
  // Rounded side lever at the back of the receiver.
  lathe([[-56,0],[-55,6],[-50,10,blue],[-39,10],[-36,6,blue],
    [-36,4],[-19,4,steel]],-17,dark,16,0,-21);
  grip(a,18,-66,32,43,20,-.48);
  slab([[39,-38],[65,-28],[233,-18],[246,-133],[63,-86]],21,olive,2);
  slab([[58,-41],[78,-26],[233,-20],[232,-59],[83,-61]],23,dark,2);
  pad(158,-43,127,21,24,poly,1.6,5);
  for(const z of [108,201])screw(z,-43,24,4);
  slab([[115,-76],[222,-77],[222,-111]],22,dark,1.25);
  pad(250,-83,18,132,23,rubber,1.6,5);
  for(let i=0;i<9;i++)pad(252,-135+i*13,14,5,24,poly,.8);
  b.pad(-227,-51,65,34,14,iron,1.8,3);
  for(let i=0;i<3;i++)b.vent(-244+17*i,-51,9,21,15);
  b.pad(-227,-68,69,7,16,rubber,1);
}


function patrol(a,b){
  endCap(a,272,-38,23,72);
  const {slab,pad,body,ring,screw,vent,stamp,top}=a;
  muzzle(a,-633,8.5,15,57);
  ring(-574,-409,8.5,10,iron);
  ring(-555,-545,8.5,11,blue);
  ring(-468,-432,8.5,14,dark);
  for(const z of [-551,-543,-475])ring(z,z+3,8.5,11.3,steel,.55);
  body(-407,-211,8,31,30,13,dark,2);
  for(const z of [-403,-233]){
    ring(z,z+17,8.5,34,iron,1.7);
    screw(z+8,8,32,4);
  }
  for(let j=0;j<7;j++){
    const z=-372+j*20;
    vent(z,16,14,9,31.5);
    vent(z,0,14,7,31.5);
    pad(z-10,7,4,30,32.2,iron,.86);
    top(0,-22,z,29,4,12,poly,.8);
  }
  rails(a,-389,-236,38,13);
  body(-463,-451,62,9,19,3,iron,1.25);
  pad(-457,80,10,4,10,red,.6);
  screw(-447,21,10,3);
  body(-210,-192,7,24,23,8,iron,1);
  body(-197,27,2,23,30,8,iron,1.6);
  rails(a,-195,-76,37,14);
  pad(-27,42,92,16,18,dark,1.4,4);
  for(const z of [-59,4])screw(z,42,18,4);
  body(-35,13,57,19,6,2,iron);
  for(const x of [-13,13]){
    top(x,65,0,7,12,19,iron,1);
    top(x,71,5,5,2,6,ivory,.45);
  }
  body(9,24,50,16,7,3,blue);
  top(0,60,-49,24,6,29,dark,1.1);
  crown(a,-49,63,8);
  for(const x of [-10,10])top(x,55,24,6,4,2,ivory,.5);
  pad(-8,40,31,13,21,blue,1.2,4);
  for(const z of [-15,-9,-3,3])pad(z,40,2.4,10,21.8,dark,.4);
  port(a,-111,6,24,95);
  pad(-33,-6,37,23,24,blue,1,8);
  stamp(-40,-7,24.35);
  for(const z of [-179,-53,12])screw(z,17,23,3.9);
  slab([[-188,-22],[-99,-22],[-105,-78],[-190,-62]],22,blue,1.8);
  slab([[-192,-58],[-103,-74],[-104,-82],[-193,-65]],23,dark,1.3);
  pad(-147,-43,55,22,23,iron,1.3,4);
  stamp(-157,-43,23.25);
  pad(-46,-37,98,23,20,iron,1.4,4);
  screw(-88,-38,22,5,steel);
  screw(-13,-36,21,6,steel);
  pad(-4,-33,15,5,23,dark,1);
  pad(-8,-27,3.4,3.4,22,red,.4,1);
  grip(a,1,-103,44,85,21,-.58);
  body(28,120,10,22,20,9,dark);
  for(let i=0;i<4;i++)ring(41+i*5,44+i*5,9,23,iron,.6);
  slab([[74,29],[248,29],[252,-28],[98,-28],[71,6]],24,poly,2.2);
  slab([[139,-19],[247,-11],[250,-100]],21,poly,2);
  slab([[166,-28],[237,-24],[239,-79]],22,shadow,1);
  body(81,255,21,25,15,9,rubber,2);
  pad(165,13,122,14,25.2,dark,1,4);
  for(let i=0;i<6;i++)pad(126+i*14,13,8,10,26,iron,.7);
  for(const z of [103,231])screw(z,14,25,4,blue);
  pad(260,-38,19,145,24,rubber,2,4);
  for(let i=0;i<10;i++)pad(262,-94+i*13,12,7,24.9,poly,.9);
  // Each raised rib follows the curve of the moving second track.
  b.slab([[-179,-58],[-114,-70],[-118,-143],[-136,-205],[-204,-180],[-185,-115]],14,iron,1.6);
  for(let i=0;i<4;i++){
    const z=-166+13*i;
    b.slab([[z,-84],[z+8,-85],[z+4,-133],[z-10,-178],[z-19,-175],[z-5,-129]],15,blue,1.2);
    b.slab([[z+1,-87],[z+6,-88],[z+2,-132],[z-10,-173],[z-16,-172],[z-3,-129]],15.6,dark,.45);
  }
  b.slab([[-206,-174],[-135,-200],[-138,-211],[-209,-184]],17,rubber,1.3);
  b.slab([[-200,-168],[-135,-191],[-136,-195],[-202,-172]],15.5,bronze,.75);
}

function compact(a,b){
  endCap(a,314,-38,21,73);
  const {slab,pad,ring,body,top,vent,screw,stamp}=a;
  muzzle(a,-395,5,16,47);
  ring(-357,-326,5,18,blue);
  body(-336,47,23,29,30,8,dark,2.25);
  pad(-267,18,126,45,31,iron,1.55,7);
  for(let i=0;i<6;i++){
    vent(-314+18*i,25,11,17,32,.38);
    vent(-314+18*i,8,11,7,32,.38);
  }
  body(-326,-219,-16,22,10,5,rubber);
  for(let z=-316;z<-223;z+=11)pad(z,-15,7,18,23,poly,1);
  rails(a,-280,-1,60,16);
  body(-321,-302,65,11,13,3,dark);
  top(0,80,-311,8,4,14,red,.8);
  port(a,-128,23,31,87);
  pad(-18,21,85,34,30,poly,1.25,4);
  stamp(-42,24,30.25);
  for(let z=0;z<21;z+=6)pad(z,20,3,24,30.6,iron,.7,1,-.22);
  for(const z of [-316,-210,-188,-68,34])screw(z,43,29,3.8);
  slab([[-201,-5],[45,-5],[17,-30],[-174,-30]],25,poly,2);
  pad(-147,-46,81,54,23,poly,2.2,6);
  pad(-147,-72,85,9,24,dark,1.3,3);
  pad(-147,-43,56,28,24,dark,1,4);
  stamp(-153,-43,24.3);
  for(const z of [-190,-102,-47,21])screw(z,-15,25,4);
  pad(-27,-29,42,17,21,iron,1.5);
  screw(-35,-29,21,5,steel);
  pad(-20,-27,6,3,22,red,.5);
  grip(a,-1,-112,42,91,20,-.4);
  // Holographic hood, stepped eye cup and anodised fasteners.
  pad(-95,67,78,14,20,dark,1.55);
  for(const z of [-121,-68])screw(z,68,20,4,steel);
  a.lathe([[-129,0],[-129,15,lens],[-131,16],[-131,21],[-129,23,blue],
    [-71,23],[-69,22,steel],[-69,0]],91,dark,24);
  for(let j=0;j<3;j++)ring(-128+j*6,-124+j*6,91,24,iron,.7);
  pad(-92,91,27,22,25,blue,1.4,4);
  screw(-94,91,25,7,dark);
  optic(a,-63,91,23);
  a.lathe([[109,7],[119,7],[120,6,steel],[120,0]],-95,iron,16,1);
  crown(a,-95,120,6);
  body(-9,43,51,25,8,4,iron,1);
  for(const z of [6,24])crown(a,z,59,6);
  for(const x of [-15,15])top(x,60,15,4,4,32,dark,.7);
  pad(57,16,24,58,23,iron,2,6);
  for(const y of [-2,32])screw(57,y,23,5);
  body(64,306,26,18,10,5,poly);
  body(71,218,31,21,12,7,rubber,2);
  pad(145,27,127,9,21,iron,1);
  slab([[112,-1],[135,-3],[305,-90],[304,-113]],13,poly,1.8);
  slab([[121,-1],[143,-4],[293,-76],[300,-106]],15,poly,1.7);
  slab([[166,-24],[194,-37],[283,-85],[270,-86]],15.5,iron,.74);
  pad(192,-16,17,78,16,iron,1.8);
  for(const y of [13,-39])screw(192,y,16,3.9,dark);
  pad(131,7,111,9,14,dark,1.2);
  pad(80,10,34,30,22,dark,1.5,4);
  pad(301,-38,26,148,22,rubber,2.3,5);
  for(let j=0;j<9;j++)pad(301,-90+j*13,19,6,23,poly,.9);
  b.pad(-147,-150,51,180,15,iron,1.8,4);
  for(const z of [-162,-132])b.vent(z,-146,7,124,15.6);
  for(let j=0;j<6;j++){
    const y=-100-j*21;
    b.screw(-147,y,15,3.4,dark);
    b.pad(-139,y,4,1.3,15.4,ivory,.2,.4);
  }
  b.pad(-147,-237,59,15,18,rubber,1.6);
  b.pad(-147,-227,54,4,16,blue,.7);
}


function timber(a,b){
  endCap(a,231,-83,20,40);
  const {pad,body,ring,slab,lathe,top,screw}=a;
  lathe([[-628,0],[-628,11,shadow],[-629,11],[-629,15],[-627,17,steel],[-601,17],
    [-600,15.5,steel],[-215,15.5],[-210,17]],3,iron,24);
  for(let i=0;i<4;i++)ring(-623+i*5,-620+i*5,3,17.8,blue,.5,24);
  lathe([[-627,0],[-627,10],[-625,14,steel],[-608,14],[-607,13],
    [-591,13,blue],[-589,14],[-202,14]],-31,dark);
  for(const z of [-581,-514]){
    pad(z,-13,15,48,16,iron,1.5);
    for(const y of [3,-31])ring(z-8,z+8,y,18,dark);
    screw(z,-14,16,3.5);
  }
  top(0,19,-360,11,5,409,blue,1);
  for(const z of [-542,-509,-476,-443,-410,-377,-344,-311,-278,-245,-212])
    top(0,22,z,8,2,22,iron,.55);
  body(-555,-532,23,4,4,1,dark);
  top(0,28,-540,5,4,9,red);
  body(-209,-51,-18,23,36,9,iron,2);
  pad(-131,-21,147,50,24,blue,1.6,6);
  port(a,-157,-4,25,78);
  a.stamp(-156,-31,24.4);
  pad(-90,-21,35,6,25,dark,.8);
  for(const z of [-192,-103,-67])screw(z,-37,24,4,dark);
  for(const x of [-9,9])top(x,23,-53,8,16,15,dark,1.2);
  rails(a,-184,-68,21,14);
  pad(-48,-23,17,52,22,bronze,1.5,4);
  // Sculpted comb and a laminated walnut inset. Narrow curved streaks of
  // contrasting grain stay visible in the absence of a UV texture.
  slab([[-46,5],[-13,-16],[28,-28],[43,-68],[13,-80],[-46,-49]],20,wood,2.4);
  slab([[6,-29],[35,-14],[212,-33],[195,-125],[40,-59],[0,-68]],21,walnut,2.6);
  slab([[18,-34],[39,-21],[202,-40],[191,-111],[48,-53],[20,-60]],22,wood,1.2);
  for(let i=0;i<13;i++){
    const z=26+i*9, y=-30-i*3.6;
    const m=tint(walnut,.87+(i%3)*.16);
    slab([[z,y],[z+25,y-1.2],[192,y-14-i*1.65],[171,y-13-i*1.65],[z+16,y+.5]],22.3,m,0);
  }
  slab([[-33,-17],[-4,-32],[3,-60],[-31,-44]],21,walnut,1);
  screw(-14,-37,21,3.8,bronze);
  pad(216,-81,31,94,22,rubber,1.9,5,.112);
  pad(201,-79,5,94,22.7,bronze,.9,1,.157);
  for(let i=0;i<8;i++)pad(212+i*1.53,-116+i*10,12,5,23,poly,.9);
  body(-52,-29,-9,13,18,6,bronze);
  body(-42,-29,11,7,6,3,iron);
  top(0,18,-35,12,5,16,dark);
  for(const x of [-9,9])top(x,31,-51,6,2,6,ivory,.5);
  b.body(-449,-282,-35,23,22,9,walnut,2.8);
  b.pad(-366,-36,158,29,24,wood,2.1,7);
  for(let i=0;i<12;i++){
    const z=-437+i*13;
    b.pad(z,-35,8,35,25.1,tint(walnut,1+.09*(i%2)),1.7,3,-.09);
    b.top(0,-57,z,33,5,8,wood,1.15);
  }
  for(const z of [-449,-282]){
    b.pad(z,-34,9,40,24,dark,1.25);
    b.screw(z,-35,24,3.2,steel);
  }
}

function dune(a,b){
  endCap(a,411,15,24,67);
  const {body,slab,pad,vent,screw,top,stamp}=a;
  muzzle(a,-446,46,15,49);
  a.ring(-397,-372,46,16,blue);
  body(-379,399,48,23,30,10,sand,2);
  body(-375,59,83,14,7,3,dark,1);
  for(let j=0;j<20;j++)top(0,92,-351+j*21.29,26,10,9,iron,1.2);
  pad(-271,46,204,42,24,bronze,1.65,6);
  for(let i=0;i<9;i++){
    vent(-355+21*i,49,12,21,25,.27);
    pad(-355+21*i,33,10,3,25,sand,.68);
  }
  for(const z of [-369,-178,-143,14,180,241,375])screw(z,60,24,4,dark);
  body(-346,-303,12,24,13,5,poly);
  for(let j=0;j<8;j++)a.lathe([[-78+j*9,21],[-76+j*9,23,iron],
    [-72+j*9,23],[-70+j*9,21,iron]],-329,rubber,18,1);
  body(-171,393,4,22,22,7,poly);
  port(a,-67,46,24,114);
  pad(106,46,131,37,25,tint(sand,1.12),1.5,6);
  pad(107,46,109,19,26,bronze,1.4,5);
  stamp(82,46,26.2);
  for(let z=118;z<151;z+=6)pad(z,46,3,13,26.5,sand,.65,1,.25);
  slab([[169,36],[227,44],[395,44],[397,-22],[270,-22],[228,-9]],24,olive,1.9);
  slab([[233,16],[264,28],[380,28],[378,-10],[292,-10]],25,poly,1.6);
  for(let i=0;i<5;i++)vent(276+i*20,10,9,19,26,.41);
  body(222,391,67,26,17,7,rubber,2);
  pad(302,57,125,9,27,poly,1);
  pad(398,15,24,138,26,dark,1.8,4);
  for(let j=0;j<11;j++)pad(398,-43+j*11,16,6,27,poly,.72);
  pad(127,-13,92,42,23,tint(sand,.9),1.6,6);
  for(const z of [-139,-64,12,101,153,223,363])screw(z,2,24,3.8,iron);
  grip(a,-4,-88,45,104,18,-.28);
  pad(-10,-24,60,42,19,rubber,2,6);
  screw(-27,-25,21,5.5);
  pad(-17,-22,6,4,21,red,.6);
  // Open notched rear sight and blade front with contrasting inlays.
  for(const z of [-361,36]){
    pad(z,98,29,12,17,dark,1.1);
    screw(z,99,18,3.2);
    for(const x of [-11,11])top(x,111,z,6,19,16,iron,1.3);
  }
  top(0,110,-361,5,19,9,dark);
  top(0,119,-360,5,4,6,red);
  for(const x of [-9,9])top(x,117,45,4,4,3,ivory);
  top(0,78,145,24,5,152,bronze,1.1,4);
  for(const z of [83,204])crown(a,z,80.5,6);
  for(let j=0;j<8;j++)top(0,81,102+j*12,17,3,7,sand,.7);
  b.pad(161,-83,47,109,14,iron,2,4,-.241);
  for(const z of [147,161,175])b.vent(z,-82,8,77,15,-.241);
  b.pad(172,-132,53,12,17,rubber,1.5,3,-.241);
  b.pad(171,-124,48,3,15.3,bronze,.6,1,-.24);
}

function sidearm(a,b){
  const {pad,slab,body,screw,top}=a;
  a.lathe([[-259,0],[-259,10,shadow],[-260,10],[-260,14],[-258,16,bright],[-237,16]],24,steel);
  a.lathe([[-248,0],[-248,9,iron],[-247,12],[-196,12]],-9,dark);
  pad(-139,-29,175,16,24,dark,1.45,4);
  for(const z of [-196,-166,-137]){
    pad(z,-32,18,22,29,iron,1.4);
    screw(z,-32,29,4);
  }
  pad(-36,-28,77,15,24,poly,1,3);
  screw(-47,-29,24,4);
  // Separate dark frame and contrasting inset grip scales with fine stippling.
  slab([[-35,-38],[5,-30],[39,-144],[20,-157],[-9,-146]],27,wood,2.25);
  pad(1,-94,42,110,28,walnut,1.7,6,-.24);
  pad(0,-94,36,95,29,wood,1.3,6,-.24);
  for(let j=0;j<18;j++) {
    const y=-128+j*4;
    pad(-(y+94)*.24,y,29,2.5,29.75,tint(walnut,1.15),.6,1,-.36);
  }
  for(const y of [-132,-55])screw(-(y+94)*.24,y,29.5,4.3,bronze);
  slab([[4,-33],[23,-33],[31,-75],[44,-113],[37,-154],[25,-154]],23,rubber,1.5);
  for(let k=0;k<7;k++)pad(38+k*.9,-98-k*6,8,3.5,22.5,poly,.7);
  pad(16,-155,53,16,25,rubber,1.5,4,-.24);
  body(-121,-106,-49,12,15,4,poly);
  // The original trigger and guard remain independent of the slide.
  b.body(-244,43,10,26,33,9,iron,2.5);
  b.body(-249,-232,10,24,31,9,dark,1.5);
  b.body(-231,-186,10,26.45,31,9,blue,1.6);
  b.pad(-95,13,266,47,27,blue,1.45,7);
  for(let i=0;i<8;i++){
    const z=-219+i*6;
    b.pad(z,13,4,36,27.7,dark,.65,1,.23);
  }
  for(let i=0;i<9;i++)b.pad(-18+i*6,13,3.6,40,27.7,dark,.6,1,.23);
  port(b,-84,20,28,78);
  b.stamp(-152,10,27.3,ivory);
  b.pad(-91,-4,62,5,28,iron,.8);
  b.pad(-28,-8,32,8,29,dark,1.05);
  b.screw(-29,-8,29,3,red);
  b.pad(43,8,14,48,25,dark,1.4,6);
  b.body(-239,-125,40,13,4,2,dark);
  for(let j=0;j<11;j++)b.top(0,44,-213+j*7,16,3,3,blue,.55);
  b.body(-124,-34,43,16,3,2,iron,.82);
  b.top(0,51,-219,7,8,18,dark);
  b.top(0,55,-214,5,3,7,red);
  b.top(0,44,16,36,5,25,dark);
  for(const x of [-11,11]){
    b.top(x,50,19,11,13,16,dark,1.2);
    b.top(x,53,27,5,4,2,ivory,.5);
  }
  b.body(39,53,11,23,29,7,dark,1.25);
  b.body(53,55,7,19,23,5,iron,.65);
  for(let i=0;i<5;i++)b.body(55,57,-11+i*5,15,1.5,.6,dark,.3);
  b.lathe([[55,6],[58,6],[59,5,steel],[59,0]],18,dark,14);
  b.lathe([[59,2.4],[59.8,2.4],[59.8,0]],18,red,10);
  for(let i=0;i<5;i++)b.top(0,49,-117+i*18.25,39,8,10,iron,.9);
}


// Importer's fans work on convex faces. Recover each flat OBJ polygon using
// its unique first index, then ear-clip concave boundaries for the live mesh.
function triangulateSource(track){
  const {vertices:v,indices:f}=track;
  const out=[];
  for(let i=0;i<f.length;){
    const start=f[i],ids=[start,f[i+1]];
    while(i<f.length && f[i]===start){ids.push(f[i+2]);i+=3;}
    const n=v.slice(start*11+3,start*11+6);
    const axis=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs)));
    const a=(axis+1)%3,b=(axis+2)%3;
    const poly=ids.map(id=>new Vector2(v[id*11+a],v[id*11+b]));
    for(const [x,y,z] of ShapeUtils.triangulateShape(poly,[])){
      if(n[axis]>0)out.push(ids[x],ids[y],ids[z]);
      else out.push(ids[x],ids[z],ids[y]);
    }
  }
  track.indices=out;
}

// The source OBJ groups the three top inlays with the stationary handle.
// Reassign just those detached faces or the inlays float as the slide moves.
// Per-face OBJ vertices are unshared across material or island boundaries.
function moveInlays([base,slide]){
  const remap=[];
  for(let i=0;i<base.vertices.length/11;i++){
    if(base.vertices[11*i+1]<.039)continue;
    remap[i]=slide.vertices.length/11;
    slide.vertices.push(...base.vertices.slice(i*11,i*11+11));
    slide.pile.push(...base.pile.slice(i*5,i*5+5));
  }
  const retained=[];
  for(let j=0;j<base.indices.length;j+=3){
    const face=base.indices.slice(j,j+3);
    if(face.every(i=>remap[i]!=null))slide.indices.push(...face.map(i=>remap[i]));
    else retained.push(...face);
  }
  base.indices=retained;
}

export function detailGear(index,parts){
  const build=[patrol,compact,timber,range,dune,sidearm][index];
  if(!build)return parts;
  parts.forEach(triangulateSource);
  if(index===5)moveInlays(parts);
  // Bring exposed source islands into the new cool, matte palette.
  for(const {vertices:v} of parts){
    for(let j=0;j<v.length;j+=11){
      const r=v[j+8],material=r===73?poly:r===57?rubber:r===86?iron:
        r===69?dark:r===109?blue:r===117?wood:null;
      if(material)for(let k=0;k<5;k++)v[j+6+k]=material[k];
    }
  }
  build(artist(parts[0]),artist(parts[1]));
  return tidy(parts);
}
// Remove orphaned collinear and reassigned vertices before GLB packing.
function tidy(parts){
  for(const p of parts){
    const remap=new Int32Array(p.vertices.length/11).fill(-1);
    for(const i of p.indices)remap[i]=0;
    let count=0;
    for(let i=0;i<remap.length;i++){
      if(remap[i]<0)continue;
      remap[i]=count;
      for(let j=0;j<11;j++)p.vertices[count*11+j]=Math.round(p.vertices[i*11+j]*1e6)/1e6;
      for(let j=0;j<5;j++)p.pile[count*5+j]=p.pile[i*5+j];
      count++;
    }
    p.vertices.length=count*11;
    p.pile.length=count*5;
    p.indices=p.indices.map(i=>remap[i]);
  }
  return parts;
}

// Shared with the newer models in arsenal.mjs.
export {artist,tidy,tint,rim,rect,optic,rails,port,muzzle,grip,endCap,crown};
export const palette={iron,blue,dark,steel,bright,shadow,rubber,poly,olive,sand,bronze,brass,walnut,wood,ivory,lens,bloom,red};
