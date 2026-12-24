// Turn a rigid portrait (six separate parts) into one doll with blended skin
// weights, so knees, elbows, waist and hem bend as cloth. A layer of short
// fibres softens the outline. Offline only, deterministic, no new art.
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {bones,boneIndex as B} from '../echo/cast-bones.ts';
import {cuffs} from '../echo/hand-pose.ts';
import {packGlb} from './native-glb.mjs';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const fade=(x,a,b)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const infected=new Set(['titan','titan_b','red','nurse','nurse_b']);

// Read the exporter's own GLB profile back into batches of 11 floats.
function open(bytes){
  const end=20+bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,end)),bin=bytes.subarray(end+8);
  const read=index=>{
    const {bufferView,byteOffset=0,count,componentType,type}=doc.accessors[index],view=doc.bufferViews[bufferView];
    const n=count*{SCALAR:1,VEC2:2,VEC3:3}[type],size=componentType===5123?2:4;
    const from=(view.byteOffset??0)+byteOffset,copy=Uint8Array.prototype.slice.call(bin,from,from+n*size);
    return new {5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[componentType](copy.buffer,copy.byteOffset,n);
  };
  const textures=doc.textures.map(t=>{
    const view=doc.bufferViews[doc.images[t.source].bufferView],s=doc.samplers[t.sampler];
    return {png:Buffer.from(bin.subarray(view.byteOffset,view.byteOffset+view.byteLength)),wrapS:s.wrapS,wrapT:s.wrapT};
  });
  const finish=m=>{
    const p=m.pbrMetallicRoughness,sheen=m.extensions?.KHR_materials_sheen,e=m.extras;
    return {metallic:p.metallicFactor,roughness:p.roughnessFactor,texture:p.baseColorTexture?.index,
      emissive:m.emissiveFactor,doubleSided:m.doubleSided,sheen:sheen?.sheenColorFactor??[0,0,0],
      sheenRoughness:sheen?.sheenRoughnessFactor??0,fuzz:e?.fuzz??0,
      ...(e?{subsurface:e.subsurface,subsurfaceColor:e.subsurfaceColor,fabricScale:e.fabricScale}:{}),
      ...(m.name==='portrait'?{face:true}:{})};
  };
  const origin=[];
  const walk=(i,at)=>{origin[i]=add(at,doc.nodes[i].translation);for(const c of doc.nodes[i].children??[])walk(c,origin[i]);};
  for(const i of doc.scenes[doc.scene].nodes)walk(i,[0,0,0]);
  const parts=doc.nodes.map((node,i)=>{
    const mesh=doc.meshes[node.mesh],[ox,oy,oz]=origin[i];
    return {joint:node.name,pivot:origin[i],weights:mesh.weights,batches:mesh.primitives.map(p=>{
      const at=read(p.attributes.POSITION),n=read(p.attributes.NORMAL),uv=read(p.attributes.TEXCOORD_0),rgb=read(p.attributes.COLOR_0);
      const vertices=[];
      for(let k=0;k<at.length/3;k++)vertices.push(at[3*k]+ox,at[3*k+1]+oy,at[3*k+2]+oz,
        n[3*k],n[3*k+1],n[3*k+2],uv[2*k],uv[2*k+1],rgb[3*k],rgb[3*k+1],rgb[3*k+2]);
      return {finish:finish(doc.materials[p.material]),vertices,indices:Array.from(read(p.indices)),
        shapes:p.targets?.map(t=>read(t.POSITION))};
    })};
  });
  return {parts,textures};
}

