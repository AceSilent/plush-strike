// Packs the shared harbour surfaces for the native client's GLB.
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { harborParts, kinds, surfaceMaps } from '../web/harbor-mesh.js';

export async function harborMesh(arena){
  const textures=[],finish={};
  for(const [k,kind] of Object.entries(kinds)){
    const at=textures.length;
    if(!kind.flat){
      const {size,rgb,normal,orm}=surfaceMaps(k);
      textures.push(...[rgb,normal,orm].filter(Boolean).map(async bytes=>({
        png:await sharp(bytes,{raw:{width:size,height:size,channels:3}}).png({compressionLevel:8}).toBuffer(),wrapS:10497,wrapT:10497})));
    }
    finish[k]={...(kind.flat?{}:kind.plain?{normal:at}:{texture:at,normal:at+1,surface:at+2}),
      metallic:.008,roughness:kind.flat||kind.plain?kind.rough:1,sheen:k==='leaf'||k==='grass'?[.05,.07,.02]:k==='cloth'?[.05,.05,.05]:[0,0,0],
      sheenRoughness:.7,fuzz:0,emissive:[0,0,0],doubleSided:false};
  }
  const {ids,parts}=harborParts(arena);
  assert(ids.length>500&&new Set(ids).size===ids.length);
  return {name:'harbor',ids,textures:await Promise.all(textures),
    parts:parts.map(({key,batches})=>({joint:'harbor-'+key,pivot:[0,0,0],
      batches:batches.map(({skin,vertices,indices})=>({finish:finish[skin],vertices,indices}))}))};
}
