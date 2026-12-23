// Rest-space skinning for the single welded study. Each entry packs a
// palette index and 8-bit weight. Palette order is shared with echo/rig.ts.
import assert from 'node:assert/strict';
const ramp=(x,l,h)=>{
  const a=Math.min(1,Math.max(0,(x-l)/(h-l)));
  return a*a*(3-2*a);
};
function pack(w) {
  const sorted=[];
  for(let k=0;k<16;k++)if(w[k]>.001)sorted.push(k);
  sorted.sort((i,j)=>w[j]-w[i]);
  const top=sorted.slice(0,4),out=[0,0,0,0];
  const total=top.reduce((s,k)=>s+w[k],0);
  let sum=0;
  for(let i=1;i<top.length;i++){
    const q=Math.round(255*w[top[i]]/total);
    sum+=q;out[i]=top[i]*256+q;
  }
  out[0]=top[0]*256+255-sum;
  return out;
}

// Below the armpits, the two sleeves and the skirt are disjoint even
// though their bounds overlap. Flood from each glove, stopping before
// the shoulder bridge. Never use the wrist on a nearby pleat.
function traceSleeves(vertices){
  for(const side of [-1,1]){
    const queue=[];
    for(const v of vertices)if(side*v.x>.382 && v.y>.49 && v.y<.567){
      v.sleeve=true;
      queue.push(v);
    }
    assert.ok(queue.length,'missing glove seed');
    for(let i=0;i<queue.length;i++)for(const id of queue[i].adj){
      const v=vertices[id];
      if(v.y>=.80 || v.sleeve)continue;
      assert.ok(side*v.x>.13 && v.y>.41,'sleeve reached torso or skirt');
      v.sleeve=true;
      queue.push(v);
    }
  }
}
function anatomical(x,y,z,hair,sleeve){
  const w=new Float32Array(16),ax=Math.abs(x);
  if(y>1.085 && z>.133 && ax<.223) {w[4]=1;return w;}
  // A thin shell of the long locks touches the shoulder of this mesh.
  // Seed them with their pigment as well as position before heat diffusion.
  const possible=y>.78 && (z<-.124 || x>.154 || x<-.18);
  const curtain=possible && (hair || (y>1.03 && (ax>.237||z<-.15)) ||
    (x>.224 && y>.888 && (z>.127||z<-.113)) || (y>.87 && z<-.187));
  if(curtain){
    const root=ramp(y,1.045,1.42);
    const long=ramp(x,.08,.257),short=ramp(-x,.14,.281);
    const loose=1-root,tip=ramp(y,1.108,.815);
    w[4]=root;
    w[11]=long*loose*(1-tip);w[12]=long*loose*tip;
    w[13]=short*loose;w[14]=(1-short-long)*loose;
    return w;
  }
  if(y>1.1){w[4]=1;return w;}
  // The outside sleeve separates from the coat below the armpit.
  const seam=.288-.134*ramp(y,.52,.91);
  const arm=y<.80 ? Number(sleeve) : ramp(ax,seam-.025,seam+.028)
    *ramp(y,1.044,.92)*ramp(Math.abs(z-.038),.214,.117);
  const elbow=ramp(y,.842,.692),wrist=ramp(y,.635,.552),id=x<0?5:8;
  w[id]=arm*(1-elbow);w[id+1]=arm*(elbow-wrist);w[id+2]=arm*wrist;
  const body=1-arm,leg=ramp(y,.178,.473);
  const hem=ramp(y,.35,.451)*ramp(y,.704,.515)*ramp(Math.max(ax*.77,Math.abs(z)),.094,.169);
  const spine=ramp(y,.609,.844),neck=ramp(y,.961,1.033),skull=ramp(y,1.017,1.096);
  w[0]=body*(1-leg);
  w[1]=body*leg*(1-spine)*(1-hem);
  w[15]=body*leg*(1-spine)*hem;
  w[2]=body*leg*spine*(1-neck);
  w[3]=body*(neck-skull);
  w[4]=body*skull;
  return w;
}

