// The playable study and its embroidered face are the same sources used by
// the web cast. Bind the full, welded mesh first, then reduce for the GPU.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import sharp from 'sharp';
import {playableStudy} from './study-doll.mjs';
import {violetFibre} from './native-violet-fibre.mjs';

// Model-space pivots in the study's palette order (tools/skin.mjs).
const skeleton=[
  ['root',-1,0,0,0],['hips',0,0,.58,0],['chest',1,0,.675,0],
  ['neck',2,0,.98,.032],['head',3,.002,1.054,.027],
  ['leftArm',2,-.185,.949,.018],['leftElbow',5,-.305,.75,.05],['leftHand',6,-.358,.598,.093],
  ['rightArm',2,.198,.939,.012],['rightElbow',8,.294,.752,.045],['rightHand',9,.359,.596,.087],
  ['curl',4,.294,1.305,.061],['tip',11,.308,1.062,.107],['lock',4,-.29,1.294,.093],
  ['nape',4,0,1.195,-.225],['hem',1,0,.669,0],
  ['leftLeg',0,-.118,.39,0],['leftKnee',16,-.118,.18,0],
  ['rightLeg',0,.118,.39,0],['rightKnee',18,.118,.18,0],
].map(([name,parent,...pivot],i)=>({name:i+'-'+name,parent,pivot}));

function splitLeg(skin,i,x,y){
  // The stationary palette anchors both boots to joint zero. Transfer
  // only its contribution so the coat and its hem keep their old blend.
  const w=skin.slice(i,i+4);
  const leg=w.findIndex(pair=>pair>0&&pair<256);
  if(leg<0)return w;
  const base=x<0?16:18;
  const t=Math.min(1,Math.max(0,(.268-y)/.158));
  const amount=w[leg],below=Math.round(amount*t*t*(3-2*t)),unused=w.indexOf(0);
  if(below===amount)w[leg]=((base+1)<<8)+amount;
  else if(unused<0||!below)w[leg]=(base<<8)+amount;
  else{
    w[leg]=(base<<8)+amount-below;
    w[unused]=((base+1)<<8)+below;
  }
  return w;
}

// Counter the cool skylight on peach fibres in the dye itself. Apply the
// same curve to the atlas and the welded cheek patch to avoid a colour seam.
function peach(r,g,b){
  const t=Math.min(1,Math.max(0,Math.min((r-119)/73,(r-g-4)/21,(r-b-6)/25,(g-b+14)/15)));
  return [Math.min(255,r+10*t),Math.min(255,g+7*t),Math.min(255,b+2*t)];
}

// The earlier stitched lashes leave very narrow UV charts. On these
// flattened cheek patches the mip chain can sample an adjacent lash. Carry
// the same continuous blush as features.mjs directly on the patch instead.
function cheekDye(x,y,z,nz,u,v,atlas){
  if(y<1.07||y>1.45||nz<.3)return;
  x/=.001675;y/=.001675;z/=.001675;
  const flat=155.5-.00379*(x-2)**2-.134*(y-704)-.00116*Math.max(0,708-y)**2;
  const depth=Math.abs(z-flat),mark=Math.hypot(x-88,y-704);
  if(mark<6||depth>16||Math.abs(x)>136)return;
  const {data,info:{width,height}}=atlas;
  const i=(Math.min(width-1,Math.floor(u*width))+Math.min(height-1,Math.floor(v*height))*width)*3;
  const r=data[i],g=data[i+1],b=data[i+2];
  const socketPatch=depth<.9&&((y>694&&y<802)||(y>676&&y<700&&Math.abs(x-7)<25));
  if(!socketPatch && !(r>135 && r>g && r>b && g>b-22))return;
  // Blend towards the original pigment before reaching the hairline, chin
  // or beauty mark, so the edge of an atlas chart never draws a hard outline.
  const span=136-Math.min(84,Math.max(0,y-768)*2.8);
  const blend=Math.max(0,Math.min(1,(span-Math.abs(x))/27,(y-645)/28,(850-y)/42,
    (16-depth)/9,(mark-6)/5));
  if(!blend)return;
  const blush=Math.exp(-(((Math.abs(x)-85)/34)**2+((y-696)/22)**2));
  const sx=(x-(x<0?-63:69))/48,sy=(y-(x<0?741:745))/27;
  const socket=Math.exp(-1.3*(sx*sx+sy*sy));
  const t=Math.max(0,(Math.abs(x)-60)/85),shade=t*t*(3-2*t)*10+Math.max(0,y-801)*.27;
  const source=[r,g,b],amount=blend*blend*(3-2*blend);
  return peach(245-shade-15*socket,203-shade-36*blush-35*socket,192-shade-24*blush-29*socket)
    .map((c,k)=>(((c*amount+source[k]*(1-amount))/255+.055)/1.055)**2.4);
}

