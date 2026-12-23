// Static art review only. Six mesh batches share a transform, never a walk cycle.
import { readMesh, saveMesh } from './tripo-glb.mjs';
import { relaxFace, bakeFace } from './face-surface.mjs';
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';

const source=new URL('../assets/yun-study/study.glb',import.meta.url);
const dense=new URL('../assets/yun-study/dense.glb',import.meta.url);
const round=v=>Math.round(v*1e5)/1e5;
const units=1.675;
const sections=['body','head','leftArm','rightArm','leftLeg','rightLeg'];

// Compress the triangular extensions on the metallic caps, retaining the
// original atlas. Apply the inverse transpose of the deformation to normals.
function roundShoes(m) {
  for(let k=0;k<m.pos.length;k+=3){
    const [x,y,z]=m.pos.subarray(k,k+3);
    if(y>=.1 || z<=.061) continue;
    const t=(z-.061)/.088, centre=x<0 ? -.102 : .091;
    const width=1+.85*t;
    const h=1+.36*t;
    const dx=(x-centre)*.85/.088, dy=((y-.027)*.36+.014*t)/.088;
    const dz=1/(1+1.78*t)**2;
    m.pos[k]=centre+(x-centre)*width;
    m.pos[k+1]=Math.max(.001,.027+(y-.027)*h+.007*t*t);
    m.pos[k+2]=.061+(z-.061)/(1+1.78*t);
    const normal=new Vector3().fromArray(m.normals,k);
    normal.x/=width;normal.y/=h;
    normal.z=(normal.z-dx*normal.x-dy*normal.y)/dz;
    normal.normalize().toArray(m.normals,k);
  }
}

async function sampler(bytes) {
  const {data,info}=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true});
  return (u,v)=>{
    const x=Math.min(info.width-1,Math.floor(u*info.width));
    const y=Math.min(info.height-1,Math.floor(v*info.height));
    const start=(y*info.width+x)*3;
    return data.subarray(start,start+3);
  };
}

// Share normals across UV seams before relaxing the facial surface.
function brushNormals(m) {
  const vertices=new Map(), at=[];
  for(let k=0;k<m.pos.length;k+=3){
    const key=m.pos.subarray(k,k+3).join(',');
    if(!vertices.has(key)) vertices.set(key,{n:new Vector3(),near:new Set()});
    const v=vertices.get(key);
    v.n.add(new Vector3().fromArray(m.normals,k));
    at.push(v);
  }
  for(let i=0;i<m.indices.length;i+=3){
    const a=at[m.indices[i]],b=at[m.indices[i+1]],c=at[m.indices[i+2]];
    a.near.add(b).add(c);b.near.add(c).add(a);c.near.add(a).add(b);
  }
  for(const v of vertices.values()) v.n.normalize();
  for(let pass=0;pass<4;pass++){
    for(const v of vertices.values()){
      const s=v.n.clone().multiplyScalar(2);
      for(const u of v.near) if(v.n.dot(u.n)>-.1) s.add(u.n);
      v.avg=s.normalize();
    }
    for(const v of vertices.values()) v.n=v.avg;
  }
  relaxFace(m,at);
  for(let i=0;i<at.length;i++){
    const k=i*3,[x,y,z]=m.pos.subarray(k,k+3);
    const n=new Vector3().fromArray(m.normals,k);
    const strength=y>.6 ? .8+.2*at[i].w : .46;
    if(at[i].n.lengthSq()>.5) n.lerp(at[i].n,strength).normalize();
    if(y>.62 && z>.07 && Math.abs(x)<.142 && y<.83){
      const cheek=new Vector3(3.7*x,3.2*(y-.76),1).normalize();
      n.lerp(cheek,.52*(1-at[i].w)).normalize();
    }
    n.toArray(m.normals,k);
  }
}

function finish(y,z,x,col,rm,tuned) {
  const [r,g,b]=col;
  if(!tuned) return [Math.round(rm[2]/16)/16,Math.round(rm[1]/16)/16,0,0];
  const face=Math.abs(x)<.116 && z>.08 && y>.623 && y<.79 && z<.16;
  const lavender=!face && y>.465 && r>g*1.095 && b>g*1.1 && b>r*.84 && r>70;
  if(lavender) return [0,.91,.62,.0035,.095];
  if(y>.625 && z>.065 && r>g && r>b && r>130) return [0,.96,.18,.0007,.06];
  if(y>.625) return [0,.86,.15,0,.065];
  if(y<.1 || (y<.55 && x>.165 && b<g*1.42) || (y>.265 && y<.345 && Math.abs(x)>.21))
    return r>110 && y<.05 ? [.48,.35,0,0] : [.03,.52,.08,0];
  if(b>r*1.35 && b>g*1.28) return [0,.94,.55,.0035,.045];
  if(y<.275 && Math.abs(x)<.16) return [0,.9,.38,.0028];
  if(r>130 && g>120 && b>120) return [.32,.43,.05,0];
  return [.04,.62,.14,0];
}

