// A belvedere overlooking an inlet. Coordinates are metres, Y up. The
// promenade, hill town, sea and mountain silhouettes occupy different depths.
import { Vector2,Vector3,BoxGeometry,SphereGeometry,CylinderGeometry,LatheGeometry,
  CatmullRomCurve3,TubeGeometry,TorusGeometry } from 'three';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { collector,bevel,geometry } from './garden.mjs';
import { atlas } from './garden-surfaces.mjs';
import { softLeaf,citrus } from './garden-flora.mjs';

const {sin,cos,PI,abs}=Math;
const v=(...a)=>new Vector3(...a), tau=PI*2, up=v(0,1,0), front=v(0,0,1);
const marble=0xffedce, chalk=0xfce6bd, bronze=0x423c37;
const stones=[0xe5c59d,0xeecba3,0xf0cd9d,0xf7dbb1,0xdfbb90,0xeed6b5];
const terra=[0xc96342,0xd67a53,0xc06446,0xb55733,0xe08553,0xcd714c];
const greens=[0x536d38,0x85a44d,0x4e7c51,0x4e7453,0x688c43,0x849952,0x659054];
const petals=[0xe2485c,0xbd3159,0xfb6277,0xc93252,0xf17484,0xd8264b];
const sage=[0x4f8780,0x497c73,0x5d958b,0x467977];
const leafRows=[[.14,.68],[.44,1],[.74,.76],[.9,.37]];