function finishDye(metallic,roughness,fuzz){
  const material={texture:0,metallic,roughness,fuzz,sheen:[0,0,0],
    sheenRoughness:.74,emissive:[0,0,0],doubleSided:false};
  // Smooth peach velour, combed lavender curls, wool jacket, felt tights.
  // Each uses the same dye field, with a different nap and light response.
  if(fuzz===.18) return {...material,fuzz:.09,sheen:[.056,.028,.016],
    subsurface:.78,subsurfaceColor:[1,.77,.66],fabricScale:22};
  if(fuzz===.62) return {...material,fuzz:.62,sheen:[.31,.218,.37],sheenRoughness:.47,
    subsurface:.5,subsurfaceColor:[.89,.66,1],fabricScale:16};
  if(fuzz===.55) return {...material,fuzz:.61,sheen:[.084,.096,.205],
    subsurface:.28,subsurfaceColor:[.6,.73,1],fabricScale:18};
  if(fuzz===.38) return {...material,fuzz:.42,sheen:[.068,.054,.087],fabricScale:18};
  if(metallic>.4 || fuzz===.08) return {...material,fuzz:0};
  return {...material,sheen:[.026,.022,.034]};
}

function cloth(parts,reduce,atlas){
  const n=parts.reduce((sum,p)=>sum+p.vertices.length/11,0);
  const pos=new Float32Array(3*n),uv=new Float32Array(2*n),ids=new Uint8Array(n);
  const source=new Uint8Array(n),start=[],ix=[],patch=new Map();
  const palette=[],materials=new Map();
  let base=0;
  for(const [index,p] of parts.entries()){
    start.push(base);
    const v=p.vertices;
    for(let j=0;j<p.surface.length;j+=6){
      const [first,count,metallic,roughness,fuzz]=p.surface.slice(j,j+5);
      const key=[metallic,roughness,fuzz].join('/');
      if(!materials.has(key)){
        materials.set(key,palette.length);
        palette.push(finishDye(metallic,roughness,fuzz));
      }
      ids.fill(materials.get(key),base+first,base+first+count);
    }
    for(let i=0;i<v.length/11;i++){
      const j=base+i;
      source[j]=index;
      for(let a=0;a<3;a++)pos[3*j+a]=v[11*i+a];
      uv[2*j]=v[11*i+6];uv[2*j+1]=v[11*i+7];
      const dye=cheekDye(v[11*i],v[11*i+1],v[11*i+2],v[11*i+5],uv[2*j],uv[2*j+1],atlas);
      if(dye)patch.set(j,dye);
    }
    for(const i of p.indices)ix.push(base+i);
    base+=v.length/11;
  }
  const [index,error]=reduce.simplifyWithAttributes(Uint32Array.from(ix),pos,3,uv,2,[.38,.38],
    null,100000*3,1,['Prune']);
  assert(error<.012&&index.length>140000,'Unexpected character reduction');
  // Classify after simplification so every primitive uses one physical
  // material. Adjacent surfaces duplicate the exact position and weights.
  const cheek=palette.length;
  palette.push({...finishDye(0,.96,.18),texture:undefined});
  const groups=palette.map(finish=>({finish,vertices:[],indices:[],skin:[],lookup:new Map()}));
  for(let j=0;j<index.length;j+=3){
    const a=ids[index[j]],b=ids[index[j+1]],c=ids[index[j+2]];
    const local=patch.has(index[j])&&patch.has(index[j+1])&&patch.has(index[j+2]);
    const g=groups[local?cheek:b===c?b:a];
    for(let k=j;k<j+3;k++){
      const v=index[k];
      if(!g.lookup.has(v)){
        const section=source[v],p=parts[section],i=v-start[section];
        g.lookup.set(v,g.lookup.size);
        g.vertices.push(...p.vertices.slice(i*11,i*11+8),...(local?patch.get(v):[1,1,1]));
        g.skin.push(...splitLeg(p.skin,i*4,pos[3*v],pos[3*v+1]));
      }
      g.indices.push(g.lookup.get(v));
    }
  }
  return groups.filter(g=>g.indices.length).map(({lookup,...batch})=>batch);
}

