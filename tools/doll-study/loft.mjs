// Sections are measured in the user's photographs. Y increases down the page.
// At export all vertices become joint-local, +Y up, +Z facing the viewer.
import {Vector3, CatmullRomCurve3} from 'three';
import assert from 'node:assert/strict';
import grips from '../../assets/portrait-grips.json' with {type:'json'};
import sharp from 'sharp';
import {makeYunHead} from './yun-head.mjs';
import {finishCloth,finishSkirt} from './yun-cloth.mjs';
import {clumps,lobes,paintLock,paintStrap,paintWrap,study,survey} from './wrap.mjs';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const fade=(x,a,b)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f)};
const pi=Math.PI, tau=pi*2;
const color=c=>[(c>>16)&255,(c>>8)&255,c&255];
const linear=c=>color(c).map(x=>(x/255)**2.2);
const pow=(v,e)=>Math.sign(v)*Math.abs(v)**e;
const vec=(x,y,z)=>new Vector3(x,y,z);
const finish=(kind,texture)=>({
  metallic:kind==='metal'?.38:0,roughness:({metal:.39,horn:.43,glow:.36,boot:.6,belt:.61,hair:.8})[kind]??.89,
  texture,emissive:kind==='glow'?[.018,.072,.064]:[0,0,0],doubleSided:false,
  sheen:['metal','glow','horn'].includes(kind)?[0,0,0]:[.067,.049,.046],sheenRoughness:.7,
  fuzz:['glow','metal','horn','belt','boot'].includes(kind)?0:kind==='hair'||kind==='tuft'?.52:.32,
  fabricScale:21,subsurface:.07,
});
function profile(rows) {
  const a=rows.map(([y,l,r,d,z,tl=l,tr=r,ty=y])=>[y,l,r,d,z,tl,tr,ty]);
  a.forEach((row,i)=>{
    assert(row.every(Number.isFinite)&&row[2]>=row[1]&&row[3]>=0&&(i===0||row[0]>a[i-1][0]),JSON.stringify(row));
  });
  // Limit slopes at cuffs and collar tips so a fold cannot invert a ring.
  const slopes=a.map((row,i)=>row.map((v,j)=>{
    const prev=a[i-1],next=a[i+1];
    const l=prev?(v-prev[j])/(row[0]-prev[0]):0;
    const r=next?(next[j]-v)/(next[0]-row[0]):0;
    return !prev?r:!next?l:l*r>0?2*l*r/(l+r):0;
  }));
  return y=>{
    let i=0;while(i<a.length-2&&a[i+1][0]<y)i++;
    const row=a[i],next=a[i+1],h=next[0]-row[0],t=clamp((y-row[0])/h);
    return row.map((v,j)=>v+(next[j]-v)*t*t*(3-2*t)+h*t*(1-t)*((1-t)*slopes[i][j]-t*slopes[i+1][j]));
  };
}
function prepare(part){
  const [joint,kind,dye,rows]=part;
  const breadth=Math.max(...rows.map(r=>r[2]-r[1]));
  const height=rows.at(-1)[0]-rows[0][0];
  const h=Math.ceil(clamp(height*1.07,14,660));
  const w=Math.ceil(clamp(breadth*2.4,44,1270));
  return {joint,kind,dye,rows,breadth,height,h,w,at:profile(rows),y0:rows[0][0]};
}
function layout(pieces){
  const pad=5,W=1536;
  let x=pad,y=pad,H=0;
  for(const q of [...pieces].sort((a,b)=>b.h-a.h)){
    if(x+q.w+pad>=W){y+=H+pad*2;H=0;x=pad}
    q.x=x;q.y=y;x+=q.w+pad*2;H=Math.max(H,q.h);
  }
  const height=y+H+pad;
  return {pad,W,H:height,buf:Buffer.alloc(W*height*3)};
}
function hash(x,y){
  let n=Math.imul(x,73856093)^Math.imul(y,19349663);
  n=Math.imul(n^(n>>>16),0x85ebca6b);
  return ((n^(n>>>13))&65535)/65535;
}
// For each chart sample the frontal print only once. The side and rear
// sectors get dyed cloth, ribbing and a folded seam, never a mirrored face.
function paint(q,atlas,img,id){
  const {W,buf,pad}=atlas,{w,h,kind}=q;
  const {data,info:{width,height}}=img;
  const back=color(q.dye);
  const soft=kind!=='metal'&&kind!=='glow';
  const angles=Array.from({length:w},(_,i)=>{
    const a=(i/(w-1)-.5)*tau,x=Math.abs(a);
    const side=fade(x,kind==='face'?1.06:.91,kind==='face'?1.48:1.55);
    const seam=soft?Math.exp(-(((x-2.48)*65)**2)):0;
    return [Math.sin(a),side,seam,a];
  });
  for(let iy=-pad;iy<h+pad;iy++){
    const v=clamp(iy/(h-1)),[,l,r,,,L,R,Y]=q.at(q.y0+v*q.height);
    const sy=clamp(Y-.5,0,height-1.001),y=Math.floor(sy),fy=sy-y;
    const edge=Math.min(3,(R-L)*.05);
    const half=(R-L)*.5-edge,mid=(L+R)*.5;
    const rim=1-.18*Math.exp(-Math.min(v,1-v)*q.height/4);
    for(let ix=-pad;ix<w+pad;ix++){
      const [s,side,seam,a]=angles[clamp(ix,0,w-1)];
      const sx=clamp(mid+s*half-.5,0,width-1.001),x=Math.floor(sx),fx=sx-x;
      const p=(y*width+x)*3,o=((iy+q.y)*W+ix+q.x)*3;
      const noise=hash(ix,iy)-.5;
      const curl=Math.sin(a*18+.037*iy+1.3*Math.sin(iy*.018));
      const yarn=kind==='hair'?.11*curl+.041*Math.cos(61*a+.08*iy):.027*Math.cos(ix*1.7+iy*.27)+.02*Math.sin(iy*1.6);
      const camo=id==='omoh'&&['leg','sleeve'].includes(kind)?
        .58+.89*hash(Math.floor(ix/18+Math.cos(.15*iy)),Math.floor(iy/14+Math.cos(.13*ix))):1;
      const stitch=soft&&(iy===6||iy===h-7||iy===h-8)&&ix%10<6;
      const shade=camo*rim*(1+(soft?.23:.025)*noise+yarn-.34*seam+.62*seam*(iy%9<6?1:0)+(stitch?.23:0));
      const a0=(1-fx)*(1-fy),a1=fx*(1-fy),a2=(1-fx)*fy,a3=fx*fy;
      for(let k=0;k<3;k++){
        const j=p+k;
        const sample=data[j]*a0+data[j+3]*a1+data[j+width*3]*a2+data[j+width*3+3]*a3;
        buf[o+k]=clamp(Math.round(sample*(1-side)+side*back[k]*shade),0,255);
      }
    }
  }
}

