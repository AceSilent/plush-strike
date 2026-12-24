import assert from 'node:assert/strict';
import {initSim} from '../.echo/sdk.ts';
import {game} from './game.ts';
import {RoomGame} from './room.ts';
import type {Input} from './kit.ts';
import {matchCamera,roundKit,stages,type Match} from './classic.ts';
import {fieldFor} from './arena.ts';
import {stairY} from './stair-view.ts';

await initSim();
const idle:Input={moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
const start={x:-7.5,y:0,z:6.4};

// Walk each flight in both directions. One street stair has a side
// entrance against a building, so its first walkable point is tread 1.
let flights=0;
for(const arena of stages){
  const field=fieldFor(arena);
  for(const f of arena.flights!){
    flights++;
    const {x,z,dx,dz,base,risers}=f,top=risers[risers.length-1]!;
    const at=(s:number)=>({x:x+dx*s,z:z+dz*s});
    const approach=at(-.4);
    const start=field.floor(approach.x,approach.z,base)===base?-.4:0;
    const from=at(start);
    const p={...from,y:field.floor(from.x,from.z,base+.321),vy:0,grounded:true};
    assert.ok(p.y>=base);
    const steps=Math.ceil((top.at+.1-start)*12);
    const key=arena.name+' '+[x,z];
    for(const sign of [1,-1]){
      for(let i=0;i<steps;i++){
        const prev=stairY(arena,p);
        field.move(p,dx*sign/12,dz*sign/12);
        const delta=sign*(stairY(arena,p)-prev);
        assert.ok(p.grounded&&delta>=-1e-8&&delta<.054,key+' jump at '+[p.x,p.y,p.z]);
      }
      if(sign===1)assert.equal(p.y,top.y,key);
    }
    assert.ok(Math.hypot(p.x-from.x,p.z-from.z)<1e-6,key+' blocked');
  }
}
assert.equal(flights,62);

// Face downhill with the camera looking slightly up. The arm used to
// catch and release the edge of every tread even with a smooth eye.
const session=game.create(11);
try{
  game.step(session,{...idle,live:true,silentVillage:true});
  const m=session.match!,p=m.members[0]!,field=fieldFor(stages[3]),kit=roundKit();
  kit.first=false;
  for(const pitchX of [0,.06,.16]){
    Object.assign(p,{x:-7.5,y:4.25,z:-2.83,grounded:true,vy:0});
    m.aim={yawW:0,yawY:1,pitchX};
    let last=matchCamera(m,kit,field).eye;
    for(let i=0;i<111;i++){
      field.move(p,0,5/60);
      const {eye,first}=matchCamera(m,kit,field);
      assert.equal(first,false);
      const shift=Math.hypot(eye.x-last.x,eye.y-last.y,eye.z-last.z);
      assert.ok(shift<(p.z>-1.5&&p.z<6.25?.095:.16),'Camera snap at '+p.z);
      last=eye;
    }
  }
  Object.assign(p,{x:-7.5,y:2.25,z:2.23,grounded:true,vy:0});
  field.move(p,0,0,true);
  assert.ok(!p.grounded&&p.vy>0);
  assert.equal(stairY(field.arena,p),p.y);
}finally{game.dispose(session);}

// Climb the entire west flight, pause on a tread and walk backwards down.
// Seat 1 follows seat 0 with the same heading, even in first person.
for(const first of [true,false]){
  const world=game.create(11),initial=new RoomGame(3,11);
  const saved=JSON.parse(initial.save()) as {game:{match:Match}};
  initial.dispose();
  Object.assign(saved.game.match.members[0]!,start);
  saved.game.match.members[1]!.hp=0;
  let room=RoomGame.load(JSON.stringify(saved));
  try{
    game.step(world,{...idle,live:true,silentVillage:true});
    Object.assign(world.match!.members[0]!,start);
    let feet=0,observerY=0;
    const levels=new Set<number>();
    for(let t=0;t<=224;t++){
      const paused=t===0||(t>55&&t<=59);
      const input:Input={...idle,moveZ:paused?0:t<=114?-1:1};
      if(!t&&!first)input.camera=true;
      game.step(world,input);
      room.step(new Map([[0,input],[1,idle]]));
      const view=game.describe(world),actor=room.frame().members[0]!;
      const me=room.personal(0),observer=room.personal(1);
      const floor=world.match!.members[0]!.y;
      levels.add(floor);
      assert.equal(room.frame('collision').members[0]!.y,floor);
      assert.equal(actor.y,view.match!.members[0]!.y);
      assert.equal(actor.y,view.feetY);
      assert.equal(me.first,first);
      assert.deepEqual(me.eye,view.lens!.eye);
      assert.equal(observer.watch,0);
      assert.equal(observer.first,false);
      if(first)assert.equal(me.eye.y,actor.y+1.39);
      else assert.deepEqual(observer.eye,me.eye);
      const limit=paused ? 0 : .05;
      if(t){
        assert.ok(Math.abs(actor.y-feet)<=limit,'Body jolted on tick '+t);
        assert.ok(Math.abs(observer.eye.y-observerY)<=limit,'Camera jolted on tick '+t);
      }
      feet=actor.y;observerY=observer.eye.y;
      if(t===114)assert.equal(feet,4.25);
      if(t===57){
        const restored=RoomGame.load(room.save());
        try{
          assert.equal(restored.hash(),room.hash());
          assert.deepEqual(restored.frame(),room.frame());
          assert.deepEqual(restored.personal(1),observer);
        }finally{room.dispose();room=restored;}
      }
    }
    assert.equal(world.match!.members[0]!.y,0);
    assert.deepEqual([...levels],Array.from({length:18},(_,i)=>i*.25));
  }finally{room.dispose();game.dispose(world);}
}