export function bind(parts,rigid=false) {
  if(rigid){
    for(const part of parts)part.skin=Array.from({length:part.vertices.length/11*4},(_,i)=>i%4?0:4*256+255);
    return;
  }
  const lookup=new Map(),vertices=[],ids=[];
  for(const {vertices:v,indices:ix,surface:s} of parts){
    const id=[];ids.push(id);
    for(let j=0;j<s.length;j+=6)for(let i=s[j];i<s[j]+s[j+1];i++){
      const x=v[11*i],y=v[11*i+1],z=v[11*i+2];
      const key=x+','+y+','+z;
      if(!lookup.has(key)){
        lookup.set(key,vertices.length);
        vertices.push({x,y,z,hair:false,sleeve:false,adj:new Set()});
      }
      id[i]=lookup.get(key);
      vertices[id[i]].hair ||= s[j+4]===.62;
    }
    for(let j=0;j<ix.length;j+=3){
      const a=id[ix[j]],b=id[ix[j+1]],c=id[ix[j+2]];
      vertices[a].adj.add(b).add(c);
      vertices[b].adj.add(a).add(c);
      vertices[c].adj.add(a).add(b);
    }
  }
  // Diffuse over real mesh edges, including welded copies on chart and
  // material boundaries. Nearby but disconnected surfaces stay independent.
  let w=new Float32Array(vertices.length*16),next=new Float32Array(w.length);
  traceSleeves(vertices);
  vertices.forEach(({x,y,z,hair,sleeve},i)=>w.set(anatomical(x,y,z,hair,sleeve),16*i));
  for(let pass=0;pass<20;pass++){
    for(let i=0;i<vertices.length;i++){
      const {x,y,z,adj}=vertices[i];
      const pin=(y<.16 || (y>1.083 && z>.158 && Math.abs(x)<.22))?1:0;
      if(pin || !adj.size)continue;
      const k=16*i;
      for(let b=0;b<16;b++)next[k+b]=0;
      for(const n of adj)for(let b=0;b<16;b++)next[k+b]+=w[n*16+b];
      for(let b=0;b<16;b++)next[k+b]=.25*w[k+b]+.75*next[k+b]/adj.size;
    }
    for(let i=0;i<vertices.length;i++){
      const {x,y,z,adj}=vertices[i];
      if(y<.16 || (y>1.083 && z>.158 && Math.abs(x)<.22)||!adj.size)next.set(w.subarray(i*16,i*16+16),i*16);
    }
    [w,next]=[next,w];
  }
  const weights=vertices.map((_,i)=>pack(w.subarray(i*16,i*16+16)));
  vertices.forEach(({y,sleeve},i)=>{
    if(y<.675 && !sleeve)assert.ok(!weights[i].some(n=>(n>>8)>=5 && (n>>8)<=10),'arm weight on lower body');
  });
  parts.forEach((p,k)=>p.skin=ids[k].flatMap(i=>weights[i]));
}

// Each yarn inherits barycentric skin weights on its supporting triangle.
export function strandBinder(parts){
  const table=new Map(parts.map(p=>[p.vertices,p.skin]));
  return (part,v,i,b,c,t,u)=>{
    part.skin??=[];
    const skin=table.get(v),mix=new Float32Array(16);
    assert.ok(skin);
    for(const [id,w] of [[i,1-t],[b,t-u],[c,u]])for(let k=0;k<4;k++){
      const value=skin[id*4+k];mix[value>>8]+=(value&255)/255*w;
    }
    const packed=pack(mix);
    for(let k=0;k<5;k++)part.skin.push(...packed);
  };
}

export function seamBinder(parts){
  const table=new Map(parts.map(p=>[p.vertices,p.skin]));
  return ({v,i,j,k,u,w})=>{
    const skin=table.get(v),mix=new Float32Array(16);
    for(const [id,scale] of [[i,1-u-w],[j,u],[k,w]])for(let n=0;n<4;n++){
      const value=skin[id/11*4+n];mix[value>>8]+=(value&255)/255*scale;
    }
    return pack(mix);
  };
}
