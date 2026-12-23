import assert from 'node:assert/strict';
import {initSim} from '../.echo/sdk.ts';
import {RoomGame} from '../echo/room.ts';
import {game} from '../echo/game.ts';
import {readMatch,stepMatch,stages} from '../echo/classic.ts';

await initSim();
const empty=new Map();
function sample(seed,id,first,last,historical){
  const room=historical?RoomGame.staggeredReplay(0,seed):new RoomGame(0,seed);
  let firstPose,previous,changes=0,travel=0,restored;
  try{
    for(let tick=1;tick<=last;tick++){
      room.step(empty);
      if(tick<first)continue;
      const save=room.save(),{match}=JSON.parse(save).game;
      assert.equal(match.pursuit,historical?undefined:'corners');
      if(tick===first){
        restored=RoomGame.load(save);
        assert.throws(()=>readMatch({...match,pursuit:'invalid'}));
        const {opening,...bad}=match;
        assert.throws(()=>readMatch({...bad,pursuit:'corners'}));
      }else restored.step(empty);
      const p=match.members[id];
      if(!firstPose)firstPose=p;
      if(previous){
        travel+=Math.hypot(p.x-previous.x,p.z-previous.z);
        if(previous.target!==p.target)changes++;
      }
      previous=p;
      if((tick-first)%12===0||tick===last)assert.equal(restored.hash(),room.hash());
    }
    return {changes,travel,net:Math.hypot(previous.x-firstPose.x,previous.z-firstPose.z)};
  }finally{room.dispose();restored?.dispose();}
}
// Compare the same actor in the same round. Sample every tick, so a missed
// decision cannot look like a successful correction.
for(const [seed,id,first,last,switches] of [[7,9,1910,2200,22],[2,7,7011,7251,18]]){
  const old=sample(seed,id,first,last,true),next=sample(seed,id,first,last,false);
  assert.equal(old.changes,switches);
  assert.ok(old.travel>18&&old.net<1);
  assert.ok(next.changes<old.changes*.6&&next.net>6);
  if(seed===7)assert.equal(next.changes,0);
  console.log('Court',seed,old.changes,'->',next.changes,'changes, net',old.net.toFixed(2),'->',next.net.toFixed(2));
}

const idle={moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0,live:true};
for(const [stage,entry,ticks,hash,blue] of [
  [0,'sunCourt',26381,'b6ca45b3',5],[1,'moonHouse',24855,'2545690d',6],[2,'bellStreet',26833,'7ed26b9d',3]
]){
  const now=game.create(7),prior=game.create(7);
  let copy,fork;
  try{
    for(let tick=1;tick<=ticks;tick++){
      const input=tick===1?{...idle,[entry]:true}:idle;
      game.step(now,input);
      if(!fork){
        if(tick===1)stepMatch(prior,input,'staggered');
        else game.step(prior,input);
        if(tick===1){
          const {pursuit,...rest}=now.match;
          assert.equal(pursuit,'corners');
          assert.deepEqual(rest,prior.match);
          assert.notEqual(game.hash(now),game.hash(prior));
        }
        if(now.match.members.some((p,id)=>p.target!==prior.match.members[id].target))fork=tick;
      }
      if(tick===7389)copy=game.load(game.saveText(game.save(now)));
      if(tick>7389)game.step(copy,input);
      if(copy&&(tick%500===0||tick===7390||tick===ticks))assert.equal(game.hash(copy),game.hash(now));
      if(tick<ticks)assert.notEqual(now.match.phase,'end');
    }
    assert.equal(fork,stage===0?7390:undefined);
    assert.equal(now.match.phase,'end');
    assert.equal(now.match.blue,blue);
    assert.equal(game.hash(now),hash);
    console.log(stages[stage].name,'pursuit fork',fork??'none',ticks,hash);
  }finally{game.dispose(now);game.dispose(prior);if(copy)game.dispose(copy);}
}
