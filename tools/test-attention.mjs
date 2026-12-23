import assert from 'node:assert/strict';
import {initSim} from '../.echo/sdk.ts';
import {stages} from '../echo/classic.ts';
import {fieldFor} from '../echo/arena.ts';
import {yunGaze} from '../echo/yun-gaze.ts';
import {attention} from '../echo/attention.ts';
import {expression} from '../echo/expression.ts';
import {RoomGame} from '../echo/room.ts';
import {reactionTake,checkReaction} from './reaction-take.mjs';
import {lastStandTake,checkLastStand} from './last-stand-take.mjs';

const human=Object.freeze({id:0,x:0,y:0,z:0,fx:0,fz:1,hp:100,infected:false,mother:false,change:0,speed:0,flash:0});
const friend=Object.freeze({...human,id:1,z:2,fz:-1});
const mother=Object.freeze({...friend,id:2,infected:true,mother:true,x:1,change:29});
function select(group,blocks=[],who=human){
  return attention()(who,[who,...group],blocks,0,1,1);
}
// Sample the actual GLB weights. Blink has a short hold, longer opening,
// and independent timing for the two native players in the same costume.
assert.deepEqual(yunGaze(1.63,0).map(Math.abs),[1,0,0]);
assert.equal(yunGaze(1.63,7)[0],0);
assert.equal(yunGaze(1.54,0)[0],0);
assert.ok(yunGaze(1.73,0)[0]>0&&yunGaze(1.73,0)[0]<1);
assert.equal(yunGaze(1.79,0)[0],0);
const left=select([{...friend,x:-1}]),right=select([{...friend,x:1}]);
assert.ok(yunGaze(.3,0,left)[1]<-.3&&yunGaze(.3,0,right)[1]>.3);
assert.ok(yunGaze(.3,0,select([{...friend,y:1}]))[2]<0);
const seeking=yunGaze(9.86,7,right);
for(let tick=0;tick<1920;tick++){
  const [closed,x,y]=yunGaze(tick/60,0,right,.44,tick%6/6);
  assert.ok(closed>=0&&closed<=1&&Math.max(Math.abs(x),Math.abs(y))<=1-closed+1e-7);
}
assert.deepEqual(yunGaze(9.86,7,right),seeking);
assert.equal(select([friend,mother]).target,2);
assert.equal(select([mother,friend]).target,2);
assert.equal(select([friend,{...friend,id:3}]).target,1);
assert.equal(select([{...friend,id:3},friend]).target,1);
assert.equal(select([{...mother,z:-1},{...friend,hp:0}]).target,-1);
assert.equal(select([mother],[],{...human,infected:true}).target,-1);
assert.equal(select([mother],[],{...human,hp:0}).target,-1);
const wall={x:0,z:1,w:1.4,d:.15,h:3};
const deck={...wall,z:1.25,d:1.55,bottom:1.6,h:1.9};
assert.equal(select([friend],[wall]).target,-1);
assert.equal(select([friend],[deck]).target,1);
assert.equal(select([{...friend,y:1.9}],[deck]).target,-1);
assert.ok(select([{...friend,y:1.9}]).pitch<0);
assert.ok(Math.abs(select([{...friend,z:-2,x:-.01}],[],{...human,fx:.005,fz:-1}).yaw)<.02);
const near=(v,w,tolerance=.001)=>assert.ok(Math.abs(v-w)<tolerance,`${v} vs ${w}`);
const rate=hz=>{
  const sample=attention();
  sample(human,[friend],[],0,0,1);
  let pose;
  for(let n=1;n<=hz/6;n++)pose=sample(human,[mother],[],n/hz,0,1);
  return {...pose};
};
const steady=rate(144);
for(const hz of [30,60]){
  const pose=rate(hz);
  for(const k of ['eyes','yaw','pitch','twist','focus','danger','startle','lean','trail'])near(pose[k],steady[k],.018);
}
for(const [t,stage,round,who] of [[-.1,0,1,human],[.5,0,1,human],[.05,2,1,human],
  [.05,0,2,human],[.05,0,1,{...human,x:3}],[.05,0,1,{...human,infected:true}]]){
  const sample=attention();
  const a={...sample(human,[mother],[],0,0,1)};
  assert.ok(a.danger&&a.startle&&a.yaw>0);
  assert.deepEqual({...sample(human,[mother],[],0,0,1)},a);
  const b=sample(who,[],[],t,stage,round);
  assert.equal(b.target,-1);
  for(const k of ['eyes','yaw','trail','danger','startle','lean','twist'])assert.equal(b[k],0);
}

await initSim();
const snapshots=new Map();
for(const [take,checkpoint,hash,oldHash] of [[reactionTake(),1198,'918701d7','12eedf9d'],[lastStandTake(),2121,'7e41827e','da14d4bc']]){
  const previous=RoomGame.staggeredReplay(take.stage,take.seed);
  const game=RoomGame.cornersReplay(take.stage,take.seed),arena=stages[take.stage],field=fieldFor(arena);
  const live=new RoomGame(take.stage,take.seed);
  const notice=attention();
  let resumed;
  try{
    for(const [i,cmd] of take.inputs.entries()){
      const tick=i+1,inputs=cmd instanceof Map?cmd:new Map([[0,cmd]]);
      game.step(inputs);
      live.step(inputs);
      if(take.stops.has(tick)){
        const f=live.frame(),archived=game.frame();
        assert.deepEqual(f.members,archived.members);
        assert.deepEqual(f.events,archived.events);
      }
      previous.step(inputs);
      if(tick===2439)assert.equal(previous.hash(),'58d7e65e');
      if(take.stops.has(tick))assert.deepEqual(previous.frame(),game.frame());
      resumed?.step(inputs);
      if(take.stage===1){
        checkReaction(game,tick,field);
        if(tick>=take.first-20&&tick%2===0){
          const f=game.frame(),p=f.members[1];
          const look=notice(p,f.members,arena.blocks,tick/60,f.stage,f.round);
          if(take.stops.has(tick))snapshots.set(tick,{...look,face:expression(tick/60,p.id,0,0,0,0,false,look)});
        }
      }else checkLastStand(game,tick);
      if(tick===checkpoint)resumed=RoomGame.load(game.save());
      if(resumed&&take.stops.has(tick))assert.equal(game.hash(),resumed.hash());
    }
    assert.equal(previous.hash(),oldHash);
    assert.equal(game.hash(),hash);
    assert.equal(resumed.hash(),hash);
  }finally{previous.dispose();resumed?.dispose();game.dispose();live.dispose();}
}
const [ready,change,notice,shock,hold,aside]=[1198,1200,1206,1216,1256,1276].map(t=>snapshots.get(t));
assert.equal(ready.target,0);
assert.ok(ready.face.smile>.45&&ready.startle===0);
assert.equal(change.target,2);
assert.ok(change.eyes>.4&&change.yaw<0&&change.twist<0);
assert.ok(notice.yaw>.2&&notice.twist<.04&&notice.trail<-.15);
assert.ok(shock.startle>.9&&shock.face.smile<0&&shock.face.open>.86&&shock.face.brow>.95);
assert.ok(shock.lean>.12&&shock.pitch<0&&shock.twist>.06&&shock.yaw<.61);
assert.ok(hold.startle<.02&&hold.face.open<.4&&hold.lean<.07&&Math.abs(hold.trail)<.015);
assert.equal(aside.target,2);
assert.ok(aside.danger>.95);
console.log('Attention, occlusion, step rates, last survivor and both save continuations passed.');