// Joint positions measured from the parts themselves.
function layout(id,parts){
  const part=name=>parts.find(p=>p.joint===name);
  const points=name=>part(name).batches.flatMap(b=>{
    const used=[...new Set(b.indices)];
    return used.map(i=>b.vertices.slice(i*11,i*11+3));
  });
  const centre=list=>[0,1,2].map(d=>list.reduce((s,p)=>s+p[d],0)/list.length);
  const body=part('body').pivot,head=part('head').pivot;
  const at={chest:body,head,hair:[head[0],head[1]+.27,head[2]-.02],tail:part('hairSwing')?.pivot??head};
  for(const [side,L] of [['left','L'],['right','R']]){
    const hip=part(side+'Leg').pivot,cloud=points(side+'Leg');
    const slice=(lo,hi)=>centre(cloud.filter(p=>p[1]>=lo&&p[1]<=hi));
    // The boot decides where the ankle sits. Short legs get a low knee.
    const ankle=clamp(hip[1]*.24,.062,.105),knee=ankle+(hip[1]-ankle)*.5;
    const k=slice(knee-.05,knee+.05),a=slice(ankle-.02,ankle+.05);
    at['thigh'+L]=hip;at['shin'+L]=[k[0],knee,k[2]*.5];at['foot'+L]=[a[0],ankle,Math.min(a[2],.02)];
    const shoulder=part(side+'Arm').pivot;
    let hand;
    if(!infected.has(id)){const c=cuffs[id][L==='L'?0:1];hand=add(shoulder,[c.x,c.y,c.z]);}
    else{
      const arm=points(side+'Arm'),low=Math.min(...arm.map(p=>p[1])),all=centre(arm);
      const tip=centre(arm.filter(p=>p[1]<low+.09));
      hand=add(shoulder,sub(tip,shoulder).map(v=>v*.86));
      assert(all[1]<shoulder[1]);
    }
    // A slight pre-bend keeps the elbow plane defined.
    const mid=add(shoulder,sub(hand,shoulder).map(v=>v*.5));
    at['upper'+L]=shoulder;at['fore'+L]=add(mid,[0,0,-.006]);at['hand'+L]=hand;
  }
  const hipY=(at.thighL[1]+at.thighR[1])/2+.035;
  at.hips=[(at.thighL[0]+at.thighR[0])/2,hipY,0];
  at.hem=[at.hips[0],hipY+.03,0];
  return at;
}

// Weights depend only on the part and the position, so buckles, cords and
// fibres move exactly with the cloth under them.
function binder(id,at,parts){
  const body=parts.find(p=>p.joint==='body');
  let low=Infinity;
  for(const b of body.batches)for(let i=1;i<b.vertices.length;i+=11)low=Math.min(low,b.vertices[i]);
  const spread=(at.thighR[0]-at.thighL[0])*.5,cx=at.hips[0];
  const leg=at.thighL[1]-at.footL[1],soft=clamp(leg*.17,.028,.07);
  return (joint,hair,x,y,z)=>{
    const w=new Map(),put=(name,v)=>{if(v>0)w.set(B[name],(w.get(B[name])??0)+v);};
    if(joint==='head'||joint==='gaze'){
      const s=hair?.62*fade(at.head[1]+.27-y,0,.33)*(.35+.65*fade(.17-z,0,.24)):0;
      put('head',1-s);put('hair',s);
    }else if(joint==='hairSwing'){
      const s=fade(at.tail[1]+.10-y,0,.16);
      put('head',1-s);put('tail',s);
    }else if(joint==='body'){
      const up=fade(y,at.chest[1]-.085,at.chest[1]+.075);
      const down=fade(at.hips[1]+.015-y,0,Math.max(.06,at.hips[1]-low));
      const right=fade(x-cx,-spread*.8,spread*.8);
      put('chest',up);
      const rest=1-up,swing=rest*down*.46,hem=rest*down*.34;
      put('thighL',swing*(1-right));put('thighR',swing*right);put('hem',hem);
      put('hips',rest-swing-hem);
    }else if(joint.endsWith('Leg')){
      const L=joint==='leftLeg'?'L':'R',knee=at['shin'+L][1],ankle=at['foot'+L][1];
      const hip=.55*fade(y,at['thigh'+L][1]-.045,at['thigh'+L][1]+.05);
      const lower=1-fade(y,knee-soft,knee+soft),foot=1-fade(y,ankle-.012,ankle+soft*.9);
      put('hips',hip);put('thigh'+L,(1-hip)*(1-lower));
      put('shin'+L,(1-hip)*lower*(1-foot));put('foot'+L,(1-hip)*lower*foot);
    }else{
      const L=joint==='leftArm'?'L':'R',s=at['upper'+L],line=sub(at['hand'+L],s),n=dot(line,line);
      const t=dot(sub([x,y,z],s),line)/n;
      const root=.42*(1-fade(t,-.12,.16)),fore=fade(t,.33,.67);
      put('chest',root);put('upper'+L,(1-root)*(1-fore));put('fore'+L,(1-root)*fore);
    }
    const list=[...w].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=list.reduce((v,e)=>v+e[1],0);
    let left=255;
    const out=list.map(([bone,v],i)=>{const q=i===list.length-1?left:Math.min(left,Math.round(v/sum*255));left-=q;return [bone,q];});
    while(out.length<4)out.push([out[0][0],0]);
    return out.map(([bone,q])=>bone<<8|q);
  };
}