function build(m,dye,rm,tuned) {
  const parts=[];
  let p,seen;
  const next=()=>{
    p={joint:sections[parts.length],pivot:[0,0,0],vertices:[],indices:[],surface:[],pile:[]};
    assert.ok(p.joint,'Review exceeds six sections');
    seen=new Map();parts.push(p);
  };
  next();
  for(let k=0;k<m.indices.length;k+=3){
    if(seen.size>=(m.pos.length>300000?41600:9350)) next();
    for(let j=k;j<k+3;j++){
      const i=m.indices[j];
      if(!seen.has(i)){
        const [x,y,z]=m.pos.subarray(i*3,i*3+3);
        const n=new Vector3().fromArray(m.normals,i*3).normalize();
        const [u,v]=m.uv.subarray(i*2,i*2+2);
        const [metal,rough,velvet,length,lamp=0]=finish(y,z,x,dye(u,v),rm(u,v),tuned);
        const id=seen.size;
        seen.set(i,id);
        const tint=!tuned?[255,255,255]:velvet===.62?[224,224,239]:velvet===.55?[231,231,239]:[247,245,245];
        p.vertices.push(...[x*units,y*units,z*units,n.x,n.y,n.z,u,v].map(round),...tint);
        p.pile.push(round(u*5),round(v*5),length,round(length*.22),0);
        const a=p.surface,l=a.length;
        if(l && a[l-4]===metal && a[l-3]===rough && a[l-2]===velvet && a[l-1]===lamp) a[l-5]++;
        else a.push(id,1,metal,rough,velvet,lamp);
      }
      p.indices.push(seen.get(i));
    }
  }
  assert.equal(parts.length,6);
  return {parts};
}

// Keep the web and desktop studies on the same material and weight masks.
export async function playableStudy(){
  const m=readMesh(new URL('../assets/yun-study/smooth.glb',import.meta.url));
  const {prepareFace,makeFeatures}=await import('./features.mjs');
  const {bind}=await import('./skin.mjs');
  await prepareFace(m);
  const doll=build(m,await sampler(m.dye),await sampler(m.rm),true);
  bind(doll.parts);
  return {doll,face:makeFeatures(),dye:m.dye};
}

// Use the archived smooth model for all lighting variants. This deliberately
// skips both mesh editing and the bake so the material inputs stay frozen.
export async function exportSmooth(folder,natural=false,loft=false,expression=false,rig=false){
  const m=readMesh(new URL('../assets/yun-study/smooth.glb',import.meta.url));
  const binder=rig ? await import('./skin.mjs') : null;
  if(expression) {
    const {prepareFace,makeFeatures}=await import('./features.mjs');
    await prepareFace(m);
    const features=makeFeatures();
    binder?.bind(features.parts,true);
    writeFileSync(join(folder,'sable.json'),JSON.stringify(features));
    const white=await sharp({create:{width:4,height:4,channels:3,background:'#fff'}}).png().toBuffer();
    writeFileSync(join(folder,'sable.png'),white);
  }
  const dye=await sampler(m.dye);
  const doll=build(m,dye,await sampler(m.rm),true);
  if(natural) doll.naturalFibre=true;
  binder?.bind(doll.parts);
  if(loft) {
    const {groom}=await import('./comb.mjs');
    const detail=groom(doll.parts,dye,55200,binder);
    const json=JSON.stringify(detail);
    assert.ok(json.length<40*1024**2);
    // A solid white swatch lets the yarn use its own per-vertex dye.
    const swatch=await sharp({create:{width:4,height:4,channels:3,background:'#fff'}}).png().toBuffer();
    writeFileSync(join(folder,'rook_b.json'),json);
    writeFileSync(join(folder,'rook_b.png'),swatch);
    console.log('Groom',json.length,'bytes',detail.parts.map(p=>p.vertices.length/11));
  }
  writeFileSync(join(folder,'sable_b.json'),JSON.stringify(doll));
  writeFileSync(join(folder,'sable_b.png'),m.dye);
}

export async function exportStudy(folder){
  const m=readMesh(dense);
  const dye=await sampler(m.dye),rm=await sampler(m.rm);
  // Both geometry budgets use the exact same full-resolution albedo.
  const png=await sharp(m.dye).png().toBuffer();
  assert.ok(png.length<40*1024**2);
  for(const [name,tuned] of [['rook',false],['rook_b',false],['sable_b',true]]){
    if(tuned) {roundShoes(m);brushNormals(m);}
    const atlas=tuned ? await bakeFace(m) : png;
    assert.ok(atlas.length<40*1024**2);
    const model=build(name==='rook'?readMesh(source):m,tuned ? await sampler(atlas) : dye,rm,tuned);
    const text=JSON.stringify(model);
    assert.ok(text.length<40*1024**2);
    writeFileSync(join(folder,name+'.json'),text);
    writeFileSync(join(folder,name+'.png'),atlas);
    console.log(name,text.length,model.parts.map(p=>p.vertices.length/11));
  }
  saveMesh(m,join(folder,'rounded.glb'));
}
