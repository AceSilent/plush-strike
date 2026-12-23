import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import sharp from 'sharp';

const cast=new URL('../../assets/portrait-cast/',import.meta.url);
const art=new URL('../../docs/character-art/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',cast)));
const sources={
  'yun-wave':['yun'], 'fox-exchange':['fox_gr','fox_bl'], 'rose-zero':['rose','zero'],
  'swat-omoh':['swat','omoh'], 'bio-trio':['titan','red','nurse'], 'bio-first':['titan_b','nurse_b'],
};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} differs from ${b}`);
const list=Object.values(sources).flat().sort();

test('the six selected portraits account for every exported model',()=>{
  assert.deepEqual(Object.keys(manifest).sort(),list);
  assert.deepEqual(readdirSync(cast).filter(f=>f.endsWith('.glb')).sort(),list.map(id=>id+'.glb').sort());
  assert.equal(new Set(list.map(id=>manifest[id].sha256)).size,12);
  const references=new Set();
  for(const [name,ids] of Object.entries(sources)){
    const reference=hash(readFileSync(new URL(name+'.png',art)));
    references.add(reference);
    for(const id of ids){
      assert.equal(manifest[id].source,name,id);
      assert.equal(manifest[id].reference,reference,id+' needs rebuilding from '+name);
    }
  }
  assert.equal(references.size,6);
});

// Read the tightly packed GLB profile emitted by the portrait exporter directly,
// so a loader cannot silently repair bad offsets, transforms or triangle indices.
function parse(file){
  assert.equal(file.toString('ascii',0,4),'glTF');
  assert.equal(file.readUInt32LE(4),2);
  assert.equal(file.readUInt32LE(8),file.length);
  const end=20+file.readUInt32LE(12);
  assert.equal(end%4,0);
  assert.equal(file.toString('ascii',16,20),'JSON');
  assert.equal(file.readUInt32LE(end+4),0x004e4942);
  const doc=JSON.parse(file.subarray(20,end));
  const bin=file.subarray(end+8);
  assert.equal(file.readUInt32LE(end),bin.length);
  assert.deepEqual(doc.buffers,[{byteLength:bin.length}]);
  function view(index){
    const {buffer,byteOffset=0,byteLength,byteStride}=doc.bufferViews[index];
    assert.equal(buffer,0);
    assert.equal(byteStride,undefined);
    assert.ok(byteOffset>=0 && byteOffset%4===0 && byteLength>0 && byteOffset+byteLength<=bin.length);
    return bin.subarray(byteOffset,byteOffset+byteLength);
  }
  function read(index,width){
    const {type,count,componentType,bufferView,byteOffset=0}=doc.accessors[index];
    assert.equal(type,['','SCALAR','VEC2','VEC3'][width]);
    assert.ok(Number.isInteger(count) && count>0);
    assert.ok(width===1?[5123,5125].includes(componentType):componentType===5126);
    const ArrayType={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[componentType];
    const bytes=view(bufferView),length=count*width;
    assert.ok(byteOffset>=0 && byteOffset+length*ArrayType.BYTES_PER_ELEMENT<=bytes.length);
    const result=new ArrayType(bytes.buffer,bytes.byteOffset+byteOffset,length);
    assert.ok(result.every(Number.isFinite),'non-finite accessor '+index);
    return result;
  }
  return {doc,view,read};
}

// Summing signed tetrahedra detects flat geometry and reversed winding, even
// when the mesh's axis-aligned bounding box appears to have depth.
function volume(x,indices){
  assert.equal(indices.length%3,0);
  assert.ok(indices.every(i=>3*i<x.length),'out-of-range triangle index');
  let sum=0;
  for(let t=0;t<indices.length;t+=3){
    const a=3*indices[t],b=3*indices[t+1],c=3*indices[t+2];
    const u=x[b]-x[a],v=x[b+1]-x[a+1],w=x[b+2]-x[a+2];
    const i=x[c]-x[a],j=x[c+1]-x[a+1],k=x[c+2]-x[a+2];
    const nx=v*k-w*j,ny=w*i-u*k,nz=u*j-v*i;
    assert.ok(nx*nx+ny*ny+nz*nz>1e-22,'collapsed triangle '+t/3);
    sum+=x[a]*nx+x[a+1]*ny+x[a+2]*nz;
  }
  return sum/6;
}

for(const id of list)test(id+' has a self-contained textured 3D rig',async()=>{
  const meta=manifest[id],file=readFileSync(new URL(id+'.glb',cast));
  assert.equal(file.length,meta.bytes);
  assert.equal(hash(file),meta.sha256);
  const {doc,view,read}=parse(file);
  assert.equal(doc.scenes[doc.scene].name,id);
  assert.equal(doc.materials.length,meta.materials);
  assert.equal(doc.textures.length,meta.textures);
  assert.equal(doc.textures.length,1);
  const image=doc.images[doc.textures[0].source];
  assert.equal(image.uri,undefined);
  assert.equal(image.mimeType,'image/png');
  const {info}=await sharp(view(image.bufferView)).raw().toBuffer({resolveWithObject:true});
  assert.ok(info.width>=512 && info.height>=512 && info.channels>=3);

  const nodes=doc.nodes, names=indices=>indices.map(i=>nodes[i].name).sort();
  assert.deepEqual(names(doc.scenes[doc.scene].nodes),['body']);
  const bones=['body','head','leftArm','leftLeg','rightArm','rightLeg'];
  if(id==='yun')bones.push('gaze');
  if(id==='yun'||id==='nurse_b')bones.push('hairSwing');
  assert.deepEqual(nodes.map(n=>n.name).sort(),bones.sort());
  assert.equal(meta.nodes.length,nodes.length);
  const min=[Infinity,Infinity,Infinity],max=min.map(v=>-v);
  let vertices=0,triangles=0;
  function visit(index,parent){
    const {name,mesh,translation,children=[]}=nodes[index];
    // Echo instantiates nodes in index order. A child preceding its parent
    // would animate around the world origin instead of the intended joint.
    assert.ok(children.every(i=>i>index),name+' must precede its children');
    assert.ok(!nodes[index].matrix && !nodes[index].rotation && !nodes[index].scale);
    assert.deepEqual(names(children),name==='body'?['head','leftArm','leftLeg','rightArm','rightLeg']:
      name==='head'?bones.filter(n=>n==='hairSwing'||n==='gaze').sort():[]);
    const pivot=parent.map((p,d)=>p+translation[d]);
    const bind=meta.nodes.find(n=>n.name===name);
    pivot.forEach((x,d)=>near(x,bind.pivot[d]));
    const part=doc.meshes[mesh];
    assert.equal(part.name,name);
    let signedVolume=0,textured=false;
    for(const {attributes:a,indices,material,mode=4} of part.primitives){
      assert.equal(mode,4);
      const x=read(a.POSITION,3),n=read(a.NORMAL,3),uv=read(a.TEXCOORD_0,2);
      const rgb=read(a.COLOR_0,3),ix=read(indices,1);
      assert.equal(n.length,x.length);
      assert.equal(uv.length*3,x.length*2);
      assert.equal(rgb.length,x.length);
      assert.ok(uv.every(c=>c>=0 && c<=1) && rgb.every(c=>c>=0 && c<=1));
      const map=doc.materials[material].pbrMetallicRoughness.baseColorTexture;
      if(map){
        assert.equal(map.index,0);
        let area=0;
        for(let i=0;i<ix.length;i+=3){
          const a=ix[i]*2,b=ix[i+1]*2,c=ix[i+2]*2;
          area+=Math.abs((uv[b]-uv[a])*(uv[c+1]-uv[a+1])-(uv[c]-uv[a])*(uv[b+1]-uv[a+1]));
        }
        assert.ok(area>1e-7,'collapsed UV chart');
        textured=true;
      }
      const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
      for(let i=0;i<x.length;i+=3){
        near(Math.hypot(n[i],n[i+1],n[i+2]),1);
        for(let d=0;d<3;d++){
          lo[d]=Math.min(lo[d],x[i+d]);
          hi[d]=Math.max(hi[d],x[i+d]);
        }
      }
      const attr=doc.accessors[a.POSITION];
      for(let d=0;d<3;d++){
        near(lo[d],attr.min[d]); near(hi[d],attr.max[d]);
        min[d]=Math.min(min[d],pivot[d]+lo[d]);
        max[d]=Math.max(max[d],pivot[d]+hi[d]);
      }
      signedVolume+=volume(x,ix);
      vertices+=x.length/3;
      triangles+=ix.length/3;
    }
    assert.ok(textured && signedVolume>1e-5,name+' needs textured, outward-facing geometry');
    for(const child of children)visit(child,pivot);
  }
  visit(doc.scenes[doc.scene].nodes[0],[0,0,0]);
  assert.equal(vertices,meta.vertexCount);
  assert.equal(triangles,meta.triangleCount);
  min.forEach((v,d)=>near(v,meta.bounds.min[d]));
  max.forEach((v,d)=>near(v,meta.bounds.max[d]));
  assert.ok(Math.abs(min[1])<.01 && Math.abs(max[1]-1.48)<.01,'floor or height changed');
  assert.ok(max[0]-min[0]>.45 && max[2]-min[2]>.3,'flattened silhouette');
});

// Read the actual face UVs from the exported model. Dark embroidery at eye
// level should stay on the front, with an unmarked cheek before each ear.
test('yun eyes sit in front of the cheeks on a shared baseline',async()=>{
  const {doc,view,read}=parse(readFileSync(new URL('yun.glb',cast)));
  const head=doc.meshes.find(mesh=>mesh.name==='head');
  const gaze=doc.meshes.find(mesh=>mesh.name==='gaze');
  const {attributes:a,targets}=gaze.primitives[0];
  assert.deepEqual(gaze.weights,[0,0,0]);
  const [blink,side,down]=targets.map(t=>read(t.POSITION,3));
  const pos=read(a.POSITION,3),uv=read(a.TEXCOORD_0,2);
  const image=doc.images[doc.textures[0].source];
  const {data,info:{width,height,channels}}=await sharp(view(image.bufferView)).raw().toBuffer({resolveWithObject:true});
  // The head itself must have no painted eyes left when the lids close.
  const skin=head.primitives[0].attributes;
  const xyz=read(skin.POSITION,3),atlas=read(skin.TEXCOORD_0,2);
  for(let i=0;i<xyz.length/3;i++){
    if(xyz[i*3+1]<.066||xyz[i*3+1]>.108||xyz[i*3+2]<.16)continue;
    const u=Math.floor(atlas[2*i]*width),v=Math.floor(atlas[2*i+1]*height);
    assert.ok(data[(v*width+u)*channels]>150,'old iris visible through blink');
  }
  const eyes=[[],[]];
  for(let i=0;i<pos.length/3;i++){
    const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2];
    if(y<.045||y>.116)continue;
    const u=Math.floor(uv[2*i]*width),v=Math.floor(uv[2*i+1]*height);
    if(data[(v*width+u)*channels]>=140)continue;
    const k=i*3;
    eyes[Number(x>0)].push({x,y,z,closed:y+blink[k+1],dx:side[k],dy:down[k+1]});
  }
  const mean=(points,axis)=>points.reduce((s,p)=>s+p[axis],0)/points.length;
  for(const eye of eyes){
    assert.ok(eye.length>=12,'missing dark embroidered iris or lash');
    const extent=axis=>Math.max(...eye.map(p=>p[axis]))-Math.min(...eye.map(p=>p[axis]));
    assert.ok(extent('closed')<.35*extent('y'),'iris does not close with the lid');
    assert.ok(mean(eye,'dx')>.007&&mean(eye,'dy')<-.002,'pupil not following gaze target');
    assert.ok(eye.every(p=>p.z>.16&&Math.abs(p.x)<.17),'eye wraps around to the temple');
  }
  const separation=mean(eyes[1],'x')-mean(eyes[0],'x');
  assert.ok(separation>.15&&separation<.226,'eye spacing in metres');
  // Allow the mild tilt of the entire head, without a second baked-in tilt.
  assert.ok(Math.abs(mean(eyes[0],'y')-mean(eyes[1],'y'))<.016,'uneven eye height');
});

// Geometry in the bind pose, independent of camera perspective and heading.
// Use the crown and chin, excluding the long curl draped over the shoulder.
test('yun keeps her head proportions and low swept part',()=>{
  const {doc,read}=parse(readFileSync(new URL('yun.glb',cast)));
  const [skin,hair]=doc.meshes.find(mesh=>mesh.name==='head').primitives;
  const chin=doc.accessors[skin.attributes.POSITION].min[1];
  const crown=doc.accessors[hair.attributes.POSITION].max[1];
  const height=crown-chin,body=manifest.yun.bounds;
  const ratio=(body.max[1]-body.min[1])/height;
  assert.ok(ratio>3.12&&ratio<3.38,'check the crown-to-chin height in the neutral pose');
  const strands=read(hair.attributes.POSITION,3);
  let hairline=Infinity;
  for(let i=0;i<strands.length;i+=3){
    if(Math.abs(strands[i])<.022&&strands[i+2]>.19)
      hairline=Math.min(hairline,strands[i+1]);
  }
  const part=(crown-hairline)/height;
  assert.ok(part>.38&&part<.465,'the low, off-centre root must frame the forehead');
});
