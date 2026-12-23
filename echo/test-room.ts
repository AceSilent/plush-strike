import assert from 'node:assert/strict';
import {initSim} from '../.echo/sdk.ts';
import {breakTicks,players,preparation,stages,type Match} from './classic.ts';
import type {Input} from './kit.ts';
import {RoomGame} from './room.ts';

await initSim();
const idle:Input={moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
const all=()=>new Map(Array.from({length:players},(_,i)=>[i,idle] as const));

function compare(a:RoomGame,b:RoomGame){
  assert.equal(a.hash(),b.hash());
  assert.deepEqual(a.frame(),b.frame());
  for(let id=0;id<players;id++)assert.deepEqual(a.personal(id),b.personal(id));
}
function replay(a:RoomGame,commands:Map<number,Input>,steps:number){
  const b=RoomGame.load(a.save());
  try{
    compare(a,b);
    for(let i=0;i<steps;i++){
      a.step(commands);
      b.step(new Map([...commands].reverse()));
      if(i%30===0)compare(a,b);
    }
    compare(a,b);
  }finally{b.dispose();}
}

for(const stage of [0,1,2] as const){
  const g=new RoomGame(stage,7);
  try{
    const commands=all();
    assert.equal(g.frame().tick,0);
    assert.equal(g.frame().members.length,players);
    commands.set(0,{...idle,moveX:1,fire:true});
    commands.set(4,{...idle,moveX:-1,lookY:-30,focus:true,sunCourt:true,moonHouse:true,bellStreet:true});
    commands.set(7,{...idle,camera:true,slot3:true,lookX:42});
    g.step(commands);
    const frame=g.frame();
    assert.equal(frame.tick,1);
    assert.equal(frame.stage,stage);
    assert.ok(frame.members[0]!.x>stages[stage].spawns[0]!.x);
    assert.ok(frame.members[4]!.x<stages[stage].spawns[4]!.x);
    assert.equal(g.personal(4).focus,true);
    assert.equal(g.personal(4).fov,48);
    assert.notEqual(g.personal(4).dir.y,g.personal(0).dir.y);
    assert.notEqual(g.personal(7).dir.x,g.personal(0).dir.x);
    assert.equal(g.personal(7).slot,2);
    assert.equal(g.personal(7).first,false);
    assert.equal(g.personal(0).ammo,g.personal(4).ammo-1);
    assert.deepEqual(g.personal(0).cues,['wave','shot']);
    assert.deepEqual(g.personal(7).cues,['wave','equip']);
    assert.equal(frame.members[7]!.slot,2);
    assert.ok(!('path' in frame.members[0]!));
    const digest=g.hash();
    frame.members[0]!.hp=0;
    g.personal(7).cues.length=0;
    assert.equal(g.hash(),digest);
    assert.throws(()=>g.personal(players));
    replay(g,all(),23);

    // Hand actor zero and a nonzero actor to bots, then reclaim both.
    const partial=all();
    partial.delete(0);partial.delete(7);
    const old=g.frame().members;
    replay(g,partial,155);
    const moved=g.frame().members;
    for(const id of [0,7])assert.notDeepEqual([moved[id]!.x,moved[id]!.z],[old[id]!.x,old[id]!.z]);
    g.step(all());
    assert.equal(g.personal(0).ammo,23);
    assert.equal(g.personal(7).slot,2);
    assert.equal(g.personal(7).watch,7);
    assert.equal(g.frame().members[7]!.x,moved[7]!.x);

    replay(g,all(),preparation-g.frame().tick);
    assert.equal(g.frame().phase,'fight');
    const mothers=g.frame().members.filter(p=>p.mother);
    assert.equal(mothers.length,2);
    for(const p of g.frame().members){
      assert.equal(p.infected,p.mother);
      assert.equal(g.personal(p.id).watch,p.id);
      assert.equal(g.personal(p.id).notice,p.infected?'你成为了母体':'两名母体已经出现');
      assert.ok(g.personal(p.id).cues.includes('alert'));
      assert.equal(g.personal(p.id).cues.includes('bite'),p.infected);
    }
    replay(g,all(),45);

    // Position a nonzero seat for a deterministic elimination, then cycle
    // its spectator camera without moving another person's view.
    const saved=JSON.parse(g.save()) as {game:{match:Match}};
    const m=saved.game.match;
    const victim=m.members.find(p=>p.mother&&p.id!==0)!;
    const source=m.members.find(p=>!p.infected&&p.id>0&&![4,7].includes(p.id))!;
    Object.assign(source,{x:0,y:0,z:14});
    Object.assign(victim,{x:0,y:0,z:12.5,hp:1});
    const round=RoomGame.load(JSON.stringify(saved));
    try{
      const move=all();
      move.set(source.id,{...idle,fire:true});
      round.step(move);round.step(all());
      assert.equal(round.frame().members[victim.id]!.hp,0);
      assert.ok(round.frame().stars.some(star=>star.owner===victim.id));
      assert.equal(round.personal(source.id).hit,8);
      assert.equal(round.frame().members[source.id]!.frags,1);
      const watching=round.personal(victim.id).watch;
      assert.notEqual(watching,victim.id);
      const other=round.personal(source.id).dir;
      const cycle=all();
      cycle.set(victim.id,{...idle,fire:true,lookY:15});
      round.step(cycle);
      assert.notEqual(round.personal(victim.id).watch,watching);
      assert.deepEqual(round.personal(source.id).dir,other);
      cycle.delete(victim.id);round.step(cycle);round.step(all());
      assert.notEqual(round.personal(victim.id).watch,victim.id);
      replay(round,all(),24);
    }finally{round.dispose();}

    m.left=1;
    const end=RoomGame.load(JSON.stringify(saved));
    try{
      end.step(all());
      assert.equal(end.frame().phase,'result');
      replay(end,all(),breakTicks);
      assert.equal(end.frame().phase,'prepare');
      assert.equal(end.frame().round,2);
      assert.equal(end.frame().blue,1);
      assert.equal(end.personal(7).slot,2);
      for(const p of end.frame().members){
        assert.equal(p.infected,false);
        assert.equal(end.personal(p.id).watch,p.id);
      }
      replay(end,all(),40);
    }finally{end.dispose();}
    const invalid=JSON.parse(g.save()) as {game:{seats:{panel:{watch:number}}[]}};
    invalid.game.seats[3]!.panel.watch=players;
    assert.throws(()=>RoomGame.load(JSON.stringify(invalid)));
    invalid.game.seats.length=0;
    assert.throws(()=>RoomGame.load(JSON.stringify(invalid)));
  }finally{g.dispose();}
}
console.log('Room control, ownership, independent views, spectator, round and replay checks passed.');

// Contested pickups, overpass isolation, expiration, and the full growth
// transition cross the same room save boundary as a disconnected seat.
const setup=new RoomGame(2,7);
try{
  const commands=all();
  for(let t=0;t<preparation+60;t++)setup.step(commands);
  const saved=JSON.parse(setup.save()) as {game:{match:Match}};
  const m=saved.game.match;
  const [a,b]=m.members;
  const victim=m.members[7]!;
  assert.ok(victim.mother);
  const spot={x:8,y:0,z:-4.5};
  Object.assign(victim,{...spot,hp:0,y:4});
  for(const actor of [a!,b!])Object.assign(actor,spot,{infected:true,hp:1420,maxHp:2000,immobile:0});
  const star={...spot,owner:victim.id,y:4,life:300};
  m.stars=[star];
  const under=RoomGame.load(JSON.stringify(saved));
  try{
    under.step(commands);
    assert.equal(under.frame().stars[0]!.life,299);
    assert.equal(under.frame().members[0]!.growth,0);
    const frame=under.frame();frame.stars[0]!.life=0;
    assert.equal(under.frame().stars[0]!.life,299,'Mutable pickup in snapshot');
    replay(under,commands,299);
    assert.equal(under.frame().stars.length,0);
  }finally{under.dispose();}
  for(const bad of [{owner:0},{owner:12},{y:2},{life:721},{life:-1}]){
    assert.throws(()=>RoomGame.load(JSON.stringify({...saved,game:{...saved.game,match:{...m,stars:[{...star,...bad}]}}})));
  }
  m.stars=[star,star];
  assert.throws(()=>RoomGame.load(JSON.stringify(saved)));
  // Move both potential recipients to the same spot on the upper deck.
  m.stars=[star];
  star.life=720;
  a!.y=b!.y=4;
  Object.assign(m.members[2]!,{x:8,y:4,z:-5.36});
  const room=RoomGame.load(JSON.stringify(saved));
  try{
    replay(room,commands,29);
    assert.equal(room.frame().members[0]!.growth,0);
    replay(room,commands,1);
    const f=room.frame();
    assert.equal(f.stars.length,0);
    assert.equal(f.members[0]!.growth,1);
    assert.equal(f.members[1]!.growth,0);
    assert.ok(room.personal(0).notice.includes('拾取'));
    const swipe=all();swipe.set(0,{...idle,fire:true});
    replay(room,swipe,1);
    const p=room.frame().members[0]!;
    assert.equal(room.frame().members[2]!.infected,true);
    assert.deepEqual([p.hp,p.maxHp,p.growth,p.bloom],[2420,3000,2,45]);
    const evolved=JSON.parse(room.save());
    evolved.game.match.members[0].growth=1;
    assert.throws(()=>RoomGame.load(JSON.stringify(evolved)));
    replay(room,commands,45);
    assert.equal(room.frame().members[0]!.bloom,0);
    assert.equal(room.frame().members[0]!.growth,2);
    const reset=JSON.parse(room.save());reset.game.match.left=1;
    const next=RoomGame.load(JSON.stringify(reset));
    try{
      replay(next,commands,breakTicks+1);
      assert.ok(next.frame().members.every(p=>!p.growth&&!p.bloom&&p.maxHp===100));
      assert.deepEqual(next.frame().stars,[]);
    }finally{next.dispose();}
  }finally{room.dispose();}
}finally{setup.dispose();}
console.log('Growth, expiry, bridge layers, ties, award and round reset passed.');
