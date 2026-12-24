import assert from 'node:assert/strict';
import { initSim, SceneGraph, SPHERE, type Scene, type WindowScene } from '../.echo/sdk.ts';
import { game } from './native.ts';
import { game as source } from './game.ts';
import { drawHud } from './native-hud.ts';
import { arenaModels, nativeArena } from './native-arena.ts';
import { skyMap } from './native-light.ts';
import { stages } from './classic.ts';
import { firstId } from './harbor-scene.ts';
import { cast, models as dolls } from './native-dolls.ts';
import {equipmentAssets} from './native-props.ts';
import { nativePaws,infectedArms } from './native-paws.ts';
import { standIn } from './stand-in.ts';
import { costumeFor, portraits } from './portrait-cast.ts';
import { weapons } from './equipment.ts';
import type { Input } from './kit.ts';

await initSim();
const idle: Input = {moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
assert.notEqual(game.painter,source.painter);
assert.deepEqual(dolls,['dolls/violet.glb',...portraits]);
assert.equal(new Set(portraits).size,12);
assert.deepEqual(Array.from({length:7},(_,i)=>costumeFor(i,0)),['yun','fox_gr','fox_bl','rose','zero','swat','omoh']);
assert.deepEqual([0,1,2].map(i=>costumeFor(i,5)),['red','nurse','nurse_b']);
assert.deepEqual([0,1].map(i=>costumeFor(i,4)),['titan','titan_b']);
assert.deepEqual(game.models,[...dolls,...arenaModels,...equipmentAssets]);
assert.equal(new Set(game.models).size,13 + arenaModels.length + weapons.length + 1);
assert.equal(game.controls.keys.actions.MouseRight,'focus');
assert.equal(game.controls.pointer.lock,true);
assert.deepEqual(game.controls.heldActions,['fire']);
assert.notDeepEqual(skyMap(false), skyMap(true));
assert.equal(skyMap(false,false,true),skyMap(false,false,true));
assert.ok(skyMap(false,false,true).length>1024*512*4);

for (const stage of [0,1,2,3,4] as const) {
  const moon=stage!==0;
  const hdr=skyMap(moon);
  const header='#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 192 +X 384\n';
  assert.equal(Buffer.from(hdr.buffer,hdr.byteOffset,header.length).toString('ascii'),header);
  assert.equal(hdr.length,header.length+384*192*4);
  assert.equal(hdr,skyMap(moon));
  for (let i=header.length+3; i<hdr.length; i+=4) assert.ok(hdr[i]!>=116 && hdr[i]!<=132);
  const surface = nativeArena({ model: (asset: string) => {
    assert.ok(arenaModels.includes(asset));
    return {nodes:[]};
  }} as unknown as Scene, new SceneGraph(), stage);
  if (surface) {
    // Only baked architecture may disappear from the original draw stream.
    let count = 0;
    stages[stage]!.draw(({id,mesh,glow}) => {
      if (!surface(id)) return;
      assert.ok(!glow && (stage===4 ? id>=firstId : ((id>=30005 && id<36800)||(id>=26500 && id<29500)) && mesh==='cube'));
      count++;
    });
    assert.ok(count>500);
    assert.ok(!surface(36800) && !surface(29999));
  }
  const world = game.create(7), expected = source.create(7);
  try {
    for (let tick=0;tick<1201;tick++) {
      const frame: Input = {...idle,moveZ:tick<34?-1:0};
      const next: Input = tick===0 && stage===4 ? frame : tick===0 && !stage ? {...frame,sunCourt:true} : tick===0 && stage===3 ? {...frame,silentVillage:true} : tick===0 && stage===2 ? {...frame,bellStreet:true} : tick===0 && moon ? {...frame,moonHouse:true} :
        tick===3 ? {...frame,camera:true} : tick===13 ? {...frame,slot4:true} : frame;
      game.step(world,next);
      source.step(expected, tick===0 && stage===4 ? {...next,live:true,harbor:true} : {...next,live:true});
      if (tick===4) assert.equal(game.describe(world).lens?.first,false);
      if (tick===14) assert.equal(world.kit?.slot,3);
      if (tick===0 || tick===117 || tick===1200) assert.equal(game.hash(world),source.hash(expected));
    }
    const view = game.describe(world);
    assert.equal(view.match?.phase,'fight');
    assert.equal(view.match.stage,stage);
    assert.equal(view.match.members.length,12);
    const panel = game.desktop(view,()=>{});
    assert.ok(panel && 'classic' in panel);
    assert.ok(view.lens);
    const hands = new Set<number>();
    nativePaws(({id,color,mesh},pose)=>{
      assert.equal(color,standIn.green);
      assert.equal(mesh,'sphere');
      assert.ok(pose.every(Number.isFinite) && pose.slice(7).every(value=>value>0));
      assert.ok(!hands.has(id));
      hands.add(id);
    },view.lens,view.tick,{...view.match.members[0]!,infected:true,mother:moon,swing:9});
    assert.equal(hands.size,6);
    // Simulate first-person, spectating, switching models and leaving the rig.
    const armGraph=new SceneGraph();
    const armRig=infectedArms({model:()=>({nodes:['leftArm','rightArm'].map(name=>({name,hasMesh:true}))})} as unknown as Scene,armGraph);
    for(const [id,mother,key] of [[0,true,'titan'],[1,true,'titan_b'],[0,false,'red'],[1,false,'nurse'],[2,false,'nurse_b']] as const){
      const members=view.match.members.map(p=>({...p,hp:1200,infected:true,mother,swing:9}));
      const firstPerson={...view,lens:{...view.lens,first:true},match:{...view.match,watch:id,members}};
      armRig(firstPerson);
      const armNodes=[...armGraph.MeshRenderer.entries()];
      assert.equal(armNodes.length,2);
      for(const [entity,mesh] of armNodes){
        assert.ok('asset' in mesh && mesh.asset==='cast/'+key+'.glb');
        assert.ok(armGraph.worldMatrix(entity).every(Number.isFinite));
      }
      armRig({...firstPerson,lens:{...firstPerson.lens,first:false}});
      assert.equal(armGraph.copyHierarchy().length,0);
    }
    for (const [width,height] of [[960,540],[1400,840]] as const) {
      const targets: number[][] = [];
      const noop = () => {};
      const scene = {
        uiViewport:()=>[width,height],
        ui:{text:noop,rect:noop,line:noop,circle:noop,crosshair:(x:number,y:number)=>targets.push([x,y])},
      } as unknown as WindowScene;
      drawHud(scene,view,panel);
      assert.deepEqual(targets[0],[width/2,height/2]);
      // Scripted renders have no pointer state. Interactive hosts can
      // only show an aiming reticle while their cursor is captured.
      for(const locked of [false,true,false]){
        targets.length=0;
        drawHud({...scene,pointerLocked:()=>locked},view,panel);
        if(locked)assert.deepEqual(targets[0],[width/2,height/2]);
        else assert.equal(targets.length,0);
      }
    }
    const copy = game.load(game.saveText(game.save(world)));
    try {
      for (let t=0;t<35;t++) {
        const input: Input = t===0 ? {...idle,focus:true} : t===12 ? {...idle,dash:true} : idle;
        game.step(world,input);
        game.step(copy,input);
        assert.equal(game.hash(copy),game.hash(world));
      }
      game.step(copy,moon?{...idle,sunCourt:true}:{...idle,moonHouse:true});
      assert.equal(copy.match?.stage,Number(!moon));
    } finally { game.dispose(copy); }
  } finally {
    game.dispose(world);
    source.dispose(expected);
  }
}

const lab = source.create(7);
try {
  source.step(lab,idle);
  // Historical IDs include a second skin 0. The local trial is the sole
  // figure allowed to request a GLB. Reuse the same seat across conversions.
  const view = source.describe(lab);
  const graph = new SceneGraph();
  const render = cast({model:(name:string)=>assert.fail('Retired actor requested '+name)} as unknown as Scene,graph);
  const show = (skin:number, stride=0) => {
    render(view,[[50,skin,0,0,0,0,1,0,stride,0,0,false]]);
    const nodes=[...graph.MeshRenderer.entries()];
    assert.equal(nodes.length,6);
    return nodes.map(([entity,mesh])=>{
      assert.ok('shape' in mesh && mesh.shape===SPHERE);
      assert.equal(mesh.color,skin>=4 && skin<=6 ? standIn.green : standIn.blue);
      const values=graph.worldMatrix(entity);
      assert.ok(values.every(Number.isFinite));
      return values;
    });
  };
  const rest=show(0);
  assert.notDeepEqual(show(0,.75),rest);
  for(let slot=1;slot<18;slot++)show(slot);
  assert.ok(show(4)[0]![0]! > rest[0]![0]!);
  assert.deepEqual(show(0),rest);
  const highWater=graph.matrixFloats;
  render(view,[]);
  assert.deepEqual([...graph.MeshRenderer.entries()],[]);
  assert.equal(graph.copyHierarchy().length,0);
  show(6);
  assert.equal(graph.matrixFloats,highWater);
  const resumed = game.load(source.saveText(source.save(lab)));
  try {
    source.step(lab,idle);
    game.step(resumed,idle);
    assert.equal(game.hash(resumed),source.hash(lab));
  } finally { game.dispose(resumed); }
} finally { source.dispose(lab); }
console.log('Native arena controls, HUD, match replay and checkpoint continuity passed.');
