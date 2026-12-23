// Object-space mask for the front of the Tripo study. Coordinates are in
// fractions of the exported doll height. Keep relief on the mouth and lashes.
import sharp from 'sharp';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
const smooth=(a,b,t)=>{
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
};
function mask(x,y,z){
  const w=Math.abs(x);
  if(z<.062 || y<.614 || y>.868 || w>.151) return 0;
  const front=smooth(.062,.103,z)*smooth(.151,.114,w)*smooth(.614,.631,y)*smooth(.868,.842,y);
  const brow=smooth(.784,.803,y)*smooth(.093,.052,w);
  const eyes=smooth(.724,.705,y)+smooth(.029,.012,w);
  const mouth=smooth(1,1.32,Math.hypot((x-.001)/.024,(y-.69)/.016));
  return front*Math.min(1,eyes+brow)*mouth;
}

// Relax along the surface normal only. UV seam copies share one displacement.
export function relaxFace(m,at){
  const skin=[];
  for(let i=0;i<at.length;i++){
    const p=at[i];
    if(p.pos)continue;
    const start=i*3;
    p.pos=new Vector3().fromArray(m.pos,start);
    p.w=mask(p.pos.x,p.pos.y,p.pos.z);
    if(p.w>.001)skin.push(p);
  }
  for(let pass=0;pass<6;pass++){
    for(const p of skin){
      let sum=0,weight=0;
      for(const q of p.near){
        const delta=q.pos.clone().sub(p.pos);
        const factor=1/(.0005+delta.length());
        sum+=delta.dot(p.n)*factor;
        weight+=factor;
      }
      p.shift=Math.max(-.00048,Math.min(.00048,sum/(weight||1)))*p.w*.55;
    }
    for(const p of skin)p.pos.addScaledVector(p.n,p.shift);
  }
  for(const p of skin){
    const {x,y}=p.pos;
    const jaw=Math.max(0,.694-y);
    const model=new Vector3(5.9*x,3.1*(y-.767)-jaw*jaw*208,1).normalize();
    p.n.lerp(model,p.w*.94).normalize();
  }
  for(let i=0;i<at.length;i++){
    const p=at[i];
    if(p.w>0) p.pos.toArray(m.pos,i*3);
  }
}

// Bake the smooth velour face material directly in the mesh UV charts.
// No screen coordinates: both profiles and the frontal view use the same surface.
export async function bakeFace(m){
  const {data,info}=await sharp(m.dye).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const {width:w,height:h}=info;
  const material=m.doc.materials[m.p.material];
  const pbr=material.pbrMetallicRoughness;
  const target=tex=>m.doc.images[m.doc.textures[tex.index].source];
  const normalMap=target(material.normalTexture);
  const maps=await Promise.all([m.rm,m.views[normalMap.bufferView]].map(async bytes=>{
    const decoded=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true});
    assert.deepEqual([decoded.info.width,decoded.info.height,decoded.info.channels],[w,h,3]);
    return decoded.data;
  }));
  const [rm,normal]=maps;
  const occupied=new Uint8Array(w*h);
  const edge=[];
  const {indices:tri,pos,uv}=m;
  for(let k=0;k<tri.length;k+=3){
    const a=tri[k], b=tri[k+1], c=tri[k+2];
    const head=pos[3*a+1]>.58 && pos[3*a+1]<.91 && pos[3*a+2]>.035;
    const ax=w*uv[2*a]-.5, ay=h*uv[2*a+1]-.5;
    const bx=w*uv[2*b]-.5, by=h*uv[2*b+1]-.5;
    const cx=w*uv[2*c]-.5, cy=h*uv[2*c+1]-.5;
    const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    if(Math.abs(det)<1e-6)continue;
    const top=Math.max(0,Math.ceil(Math.min(ay,by,cy))),bottom=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
    const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),right=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
    for(let j=top;j<=bottom;j++) for(let i=left;i<=right;i++){
      const v=((i-ax)*(cy-ay)-(j-ay)*(cx-ax))/det;
      const t=((j-ay)*(bx-ax)-(i-ax)*(by-ay))/det;
      const u=1-v-t;
      if(Math.min(u,v,t)<-1e-6)continue;
      const pixel=w*j+i;
      occupied[pixel]=1;
      if(!head)continue;
      const interp=d=>pos[3*a+d]*u+pos[3*b+d]*v+pos[3*c+d]*t;
      const x=interp(0), y=interp(1), z=interp(2);
      const f=mask(x,y,z);
      if(f===0)continue;
      const q=3*(w*j+i),r=data[q],g=data[q+1],blue=data[q+2];
      // Keep the cheek beauty mark, lip embroidery and purple hairline.
      const skin=smooth(115,178,r)*smooth(5,25,r-blue)*smooth(-30,-7,g-blue);
      const protect=smooth(.0035,.0065,Math.hypot(x-.088,y-.704));
      const weight=f*skin*protect;
      if(!weight)continue;
      edge.push(pixel);
      const blush=Math.exp(-(((Math.abs(x)-.085)/.034)**2+((y-.696)/.022)**2));
      const ambient=smooth(.673,.612,y)*20+smooth(.06,.145,Math.abs(x))*10+smooth(.801,.85,y)*12;
      const tone=[245-ambient,203-ambient-36*blush,192-ambient-24*blush];
      for(let ch=0;ch<3;ch++){
        const mix=(a,b)=>Math.round(a+(b-a)*weight);
        data[q+ch]=mix(data[q+ch],tone[ch]);
        normal[q+ch]=mix(normal[q+ch],ch===2?255:128);
      }
      rm[q+1]=Math.round(rm[q+1]*(1-weight)+245*weight);
      rm[q+2]=Math.round(rm[q+2]*(1-weight));
    }
  }
  // Fill only the unused gutters between UV islands. Bilinear sampling on
  // the jaw would otherwise pull in remnants of the shaded seam.
  assert.ok(edge.length>10000 && edge.length<w*h*.1);
  let start=0;
  for(let pass=0;pass<3;pass++){
    const end=edge.length;
    for(let i=start;i<end;i++){
      const p=edge[i];
      for(const d of [-1,1,-w,w]){
        const q=p+d;
        if(occupied[q]!==0 || (Math.abs(d)===1 && Math.abs(q%w-p%w)>1))continue;
        for(const map of [data,normal,rm])map.copyWithin(q*3,p*3,p*3+3);
        occupied[q]=1;
        edge.push(q);
      }
    }
    start=end;
  }
  async function store(image,name,pixels){
    image.mimeType='image/png';
    image.name=name+'.png';
    m.views[image.bufferView]=await sharp(pixels,{raw:info}).png().toBuffer();
    return m.views[image.bufferView];
  }
  m.dye=await store(target(pbr.baseColorTexture),'Velour',data);
  m.rm=await store(target(pbr.metallicRoughnessTexture),'Velour_RM',rm);
  await store(normalMap,'Velour_normal',normal);
  return m.dye;
}
