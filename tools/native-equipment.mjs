import {liveGear,liveCount} from './gear.mjs';
import {fieldGloves} from '../web/field-gloves.js';
import sharp from 'sharp';

const finish=(metallic,roughness,fuzz=0)=>({metallic,roughness,fuzz,sheen:[fuzz*.5,fuzz*.54,fuzz*.62],
  sheenRoughness:.64,emissive:[0,0,0],doubleSided:false,subsurface:.04,fabricScale:40});
const linear=Array.from({length:256},(_,i)=>i<11?i/3294.6:((i/255+.055)/1.055)**2.4);
const dye=n=>linear[Math.max(0,Math.min(255,Math.round(n)))];
function surface(part,index){
 const {vertices:v,indices}=part, buckets=new Map();
 for(let j=0;j<indices.length;j+=3){
   const first=indices[j]*11;
   const metal=Math.round(v[first+6]*5)/5, rough=Math.round(v[first+7]*10)/10;
   const key=metal+'/'+rough;
   if(!buckets.has(key))buckets.set(key,{vertices:[],indices:[],local:new Map(),finish:{...finish(metal,rough),texture:0}});
   const out=buckets.get(key);
   for(let a=0;a<3;a++){
     const original=indices[j+a],i=original*11;
     if(!out.local.has(original)){
       out.local.set(original,out.vertices.length/11);
       // Project fine tooling marks along the local long axis. Keep all
       // differently finished triangles in their own PBR material.
       const u=Math.abs(v[i+5])>.72?v[i]:v[i+2];
       const y=Math.abs(v[i+4])>.72?v[i]:v[i+1];
       out.vertices.push(...v.slice(i,i+6),u*4.6,y*4.6,dye(v[i+8]),dye(v[i+9]),dye(v[i+10]));
     }
     out.indices.push(out.local.get(original));
   }
 }
 return {joint:index?'action':'receiver',pivot:[0,0,0],batches:[...buckets.values()]};
}
async function grain(){
 const size=256,pixels=Buffer.alloc(size*size*3);
 let seed=5379;
 const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)>>>12)/1048576;
 for(let y=0;y<size;y++){
   const row=9*noise(),scratch=noise()>.975;
   const start=Math.floor(135*noise());
   for(let x=0;x<size;x++){
     const m=Math.round(227+row+16*noise()+(scratch&&x>start&&x<start+53?13:0));
     pixels.fill(Math.min(255,m),3*(x+y*size),3*(x+y*size+1));
   }
 }
 const png=await sharp(pixels,{raw:{width:size,height:size,channels:3}}).png().toBuffer();
 return {png,wrapS:10497,wrapT:10497};
}
function gloves(){
 const parts=[...fieldGloves(),...fieldGloves(true)].map((group,index)=>({
   joint:['grasp','support','rightGlove','leftGlove'][index],pivot:[0,0,0],
   batches:group.children.map(({geometry:g,material:m})=>{
     const {position:p,normal:n,color:c,uv:t}=g.attributes;
     const vertices=[];
     for(let i=0;i<p.count;i++)vertices.push(p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),
       t.getX(i),t.getY(i),c.getX(i),c.getY(i),c.getZ(i));
     return {vertices,indices:g.index.array,finish:finish(m.metalness,m.roughness,m.roughness>.82?.55:m.roughness>.5?.17:0)};
   }),
 }));
 return {name:'mitts',textures:[],parts};
}
export async function equipmentModels(){
 const texture=await grain();
 return [...Array.from({length:liveCount},(_,index)=>({name:'kit'+index,textures:[texture],parts:liveGear(index).parts.map(surface)})),gloves()];
}
