// Offline comb for the archived, unrigged study. Work in metres and sample
// the actual surface, so neither UV seams nor tessellation dictate density.
import {Vector3} from 'three';
import assert from 'node:assert/strict';
import {topstitch} from './topstitch.mjs';

const vec=(...args)=>new Vector3(...args);
const at=(v,i,offset=0)=>vec().fromArray(v,i*11+offset);
const round=x=>Math.round(x*1e5)/1e5;
const byte=x=>Math.max(0,Math.min(255,Math.round(x)));
const key=(x,y,z)=>x*65536+y*256+z;
const cellSize=.013;
const grid=p=>p.toArray().map(v=>Math.floor(v/cellSize));
const bins=[];
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)bins.push(key(x,y,z));

// The tangent with the least change of normal follows a sculpted curl.
// Use the second moment of nearby normals on both sides of the UV chart.
function record(field,p,n) {
  const k=key(...grid(p));
  let m=field.get(k);
  if(!m)field.set(k,m=new Float64Array(6));
  const {x,y,z}=n;
  m[0]+=x*x; m[1]+=x*y; m[2]+=x*z;
  m[3]+=y*y; m[4]+=y*z; m[5]+=z*z;
}
function project(m,a,b) {
  return a.x*(m[0]*b.x+m[1]*b.y+m[2]*b.z)
       + a.y*(m[1]*b.x+m[3]*b.y+m[4]*b.z)
       + a.z*(m[2]*b.x+m[4]*b.y+m[5]*b.z);
}
function flow(field,p,n) {
  const k=key(...grid(p)),m=new Float64Array(6);
  for(const offset of bins) {
    const entry=field.get(k+offset);
    if(entry)for(let j=0;j<6;j++)m[j]+=entry[j];
  }
  // In flatter areas comb away from the parting, then let gravity take over.
  const guide=vec(p.y>1.38 ? Math.sign(p.x+.035)*.86 : .05, -.94, -.06);
  const v=n.clone().cross(guide);
  if(v.lengthSq()<.01)v.crossVectors(n,vec(0,0,1));
  v.normalize();
  const u=v.clone().cross(n);
  const a=project(m,u,u),b=project(m,u,v),c=project(m,v,v);
  const theta=.5*Math.atan2(-2*b,c-a+.012*(m[0]+m[3]+m[5]));
  return u.multiplyScalar(Math.cos(theta)).addScaledVector(v,Math.sin(theta)).normalize();
}

// Keep facial embroidery free of long fibres. Grow a dense undercoat on
// lavender yarn, short brushed flannel on blue cloth and a low nap on felt.
function prepare(parts,dye) {
  const field=new Map(), triangles=[];
  let area=0;
  for(const {vertices:v,indices:ix,surface:s,pile:f} of parts) {
    const mask=new Uint8Array(v.length/11);
    for(let j=0;j<s.length;j+=6){
      const velvet=s[j+4];
      for(let i=s[j];i<s[j]+s[j+1];i++){
        const p=at(v,i),n=at(v,i,3);
        const face=p.z>.145 && p.y>1.024 && p.y<1.378 && Math.abs(p.x)<.222;
        const k=i*5;
        if(velvet===.62 && !face) {
          record(field,p,n);
          mask[i]=1;
          f[k+2]=.0055;
          f[k+3]=.0015;
          v[11*i+8]=231; v[11*i+9]=233; v[11*i+10]=251;
        }else if(velvet===.55){
          f[k+2]=.0031;
          f[k+3]=.0008;
          v[11*i+8]=244; v[11*i+9]=244; v[11*i+10]=233;
        }else if(velvet===.18) {
          f[k+2]=.00125;
          f[k+3]=.00022;
          v[11*i+8]=251; v[11*i+9]=247; v[11*i+10]=246;
        }
        // The source sleeve carries a painted specular streak. Compress
        // that highlight on cloth, keeping the button and the seam intact.
        if(p.x<-.226 && p.y>.69 && p.y<1.002 && p.z>-.08){
          const [r,g,b]=dye(v[i*11+6],v[i*11+7]);
          const amount=Math.max(0,Math.min(1,(Math.max(r,g)-66)/82,(b-r)/30,(b-g)/30));
          for(let c=0;c<3;c++)v[11*i+8+c]=byte(v[11*i+8+c]*(1-amount*(c===2 ? .19 : .37)));
        }
      }
    }
    const ab=vec(),ac=vec();
    for(let j=0;j<ix.length;j+=3) {
      const i=ix[j],b=ix[j+1],c=ix[j+2];
      if(!(mask[i] && mask[b] && mask[c])) continue;
      const a=at(v,i);
      ab.subVectors(at(v,b),a); ac.subVectors(at(v,c),a);
      // Front and silhouette get most of the detail budget for this shoot.
      const weight=a.z<-.085 ? .06 : a.z<0 ? .4 : 1;
      const value=ab.cross(ac).length()*weight;
      if(value>1e-10)triangles.push({v,i,b,c,limit:area+=value});
    }
  }
  assert.ok(area>0);
  return {field,triangles,area};
}

