// GLB 2.0 writer for rigid scenery and dolls, including weighted actors.
// A weighted actor may also carry `rigid` parts that stay outside its skin.
// Vertex layout in memory: x y z nx ny nz u v linear-R G B.
import assert from 'node:assert/strict';

function material(f) {
  const { texture, metallic, roughness, emissive, sheen, sheenRoughness, fuzz, doubleSided, face } = f;
  const values = [metallic, roughness, ...emissive, ...sheen, sheenRoughness, fuzz];
  assert(values.every(n => Number.isFinite(n) && n >= 0 && n <= 1), 'Invalid material factors');
  const pbrMetallicRoughness = { metallicFactor: metallic, roughnessFactor: roughness };
  if (texture !== undefined) pbrMetallicRoughness.baseColorTexture = { index: texture };
  if (f.surface !== undefined) pbrMetallicRoughness.metallicRoughnessTexture = { index: f.surface };
  const m = { pbrMetallicRoughness, doubleSided, emissiveFactor: emissive };
  if (f.normal !== undefined) m.normalTexture = { index: f.normal };
  if (sheen.some(x => x > 0)) {
    m.extensions = { KHR_materials_sheen: { sheenColorFactor: sheen, sheenRoughnessFactor: sheenRoughness } };
  }
  if (fuzz > 0) m.extras = { shading: 'cloth', fuzz, subsurface: f.subsurface ?? .18,
    subsurfaceColor:f.subsurfaceColor, fabricScale: f.fabricScale ?? 14 };
  if (f.cutoff!==undefined) {
    assert(Number.isFinite(f.cutoff)&&f.cutoff>0&&f.cutoff<1&&texture!==undefined,'Invalid cloth mask');
    m.alphaMode='MASK';
    m.alphaCutoff=f.cutoff;
  }
  if (face) m.name = 'portrait';
  return m;
}

const align = n => (n + 3) & ~3;
const unit = v => v.map(c => c / Math.hypot(...v));
const isFiniteList = a => a.every(Number.isFinite);

