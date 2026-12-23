// Fixed snapshots exercise changes of representation that aren't guaranteed
// to be in view during a two-client, randomly seeded browser test.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { Group, Mesh, MeshStandardMaterial, BoxGeometry, Texture } from 'three';
import { standIn } from '../echo/stand-in.ts';
import { makeCast } from '../web/render-dolls.js';
import {looks,lookOf} from '../online/roster.mjs';

function visibleParts(root) {
  const parts=[];
  root.traverseVisible(node=>{if(node.isMesh)parts.push(node);});
  return parts;
}

test('all human and infected GLBs have a texture and six named joints',()=>{
  const keys=[...looks,...[0,1,2].map(id=>lookOf({id,infected:true})),...[0,1].map(id=>lookOf({id,mother:true}))];
  assert.equal(new Set(keys).size,12);
  for(const key of keys){
    const file=readFileSync(new URL('../assets/portrait-cast/'+key+'.glb',import.meta.url));
    const gltf=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
    for(const name of ['body','head','leftArm','rightArm','leftLeg','rightLeg'])
      assert.ok(gltf.nodes.some(node=>node.name===name),key+' missing '+name);
    assert.ok(gltf.images.some(image=>gltf.bufferViews[image.bufferView]?.byteLength>1024),key);
    assert.ok(gltf.materials.some(m=>m.pbrMetallicRoughness?.baseColorTexture),key);
  }
});

test('shared GLB seats keep independent joint motion and flashes and swap without overlap',()=>{
  const cast=makeCast(()=>{},[new Group()]);
  const template=new Group(),geometry=new BoxGeometry(),map=new Texture();
  const material=new MeshStandardMaterial({map});
  const body=new Mesh(geometry,material);
  body.name='body';
  body.position.y=.7;
  template.add(body);
  for(const name of ['head','leftArm','rightArm','leftLeg','rightLeg','hairSwing']){
    const part=new Mesh(geometry,material);
    part.name=name;
    body.add(part);
  }
  const pose={id:1,hp:1,x:0,y:0,z:0,fx:0,fz:1,step:.5,speed:4,slot:0};
  cast.doll({...pose,flash:6},1/60,1,null,template);
  cast.doll({...pose,id:2,speed:0},1/60,1,null,template);
  const [first,second]=cast.root.children.map(node=>node.getObjectByName('body'));
  assert.equal(first.material.map,second.material.map);
  assert.equal(first.material.map,map);
  assert.equal(first.geometry,second.geometry);
  assert.ok(first.position.y>.69);
  assert.ok(first.material.emissive.r>second.material.emissive.r);
  assert.ok(first.getObjectByName('leftLeg').rotation.x>0);
  assert.equal(second.getObjectByName('leftLeg').rotation.x,0);
  let released=false;
  first.material.addEventListener('dispose',()=>released=true);
  cast.doll({...pose,infected:true},1/60,2,null,template.clone());
  assert.ok(released);
  assert.equal(cast.root.children.length,2);
  cast.dispose();
  assert.equal(cast.root.children.length,0);
  geometry.dispose();
  material.dispose();
  map.dispose();
});

test('missing assets share the same plain body across changes and resets',()=>{
  const cast=makeCast(()=>{},[new Group()]);
  const pose={x:0,y:0,z:1,fx:0,fz:1,hp:1,slot:0,step:.5,speed:4};
  for(let id=1;id<=8;id++)cast.doll({...pose,id,skin:id},1/60,1);
  assert.equal(cast.root.children.length,8);
  const [first,second]=cast.root.children;
  const initialSize=first.scale.x;
  for(const actor of cast.root.children){
    const parts=visibleParts(actor);
    assert.equal(parts.length,6);
    assert.ok(parts.every(part=>part.material.color.getHex()===standIn.blue && !part.material.map));
  }
  const infected={...pose,id:1,skin:1,infected:true,change:31,swing:11};
  cast.doll(infected,1/60,2);
  const current=visibleParts(first);
  assert.equal(current.length,6);
  assert.ok(current.every(part=>part.material.color.getHex()===standIn.green));
  assert.equal(visibleParts(second)[0].material.color.getHex(),standIn.blue);
  assert.ok(first.scale.y>initialSize);
  const infectedHeight=first.scale.y;
  cast.doll({...infected,mother:true},1/60,3);
  assert.ok(first.scale.y>infectedHeight);
  assert.equal(first.scale.x,first.scale.y*standIn.motherWidth);
  cast.hide();
  assert.equal(visibleParts(cast.root).length,0);
  cast.doll({...pose,id:1,skin:1},1/60,4);
  assert.equal(first.scale.x,initialSize);
  assert.equal(visibleParts(cast.root).length,6);
  assert.equal(visibleParts(first)[0].material.color.getHex(),standIn.blue);
  cast.dispose();
});

test('first-person infection keeps animated placeholders if the arm asset is unavailable',()=>{
  const cast=makeCast(()=>{},[]);
  const actor={infected:true,speed:0,step:0,swing:0};
  cast.firstPerson(actor,{slot:0},1);
  const parts=visibleParts(cast.foreground);
  assert.equal(parts.length,2);
  assert.ok(parts.every(part=>part.material.color.getHex()===standIn.green && !part.material.map));
  const rest=parts[0].parent.position.clone();
  cast.firstPerson({...actor,mother:true,swing:9},{slot:0},1);
  assert.ok(parts[0].parent.position.distanceTo(rest)>.01);
  assert.deepEqual(visibleParts(cast.foreground),parts);
  cast.dispose();
});
