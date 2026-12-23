// All dimensions are metres in the local courtyard frame. Geometry is baked
// once at export time. No per-frame animation or simulation state is needed.
import {
  BufferGeometry, CatmullRomCurve3, CircleGeometry, Float32BufferAttribute,
  LatheGeometry, Quaternion, SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';

const V = (x,y,z)=>new Vector3(x,y,z);
const {sin,cos,PI}=Math;
const tau=PI*2;
const radial=(a,h=0)=>V(cos(a),h,sin(a));
const front=V(0,0,1), up=V(0,1,0);

// Bulging, creased leaves with the midrib raised above the margins.
// Separate backs keep the silhouette when a blade turns away from the lens.
const leafRows=[[.19,.82],[.46,1],[.78,.53]];
const bractRows=[[.32,.59],[.67,1],[.88,.79]];
const daisyRows=[[.22,.44],[.43,.88],[.69,1],[.89,.84],[.966,.47]];
const citrusRows=[[.105,.47],[.3,.86],[.54,1],[.77,.79],[.94,.31]];
const ovalRows=[[.073,.39],[.19,.71],[.38,.95],[.61,.99],[.81,.78],[.935,.46],[.98,.19]];
const roundedBract=[[.18,.35],[.42,.73],[.65,.99],[.81,.94],[.93,.69],[.985,.32]];

// Opposite windings share the shaded surface of a thin, translucent blade.
// Bias its normals into the surrounding crown, keeping the undersides soft
// in shade. The centre fold fades continuously into both root and tip.
export function softLeaf(root,axis,facing,length,width,lift,curl,rows=ovalRows) {
  const d=axis.clone().normalize(), s=d.clone().cross(facing).normalize();
  const n=s.clone().cross(d);
  const phase=sin(root.x*41+root.y*23+root.z*17);
  const p=[],uv=[],ix=[];
  function vertex(t,j,w) {
    const arch=sin(PI*t);
    const side=w*j*(1+.074*phase*j)+phase*.13*arch;
    const bow=lift*arch*(1-.42*t)+curl*.5*j*w*(t-.24);
    const h=bow*length-width*.155*Math.abs(j)*w;
    const a=root.clone().addScaledVector(d,t*length).addScaledVector(s,side*width).addScaledVector(n,h);
    p.push(a.x,a.y,a.z);
    uv.push(.5+j*w*.5,t);
  }
  vertex(0,0,0);
  for(const [t,w] of rows)for(let j=-1;j<=1;j++)vertex(t,j,w);
  vertex(1,0,0);
  ix.push(0,1,2,0,2,3);
  const last=3*rows.length+1;
  for(let a=1;a<last-3;a+=3)for(const j of [a,a+1])ix.push(j,j+1,j+3,j+1,j+4,j+3);
  ix.push(last-3,last-2,last,last-2,last-1,last);
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(p,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(ix);
  g.computeVertexNormals();
  const normal=g.attributes.normal;
  const crown=d.clone().multiplyScalar(.34).addScaledVector(up,.32).addScaledVector(front,.91).normalize();
  const sign=n.dot(crown)<0?-1:1;
  for(let i=0;i<normal.count;i++) {
    const a=V().fromBufferAttribute(normal,i).multiplyScalar(sign).lerp(crown,.46).normalize();
    a.z=Math.abs(a.z)*.82+.18;
    a.normalize();
    normal.setXYZ(i,a.x,a.y,a.z);
  }
  g.setIndex([...ix,...ix.reverse()]);
  return g;
}

export function citrus(root,angle,pitch,roll,length) {
  const a=V(cos(angle),0,-sin(angle));
  const axis=a.clone().multiplyScalar(cos(pitch)).addScaledVector(up,sin(pitch));
  const face=up.clone().multiplyScalar(cos(pitch)).addScaledVector(a,-sin(pitch)).applyAxisAngle(axis,roll);
  return softLeaf(root,axis,face,length,length*(.183+.023*sin(4*roll)),.103,.1*roll,citrusRows);
}

function blade(root, axis, facing, length, width, lift, curl, rows=leafRows) {
  const d=axis.clone().normalize();
  const side=d.clone().cross(facing).normalize();
  const n=side.clone().cross(d);
  const p=[],uv=[],ix=[];
  const point=(t,s,w)=>{
    const h=4*lift*t*(1-t)+curl*s*t-.08*Math.abs(s)*w;
    const v=root.clone().addScaledVector(d,t*length).addScaledVector(side,s*w*width).addScaledVector(n,h*length);
    p.push(v.x,v.y,v.z);
    uv.push(.5+.5*s,t);
  };
  point(0,0,0);
  for(const [t,w] of rows) {
    for(let s=-1;s<=1;s++) point(t,s,w);
  }
  point(1,0,0);
  ix.push(0,1,2,0,2,3);
  const last=rows.length*3+1;
  for(let j=1;j<last-3;j++)if(j%3!==0)ix.push(j,j+1,j+3,j+1,j+4,j+3);
  ix.push(last-3,last-2,last,last-2,last-1,last);
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute([...p,...p],3));
  g.setAttribute('uv',new Float32BufferAttribute([...uv,...uv],2));
  g.setIndex([...ix,...ix.reverse().map(i=>i+last+1)]);
  g.computeVertexNormals();
  return g;
}

export function flora({emit,seed,loft=false}) {
  let state=seed>>>0;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const range=(a,b)=>a+(b-a)*random();
  const pick=list=>list[Math.floor(random()*list.length)];
  const leaves=[0x467744,0x57853a,0x679445,0x477942,0x7e9c38,0x448245,0x39643a];
  const soft=[0x638f63,0x4c7463,0x81a45b,0x69966c,0x3d7953,0x93ab50];
  const pink=[0xb92658,0xe83965,0xff5378,0xff7186,0xe1375c,0xe63274,0xef5087];
  const coral=[0xef5c57,0xff9575,0xff715c,0xfb5e66,0xff6e83];
  const ivory=0xffe7ad;
  const teal=0x187578;
  const foliage=loft ? (root,axis,face,l,w,h,c,rows)=>{
    if(rows===daisyRows)return softLeaf(root,axis,face,l*.91,w*.93,h,c,daisyRows);
    if(rows===bractRows)return softLeaf(root,axis,face,l*.93,w*.86,h,c,roundedBract);
    return softLeaf(root,axis,face,l*.96,w*.88,h*.72,c);
  } : blade;
  const tube=(points,r,color,segments=7,material='wood')=>{
    const line=new CatmullRomCurve3(points);
    emit(new TubeGeometry(line,segments,r,5),color,material);
    return line;
  };
  function bud(center,n,r,color) {
    const hub=new SphereGeometry(r,r>.012?10:6,r>.012?6:3).scale(1,.56,1);
    // SphereGeometry offsets the pole UVs by half a segment. The flower
    // chart shares a texture atlas, so keep both poles inside its bounds.
    const {uv}=hub.attributes;
    for(let i=0;i<uv.count;i++)uv.setX(i,Math.min(1,Math.max(0,uv.getX(i))));
    hub.applyQuaternion(new Quaternion().setFromUnitVectors(up,n));
    emit(hub.translate(...center),color,'petal');
  }

  // A spray of papery bracts sits in front of the deeper, darker foliage.
  function bougainvillea(points,steps,flowerEvery,palette) {
    const path=tube(points,.009,0x6d5230,steps);
    for(let i=0;i<steps;i++) {
      const t=(i+random())/steps;
      const start=path.getPointAt(t);
      const along=path.getTangentAt(t);
      const norm=along.clone().cross(front).normalize();
      const extent=range(.75,1.24)*(1.18-.34*t);
      for(let j=-3;j<=3;j++){
        const lateral=(j<0?-1:1)*range(.45,1.04);
        const dir=along.clone().multiplyScalar(range(-.67,.92))
          .addScaledVector(norm,lateral).addScaledVector(front,range(-.32,.87));
        const shade=j===0 ? pick([0x234932,0x345430,0x315338]) : pick(leaves);
        const face=front.clone().addScaledVector(up,range(-.7,.62));
        emit(foliage(start,dir,face,range(.12,.21)*extent,range(.046,.082)*extent,.16,range(-.2,.2)),shade,'leaf');
      }
      if(i%flowerEvery===0)continue;
      const center=start.clone().addScaledVector(front,range(.09,.16))
        .addScaledVector(norm,range(-.12,.12));
      tube([start,center],.0034,0x65682e,2,'leaf');
      const yaw=range(0,tau);
      for(let k=0;k<3;k++){
        const a=yaw+k*2.37;
        const root=center.clone().add(V(cos(a)*.064,sin(a)*.07,range(-.03,.04)));
        tube([center,root],.0029,0x867538,2,'leaf');
        const size=range(.047,.087)*extent;
        const phase=range(0,tau);
        for(let l=0;l<3;l++){
          const theta=phase+l*tau/3;
          const dir=V(cos(theta),sin(theta),range(.13,1));
          emit(foliage(root,dir,front,size,size*.58,-.08,range(-.2,.2),bractRows),pick(palette),'petal');
        }
        if(!k) bud(root.clone().addScaledVector(front,.024),front,.012,ivory);
      }
    }
  }
  const vine=(points,steps,every=4,palette=pink)=>bougainvillea(points.map(p=>V(...p)),steps,every,palette);
  // The woody stems rise from the soil. Shorter stems tuck below the arch.
  tube([V(-2.38,0,-2.68),V(-2.33,1,-2.58),V(-2.42,1.67,-2.52),V(-2.29,2.28,-2.51),V(-1.95,2.68,-2.57),V(-1.49,2.81,-2.53)],.035,0x775032,19);
  tube([V(2.45,0,-2.59),V(2.22,.76,-2.47),V(2.32,1.54,-2.55),V(2.17,2.16,-2.6),V(1.84,2.71,-2.6)],.026,0x694836,14);
  vine([[-2.38,.245,-2.65],[-2.33,.68,-2.57],[-2.38,1.32,-2.49],[-2.25,2.22,-2.5]],25,2);
  vine([[-2.38,1.5,-2.52],[-2.28,2.29,-2.53],[-1.99,2.72,-2.55],[-1.59,2.85,-2.53],[-1.12,2.73,-2.53],[-1.03,2.54,-2.52]],31);
  vine([[-2.29,2,-2.52],[-2.41,2.45,-2.48],[-2.66,2.7,-2.61],[-3.1,2.66,-2.62]],12,3);
  vine([[-2.35,2.14,-2.49],[-2.05,2.21,-2.4],[-2,1.84,-2.39],[-1.87,1.45,-2.43]],11);
  vine([[-2.22,2.47,-2.53],[-1.95,2.53,-2.34],[-1.79,2.32,-2.32],[-1.71,1.69,-2.34]],14);
  vine([[-1.91,2.66,-2.51],[-1.53,2.58,-2.36],[-1.36,2.23,-2.38],[-1.4,2.06,-2.36]],11,3);
  vine([[-1.56,2.83,-2.51],[-1.23,2.58,-2.33],[-1.07,2.31,-2.31],[-1.07,1.92,-2.31]],12);
  vine([[2.42,.245,-2.6],[2.19,.85,-2.49],[2.35,1.39,-2.55],[2.21,2.12,-2.57]],21,2,coral);
  vine([[2.27,1.86,-2.55],[2.12,2.43,-2.54],[1.85,2.71,-2.57],[1.57,2.8,-2.53]],14,3,coral);
  vine([[2.19,2.27,-2.52],[1.99,2.33,-2.39],[1.88,2.1,-2.41],[1.8,1.68,-2.43]],10,3,coral);

  // Thrown earthenware. Rings are separate curved strips on the shoulder,
  // with tapered lozenges in relief below the lip.
  function pot(x,z,h,r,glaze,large) {
    const seg=large?40:28;
    const turn=(profile,col,from=0,span=tau,count=seg)=>{
      const g=new LatheGeometry(profile.map(([u,v])=>new Vector2(u*r,v*h)),count,from,span);
      emit(g.translate(x,0,z),col,'clay');
    };
    turn([[.52,0],[.64,0],[.7,.033],[.69,.072],[.63,.089],[.73,.15],[.87,.27],[.936,.45],[.955,.58],[.94,.74],[.9,.83],[.86,.88],[.86,.97],[.79,.97],[.79,.82]],glaze);
    turn([[.86,.86],[.98,.87],[1,.9],[1,.967],[.98,.994],[.93,1],[.81,1],[.781,.974],[.781,.88]],large?0xe88952:0xeaa265);
    turn([[.988,.915],[1.008,.92],[1.008,.94],[.988,.95]],ivory);
    turn([[.946,.536],[.965,.552],[.947,.74],[.934,.759],[.91,.769]],large?teal:ivory);
    for(const y of [.53,.76])turn([[.937-(y-.53)*.1,y-.026],[.973-(y-.53)*.1,y],[.94-(y-.53)*.1,y+.023]],large?ivory:teal);
    if(large) {
      for(let j=0;j<20;j++){
        const a=j*tau/20;
        const p=[];
        for(const [u,v] of [[a-.119,.65],[a,.568],[a+.119,.65],[a,.733],[a,.65]]){
          const d=r*(.963+(v-.65)*-.096+(a===u?.012:0));
          p.push(x+d*sin(u),h*v,z+d*cos(u));
        }
        const g=new BufferGeometry();
        g.setAttribute('position',new Float32BufferAttribute(p,3));
        g.setAttribute('uv',new Float32BufferAttribute([0,.5,.5,0,1,.5,.5,1,.5,.5],2));
        g.setIndex([0,1,4,1,2,4,2,3,4,3,0,4]);
        g.computeVertexNormals();
        emit(g,j%2===0?0x72cec1:ivory,'clay');
      }
      for(const sign of [-1,1]){
        const handle=[[.86,.85],[1.16,.88],[1.225,.7],[.91,.44]].map(([u,v])=>V(x+sign*u*r,v*h,z+.03));
        tube(handle,r*.094,glaze,12,'clay');
      }
    }
    const dirt=new CircleGeometry(r*.791,seg).rotateX(-PI/2);
    emit(dirt.translate(x,.933*h,z),0x41271a,'stone');
  }

  function daisy(root,r,c) {
    const face=V(range(-.7,.7),range(.14,1.35),1).normalize();
    const u=up.clone().cross(face).normalize();
    const v=face.clone().cross(u);
    const phase=range(0,tau);
    for(let i=0;i<8;i++){
      const a=phase+i*tau/8;
      const dir=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a)).addScaledVector(face,range(-.23,.22));
      emit(foliage(root,dir,face,r*range(.9,1.12),r*.31,-.04,.036,daisyRows),c,'petal');
    }
    bud(root.clone().addScaledVector(face,r*.06),face,r*.34,0xff9824);
  }
  function cascade(x,z,h,r) {
    for(const a of [.12,.54,1.18,2.12,2.56,3.01]){
      const edge=radial(a);
      const end=V(x,h*range(.24,.68),z).addScaledVector(edge,r*1.145);
      const path=tube([
        V(x,h*.95,z).addScaledVector(edge,r*.72),
        V(x,h*1.1,z).addScaledVector(edge,r*1.04),
        V(x,h*.85,z).addScaledVector(edge,r*1.18),
        end,
      ],.0041,0x426e39,9,'leaf');
      for(let j=0;j<12;j++){
        const t=j/12;
        const axis=radial(a+(j%2===0?-1:1)*1.17,range(-1.2,.15));
        const length=range(.072,.11)*(1.25-.58*t);
        emit(foliage(path.getPointAt(t),axis,edge,length,length*.51,.18,.09),pick(soft),'leaf');
      }
    }
  }
  function planter(x,z,h,r,glaze,large,right) {
    pot(x,z,h,r,glaze,large);
    const base=V(x,h*.941,z);
    const size=large?1:.57;
    const palette=right?soft:leaves;
    if(large)cascade(x,z,h,r);
    for(let i=0;i<(large?99:52);i++){
      const a=i*2.4, reach=range(.26,.44)*size;
      const root=base.clone().addScaledVector(radial(a),range(.15,.72)*r);
      const dir=radial(a,range(-.4,2.2));
      emit(foliage(root,dir,up,reach,reach*range(.12,.27),.23,range(-.13,.13)),pick(palette),'leaf');
    }
    const count=large?18:7;
    for(let j=0;j<count;j++){
      const angle=j*2.4;
      const factor=(j+.5)/count;
      const start=base.clone().addScaledVector(radial(angle),r*factor*.47);
      const rise=(.72-.46*factor)*range(.78,1.13)*size;
      const head=base.clone().addScaledVector(radial(angle),factor*.45*size).addScaledVector(up,rise);
      const mid=start.clone().lerp(head,.54).addScaledVector(radial(angle),-.066*size);
      const stem=tube([start,mid,head],.0046*size,0x74943d,5,'leaf');
      for(const side of [-1,1]){
        const from=stem.getPointAt(.55+side*.125);
        emit(foliage(from,radial(angle+side*.95,.66),up,.165*size,.042*size,.19,.14),pick(palette),'leaf');
      }
      const dye=large ? pick(right?[0xffcd3d,0xfff9db,0xffe24e]:[0xfff8ed,0xfff0c7,0xffbe30]) : pick(coral);
      daisy(head,range(.053,.086)*size,dye);
    }
  }
  planter(-1.45,-.38,.56,.315,0xbb5935,true,false);
  planter(-1.146,.036,.265,.159,0xe28a4d,false,false);
  planter(1.72,-.95,.63,.361,0xce6739,true,true);
  planter(1.29,-.535,.305,.182,0xc65835,false,true);

  // Low clumps of sword-shaped leaves break the straight wall/ground seam.
  for(const x of [-2.76,-2.37,-2.12,-1.76,1.94,2.18,2.52,2.89]){
    const center=V(x,.008,range(-2.58,-2.36));
    for(let j=0;j<47;j++){
      const a=j*2.4;
      const spread=range(.08,.24);
      const at=center.clone().addScaledVector(radial(a),spread*.46);
      const axis=radial(a,range(.18,2.67));
      axis.z=Math.max(-.055,axis.z);
      const length=range(.235,.59);
      emit(foliage(at,axis,up,length,range(.021,.071),.27,range(-.24,.24)),pick(leaves),'leaf');
    }
  }

  for(let i=0;i<56;i++){
    const origin=V((i%2===0?-1:1)*range(.84,2.85),.004,range(-2.1,1.65));
    const size=range(.024,.058);
    emit(foliage(origin,radial(range(0,tau)),up,size,size*.51,.12,.04,bractRows),
      i%3===0?pick(coral):pick(pink),'petal');
  }
}