export function packGlb({ name, parts, textures, skeleton }) {
  const doc = {
    asset: { version: '2.0', generator: 'Plush Strike offline model builder' },
    scene: 0, scenes: [{ name, nodes: [] }], nodes: [], meshes: [], materials: [],
    samplers: [], textures: [], images: [], accessors: [], bufferViews: [], buffers: [],
  };
  const chunks = [];
  let size = 0, vertexCount = 0, triangleCount = 0;
  function view(data, target) {
    const index = doc.bufferViews.length;
    assert(data.byteLength > 0, 'Empty data');
    doc.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: data.byteLength, target });
    chunks.push(Buffer.from(data.buffer, data.byteOffset, data.byteLength));
    size += data.byteLength;
    chunks.push(Buffer.alloc(align(size) - size));
    size = align(size);
    return index;
  }
  for (const { png, wrapS, wrapT } of textures) {
    const data = Buffer.isBuffer(png) ? png : Buffer.from(png, 'base64');
    assert.equal(data.readUInt32BE(), 0x89504e47);
    const i = doc.images.length;
    doc.images.push({ bufferView: view(data), mimeType: 'image/png' });
    doc.samplers.push({ wrapS, wrapT, magFilter: 9729, minFilter: 9987 });
    doc.textures.push({ source: i, sampler: i });
  }
  function accessor(data, dimension, min, max, normalized) {
    const index = doc.accessors.length;
    const indices = dimension === 1;
    const componentType = data instanceof Uint8Array ? 5121 : data instanceof Uint16Array ? 5123 :
      data instanceof Uint32Array ? 5125 : 5126;
    const type = {1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[dimension];
    doc.accessors.push({ bufferView: view(data, dimension===16 ? undefined : indices ? 34963 : 34962),
      count: data.length / dimension, componentType, type, min, max, normalized });
    return index;
  }
  const materialIds = new Map();
  const bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (const { joint, pivot, parent, batches, weights, instance, rigid } of parts) {
    const skinned=skeleton&&!rigid;
    assert(pivot.length === 3 && isFiniteList(pivot) && batches.length > 0, joint);
    const primitives = [];
    const node = doc.nodes.length;
    let translation = pivot;
    if (parent !== undefined) {
      // Pivots and vertex bounds are in the bind pose's model space. glTF
      // needs the translation relative to the immediate parent instead.
      const p = parts.findIndex(part => part.joint === parent);
      assert(p >= 0 && p < node && !skeleton && !instance, 'Bad rigid parent for ' + joint);
      (doc.nodes[p].children ??= []).push(node);
      translation = pivot.map((v, i) => v - parts[p].pivot[i]);
    } else doc.scenes[0].nodes.push(node);
    doc.nodes.push({ name: joint, translation, mesh: doc.meshes.length, skin:skinned?0:undefined });
    if(instance){
      // A second independently morphable node reuses the same GLB accessors.
      doc.scenes[0].nodes.push(node+1);
      doc.nodes.push({...doc.nodes[node],name:instance});
    }
    doc.meshes.push({ name: joint, primitives, weights });
    const groups = new Map();
    for (const batch of batches) {
      const key = JSON.stringify(batch.finish);
      if (!materialIds.has(key)) {
        for (const tex of [batch.finish.texture,batch.finish.surface,batch.finish.normal]) {
          assert(tex === undefined || doc.textures[tex], 'Missing texture');
        }
        materialIds.set(key, doc.materials.length);
        doc.materials.push(material(batch.finish));
      }
      const id = materialIds.get(key);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(batch);
    }
    for (const [id, list] of groups) {
      const count = list.reduce((sum,b) => sum + b.vertices.length / 11, 0);
      const indexCount = list.reduce((sum,b) => sum + b.indices.length, 0);
      const xyz = new Float32Array(count * 3), normal = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2), rgb = new Float32Array(count * 3);
      const indices = count < 65536 ? new Uint16Array(indexCount) : new Uint32Array(indexCount);
      const joints=skinned?new Uint8Array(count*4):null;
      const influence=skinned?new Uint8Array(count*4):null;
      const offsets=weights?.map(()=>new Float32Array(count*3));
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      let dst = 0, cursor = 0;
      for (const { vertices: v, indices: ix, skin, shapes } of list) {
        assert(v.length % 11 === 0 && isFiniteList(v) && ix.length > 0 && ix.length % 3 === 0, joint);
        if(skinned){
          assert.equal(skin.length,v.length/11*4);
          for(let j=0;j<skin.length;j+=4){
            let sum=0;
            for(let k=0;k<4;k++){
              const pair=skin[j+k],bone=pair>>>8;
              assert(Number.isInteger(pair)&&bone<skeleton.length,'Bad skin weight');
              joints[dst*4+j+k]=bone;
              sum+=influence[dst*4+j+k]=pair&255;
            }
            assert.equal(sum,255,'Unnormalised skin weights');
          }
        }
        offsets?.forEach((target,k)=>{
          assert.equal(shapes[k].length,v.length/11*3);
          assert(isFiniteList(shapes[k]));
          target.set(shapes[k],dst*3);
        });
        for (const i of ix) {
          assert(Number.isInteger(i) && i >= 0 && i < v.length / 11, 'Invalid triangle');
          indices[cursor++] = dst + i;
        }
        for (let i = 0; i < v.length; i += 11, dst++) {
          const n = unit([v[i+3],v[i+4],v[i+5]]);
          assert(isFiniteList(n), 'Invalid normal in ' + joint);
          uv[2*dst] = v[i+6]; uv[2*dst+1] = v[i+7];
          for (let d = 0; d < 3; d++) {
            const p = 3 * dst + d;
            xyz[p] = v[i+d];
            normal[p] = n[d];
            rgb[p] = v[i+8+d];
            assert(rgb[p] >= 0 && rgb[p] <= 1, 'Invalid linear dye');
            min[d] = Math.min(min[d], xyz[p]); max[d] = Math.max(max[d], xyz[p]);
            bounds.min[d] = Math.min(bounds.min[d], xyz[p] + pivot[d]);
            bounds.max[d] = Math.max(bounds.max[d], xyz[p] + pivot[d]);
          }
        }
      }
      vertexCount += count;
      triangleCount += indexCount / 3;
      const attributes={ POSITION: accessor(xyz, 3, min, max), NORMAL: accessor(normal, 3),
        TEXCOORD_0: accessor(uv, 2), COLOR_0: accessor(rgb, 3) };
      if(skinned){
        attributes.JOINTS_0=accessor(joints,4);
        attributes.WEIGHTS_0=accessor(influence,4,undefined,undefined,true);
      }
      const targets=offsets?.map(data=>{
        const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
        for(let i=0;i<data.length;i++){
          lo[i%3]=Math.min(lo[i%3],data[i]);
          hi[i%3]=Math.max(hi[i%3],data[i]);
        }
        return {POSITION:accessor(data,3,lo,hi)};
      });
      primitives.push({attributes,indices:accessor(indices,1),material:id,targets});
    }
  }
  if(skeleton){
    assert(skeleton.length>0&&skeleton.length<=256);
    const first=doc.nodes.length;
    const inverse=new Float32Array(16*skeleton.length);
    doc.scenes[0].nodes.push(first);
    for(const [i,{name,parent,pivot}] of skeleton.entries()){
      assert(i===0?parent===-1:parent>=0&&parent<i);
      const translation=pivot.map((v,d)=>v-(skeleton[parent]?.pivot[d]??0));
      doc.nodes.push({name,translation});
      if(parent>=0)(doc.nodes[first+parent].children??=[]).push(first+i);
      inverse.set([1,0,0,0,0,1,0,0,0,0,1,0,-pivot[0],-pivot[1],-pivot[2],1],16*i);
    }
    doc.skins=[{joints:skeleton.map((_,i)=>first+i),skeleton:first,inverseBindMatrices:accessor(inverse,16)}];
  }
  if (doc.materials.some(m => m.extensions)) doc.extensionsUsed = ['KHR_materials_sheen'];
  doc.buffers.push({ byteLength: size });
  const json = Buffer.from(JSON.stringify(doc));
  const prefix = Buffer.alloc(20 + align(json.length) + 8, 0x20);
  prefix.writeUInt32LE(0x46546c67, 0);
  prefix.writeUInt32LE(2, 4);
  prefix.writeUInt32LE(prefix.length + size, 8);
  prefix.writeUInt32LE(align(json.length), 12);
  prefix.writeUInt32LE(0x4e4f534a, 16);
  json.copy(prefix, 20);
  prefix.writeUInt32LE(size, prefix.length - 8);
  prefix.writeUInt32LE(0x004e4942, prefix.length - 4);
  return {
    bytes: Buffer.concat([prefix, ...chunks]),
    stats: { vertexCount, triangleCount, bounds, materials: doc.materials.length, textures: textures.length,
      nodes: parts.map(({ joint, pivot }) => ({ name: joint, pivot })) },
  };
}