function embroidery(parts){
  const thread={roughness:.8,metallic:0,fuzz:.03,sheen:[0,0,0],sheenRoughness:.74,
    emissive:[0,0,0],doubleSided:true,face:true};
  const white={...thread,fuzz:.06,subsurface:.64,sheen:[.049,.04,.033]};
  const iris={...thread,fuzz:.022,subsurface:.23,sheen:[.027,.019,.028],sheenRoughness:.34};
  const spark={...thread,roughness:.28,fuzz:0,emissive:[.85,.81,.74]};
  const batches=[];
  for(const {vertices:v,indices,shapes,surface} of parts){
    let cursor=0;
    for(let row=0;row<surface.length;row+=6){
      const [start,count,,rough]=surface.slice(row,row+4);
      const finish=rough===.27?spark:rough===.56?white:rough<.5?iris:thread;
      const skin=[],front=[],vertices=v.slice(start*11,(start+count)*11);
      for(let i=0;i<vertices.length;i+=11){
        skin.push((4<<8)+255,0,0,0);
        for(let c=i+8;c<i+11;c++)vertices[c]=(vertices[c]/255)**2.2;
        if(rough===.45 || rough===.48){
          // Tint the upper iris like cool silk and keep the radial stitches
          // visible across the lower honey-coloured edge beneath the glints.
          const y=vertices[i+1]/.001675-(vertices[i]<0?739.6:744);
          const sky=Math.exp(-(((y-8)/6.5)**2));
          const honey=Math.min(1,Math.max(0,-y/14));
          const tint=[.94,1.33,1.35],reflection=[.035,.04,.079],amber=[.035,.015,.006];
          for(let c=0;c<3;c++){
            vertices[i+8+c]=Math.min(1,vertices[i+8+c]*tint[c]+reflection[c]*sky+amber[c]*honey);
          }
        }
      }
      // features.sheet emits two triangles then their two reversed copies.
      // Pick one outward winding per triangle, including the pupil's fan:
      // the first triangle of the central ring has zero area.
      for(;cursor<indices.length && indices[cursor]<start+count;cursor+=12){
        for(const j of [cursor,cursor+3]){
          const a=indices[j]*11,b=indices[j+1]*11,c=indices[j+2]*11;
          const cross=(v[b]-v[a])*(v[c+1]-v[a+1])-(v[c]-v[a])*(v[b+1]-v[a+1]);
          const k=cross>=0?j:j+6;
          front.push(indices[k]-start,indices[k+1]-start,indices[k+2]-start);
        }
      }
      batches.push({vertices,indices:front,skin,shapes:shapes.map(s=>s.slice(start*3,(start+count)*3)),finish});
    }
    assert.equal(cursor,indices.length);
  }
  return batches;
}

export async function nativeViolet(){
  const path=resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine',
    'node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js');
  const {MeshoptSimplifier:reduce}=await import(pathToFileURL(path).href);
  await reduce.ready;
  const {doll,face,dye}=await playableStudy();
  const atlas=await sharp(dye).resize(2048).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const rgb=atlas.data;
  for(let i=0;i<rgb.length;i+=3){
    const r=rgb[i],g=rgb[i+1],b=rgb[i+2];
    if(r>119 && r>g+4 && r>b+6 && g>b-14) rgb.set(peach(r,g,b).map(Math.round),i);
  }
  const png=await sharp(atlas.data,{raw:atlas.info}).png().toBuffer();
  const attire=cloth(doll.parts,reduce,atlas);
  attire.push(...violetFibre(doll.parts,atlas,splitLeg));
  return {name:'violet',skeleton,textures:[{png,wrapS:33071,wrapT:33071}],parts:[
    {joint:'attire',pivot:[0,0,0],batches:attire},
    {joint:'portrait',instance:'companion',pivot:[0,0,0],weights:[0,0,0,.21,.15,.23],batches:embroidery(face.parts)},
  ]};
}