export function terrace() {
  const {parts,emit:write}=collector(true,true);
  // Keep decorative assemblies in their own local scale. The transform
  // is baked once at export so the runtime only needs the six art batches.
  let place=null;
  const emit=(g,color,kind)=>write(place ? place(g) : g,color,kind);
  let seed=5817;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const between=(a,b)=>a+rand()*(b-a);
  const pick=a=>a[Math.floor(rand()*a.length)];
  const box=(x,y,z,w,h,d,c,k='stone',r=0,angle=0)=>emit(bevel(w,h,d,r).rotateZ(angle).translate(x,y,z),c,k);
  const orb=(x,y,z,r,h,d,c,k='leaf',n=8,m=5)=>emit(new SphereGeometry(1,n,m).scale(r,h,d).translate(x,y,z),c,k);
  const tube=(points,r,c,k='iron',segments=7,sides=5)=>{
    const path=new CatmullRomCurve3(points);
    emit(new TubeGeometry(path,segments,r,sides),c,k);
    return path;
  };
  const lathe=(x,y,z,profile,c,k='clay',n=24)=>emit(new LatheGeometry(
    profile.map(row=>new Vector2(...row)),n).translate(x,y,z),c,k);
  const tint=(c,d,t)=>[16,8,0].reduce((s,j)=>s+(Math.round(((c>>j)&255)*(1-t)+((d>>j)&255)*t)<<j),0);

  // Haze is baked into the distant pigments. Softly tilted normals catch
  // sunlight on the upper slopes while the bottom falls into a cool wash.
  function panorama(z,top,bottom,cliff,mist,depth) {
    const p=[],ix=[],uv=[];
    for(let i=0;i<=240;i++){
      const x=i*.18-21.6, y=top(x);
      p.push(x,bottom,z+depth,x,y,z);
      uv.push(i/240,0,i/240,1);
      const j=i*2;
      if(i<240)ix.push(j,j+2,j+1,j+1,j+2,j+3);
    }
    const g=geometry(p,ix,uv);
    const normal=g.attributes.normal;
    for(let i=0;i<normal.count;i++)normal.setXYZ(i,.33,.635,.698);
    const a=parts.reduce((a,b)=>a.vertices.length<=b.vertices.length?a:b).vertices;
    const start=a.length;
    emit(g,cliff,'plain');
    for(let i=start;i<a.length;i+=22)
      for(let j=0;j<3;j++)a[i+8+j]=Math.round(.38*a[i+8+j]+.62*((mist>>(16-j*8))&255));
  }
  panorama(-20.6,x=>1.84+.69*sin(.54*x-.4)+.57*sin(.96*x+1.2)+.14*sin(2*x)+.14*sin(4.7*x)+rand()*.15,
    -2,0xbcd4e7,0xe8e5d7,.6);
  panorama(-19.6,x=>1.02+.81*sin(x*.6-1.84)+.39*sin(x*.87+2)+.27*sin(x*2.26)+.14*rand(),
    -2,0x91b9ce,0xcdd9dc,.9);
  panorama(-17.8,x=>-.22+.34*sin(x*.94-2.3)+.79*sin(x*.51-1.58)+.15*sin(x*2.8)+.1*rand(),
    -1.92,0x729bb0,0xb9d0d1,.8);
  // The far shore sits above the true world-space water plane to compress
  // the distance to the horizon without bringing a hard edge into focus.
  panorama(-16,x=>-.51,-1.66,0x6ca7b6,0x4099a9,11.8);
  for(let i=0;i<190;i++) {
    const x=between(-5.6,5.6), t=rand(), y=-.51-t*1.15, z=-15.96+11.8*t;
    box(x,y,z,between(.035,.57),.012,.015,pick([0x8ad2db,0x9cd3cc,0x77bdc3]),'plain');
  }

  // A folded clay roof, high ridge and alternating rows of half-round caps.
  function roof(x,y,z,w,d,h,age,rich=false) {
    const tile=()=>tint(pick(terra),0xccceca,age);
    const span=Math.hypot(d/2,h);
    for(const side of [-1,1]) {
      emit(new BoxGeometry(w,.064,span+.08).rotateX(side*Math.atan2(h,d/2)).translate(x,y+h/2,z+side*d/4),tile(),'roof');
    }
    for(const side of [-1,1]){
      const x0=x+side*(w/2-.081);
      const g=geometry([x0,y,z-d/2,x0,y,z+d/2,x0,y+h,z],side>0?[0,2,1]:[0,1,2],[0,0,1,0,.5,1]);
      emit(g,tint(0xf3c58f,0xc0c9ca,age),'stucco');
    }
    const pitch=Math.atan2(d/2,h),n=Math.ceil(w/(rich ? .15 : .21));
    for(let j=0;j<n;j++){
      const cx=x+(j+.5)*w/n-w/2;
      const cap=new CylinderGeometry(.064,.078,span+.14,6,1,false);
      emit(cap.rotateX(-pitch).translate(cx,y+h*.5+.036,z+d/4),tile(),'roof');
    }
    emit(new CylinderGeometry(.093,.093,w+.064,8).rotateZ(PI/2).translate(x,y+h+.057,z),tile(),'roof');
  }
  function shutters(x,y,z,w,h,age,rich=false){
    const color=tint(pick(sage),0xabbbbf,age);
    const sill=tint(chalk,0xd3d9da,age);
    const trim=tint(0x3c4441,0x9eb4bd,age);
    box(x,y,z,w+.095,h+.09,.077,sill);
    box(x,y,z+.05,w,h,.05,trim,'wood');
    box(x,y,z+.081,w*.83,h*.91,.019,tint(0x37606b,0x9eafb6,age),'glass');
    box(x,y,z+.105,.026,h,.027,trim,'wood');
    box(x,y+.11*h,z+.105,w,.027,.028,trim,'wood');
    box(x,y-h*.5-.05,z+.08,w+.26,.088,.26,sill,'chalk',rich ? .01 : 0);
    for(const side of [-1,1]){
      const a=x+side*w*.75;
      box(a,y,z+.085,w*.426,h,.069,color,'wood');
      for(let j=0;j<(rich?10:3);j++){
        const t=(j+.5)/(rich?10:3);
        box(a,y+h*(t-.5)*.94,z+.13,w*.35,rich ? h*.068 : .048,.035,tint(color,trim,rich ? .22 : .38),'wood');
      }
    }
  }
  function villa(x,eave,z,w,d,rows,cols,color,age,rich=false) {
    const bottom=eave-rows*1.37-.42;
    box(x,(bottom+eave)/2,z,w,eave-bottom,d,tint(color,0xdad6c9,age),'stucco');
    const f=z+d/2;
    box(x,eave-.085,f,w+.18,.131,.31,tint(0xe6b883,0xeee0cc,age),'chalk');
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      shutters(x+w*((i+.5)/cols-.5),eave-.774-1.37*j,f,.49,.811,age,rich);
    }
    roof(x,eave,z,w+.3,d+.32,.35,age,rich);
    const chimney=x+.264*w;
    box(chimney,eave+.415,z,.234,.83,.29,tint(color,0xd6cec4,age),'stucco');
    box(chimney,eave+.84,z,.32,.099,.37,tint(0xab6248,0xc5bbb4,age),'roof');
  }
  function cypress(x,y,z,h,age){
    const c=tint(pick([0x2e5644,0x43603c,0x426452,0x324f32]),0xabbfbe,age);
    box(x,y+h*.18,z,.063,h*.36,.082,0x785941,'wood');
    for(let j=0;j<5;j++) {
      const r=h*(.088-j*.01);
      orb(x+rand()*.07,y+h*(.268+j*.134),z,r,h*.196,r,c,'leaf');
    }
  }
  // Collapsing the skyline towards centre keeps the figure in clean air.
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const x=side*(3.2+i*2.53);
      villa(x,.04+rand()*.64+i*.32,-13.8+rand(),2.53,1.65,2,2,pick(stones),.45);
      cypress(x-.8,-1.85,-11.5,between(2,3),.48);
    }
  }
  villa(-4.78,1.51,-8.2,3.6,2.2,2,3,0xe8a673,.16,true);
  villa(-2.19,-.55,-7.6,2.36,2,1,2,0xffe4ad,.16);
  villa(3.73,1.19,-7.38,3.33,2.43,2,3,0xffce83,.13,true);
  villa(2.28,-.35,-5.27,2.18,1.89,2,2,0xe0906d,.14);
  for(const [x,z,h] of [[2.21,-7.6,3.4],[2.58,-7.7,2.89],[1.96,-7.5,2.46],[-1.91,-8.13,2.53],[-3.7,-6,3.39],[-4.19,-6.06,3.8]])cypress(x,-1.31,z,h,.22);

  function band(x,y,z,ri,ro,start,stop,d,c,k='stone',n=6){
    for(const [ra,rb,za,zb] of [[ri,ro,z,z],[ri,ri,z-d,z],[ro,ro,z,z-d],[ro,ri,z-d,z-d]]) {
      const p=[],ix=[],uv=[];
      for(let j=0;j<=n;j++){
        const t=start+(stop-start)*j/n;
        p.push(x+ra*cos(t),y+ra*sin(t),za,x+rb*cos(t),y+rb*sin(t),zb);
        uv.push(j/n,0,j/n,1);
        const a=j*2;
        if(j<n)ix.push(a,a+1,a+3,a,a+3,a+2);
      }
      emit(geometry(p,ix,uv),c,k);
    }
  }
  // Freestanding belfry. Its open chamber has a suspended brass bell,
  // corner pilasters, louvres and a slender tiled pyramidal roof.
  {
    const x=-2.37,z=-9.87;
    place=g=>g.translate(-x,0,-z).scale(.8,.8,.8).translate(x,-.384,z);
    box(x,-.15,z,1.21,3.61,1.15,0xffdcaa,'stucco');
    box(x,1.21,z+.583,.35,.661,.041,0x695842,'wood');
    for(let j=0;j<9;j++)box(x,.943+j*.067,z+.622,.35,.039,.055,0x937757,'wood');
    for(const y of [.672,1.648,1.751,2.856,2.93])box(x,y,z,1.412,.08,1.344,marble,'chalk',.012);
    for(const sign of [-1,1]){
      box(x+sign*.521,2.29,z,.241,1.13,1.12,0xffd58f,'stucco');
      box(x+sign*.498,2.394,z+.6,.253,.076,.144,chalk);
      box(x+sign*.529,2.048,z+.6,.144,.65,.11,marble,'chalk');
    }
    band(x,2.381,z+.606,.367,.511,0,PI,1.211,marble,'stone',16);
    box(x,2.661,z,.069,.685,.071,bronze,'iron');
    lathe(x,2.016,z,[[.214,0],[.197,.048],[.125,.172],[.116,.308],[.08,.353],[.01,.355]],0xc28e49,'brass');
    orb(x,2.008,z,.039,.067,.039,bronze,'iron');
    emit(new CylinderGeometry(.157,1.074,.734,4).rotateY(PI/4).translate(x,3.336,z),0xc66740,'roof');
    orb(x,3.794,z,.09,.12,.09,0xd1ae69,'brass');
    box(x,3.977,z,.026,.41,.024,0x9f724b,'brass');
    place=null;
  }
  // Worn limestone paving with mismatched widths and a brick running edge.
  box(0,-.11,1.4,15.4,.15,6.87,0x91755f);
  for(let row=0;row<14;row++){
    const z=row*.446-1.696;
    let x=-7.07-rand()*.6;
    while(x<7){
      const w=between(.595,.91);
      if(Math.abs(x+w/2)<6.19-z)box(x+w/2,-.0377-rand()*.003,z,w-.004,.075,.441,pick([0xe0c9a6,0xf1dfbe,0xcab79f,0xe9cdac,0xd4bea0,0xe3c9ae]),'paver',.008);
      x+=w;
    }
  }
  for(const side of [-1,1])for(let j=0;j<22;j++)
    box(side*(2.53+rand()*.005),.002,j*.203-1.82,.312,.012,.198,pick([0xad7656,0xaa674a,0xba8265]),'clay',.004);
  // Parapet coping and its lower shadow line.
  box(0,.23,-1.93,3.52,.51,.339,0xc0996e,'stucco');
  for(let i=-3;i<=3;i++){
    box(i*.50,.52,-1.927,.496,.095,.448,pick(stones),'stone',.013);
    box(i*.50,.441,-1.924,.496,.044,.378,0xc29f77,'chalk',.007);
  }
  for(let j=0;j<2;j++){
    for(let i=-5;i<=5;i++)box(i*.33+(j ? .08 : 0),.103+.195*j,-1.739,.319,.184,.051,
      pick([0xd5b68e,0xe2c49a,0xdbb589,0xcaab82]),'stone',.006);
  }

  // Tuscan loggia with deep stone returns, plinths and dressed voussoirs.
  const spring=2.061;
  for(let j=0;j<21;j++){
    const a=j*PI/21,b=(j+1)*PI/21;
    const key=j===10;
    band(0,spring,-1.623+rand()*.014+(key ? .052 : 0),key ? 1.64 : 1.69,key ? 2.34 : 2.195,a+.00145,b-.00145,.82,
      key ? marble : pick(stones),'stone',3);
  }
  band(0,spring,-1.595,1.715,1.777,0,PI,.083,marble,'chalk',58);
  band(0,spring,-1.703,2.195,2.272,0,PI,.671,0xb48767,'stone',58);
  for(const sign of [-1,1]){
    for(let j=0;j<8;j++)box(sign*1.963,(j+.5)*spring/8,-2.02,.563,spring/8-.005,.765+rand()*.028,pick(stones),'stone',.008);
    for(const [y,w,h,d] of [[.093,.76,.186,.94],[.216,.71,.079,.892],[.275,.636,.059,.855],
      [1.829,.596,.048,.801],[1.932,.659,.135,.838],[2.031,.779,.086,.983]]){
      box(1.963*sign,y,-2.02,w,h,d,marble,'chalk',.009);
    }
    // Small flats flanking the lookout, offset colours and shutter styles.
    const x=sign*4.565,z=-2.663;
    box(x,1.76,z,4.785,3.66,1.14,sign===-1?0xde8c65:0xf8c584,'stucco');
    box(x,.242,-2.071,4.78,.505,.132,0xca9166,'stucco');
    for(const y of [.088,.512,2.659,3.457,3.539])box(x,y,-2.001,4.82,.082,.212,y<2 ? 0xe2bd94 : chalk,'chalk',.009);
    roof(x,3.555,z,5.08,1.66,.44,0,true);
    for(const a of [3.44,5.7]){
      const cx=a*sign;
      shutters(cx,1.565,-2.08,1.043,1.462,.02,true);
      box(cx,.701,-1.809,1.187,.191,.49,0xc16a46,'clay',.023);
      box(cx,.794,-1.809,1.248,.068,.503,0xdf8963,'clay',.014);
      for(let j=-6;j<=6;j++)box(cx+j*.108,2.976,-2.075,.073,.311,.08,0xc38a57,'stucco');
      // Individual canvas panels with half-round scallops.
      for(let i=-4;i<=4;i++){
        const ax=cx+i*.233, c=i%2===0?0xffeed1:(sign===-1?0x478883:0xb34535);
        emit(new BoxGeometry(.233,.045,.993).rotateX(.367).translate(ax,2.41,-1.576),c,'canvas');
        box(ax,2.191,-1.121,.233,.109,.038,c,'canvas');
        emit(new CylinderGeometry(.116,.116,.04,14).rotateX(PI/2).translate(ax,2.139,-1.121),c,'canvas');
      }
      for(const dx of [-.986,.986])tube([v(cx+dx,1.918,-2.068),v(cx+dx,2.218,-1.119)],.016,bronze,'iron',1);
      box(cx,2.217,-1.153,2.16,.04,.033,bronze,'iron');
    }
  }

  // Old cast iron pendant on the inner edge of the arch.
  {
    const x=1.356,z=-1.395;
    place=g=>g.translate(0,-.18,0);
    box(1.947,2.338,-1.552,.135,.414,.128,bronze,'iron',.018);
    tube([v(1.976,2.421,-1.521),v(1.74,2.521,z),v(1.46,2.584,z),v(1.346,2.475,z),v(x,2.374,z)],.019,bronze,'iron',16);
    tube([v(1.946,2.21,-1.521),v(1.769,2.253,z),v(1.657,2.434,z),v(1.515,2.516,z),v(1.494,2.43,z)],.014,bronze,'iron',14);
    emit(new TorusGeometry(.062,.012,6,18).translate(x,2.326,z),bronze,'iron');
    lathe(x,1.847,z,[[.045,0],[.112,.083],[.108,.117],[.139,.321],[.166,.337],[.058,.437],[.01,.452]],bronze,'iron',8);
    lathe(x,1.847,z,[[.106,.092],[.116,.118],[.149,.312],[.147,.323]],0xffcf86,'glass',8);
    for(let j=0;j<8;j++){
      const a=tau*j/8;
      tube([v(x+.111*sin(a),1.951,z+.111*cos(a)),v(x+.149*sin(a),2.167,z+.149*cos(a))],.008,bronze,'iron',1);
    }
    orb(x,1.835,z,.039,.067,.039,0xab7334,'brass');
    place=null;
  }

  const radial=(a,y=0)=>v(cos(a),y,sin(a));
  function frond(p,direction,length,color,face=up,aspect=.31){
    emit(softLeaf(p,direction,face,length,length*aspect,between(.12,.26),between(-.28,.27),leafRows),color,'leaf');
  }
  function bloom(p,scale,color,normal,points=5){
    const u=up.clone().cross(normal).normalize(), b=normal.clone().cross(u).normalize();
    const phase=rand()*tau;
    for(let i=0;i<points;i++){
      const theta=phase+tau*i/points;
      const axis=u.clone().multiplyScalar(cos(theta)).addScaledVector(b,sin(theta)).addScaledVector(normal,between(.13,.49));
      emit(softLeaf(p,axis,normal,scale*between(.88,1.06),scale*.493,-.016,.122,
        [[.3,.53],[.59,.93],[.824,.96],[.953,.54]]),color,'petal');
    }
    const centre=p.clone().addScaledVector(normal,.21*scale);
    orb(...centre,scale*.203,scale*.203,scale*.203,0xffb23f,'petal',6,3);
  }
  function trail(nodes,steps,flowerRate,colors,size,spread){
    const vine=tube(nodes.map(a=>v(...a)),size*.011,0x5a4730,'bark',steps);
    for(let j=0;j<steps;j++){
      const t=(j+rand())/steps;
      const point=vine.getPointAt(t), along=vine.getTangentAt(t);
      const side=along.clone().cross(front).normalize();
      const scale=size*between(.76,1.21)*(1-.34*t);
      for(let i=0;i<7;i++){
        const axis=side.clone().multiplyScalar(i%2===0?-1:1)
          .addScaledVector(along,between(-1.4,1.5)).addScaledVector(front,between(-.24,1.51));
        const face=front.clone().addScaledVector(up,between(-.78,.76));
        frond(point,axis,between(.114,.212)*scale,pick(greens),face,.41);
      }
      if(rand()>flowerRate)continue;
      const spray=point.clone().addScaledVector(front,between(.08,.16)*scale)
        .addScaledVector(side,between(-spread,spread)*scale);
      tube([point,spray],.0036*size,0x5f6a42,'leaf',2,3);
      for(let i=0;i<4;i++){
        const a=i*2.4+t*7;
        const p=spray.clone().addScaledVector(side,cos(a)*.077*scale).addScaledVector(along,sin(a)*.075*scale);
        const n=front.clone().addScaledVector(side,between(-.63,.63)).addScaledVector(up,between(-.44,.65)).normalize();
        bloom(p,between(.044,.072)*scale,pick(colors),n,3);
      }
    }
  }
  // Bougainvillea follows the masonry and drops in uneven pendants.
  trail([[-2.13,.02,-1.44],[-1.84,1.05,-1.4],[-1.965,1.53,-1.312],[-1.81,2.19,-1.382],
    [-1.46,3.29,-1.484],[-.68,3.94,-1.525],[.34,4.116,-1.54]],48,.57,petals,1.22,.14);
  trail([[-1.81,2.162,-1.31],[-2.192,2.715,-1.37],[-2.784,2.807,-1.16],[-3.403,2.648,-1.202]],17,.64,petals,1,.13);
  trail([[-1.826,2.104,-1.26],[-1.623,2.413,-1.29],[-1.169,2.385,-1.284],[-.883,2.086,-1.261],[-.926,1.934,-1.309]],19,.71,petals,1.13,.107);
  trail([[-1.74,2.205,-1.257],[-1.509,2.191,-1.193],[-1.356,1.952,-1.163],[-1.385,1.536,-1.103]],14,.76,petals,1.08,.127);
  trail([[-1.81,1.99,-1.353],[-1.594,1.582,-1.281],[-1.605,1.166,-1.196]],12,.61,petals,1,.13);
  trail([[-1.73,2.213,-1.338],[-1.23,2.154,-1.193],[-1.081,1.772,-1.27],[-1.163,1.282,-1.357]],14,.68,petals,.79,.065);
  const apricot=[0xff835e,0xffbea4,0xe85c41,0xffdab0];
  trail([[2.269,0,-1.521],[2.369,1.118,-1.489],[2.185,2.19,-1.448],[2.02,2.934,-1.561],[1.367,3.716,-1.623]],39,.63,apricot,1.31,.158);
  trail([[2.215,1.938,-1.399],[1.896,1.878,-1.331],[1.684,1.667,-1.251],[1.596,1.322,-1.21]],13,.61,apricot,.974,.125);
  trail([[2.059,3.094,-1.56],[1.622,3.107,-1.421],[1.175,2.855,-1.452],[1.136,2.452,-1.331]],15,.49,apricot,.779,.065);
  for(const side of [-1,1])for(const x of [3.44,5.7]){
    trail([[side*x-.59,.824,-1.702],[side*x,.871,-1.704],[side*x+.56,.826,-1.757]],12,.72,side>0?petals:apricot,.9,.067);
  }
  function jar(x,y,z,r,h,c,lip){
    const profile=[[.47,0],[.595,.018],[.641,.074],[.618,.117],[.808,.234],[.958,.469],
      [.993,.62],[.971,.72],[.84,.843],[.814,.87],[.84,.954],[.746,.953],[.746,.75]];
    lathe(x,y,z,profile.map(([a,b])=>[r*a,h*b]),c,'clay',36);
    lathe(x,y,z,[[r*.81,h*.871],[r*.908,h*.882],[r*.931,h*.932],[r*.924,h*.978],
      [r*.879,h],[r*.74,h],[r*.71,h*.951],[r*.703,h*.875]],lip,'glaze',36);
    lathe(x,y,z,[[r*.968,h*.515],[r*1.011,h*.621],[r*.987,h*.701]],lip,'glaze',36);
    lathe(x,y,z,[[r*.999,h*.565],[r*1.014,h*.599]],marble,'glaze',36);
    emit(new CylinderGeometry(r*.77,r*.77,h*.06,24).translate(x,y+h*.905,z),0x46372b,'stone');
    for(const s of [-1,1]){
      tube([v(x+s*r*.806,y+h*.905,z),v(x+s*r*1.181,y+h*.863,z),
        v(x+s*r*1.206,y+h*.66,z),v(x+s*r*.957,y+h*.488,z)],r*.081,c,'clay',12,7);
    }
  }
  function geranium(x,y,z,r,h,c,lip,colors){
    jar(x,y,z,r,h,c,lip);
    const base=v(x,y+h*.945,z);
    for(let i=0;i<92;i++){
      const a=i*2.4;
      const p=base.clone().addScaledVector(radial(a),r*rand()*.61);
      frond(p,radial(a,between(-.56,2.8)),r*between(.74,1.69),pick(greens),up,.349);
    }
    for(let i=0;i<11;i++){
      const a=i*2.4,t=i/11;
      const p=base.clone().addScaledVector(radial(a),r*t*1.188).addScaledVector(up,(1.85-1.08*t)*r*between(.71,1.17));
      const q=base.clone().lerp(p,.675);
      tube([base,q,p],r*.018,0x65732e,'leaf',3,4);
      frond(q,radial(a,.13),r*.61,pick(greens),up,.406);
      for(let j=0;j<4;j++){
        const dir=v(cos(2.4*j),.424+sin(2.4*j),between(.5,1.35)).normalize();
        bloom(p.clone().addScaledVector(dir,.222*r),r*between(.129,.228),pick(colors),dir);
      }
    }
  }
  geranium(-1.392,.001,-.921,.348,.62,0xb95639,0xb45d40,[0xffdea7,0xfff0df,0xffcc62]);
  geranium(-1.061,.001,-.618,.203,.343,0xbb723e,0x358986,petals);
  geranium(1.416,.001,-.731,.309,.503,0xda7952,0xd68751,petals);
  geranium(1.162,.568,-1.931,.223,.324,0xc7623f,0x42766b,[0xffeaab,0xffefdc,0xffb63b]);
  geranium(1.836,.001,-.488,.224,.326,0xd87951,0x488784,apricot);

  // Pruned citrus by the end of the arcade. Keep the upper branches open
  // enough for a broken pool of daylight to reach the paving.
  function limb(points,r0,r1,n=8){
    const path=new CatmullRomCurve3(points);
    const g=new TubeGeometry(path,n,1,8);
    const {normal,position}=g.attributes;
    for(let i=0;i<=n;i++){
      const t=i/n,c=path.getPointAt(t);
      for(let j=0;j<=8;j++){
        const k=i*9+j,d=v().fromBufferAttribute(normal,k);
        const r=(r0+(r1-r0)*t)*(1+.074*cos(j*2+t*4)+.26*(1-t)**12);
        const p=c.clone().addScaledVector(d,r);
        position.setXYZ(k,...p);
      }
    }
    emit(g,0x976048,'bark');
    return path;
  }
  function lemonTree(x,z,sign) {
    box(x,.122,z,1.174,.244,1.194,0xd4b694,'stone',.019);
    box(x,.237,z,1.241,.089,1.253,0xf1dbb7,'chalk',.012);
    box(x,.267,z,1.031,.049,1.069,0x69533d,'stone',.01);
    for(let j=0;j<99;j++){
      const a=tau*rand();
      frond(v(x+.363*sin(a),.285,z+.37*cos(a)),radial(-a+PI*.5,between(.12,1.25)),
        between(.156,.31),pick(greens),up,.186);
    }
    const trunk=limb([v(x,.235,z),v(x+.106*sign,.89,z+.059),v(x-.072*sign,1.413,z-.029),
      v(x+.076*sign,2.113,z+.089),v(x+.22,3.017,z-.085)],.146,.036,16);
    for(let i=0;i<12;i++){
      const a=i*2.4;
      const branch=trunk.getPointAt(.267+.038*i);
      const end=v(x+cos(a)*between(.48,1.124),1.849+.099*i,z+.807*sin(a));
      const mid=branch.clone().lerp(end,.645).add(v(.037,-.247,.019));
      limb([branch,mid,end],.059,.017);
      for(let j=0;j<4;j++){
        const q=end.clone().addScaledVector(radial(j*2.4,between(.16,.74)),between(.29,.498));
        limb([end,q],.021,.011,2);
        const count=sign>0 ? 28 : 23;
        for(let k=0;k<count;k++){
          const az=k*2.4,tilt=between(-.8,1.25);
          const r=q.clone().addScaledVector(radial(az,tilt),between(.018,.189));
          emit(citrus(r,-az,tilt,between(-.89,.89),between(.184,.411)),pick(greens),'leaf');
        }
        if(rand()<.44){
          const p=q.clone().add(v(0,-.189,.034));
          tube([q,p],.005,0x685639,'leaf',2,3);
          orb(...p,.061,.079,.062,pick([0xffbe25,0xf6d13a,0xffa52c]),'petal',9,6);
        }
      }
    }
  }
  lemonTree(3.694,.087,1);
  lemonTree(-4.068,-.416,-1);
  // Petals collect against the plinths, sparsely across the court.
  for(let i=0;i<115;i++){
    const s=rand()<.65?-1:1, x=s*between(.352,2.4);
    const z=between(-1.561,rand()<.12?2.51:.586);
    const p=v(x,.003,z);
    emit(softLeaf(p,radial(tau*rand(),.041),up,between(.022,.049),.013,.083,.045,
      [[.21,.66],[.61,1],[.87,.65]]),pick(s>0?apricot:petals),'petal');
  }
  return {parts,naturalFibre:true};
}

export async function exportTerrace(folder) {
  const model=terrace();
  const json=JSON.stringify(model);
  assert.ok(json.length<40*1024**2);
  console.log('Terrace',json.length,'bytes',model.parts.map(p=>p.vertices.length/11));
  writeFileSync(join(folder,'rook.json'),json);
  writeFileSync(join(folder,'rook.png'),await atlas());
}
