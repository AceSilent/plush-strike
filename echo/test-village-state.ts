import assert from 'node:assert/strict';
import {initSim,readScript} from '../.echo/sdk.ts';
import {game} from './game.ts';
import {game as defaultArena,openArena} from './bio.ts';
import {isStage,players,preparation,readMatch,stages,matchArena} from './classic.ts';
import {village36} from './silent-village.ts';
import {RoomGame} from './room.ts';
import type {Input} from './kit.ts';

await initSim();
const idle:Input={moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
const village=openArena('silentVillage');
assert.equal(game.controls.keys.actions.KeyH,'silentVillage');
assert.equal(game.controls.keys.actions.KeyJ,'fire');
assert.equal(stages[3].name,'寂静村');
assert.ok(isStage(3));
assert.equal(stages[3].halfExtent,27);

// Captured before the expansion, with the fabric version and seed 11.
// The graph IDs must survive even when a bot is halfway up the old stairs.
let historical=new RoomGame(3,11,undefined,'fabric36');
try{
  const original=new Map([[0,'31d4ddbb'],[5,'41ef3483'],[127,'41d6a771'],[1199,'e852d529'],[1260,'69e219d5']]);
  for(let t=0;t<=1260;t++){
    if(t)historical.step(new Map());
    if(original.has(t))assert.equal(historical.hash(),original.get(t),'36 m hash at tick '+t);
    if(t===127){
      const snapshot=historical.save();
      const m=readMatch(JSON.parse(snapshot).game.match);
      assert.equal(matchArena(m),village36);
      assert.equal('villageWidth' in m,false);
      historical.dispose();
      historical=RoomGame.load(snapshot);
    }
  }
}finally{historical.dispose();}

// Explicit selection overrides the launcher's default on the first tick.
// Held movement does not replay a map selection or a camera toggle.
const inputs=readScript(game,[
  {moveX:0,moveZ:0,live:true,silentVillage:true,ticks:4},
  {moveX:0,moveZ:0,jump:true,camera:true,ticks:9},
  {moveX:0,moveZ:-1,lookX:57,ticks:36},
  {moveX:0,moveZ:0,camera:true,ticks:preparation-49+80},
]);
const world=defaultArena.create(7),replay=village.create(7);
try{
  for(const [i,input] of inputs.slice(0,13).entries()){
    defaultArena.step(world,input);
    village.step(replay,i===0?{...idle,live:true}:input);
    assert.equal(game.hash(world),game.hash(replay));
  }
  assert.ok(world.match);
  const match=world.match;
  assert.equal(match.stage,3);
  assert.equal(match.villageWidth,54);
  assert.equal(matchArena(match),stages[3]);
  for(const width of [36,45,'54',null])assert.throws(()=>readMatch({...match,villageWidth:width}));
  assert.throws(()=>readMatch({...match,stage:1}));
  assert.ok(match.members.some(a=>Math.abs(a.x)>18));
  assert.throws(()=>readMatch({...match,members:match.members.map(a=>({...a,x:26.69}))}));
  assert.equal(match.age,13);
  assert.equal(match.members.length,players);
  assert.equal(game.describe(world).lens?.first,false);
  for(const invalid of [-1,4,3.1,'3',null]){
    assert.ok(!isStage(invalid));
    assert.throws(()=>readMatch({...match,stage:invalid}),/Invalid classic match/);
  }
  const digest=game.hash(world);
  match.stage=2;
  assert.notEqual(game.hash(world),digest);
  match.stage=3;
  const restored=game.load(game.saveText(game.save(world)));
  try{
    assert.equal(game.hash(restored),digest);
    for(const input of inputs.slice(13)){
      game.step(world,input);
      game.step(restored,input);
      if(world.tick%60===0)assert.equal(game.hash(world),game.hash(restored));
      if(world.tick===preparation){
        assert.equal(world.match.phase,'fight');
        assert.equal(world.match.members.filter(p=>p.mother).length,2);
      }
    }
    assert.equal(game.hash(world),game.hash(restored));
    assert.equal(restored.match?.stage,3);
    const show=game.desktop(game.describe(restored),()=>{});
    assert.ok(show&&'classic' in show);
    assert.equal(show.classic.map,'寂静村');
    game.step(restored,{...idle,bellStreet:true});
    assert.equal(restored.match?.stage,2);
    game.step(restored,{...idle,silentVillage:true});
    assert.equal(restored.match?.stage,3);
    assert.equal(restored.match?.age,1);
  }finally{game.dispose(restored);}
}finally{game.dispose(world);game.dispose(replay);}

// A room selects its map only at creation. Individual commands and changing
// ownership of a bot cannot reset the round or affect another seat's camera.
const room=new RoomGame(3,11);
try{
  const frames=new Map<number,Input>([[0,{...idle,moonHouse:true}],[5,{...idle,camera:true,sunCourt:true}]]);
  room.step(frames);
  assert.ok(room.personal(8).eye.x < -18);
  assert.equal(room.frame().stage,3);
  assert.equal(room.personal(0).first,true);
  assert.equal(room.personal(5).first,false);
  frames.set(5,idle);
  const resumed=RoomGame.load(room.save());
  try{
    assert.equal(resumed.hash(),room.hash());
    for(let i=0;i<120;i++){
      if(i===32)frames.delete(5);
      if(i===70)frames.set(5,{...idle,moveX:-1,lookX:2});
      frames.set(0,i===37?{...idle,jump:true}:idle);
      room.step(frames);
      resumed.step(new Map([...frames].reverse()));
    }
    assert.equal(room.frame().tick,121);
    assert.equal(room.frame().stage,3);
    assert.equal(room.hash(),resumed.hash());
    assert.deepEqual(room.frame(),resumed.frame());
    for(const seat of [0,5])assert.deepEqual(room.personal(seat),resumed.personal(seat));
  }finally{resumed.dispose();}
}finally{room.dispose();}

// A path through a low gallery may exist in the graph but fail on a real
// step. Drive every spawn to every hold with the actual fixed-step bots.
const holds=stages[3].holds,rotations=new Set<number>();
const bots=new Map<number,Input>();
for(let seed=1;seed<=64&&rotations.size<holds.length;seed++){
  const simulation=new RoomGame(3,seed);
  try{
    const match=readMatch(JSON.parse(simulation.save()).game.match);
    const rotation=match.members[0]!.goal;
    if(rotations.has(rotation))continue;
    rotations.add(rotation);
    for(let tick=1;tick<preparation;tick++)simulation.step(bots);
    const state=simulation.frame();
    assert.equal(state.left,1);
    for(const p of state.members){
      const goal=match.members[p.id]!.goal,hold=holds[goal]!;
      const corner=Math.floor(p.id/holds.length);
      const dx=corner===0?-.8:corner===1?.8:0,dz=corner===2?.92:-.46;
      assert.ok(p.grounded&&p.speed===0&&p.y===hold.y&&Math.hypot(p.x-hold.x-dx,p.z-hold.z-dz)<.2,
        'Village seat '+p.id+' missed hold '+goal+' on seed '+seed+' at '+[p.x,p.y,p.z].join(', '));
    }
  }finally{simulation.dispose();}
}
assert.equal(rotations.size,holds.length);
console.log('寂静村 map selection, outbreak, save continuation, room replay and',rotations.size*players,'opening routes passed.');