// Two tapered segments. The back face uses the same fabric shading normal.
// The tips lift more around a bend, with a few longer untucked filaments.
function strand(part,p,n,axis,rgb,rand) {
  const index=part.vertices.length/11;
  const loose=rand()<.043;
  const len=(loose ? .031 : .016)+rand()*(loose ? .014 : .016);
  const lift=(loose ? .012 : .0052)+rand()*(loose ? .009 : .0041);
  const w=.00027+.0003*rand();
  const side=n.clone().cross(axis).normalize();
  const curl=(rand()-.5)*len*(loose?.46:.19);
  const tip=rand()*.55+.39;
  const variation=.94+rand()*.17;
  const dye=rgb.map((x,i)=>x*[.60,.65,.69][i]+[177,144,204][i]*.35);
  function vertex(t,height,width) {
    const centre=p.clone().addScaledVector(axis,t*len).addScaledVector(n,height)
      .addScaledVector(side,width+curl*t*t);
    const normal=n.clone().addScaledVector(axis,t*.22-.09).normalize();
    const tone=variation*(.91+.21*t);
    part.vertices.push(...centre.toArray().map(round),...normal.toArray().map(round),.5,.5,
      ...dye.map(x=>byte(x*tone)));
    part.pile.push(0,0,0,0,0);
  }
  vertex(0,-.0006,-w);
  vertex(0,-.0006,w);
  vertex(.48,lift,-w*.66);
  vertex(.48,lift,w*.66);
  vertex(1,lift*tip,0);
  for(const [a,b,c] of [[0,2,1],[1,2,3],[2,4,3]])
    part.indices.push(index+a,index+b,index+c,index+c,index+b,index+a);
}

export function groom(base,dye,count=55200,binder=null) {
  const {triangles,area,field}=prepare(base,dye);
  const anchor=binder?.strandBinder(base);
  let seed=42781;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const parts=base.map(({joint})=>({
    joint,pivot:[0,0,0],vertices:[],indices:[],surface:[],pile:[],
  }));
  // Stratified area sampling in a single forward pass.
  let cursor=0;
  for(let k=0;k<count;k++){
    const target=(k+rand())*area/count;
    while(triangles[cursor].limit<target)cursor++;
    const {v,i,b,c}=triangles[cursor];
    const t=Math.sqrt(rand()),u=rand()*t;
    const interpolate=o=>v[i*11+o]*(1-t)+v[b*11+o]*(t-u)+v[c*11+o]*u;
    const p=vec(interpolate(0),interpolate(1),interpolate(2));
    const n=vec(interpolate(3),interpolate(4),interpolate(5)).normalize();
    const axis=flow(field,p,n).applyAxisAngle(n,(rand()-.5)*.21);
    const rgb=Array.from(dye(interpolate(6),interpolate(7)));
    strand(parts[k%parts.length],p,n,axis,rgb,rand);
    anchor?.(parts[k%parts.length],v,i,b,c,t,u);
  }
  for(const part of parts){
    const size=part.vertices.length/11;
    assert.ok(size>0 && size<=48000);
    part.surface.push(0,size,0,.83,.32,0);
  }
  const loops=topstitch(base,dye,parts,binder?.seamBinder(base));
  assert.ok(loops>60,'Missing cloth edges');
  for(const part of parts){
    const end=part.vertices.length/11,start=part.surface[1];
    assert.ok(end<=48000 && end>start);
    part.surface.push(start,end-start,0,.73,.27,0);
  }
  console.log('Groom stitches',loops);
  return {parts,naturalFibre:true};
}