function surface(q,atlas,local){
  const {W,H}=atlas,{kind,rows,w,h}=q;
  const b={vertices:[],indices:[],finish:finish(kind,0)};
  const tufted=q.wrapped&&clumps(q);
  const steps=tufted?112:q.breadth>240?56:q.breadth>100?36:q.breadth>42?24:16,n=steps+1;
  const ys=[q.y0];
  for(let j=1;j<rows.length;j++){
    const start=rows[j-1][0],delta=rows[j][0]-start;
    const divisions=Math.max(2,Math.ceil(delta/12));
    for(let i=1;i<=divisions;i++)ys.push(start+delta*i/divisions);
  }
  const rings=ys.map(y=>{
    const [,l,r,depth,z]=q.at(y);
    const half=Math.max(.18,(r-l)/2),d=Math.max(.18,depth);
    return Array.from({length:steps},(_,i)=>{
      const a=(i/steps-.5)*tau,ca=Math.cos(a),sa=Math.sin(a);
      const fold=kind==='skirt'?.037*Math.sin(18*a+.002*y):
        kind==='hair'?.026*Math.sin(a*17+.028*y)+.014*Math.cos(11*a-.017*y):
        ['coat','leg','sleeve','glove'].includes(kind)?.012*Math.cos(y*.103+.8*Math.sin(6*a))+.006*Math.sin(9*a-.030*y):0;
      let hem=0,lift=0;
      if(tufted){
        // Sculpted locks on the sides and back, ending in separate points.
        const {ridge,side}=lobes(a,y,q),v=(y-q.y0)/q.height;
        lift=side*fade(v,.03,.22)*(.105*(ridge-.70)+.03*fade(v,.55,.95));
        hem=side*fade(v,.70,1)*q.height*.075*(ridge-.62);
      }
      const curve=kind==='face'?.79:['boot','belt','metal','skirt'].includes(kind)?.86:1;
      return local((l+r)*.5+half*sa*(1+fold*.65+lift),y+hem,z+d*pow(ca,curve)*(1+fold+lift));
    });
  });
  for(let j=0;j<rings.length;j++)for(let i=0;i<n;i++){
    const k=i%steps,p=rings[j][k],y=ys[j];
    const dt=rings[j][(k+1)%steps].clone().sub(rings[j][(k+steps-1)%steps]);
    const dy=rings[Math.min(j+1,rings.length-1)][k].clone().sub(rings[Math.max(j-1,0)][k]);
    const normal=dy.cross(dt).normalize();
    const u=(q.x+.5+i/steps*(w-1))/W,v=(q.y+.5+(y-q.y0)/q.height*(h-1))/H;
    b.vertices.push(...p.toArray(),...normal.toArray(),u,v,1,1,1);
    if(j&&i){
      const a=j*n+i;
      b.indices.push(a-n-1,a-1,a, a-n-1,a,a-n);
    }
  }
  for(const j of [0,rings.length-1]){
    const [y,l,r,,z]=q.at(ys[j]),p=local((l+r)/2,y,z);
    const tip=b.vertices.length/11;
    b.vertices.push(...p.toArray(),0,j?-1:1,0,(q.x+w*.5)/W,(q.y+.5+(j?h-1:0))/H,.92,.92,.92);
    for(let i=0;i<steps;i++){
      const a=j*n+i;
      if(j)b.indices.push(tip,a+1,a);else b.indices.push(tip,a,a+1);
    }
  }
  return b;
}
function cord([,kind,dye,path],local,scale,chart,atlas){
  // A charted cord samples hair strands or a sewn strap. Its vertex colour
  // then carries only the difference from the chart's own average.
  const c=chart?linear(dye).map((v,k)=>Math.min(1,chart.strand?.86*clamp((v/chart.mean[k])**.45,.72,1.16):v/chart.mean[k])):linear(dye);
  const b={vertices:[],indices:[],finish:finish(kind,chart?0:undefined)};
  const pts=path.map(([x,y,z])=>local(x,y,z));
  assert(pts.length>=2);
  const curve=new CatmullRomCurve3(pts,false,'centripetal');
  const N=Math.max(8,3*path.length),n=12;
  const g=curve.computeFrenetFrames(N,false);
  for(let j=0;j<=N;j++){
    const p=curve.getPointAt(j/N),t=curve.getUtoTmapping(j/N)*(path.length-1);
    const k=Math.min(Math.floor(t),path.length-2);
    const r=scale*Math.max(.2,path[k][3]*(k+1-t)+path[k+1][3]*(t-k));
    for(let i=0;i<=n;i++){
      const a=tau*i/n;
      const outward=g.normals[j].clone().multiplyScalar(Math.cos(a)).addScaledVector(g.binormals[j],Math.sin(a));
      const pt=p.clone().addScaledVector(outward,r);
      const uv=chart?[(chart.x+.5+i/n*(chart.w-1))/atlas.W,(chart.y+.5+j/N*(chart.h-1))/atlas.H]:[i/n,j/N];
      const glint=.91+.07*Math.cos(a*4+j*.1)+.02*Math.sin(a*7);
      b.vertices.push(...pt.toArray(),...outward.toArray(),...uv,...c.map(x=>x*(chart?Math.min(1,glint+.06):glint)));
      if(i&&j){
        const v=j*(n+1)+i;
        b.indices.push(v-n-2,v-n-1,v, v-n-2,v,v-1);
      }
    }
  }
  for(let i=1;i<n-1;i++){
    const a=N*(n+1);
    b.indices.push(0,i+1,i, a,a+i,a+i+1);
  }
  return b;
}
// Curved horn claws sewn to the end of an infected mitten. They are placed on
// the finished surface, so every hand gets a row that fits its own outline.
function claws({count,size,width,dye,root},batches,palm){
  const axis=vec(...palm).normalize(),points=batches.flatMap(b=>{
    const out=[];for(let i=0;i<b.vertices.length;i+=11)out.push(vec(b.vertices[i],b.vertices[i+1],b.vertices[i+2]));return out;
  });
  const tip=Math.max(...points.map(p=>p.dot(axis))),reach=vec(...palm).length();
  // Only the end of the hand counts, not a wide sleeve or a hanging strap.
  const hand=points.filter(p=>p.dot(axis)>Math.max(tip-.1,.8*reach));
  const one=vec(0,1,0).cross(axis).lengthSq()>.05?vec(0,1,0).cross(axis).normalize():vec(1,0,0).cross(axis).normalize(),two=axis.clone().cross(one);
  const mid=hand.reduce((sum,p)=>sum.add(p),vec(0,0,0)).multiplyScalar(1/hand.length);
  let xx=0,xy=0,yy=0;
  for(const p of hand){const d=p.clone().sub(mid),x=d.dot(one),y=d.dot(two);xx+=x*x;xy+=x*y;yy+=y*y;}
  const turn=.5*Math.atan2(2*xy,xx-yy),side=one.clone().multiplyScalar(Math.cos(turn)).addScaledVector(two,Math.sin(turn));
  const across=hand.map(p=>p.clone().sub(mid).dot(side)).sort((a,b)=>a-b);
  const low=across[Math.floor(across.length*.04)],high=across[Math.floor(across.length*.96)],half=(high-low)/2,centre=(high+low)/2;
  // Hanging arms curl forwards, reaching ones curl down.
  const curl=vec(0,-1,.55);curl.addScaledVector(axis,-curl.dot(axis)).normalize();
  const flat=(x,y,z)=>vec(x,y,z).multiplyScalar(.001),out=[];
  for(let i=0;i<count;i++){
    const s=count>1?2*i/(count-1)-1:0,at=centre+.7*half*s;
    const near=hand.filter(p=>Math.abs(p.clone().sub(mid).dot(side)-at)<.24*half);
    if(!near.length)continue;
    const lead=p=>p.dot(axis)+.6*p.dot(curl);
    const best=near.reduce((a,b)=>lead(a)>lead(b)?a:b),base=best.clone().addScaledVector(axis,-.55*width);
    const length=size*(1-.16*s*s),dir=axis.clone().addScaledVector(side,.24*s).normalize();
    const path=[0,.2,.42,.64,.84,1].map(t=>{
      const p=base.clone().addScaledVector(dir,length*t).addScaledVector(curl,length*.42*t*t).multiplyScalar(1000);
      return [p.x,p.y,p.z,1000*width*(1-t)**.72];
    });
    out.push(cord([,'horn',dye,path],flat,.001));
    const cuff=[-.5,-.15,.2,.5].map((t,k)=>{const p=base.clone().addScaledVector(dir,width*(.55+t)).multiplyScalar(1000);return [p.x,p.y,p.z,1000*width*[1.0,1.36,1.34,1.0][k]];});
    out.push(cord([,'cloth',root,cuff],flat,.001));
  }
  return out;
}
const bones=['body','head','leftArm','rightArm','leftLeg','rightLeg','hairSwing'];
export async function sculpt(spec,imagePath){
  const img=await sharp(imagePath).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const {id,cx,top,bottom}=spec;
  const scale=1.48/(bottom-top);
  const absolute=(x,y,z)=>vec((x-cx)*scale,(bottom-y)*scale,z*scale);
  const custom=joint=>id==='yun'&&(joint==='head'||joint==='hairSwing'||joint==='gaze');
  const pieces=spec.parts.map(prepare);
  // Yun has hand-made head and cloth charts. The others share the wrap.
  const wrapped=id!=='yun',charts=wrapped?[{w:220,h:520,strand:true},{w:168,h:360}]:[];
  for(const q of pieces)q.wrapped=wrapped;
  const atlas=layout([...pieces,...charts]);
  const field=wrapped?survey(pieces,spec.extras??[],img):null;
  if(wrapped){
    const dyes=pieces.map(q=>color(q.dye));
    study(pieces,field,dyes,q=>id==='omoh'&&['leg','sleeve'].includes(q.kind));
    pieces.forEach((q,i)=>paintWrap(q,i,atlas,field,dyes[i]));
    const hair=pieces.filter(q=>q.kind==='hair'&&q.found).sort((a,b)=>b.breadth*b.height-a.breadth*a.height)[0];
    charts[0].mean=paintLock(charts[0],atlas,hair).map(v=>Math.max(.012,(v/255)**2.2));
    charts[1].mean=[0,0,0].fill((196/255)**2.2);
    paintStrap(charts[1],atlas);
    if(!hair)charts[0]=null;
  }
  const chartFor=([joint,kind])=>!wrapped||kind==='metal'||kind==='glow'?undefined:
    joint==='head'&&(kind==='tuft'||kind==='hair')&&charts[0]?charts[0]:charts[1];
  const character=id==='yun'?makeYunHead(atlas,img):null;
  const parts=(character?[...bones,'gaze']:bones).flatMap(joint=>{
    if(custom(joint)){
      const pivot=absolute(...spec.pivots[joint==='gaze'?'head':joint]);
      const local=(x,y,z)=>absolute(x,y,z).sub(pivot);
      return [{joint,pivot:pivot.toArray(),parent:joint==='head'?'body':'head',batches:character(joint,local),
        weights:joint==='gaze'?[0,0,0]:undefined}];
    }
    const selected=pieces.filter(p=>p.joint===joint);
    const trimmings=(spec.extras??[]).filter(p=>p[0]===joint);
    if(!selected.length&&!trimmings.length){
      assert.equal(joint,'hairSwing',id+' missing '+joint);
      return [];
    }
    const [y,l,r]=selected[0]?.rows[0]??[trimmings[0][3][0][1],cx,cx];
    const headBottom=Math.max(...selected.map(p=>p.rows.at(-1)[0]));
    const pivot=absolute(...(spec.pivots?.[joint]??(joint==='body'?[cx,bottom,0]:joint==='head'?[cx,top+.81*(headBottom-top),0]:[(l+r)*.5,y,0])));
    // Raise Yun’s collar to the new nape without touching the two shoulder
    // pivots or changing weapon alignment. Use the old chart for the weave.
    const neck=id==='yun'&&joint==='body';
    const local=(x,y,z)=>absolute(x,neck?y-29*fade(y,641,512):y,z).sub(pivot);
    const batches=selected.map(piece=>{
      if(!wrapped)paint(piece,atlas,img,id);
      if(id==='yun')finishCloth(piece,atlas);
      const mesh=surface(piece,atlas,local);
      return id==='yun'&&piece.kind==='skirt'?finishSkirt(piece,mesh,local):mesh;
    });
    // The sculpted locks replace the loose cords over the back of the skull.
    const covered=([joint,kind,,path])=>wrapped&&joint==='head'&&kind==='tuft'&&path.length>4&&
      path.reduce((sum,p)=>sum+p[2],0)/path.length<-60&&selected.some(clumps);
    for(const extra of trimmings)if(!covered(extra))batches.push(cord(extra,local,scale,chartFor(extra),atlas));
    if(spec.claws&&joint.endsWith('Arm'))batches.push(...claws(spec.claws,batches,grips[id][joint==='leftArm'?0:1].slice(0,3)));
    return [{joint,pivot:pivot.toArray(),parent:joint==='body'?undefined:joint==='hairSwing'?'head':'body',batches}];
  });
  for(const arr of [...spec.parts,...spec.extras??[]])assert(bones.includes(arr[0]),arr[0]);
  const png=await sharp(atlas.buf,{raw:{width:atlas.W,height:atlas.H,channels:3}}).png({compressionLevel:4}).toBuffer();
  return {name:id,parts,textures:[{png,wrapS:33071,wrapT:33071}]};
}
