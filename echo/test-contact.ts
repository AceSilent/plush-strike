import assert from 'node:assert/strict';
import {initSim} from '../.echo/sdk.ts';
import {game} from './game.ts';
import {RoomGame} from './room.ts';
import {readMatch,type Match} from './classic.ts';
import {bioModel,bioModels} from './bio-looks.ts';
import {flinch,drawLint,fibreLimit} from './fabric.ts';
import type {Input,Kit} from './kit.ts';

await initSim();
const idle:Input={live:true,moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
const controls=new Map<number,Input>(Array.from({length:12},(_,i)=>[i,idle]));
function checkpoint(edition:'fabric'|'fabric36'){
  const room=new RoomGame(3,11,undefined,edition);
  try{
    for(let i=0;i<1260;i++)room.step(controls);
    return room.save();
  }finally{room.dispose();}
}
const save=checkpoint('fabric'),original=checkpoint('fabric36');
function take(slot:number,approach:boolean,wall=false,snapshot=save,offset=0){
  const data=JSON.parse(snapshot) as {game:{match:Match;seats:{kit:Kit;panel:Match}[];contact?:string}};
  const {match:m,seats}=data.game;
  const b=m.members[6]!;
  assert.ok(b.mother&&!b.shield);
  Object.assign(m.members[0]!,{x:offset+(wall?-3:4),y:0,z:2.04});
  Object.assign(b,{x:offset+(wall?-6.17:-2.5),y:0,z:2.31});
  for(const id of [0,6]){
    seats[id]!.panel.aim={yawW:Math.SQRT1_2,yawY:(id?-1:1)*Math.SQRT1_2,pitchX:id?0:-.016};
  }
  seats[0]!.kit.slot=slot;
  const g=RoomGame.load(JSON.stringify(data)),commands=new Map(controls);
  if(approach)commands.set(6,{...idle,moveZ:-1});
  // Start the historical replay and the control group from identical
  // positions and aim. A legacy recording has no fabric discriminator.
  const free=RoomGame.load(JSON.stringify(data));
  assert.equal(data.game.contact,'fabric');
  delete data.game.contact;
  const old=RoomGame.load(JSON.stringify(data));
  assert.deepEqual(old.frame('collision').members,g.frame('collision').members);
  free.step(commands);
  commands.set(0,{...idle,fire:true});
  old.step(commands);g.step(commands);
  const view=g.frame(),e=view.fx[0]!;
  const distances=(game:RoomGame)=>game.frame('collision').members[6]!.x-b.x;
  const history=[distances(old)],current=[distances(g)];
  assert.equal(old.frame().members[6]!.hp,view.members[6]!.hp);
  assert.equal(e.tick,1261);
  assert.equal(e.to,6);
  assert.equal(e.strong,slot===2);
  assert.deepEqual(view.sounds.map(s=>s.kind),['shot','impact']);
  assert.ok(e.x>b.x&&e.z<b.z);
  assert.ok(flinch(view.fx,6,view.tick+3,1,0)!.squash>0);
  const delta=view.members[6]!.x-b.x;
  if(wall)assert.ok(Math.abs(delta)<.01);
  else if(slot===2||!approach)assert.ok(delta<0,'Expected backward response');
  let count=0;
  const draw=(t:number)=>drawLint((_,pose)=>{
    count++;assert.ok(pose.every(Number.isFinite)&&pose.slice(7).every(n=>n>0));
  },view.fx,t,g.personal(0).eye,-1,()=>0xbadc41);
  draw(view.tick+4);
  assert.ok(count>12&&count<fibreLimit);
  count=0;draw(view.tick+27);assert.equal(count,0);
  e.x=100;
  assert.notEqual(g.frame().fx[0]!.x,100);
  const resume=RoomGame.load(g.save());
  const m2=JSON.parse(g.save()).game.match;
  assert.throws(()=>readMatch({...m2,fx:[e]}));
  assert.throws(()=>readMatch({...m2,fx:[...m2.fx,...m2.fx]}));
  commands.set(0,idle);
  for(let i=0;i<31;i++){
    g.step(commands);resume.step(commands);
    if(i<14){
      free.step(commands);old.step(commands);
      history.push(distances(old));current.push(distances(g));
    }
    assert.equal(resume.hash(),g.hash());
    assert.deepEqual(resume.frame(),g.frame());
    if(i===2)assert.equal(g.frame().sounds.length,0);
  }
  assert.equal(g.frame().fx.length,0);
  if(!wall){
    const cm=(x:number)=>Math.round(x*1000)/10;
    const sample=[cm(Math.min(...history)),cm(Math.min(...current)),cm(history[14]!),cm(current[14]!),cm(distances(free))];
    if(approach){
      assert.deepEqual(sample,[-.3,-13.9,92.7,59.1,146]);
      assert.ok(current[6]!<0&&current[7]!>0,'Expected a short recoil and recovery');
    }else assert.deepEqual(sample,[-18.2,-39.4,-18.2,-39.4,0]);
    console.log('Hit trace (cm): old/new minima, old/new/free at 250 ms',sample);
  }
  g.dispose();resume.dispose();old.dispose();free.dispose();
  return delta;
}
const steady=take(0,false),heavy=take(2,true);
take(2,false,true);
// Same shot on the archival map and entirely outside its former footprint.
assert.equal(take(0,false,false,original),steady);
assert.ok(Math.abs(take(0,false,false,save,-22.5)-steady)<1e-9);
const world=game.create(4);
try{
  game.step(world,{...idle,silentVillage:true});
  for(const [choice,name] of bioModels.entries()){
    game.step(world,{...idle,cycleBio:true});
    assert.equal(world.match!.bio,choice);
    assert.equal(bioModel(0,true,choice),name);
    assert.equal(bioModel(0,false,choice),name);
  }
  assert.throws(()=>readMatch({...world.match,bio:7}));
  const restored=game.load(game.saveText(game.save(world)));
  try{
    assert.equal(game.hash(restored),game.hash(world));
    game.step(restored,{...idle,bellStreet:true});
    assert.equal(restored.match!.bio,4);
  }finally{game.dispose(restored);}
}finally{game.dispose(world);}
console.log('Fabric hit, forward run, wall, replay and five free costumes passed.',steady,heavy);
