// From the Echo checkout: node --import tsx "<project>/tools/test-standings.mjs"
import assert from 'node:assert/strict';
import {initSim} from '../.echo/sdk.ts';
import {players,rounds} from '../echo/classic.ts';
import {RoomGame} from '../echo/room.ts';
import {standings} from '../echo/standings.ts';
import {encodeFrame,decodeMessage} from '../online/frames.mjs';

const blank=Object.freeze(Array.from({length:players},(_,id)=>
  Object.freeze({id,score:0,frags:0,tags:0,name:'seat '+id})).reverse());
assert.deepEqual(standings([],'end'),[]);
const zero=standings(blank,'end');
assert.ok(zero.every((p,i)=>p.id===i&&p.name==='seat '+i&&p.rank===1&&!p.mvp&&p.bonus===0));
assert.notEqual(zero[0],blank.at(-1));

// Reconstruct the table from the same snapshot a newly connected browser sees.
function table(frame){
  const packed=JSON.stringify({type:'frame',frame:encodeFrame(frame)});
  const {members,phase}=decodeMessage(packed).frame;
  return standings(members,phase);
}

// Seat 3 has been eliminated. Its two successive camera targets have different
// scores. Both changes happen on a copy so the uninterrupted replay stays intact.
function spectator(save){
  const room=RoomGame.load(save);
  try{
    const id=3,idle={moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
    for(const [fire,target,score] of [[false,0,2],[true,1,3]]){
      room.step(new Map([[id,{...idle,fire}]]));
      const watch=room.personal(id).watch, rows=table(room.frame());
      assert.equal(watch,target);
      assert.equal(rows.find(p=>p.id===watch).score,score);
      const self=rows.find(p=>p.id===id);
      assert.equal(self.hp,0);
      assert.equal(self.score,0);
      assert.equal(self.bonus,0);
    }
  }finally{room.dispose();}
}

await initSim();
const idle=new Map();
for(const [stage,seed,ticks,hash,winners,podium,current] of [
  [2,1,24040,'c0a0bb84',[0,6],[[0,1,21,11],[6,1,21,9],[3,3,20,9]]],
  [1,1,24668,'3021f5a3',[4],[[4,1,26,15],[8,2,24,15],[11,2,24,11]]],
  [0,3,24475,'eae44099',[1,11],[[1,1,24,12],[11,1,24,12],[3,3,22,10]]],
  // Re-run the same seats with look-ahead. Only the open court diverges.
  [2,1,24040,'60f10dc6',[0,6],[[0,1,21,11],[6,1,21,9],[3,3,20,9]],true],
  [1,1,24668,'7e767119',[4],[[4,1,26,15],[8,2,24,15],[11,2,24,11]],true],
  [0,3,23965,'4ad9131e',[6],[[6,1,24,11],[3,2,22,11],[9,3,20,13]],true],
]){
  const room=current?RoomGame.cornersReplay(stage,seed):RoomGame.staggeredReplay(stage,seed), rewards=Array(players).fill(0);
  const live=current?new RoomGame(stage,seed):null;
  let previous='prepare',settled=0,restored;
  try{
    for(let tick=1;tick<=ticks;tick++){
      if(tick===ticks-60)restored=RoomGame.load(room.save());
      room.step(idle);
      live?.step(idle);
      restored?.step(idle);
      const f=room.frame();
      if(stage===2&&tick===4144)spectator(room.save());
      if(f.phase===previous)continue;
      if(previous==='fight'){
        settled++;
        const red=f.reason==='全员感染';
        for(const p of f.members)if(p.infected===red)rewards[p.id]+=red?1:2;
      }
      const rows=table(f);
      for(const p of rows){
        assert.equal(p.bonus,rewards[p.id]);
        assert.equal(p.rank,1+f.members.filter(q=>q.score>p.score).length);
        if(f.phase!=='end')assert.equal(p.mvp,false);
      }
      previous=f.phase;
    }
    assert.equal(settled,rounds);
    assert.equal(previous,'end');
    const final=table(room.frame());
    if(live)assert.deepEqual(table(live.frame()),final);
    assert.deepEqual(final.filter(p=>p.mvp).map(p=>p.id),winners);
    assert.deepEqual(final.slice(0,3).map(p=>[p.id,p.rank,p.score,p.bonus]),podium);
    assert.deepEqual(table(restored.frame()),final);
    assert.equal(restored.hash(),hash);
    assert.equal(room.hash(),hash);
  }finally{room.dispose();restored?.dispose();live?.dispose();}
}
console.log('Standings passed: shared ranks, MVP, 54 round awards, spectator, wire snapshots and restored finals.');