const linear=n=>(n/255)**2.2;
function fibres(id,parts,bind,image){
  const {data,info:{width,height}}=image,sick=infected.has(id),cells=[];
  let area=0,seed=7919;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const {joint,batches} of parts){
    if(joint==='gaze')continue;
    for(const {finish:f,vertices:v,indices:ix} of batches){
      if(f.texture===undefined||f.fuzz<.3||f.metallic>.1)continue;
      const hair=f.fuzz>=.5,skin=joint==='head'&&!hair;
      if(skin&&!sick)continue;
      for(let t=0;t<ix.length;t+=3){
        const [i,j,k]=[ix[t]*11,ix[t+1]*11,ix[t+2]*11];
        // Leave eyes, brows and teeth clean.
        if(skin&&v[i+2]>.13)continue;
        const p=v.slice(i,i+3),a=sub(v.slice(j,j+3),p),b=sub(v.slice(k,k+3),p);
        const size=Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
        if(size>1e-10)cells.push({v,i,j,k,joint,hair,end:area+=size*(hair?1.25:1)});
      }
    }
  }
  const count=sick?6400:4600,vertices=[],indices=[],skin=[];
  let cursor=0;
  for(let n=0;n<count&&cells.length;n++){
    const goal=(n+random())*area/count;
    while(cells[cursor].end<goal)cursor++;
    const {v,i,j,k,joint,hair}=cells[cursor],r=Math.sqrt(random()),u=r*random(),b=r-u;
    const at=c=>v[i+c]*(1-r)+v[j+c]*u+v[k+c]*b;
    const p=[at(0),at(1),at(2)],m=[at(3),at(4),at(5)],l=Math.hypot(...m)||1,normal=m.map(c=>c/l);
    let t=[.9*(random()-.5),hair?-1.5:-.75,.9*(random()-.5)];
    const along=dot(t,normal);t=t.map((c,d)=>c-along*normal[d]);
    const tl=Math.hypot(...t)||1;t=t.map(c=>c/tl);
    const w=[t[1]*normal[2]-t[2]*normal[1],t[2]*normal[0]-t[0]*normal[2],t[0]*normal[1]-t[1]*normal[0]];
    const grow=.62+.76*random(),long=(hair?.019:sick?.0165:.0085)*grow,high=(hair?.0085:sick?.0125:.0062)*grow;
    const wide=(sick?.00105:.0008)*(.8+.5*random());
    const px=Math.floor(clamp(at(6),0,.99999)*width),py=Math.floor(clamp(at(7),0,.99999)*height),o=3*(py*width+px);
    const rgb=[0,1,2].map(c=>linear(data[o+c])*at(8+c));
    const weights=bind(joint,hair,...p),first=vertices.length/11;
    for(let e=0;e<3;e++){
      const tip=e===2,s=tip?0:e?-wide:wide;
      const q=p.map((c,d)=>c+normal[d]*(tip?high:-.0004)+t[d]*(tip?long:0)+w[d]*s);
      vertices.push(...q,...normal,.5,.5,...rgb.map(c=>clamp(c*(tip?1.22:.95)+(tip?.012:0))));
      skin.push(...weights);
    }
    indices.push(first,first+1,first+2);
  }
  return {vertices,indices,skin,finish:{metallic:0,roughness:.9,fuzz:.42,sheen:[.09,.075,.07],sheenRoughness:.74,
    subsurface:.2,emissive:[0,0,0],doubleSided:true}};
}

/** Bind pose only, for tests that do not need the mesh. */
export function skeletonOf(id,source){
  const at=layout(id,open(source).parts);
  return bones.map(([name,parent])=>({name,parent:parent<0?null:parent,hasMesh:false,
    translation:parent<0?at[name]:sub(at[name],at[bones[parent][0]])}));
}

export async function softPortrait(id,source){
  const {parts,textures}=open(source),at=layout(id,parts),bind=binder(id,at,parts);
  const image=await sharp(textures[0].png).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const dress=[],result=[];
  for(const {joint,pivot,batches,weights} of parts){
    for(const b of batches){
      const hair=b.finish.fuzz>=.5,v=b.vertices;b.skin=[];
      for(let i=0;i<v.length;i+=11)b.skin.push(...bind(joint,hair,v[i],v[i+1],v[i+2]));
    }
    if(joint==='gaze')result.push({joint,pivot:[0,0,0],weights,batches,instance:'gazePeer'});
    else dress.push(...batches.map(({shapes,...b})=>b));
    // First-person claws reuse the original rigid arm, outside the skinned figure.
    if(infected.has(id)&&joint.endsWith('Arm'))result.push({joint,pivot,rigid:true,batches:batches.map(b=>({...b,shapes:undefined,
      vertices:b.vertices.map((c,i)=>i%11<3?c-pivot[i%11]:c)}))});
  }
  dress.push(fibres(id,parts,bind,image));
  const skeleton=bones.map(([name,parent])=>({name,parent,pivot:at[name]}));
  return packGlb({name:id,parts:[{joint:'doll',pivot:[0,0,0],batches:dress},...result],textures,skeleton});
}
