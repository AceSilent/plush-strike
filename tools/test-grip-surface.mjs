// Run with node tools/test-grip-surface.mjs. Test the generated mesh itself,
// independently of the seven characters' pose targets in test-hand-pose.ts.
import assert from 'node:assert/strict';
import {fieldGloves} from '../web/field-gloves.js';
import {Raycaster,Vector3} from 'three';
import {equipmentModels} from './native-equipment.mjs';

const baked=(await equipmentModels()).find(model=>model.name==='mitts');
assert.deepEqual(baked.parts.map(part=>part.joint),['grasp','support','rightGlove','leftGlove']);
for(const [index,group] of [...fieldGloves(),...fieldGloves(true)].entries()){
  const node=baked.parts[index],main=index%2===0;
  const components=[];
  for(const [i,mesh] of group.children.entries()){
    const g=mesh.geometry,{position:p,normal:n}=g.attributes;
    const batch=node.batches[i],ix=g.index.array;
    assert.equal(batch.vertices.length,p.count*11);
    assert.deepEqual(batch.indices,ix);
    const parents=Array.from({length:p.count},(_,j)=>j);
    function root(j){
      while(parents[j]!==j){parents[j]=parents[parents[j]];j=parents[j];}
      return j;
    }
    for(let j=0;j<ix.length;j+=3){
      const [a,b,c]=[ix[j],ix[j+1],ix[j+2]];
      parents[root(a)]=root(b);parents[root(c)]=root(b);
    }
    const parts=new Map();
    for(let j=0;j<p.count;j++){
      assert.ok(Math.abs(Math.hypot(n.getX(j),n.getY(j),n.getZ(j))-1)<1e-4);
      const id=root(j);
      if(!parts.has(id))parts.set(id,{mesh,id,vertices:0});
      parts.get(id).vertices++;
      const k=j*11;
      assert.equal(batch.vertices[k],p.getX(j));
      assert.equal(batch.vertices[k+1],p.getY(j));
      assert.equal(batch.vertices[k+2],p.getZ(j));
    }
    for(const part of parts.values())components.push({...part,root});
  }
  // Cloth cuffs, piping and seams can be separate. The thumb, fingers,
  // palm and wrist must all meet the same continuous mesh from both sides.
  components.sort((a,b)=>b.vertices-a.vertices);
  const {mesh,root,id}=components[0];
  const points=main?
    [[-1,25,-7],[-1,4,43],[1,-22,43],[1,6,-17],[1,-27,12]]:
    [[-1,27,-20],[-1,4,16],[-1,-21,32],[1,14,-30],[1,12,20]];
  for(const [side,y,z] of points){
    const origin=new Vector3(side*.13,y/1000,z/1000);
    const ray=new Raycaster(origin,new Vector3(-side,0,0));
    const hit=ray.intersectObject(mesh,false).find(h=>side*h.point.x>0&&root(h.face.a)===id);
    assert.ok(hit,node.joint+' missing surface near '+[side,y,z]);
  }
  console.log(node.joint,components[0].vertices,'connected glove vertices, web and native coordinates agree');
}
