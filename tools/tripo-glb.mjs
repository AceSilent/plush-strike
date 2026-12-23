// Offline conversion of this particular single-mesh, embedded-texture Tripo export.
// Preserve the full source in Downloads and store a portable GLB with its original maps.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { inspectDoll } from './inspect-doll.mjs';

export function readMesh(file) {
  const report = inspectDoll(file);
  assert.equal(report.sections.length,1);
  assert.equal(report.skins,0);
  assert.equal(report.extensions.length,0);
  const bytes = readFileSync(file), end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString('utf8',20,end));
  assert.equal(bytes.toString('ascii',end+4,end+8),'BIN\0');
  assert.equal(doc.nodes.length,1);
  assert.ok(!['matrix','scale','translation','rotation'].some(k => k in doc.nodes[0]));
  const views = doc.bufferViews.map(v => {
    assert.ok(v.buffer===0 && !v.byteStride && !doc.buffers[0].uri);
    const start = end+8+(v.byteOffset??0);
    assert.ok(start>=end+8 && start+v.byteLength<=bytes.length);
    return bytes.subarray(start,start+v.byteLength);
  });
  function array(id,width) {
    const a=doc.accessors[id], b=views[a.bufferView];
    assert.ok(!a.sparse && !a.byteOffset && a.componentType===(width===1?5125:5126));
    assert.equal(b.length,a.count*width*4);
    return new (width===1 ? Uint32Array : Float32Array)(b.buffer,b.byteOffset,a.count*width);
  }
  const p=doc.meshes[0].primitives[0], a=p.attributes;
  const pos=array(a.POSITION,3), normals=array(a.NORMAL,3), uv=array(a.TEXCOORD_0,2), indices=array(p.indices,1);
  const mat=doc.materials[p.material].pbrMetallicRoughness;
  const image=tex=>views[doc.images[doc.textures[tex.index].source].bufferView];
  return {doc,views,p,pos,normals,uv,indices,dye:image(mat.baseColorTexture),rm:image(mat.metallicRoughnessTexture)};
}

export function saveMesh(mesh,path) {
  const {doc,views,p,pos,normals,uv,indices}=mesh;
  function set(id,values){
    const a=doc.accessors[id];
    views[a.bufferView]=Buffer.from(values.buffer,values.byteOffset,values.byteLength);
    if(a.type==='SCALAR') {
      a.count=values.length; a.min=[0]; a.max=[pos.length/3-1];
      return;
    }
    const stride=a.type==='VEC2'?2:3;
    a.count=values.length/stride;
    a.min=Array(stride).fill(Infinity); a.max=Array(stride).fill(-Infinity);
    for(let i=0;i<values.length;i++){
      const axis=i%stride;
      a.min[axis]=Math.min(a.min[axis],values[i]);
      a.max[axis]=Math.max(a.max[axis],values[i]);
    }
  }
  set(p.attributes.POSITION,pos); set(p.attributes.NORMAL,normals);
  set(p.attributes.TEXCOORD_0,uv); set(p.indices,indices);
  let offset=0;
  for(const [i,b] of views.entries()){
    const v=doc.bufferViews[i];
    v.byteOffset=offset; v.byteLength=b.length; offset+=(b.length+3)&~3;
  }
  doc.buffers[0].byteLength=offset;
  const json=Buffer.from(JSON.stringify(doc)), n=(json.length+3)&~3;
  const bytes=Buffer.alloc(28+n+offset);
  bytes.write('glTF'); bytes.writeUInt32LE(2,4); bytes.writeUInt32LE(bytes.length,8);
  bytes.writeUInt32LE(n,12); bytes.write('JSON',16); bytes.fill(32,20,20+n); json.copy(bytes,20);
  bytes.writeUInt32LE(offset,20+n); bytes.write('BIN\0',24+n);
  views.forEach((b,i)=>b.copy(bytes,28+n+doc.bufferViews[i].byteOffset));
  writeFileSync(path,bytes);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const dense=process.argv.includes('--dense');
  const source=process.argv[2], target=new URL('../assets/yun-study/'+(dense?'dense':'study')+'.glb',import.meta.url);
  assert.ok(source && pathToFileURL(source).href!==target.href);
  const m=readMesh(source);
  const lib=resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine','node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js');
  const {MeshoptSimplifier}=await import(pathToFileURL(lib).href);
  assert.equal(m.indices.length,4897074*3,'Use the original 4K Tripo export');
  await MeshoptSimplifier.ready;
  // Preserve UV seams across hair, lashes and metallic trim.
  const [ix,error]=MeshoptSimplifier.simplifyWithAttributes(m.indices,m.pos,3,m.uv,2,[.25,.25],null,(dense?310000:52000)*3,1,['Prune']);
  const [remap,n]=MeshoptSimplifier.compactMesh(ix);
  assert.ok(error<.004 && n<(dense?265000:55000) && ix.length>100000);
  function gather(src,stride){
    const dst=new Float32Array(n*stride);
    for(let i=0;i<remap.length;i++){
      const j=remap[i];
      if(j<n) for(let k=0;k<stride;k++) dst[j*stride+k]=src[i*stride+k];
    }
    return dst;
  }
  saveMesh({...m,indices:ix,pos:gather(m.pos,3),normals:gather(m.normals,3),uv:gather(m.uv,2)},target);
  console.log({triangles:ix.length/3,vertices:n,error});
}
