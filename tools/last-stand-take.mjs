import assert from 'node:assert/strict';
import {lastStand} from '../echo/last-stand.ts';

// Start the simulation from spawn, including the preparation phase.
// At 30 fps the 240 captured frames span both ends of the last stand.
const stage=0,seed=9,first=2040,last=2518;
export function lastStandTake(){
  const inputs=Array.from({length:last},()=>({
    live:true,moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0,
  }));
  const stops=new Map([
    [2040,'pair'],[2120,'before'],[2122,'alone'],[2194,'quiet'],
    [2250,'approach'],[2320,'near'],[2382,'close'],[2438,'last'],
    [2440,'result'],[2518,'end'],
  ]);
  return {stage,seed,first,inputs,stops};
}

function boundaries(){
  const human={id:4,hp:100,infected:false};
  const infected={id:7,hp:1300,infected:true};
  const out={id:2,hp:0,infected:true,dead:36};
  const duel={phase:'fight',members:[out,human,infected]};
  assert.equal(lastStand(duel,7),'你是最后一名感染者');
  assert.equal(lastStand(duel,4),'你是最后一名人类');
  assert.equal(lastStand(duel,2),'');
  assert.equal(lastStand(duel,0),'');
  assert.equal(lastStand({...duel,watch:7},4),'');
  for(const phase of ['prepare','result','end']){
    assert.equal(lastStand({...duel,phase},4),'');
    assert.equal(lastStand({...duel,phase},7),'');
  }
  for(const members of [[],[out,human],[out,infected]]){
    assert.equal(lastStand({phase:'fight',members},4),'');
    assert.equal(lastStand({phase:'fight',members},7),'');
  }
  const group={phase:'fight',members:[...duel.members,{...infected,id:9}]};
  assert.equal(lastStand(group,7),'');
  assert.equal(lastStand(group,4),'你是最后一名人类');
}

export function checkLastStand(game,tick){
  if(tick<first)return;
  if(tick===first)boundaries();
  const frame=game.frame(),view=game.personal(0);
  assert.equal(frame.tick,tick);
  assert.equal(frame.stage,stage);
  assert.equal(frame.round,1);
  assert.equal(frame.phase,tick<2439?'fight':'result');
  assert.ok(view.first&&view.watch===0);
  const humans=frame.members.filter(m=>!m.infected&&m.hp>0);
  const infected=frame.members.filter(m=>m.infected&&m.hp>0);
  assert.deepEqual(humans.map(m=>m.id),tick<2121?[0,2]:tick<2439?[0]:[]);
  assert.equal(infected.length,tick<2121?8:tick<2439?9:10);
  const alone=tick>=2121&&tick<2439;
  assert.equal(lastStand(frame,0),alone?'你是最后一名人类':'');
  for(const p of infected)assert.equal(lastStand(frame,p.id),'');
  // The pre-existing notification must finish on its own clock.
  assert.equal(view.notice,tick>=2121&&tick<2193?'第 3 号队员已被同化':'');
  if(tick===2439){
    assert.equal(frame.reason,'全员感染');
    assert.equal(game.hash(),'fb48a9a8');
  }
}
