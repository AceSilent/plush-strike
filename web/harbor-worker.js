// Builds the harbour town away from the page. Everything here is computed from
// the level factory, so opening the map costs no download.
import {harbor} from '../echo/harbor.ts';
import {seaSky} from '../echo/sea-sky.ts';
import {harborParts,kinds,surfaceMaps} from './harbor-mesh.js';

const send=(message,list)=>postMessage(message,list.map(a=>a.buffer));
const rgba=(rgb,n)=>{
  const out=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){out[4*i]=rgb[3*i];out[4*i+1]=rgb[3*i+1];out[4*i+2]=rgb[3*i+2];out[4*i+3]=255;}
  return out;
};
{
  const h=256,w=2*h,data=new Float32Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    // Row 0 is the bottom of an equirectangular texture in Three.
    const lat=((j+.5)/h-.5)*Math.PI,lon=((i+.5)/w-.5)*2*Math.PI,k=Math.cos(lat);
    data.set([...seaSky(k*Math.cos(lon),Math.sin(lat),k*Math.sin(lon)),1],4*(i+j*w));
  }
  send({sky:{width:w,height:h,data}},[data]);
}
const materials={},used=[];
for(const [skin,kind] of Object.entries(kinds)){
  const m=materials[skin]={roughness:kind.rough};
  if(kind.flat)continue;
  const {size,rgb,normal}=surfaceMaps(skin);
  m.size=size;m.normal=rgba(normal,size);used.push(m.normal);
  if(rgb){m.color=rgba(rgb,size);used.push(m.color);}
}
send({materials},used);
for(const {key,batches} of harborParts(harbor).parts){
  const list=batches.map(({skin,vertices,indices})=>{
    const n=vertices.length/11,position=new Float32Array(n*3),normal=new Int8Array(n*4),uv=new Float32Array(n*2),color=new Uint16Array(n*4);
    for(let i=0;i<n;i++)for(let a=0;a<3;a++){
      const o=i*11;
      position[3*i+a]=vertices[o+a];normal[4*i+a]=Math.round(127*vertices[o+3+a]);
      if(a<2)uv[2*i+a]=vertices[o+6+a];
      color[4*i+a]=Math.round(65535*vertices[o+8+a]);
    }
    return {skin,position,normal,uv,color,index:n>65535?Uint32Array.from(indices):Uint16Array.from(indices)};
  });
  send({key,batches:list},list.flatMap(b=>[b.position,b.normal,b.uv,b.color,b.index]));
}
postMessage({done:true});
