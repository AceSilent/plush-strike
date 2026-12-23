// Bake the existing Tripo study for play. Keep the artist's normals and the
// UV islands, and transfer weights before reducing the display mesh.
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {playableStudy} from './study-doll.mjs';

async function assemble(dir){
  const {doll,face,dye}=await playableStudy();
  const lib=resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine','node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js');
  const {MeshoptSimplifier:reduce}=await import(pathToFileURL(lib).href);
  await reduce.ready;
  const buffers=[];
  const put=a=>{buffers.push(Buffer.from(a.buffer,a.byteOffset,a.byteLength));};
  function pack(parts,features=false){
    const n=parts.reduce((sum,p)=>sum+p.vertices.length/11,0);
    const pos=new Float32Array(n*3),uv=new Float32Array(n*2),normal=new Int8Array(n*3);
    const finish=new Uint8Array(n*3),bones=new Uint8Array(n*4),weights=new Uint8Array(n*4);
    const shapes=features?Array.from({length:6},()=>new Int16Array(n*3)):[];
    const ix=[];
    let base=0;
    for(const p of parts){
      const v=p.vertices;
      for(let i=0;i<v.length/11;i++){
        const j=i+base;
        for(let a=0;a<3;a++){
          pos[3*j+a]=v[11*i+a];
          normal[3*j+a]=Math.round(v[11*i+a+3]*127);
          if(features){
            finish[3*j+a]=v[11*i+a+8];
            shapes.forEach((s,k)=>s[3*j+a]=Math.round(p.shapes[k][3*i+a]*320000));
          }
        }
        uv[2*j]=v[11*i+6];uv[2*j+1]=v[11*i+7];
        if(!features)for(let a=0;a<4;a++){
          const w=p.skin[4*i+a];
          // Split the stationary study anchor into two articulated legs.
          const leg=(v[11*i]<0?16:18);
          bones[4*j+a]=(w>>8)||leg;
          weights[4*j+a]=w&255;
        }
      }
      if(!features)for(let i=0;i<p.surface.length;i+=6){
        const [start,count,metal,rough,velvet]=p.surface.slice(i,i+5);
        for(let j=base+start;j<base+start+count;j++){
          finish[3*j]=Math.round(metal*255);
          finish[3*j+1]=Math.round(rough*255);
          finish[3*j+2]=Math.round(velvet*255);
        }
      }
      for(const idx of p.indices)ix.push(base+idx);
      base+=v.length/11;
    }
    let index=Uint32Array.from(ix);
    if(!features){
      const [reduced,error]=reduce.simplifyWithAttributes(index,pos,3,uv,2,[.38,.38],null,76500*3,1,['Prune']);
      assert.ok(error<.012 && reduced.length>110000);
      index=reduced;
    }
    const [map,size]=reduce.compactMesh(index);
    put(new Uint32Array([size,index.length]));
    const gather=(a,d,Type=a.constructor,k=1)=>{
      const dest=new Type(size*d);
      for(let i=0;i<n;i++)if(map[i]<size)for(let j=0;j<d;j++)dest[d*map[i]+j]=Math.round(a[d*i+j]*k);
      put(dest);
    };
    gather(pos,3,Int16Array,16384);
    gather(normal,3);gather(finish,3);
    if(features)for(const s of shapes)gather(s,3);
    else{
      gather(uv,2,Uint16Array,65535);
      gather(bones,4);gather(weights,4);
    }
    put(index);
    console.log(features?'Embroidery':'Character',size,'vertices',index.length/3,'triangles');
  }
  pack(doll.parts);pack(face.parts,true);
  writeFileSync(join(dir,'violet.bin'),Buffer.concat(buffers));
  await sharp(dye).resize(2048).webp({quality:94,smartSubsample:true}).toFile(join(dir,'violet.webp'));
}
export async function atelier(project,output){
  const stamp=createHash('sha256');
  for(const file of ['assets/yun-study/smooth.glb','tools/skin.mjs','tools/study-doll.mjs','tools/features.mjs','tools/web-doll.mjs']){
    stamp.update(readFileSync(join(project,file)));
  }
  const dir=join(output,'cast',stamp.digest('hex').slice(0,16));
  if(!existsSync(join(dir,'ready'))){
    mkdirSync(dir,{recursive:true});
    await assemble(dir);
    writeFileSync(join(dir,'ready'),'v1');
  }
  return {name:'playable-doll',
    resolveId(key){if(key==='virtual:atelier')return '\0'+key;},
    load(key){
      if(key!=='\0virtual:atelier')return;
      const url=name=>'import.meta.ROLLUP_FILE_URL_'+this.emitFile({type:'asset',name,source:readFileSync(join(dir,name))});
      return 'export const form='+url('violet.bin')+',atlas='+url('violet.webp')+';';
    }
  };
}
