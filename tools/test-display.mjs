import {PointLight,Vector3} from 'three';
import {lightPool} from '../web/pool-light.js';
import {streetDistrict} from '../echo/street-district.ts';
import * as archived from './star-take.mjs';
import * as current from './opening-star-take.mjs';
import {moonGarden} from '../echo/moon-garden.ts';
import {sunHorizon} from '../echo/sun-horizon.ts';
import {drawStars} from '../echo/stardust.ts';
import {drawCrown} from '../echo/star-crown.ts';
import assert from 'node:assert/strict';
import {initSim,math} from '../.echo/sdk.ts';
import {RoomGame} from '../echo/room.ts';
import {dollMotion} from '../echo/doll-motion.ts';
import {duetTake,checkDuet} from './duet-take.mjs';
import {loadout,swapTicks} from '../echo/equipment.ts';
import {interpolatePose,poseAt} from '../web/motion.js';
import {encodeFrame,decodeMessage} from '../online/frames.mjs';
import {routeTake,checkLanding} from './route-take.mjs';
import {lanesTake,checkLanes} from './lanes-take.mjs';
import {fieldFor} from '../echo/arena.ts';
import {parcelTake} from './parcel-take.mjs';
import {dressingTake} from './dressing-take.mjs';
import {incoming,drawDelivery,flight,descent} from '../echo/delivery.ts';
import {survival,stages} from '../echo/classic.ts';
await initSim();

// A client may add painted details, but only once, with a separate range
// from the protocol, and without mutating the geometry or navigation graph.
for(const [index,decorate] of [[2,streetDistrict],[0,sunHorizon],[1,moonGarden]]){
  const arena=stages[index], keys=new Set(), saved=JSON.stringify(arena.blocks);
  let ground, count=0;
  arena.draw(({id},pose)=>{
    keys.add(id);
    if(pose[1]<-.1&&pose[0]===0&&pose[2]===0)ground=pose;
  });
  assert.ok(ground&&ground[7]>=100&&ground[9]>=100,'Outer facades need a floor');
  decorate(({id,color,glow},pose)=>{
    const fixed=id>=30005&&id<36800||index===1&&id>=26500&&id<29500;
    assert.ok(fixed&&!keys.has(id),'Out-of-range or duplicate detail '+id);
    keys.add(id);
    count++;
    assert.ok(Number.isInteger(color)&&color>=0&&color<=0xffffff&&glow>=0&&glow<20);
    assert.ok(pose.length===10&&pose.every(Number.isFinite)&&pose.slice(7).every(v=>v>0));
    assert.ok(Math.abs(Math.hypot(...pose.slice(3,7))-1)<1e-7);
  });
  assert.ok(count>0);
  assert.equal(JSON.stringify(arena.blocks),saved);
  console.log(arena.name,count,'client-side parts; no changes to the walkable geometry.');
}

// Follow the same physical lamp through slot changes. Resolve every centimetre
// where a cool roof light and a warm street lamp used to abruptly swap.
{
  const lamps=[], table=stages[2].sconces;
  for(let i=0;i<table.length;i+=7)lamps.push({position:new Vector3().fromArray(table,i),
    color:table[i+3],power:table[i+4],radius:table[i+5]});
  const all=[...lamps], lights=Array.from({length:4},()=>new PointLight());
  const view=new Vector3();
  let last, swaps=0, peak=0;
  for(let j=-1200;j<=1200;j++){
    lightPool(lamps,lights,view.set(-5,5.5,j/100));
    const output=all.map(lamp=>lights.find(l=>l.position.equals(lamp.position))?.intensity??0);
    if(last)for(const [i,v] of output.entries()){
      const max=all[i].power*.5;
      assert.ok(v>=0&&v<=max);
      const change=Math.abs(v-last[i])/max;
      if((v>0)!==(last[i]>0))swaps++;
      peak=Math.max(peak,v/max);
      assert.ok(change<.026,'Abrupt lamp change on west roof at '+j/100+' m');
    }
    last=output;
  }
  assert.ok(swaps>=4&&peak>.98);
  lightPool([],lights,view);
  assert.ok(lights.every(light=>light.intensity===0));
  console.log('Light transitions passed across',swaps,'lamp changes.');
}

// Production inputs, a saved game between the two awards, and actual
// display packets. Validate both the drop and its replacement effect.
for(const {starTake,checkStar} of [archived,current]){
  const old=starTake===archived.starTake;
  const take=starTake(), checkpoint=old?1602:1640, evolved=old?1630:1668;
  let room=new RoomGame(take.stage,take.seed);
  if(old){
    const record=JSON.parse(room.save());
    room.dispose();
    delete record.game.match.pursuit;
    delete record.game.match.opening;
    room=RoomGame.load(JSON.stringify(record));
  }
  let copy;
  try{
    for(const [i,input] of take.inputs.entries()){
      const commands=new Map([[0,input]]);
      room.step(commands);
      checkStar(room,i+1);
      if(copy){
        copy.step(commands);
        if(i%6===0)assert.equal(copy.hash(),room.hash());
      }
      if(i+1===checkpoint)copy=RoomGame.load(room.save());
      if(i+1===checkpoint||i+1===evolved){
        const {frame}=packet(room);
        assert.deepEqual(packet(copy),packet(room));
        const ids=new Set();
        const inspect=({id,mesh},t)=>{
          assert.equal(mesh,'sphere');
          assert.ok(!ids.has(id)&&id>=38000&&id<39000);
          assert.ok(t.every(Number.isFinite)&&t.slice(7).every(d=>d>0));
          assert.ok(Math.abs(Math.hypot(...t.slice(3,7))-1)<1e-6);
          ids.add(id);
        };
        drawStars(inspect,frame.stars,frame.tick);
        drawCrown(inspect,frame.members[0],frame.tick,1.08);
        assert.ok(ids.has(i+1===checkpoint?38000+2*40:38500));
        assert.equal(frame.members[0].growth,i+1===checkpoint?1:2);
      }
    }
    assert.equal(copy.hash(),room.hash());
  }finally{copy?.dispose();room.dispose();}
}

// Drive the visible teammate at 60 Hz, including the approach before the
// camera rolls. Keep the render history separate from the authoritative game.
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
for(const stage of [0,1]){
  const {seed,first,inputs,stops}=duetTake(stage);
  const room=new RoomGame(stage,seed),sample=dollMotion();
  const shots={},take=[];
  try{
    for(const [i,commands] of inputs.entries()){
      const tick=i+1;
      room.step(commands);
      checkDuet(room,tick);
      const actor=room.frame().members[1],pose=sample(actor,tick/60,actor.id);
      if(tick<first)continue;
      const at=stages[stage].name+' tick '+tick;
      const {heading,head,turn,rootSwing,trail,hip,heave,left,right,curls}=pose;
      assert.ok([heading,head,turn,rootSwing,trail,hip,heave,...curls.flat(),
        ...Object.values(left),...Object.values(right)].every(Number.isFinite),at);
      const target=Math.atan2(actor.fx,actor.fz),prev=take.at(-1);
      assert.ok(Math.abs(angleDelta(target,heading))<.8,'Excessive body lag at '+at);
      if(prev){
        // The night turn crosses the atan2 seam. Test the physical angular
        // displacement and the downstream spring, not the raw angle difference.
        assert.ok(Math.abs(angleDelta(heading,prev.heading))<.28,'Heading snap at '+at);
        assert.ok(Math.abs(head-prev.head)<.17&&Math.abs(trail-prev.trail)<.15,
          'Head or hair snapped at '+at);
      }
      take.push({...pose,actor,tick});
      if(stops.has(tick))shots[stops.get(tick)]=take.at(-1);
    }
  }finally{room.dispose();}
  const name=stages[stage].name,{face,turn,run,air,rest}=shots;
  assert.ok(Math.abs(face.turn)<.05&&turn.turn>.22&&turn.head>.14&&turn.head<turn.turn+.08,
    'Head should lead the turning torso in '+name);
  assert.ok(run.turn<.19&&run.trail>run.rootSwing+.06&&Math.abs(run.curls[1][1])>.055,
    'Hair tips should still follow the turn when running in '+name);
  assert.ok(Math.abs(rest.turn)<.05&&Math.abs(rest.trail)<.08,'Unsettled turn in '+name);

  const sprint=take.filter(p=>p.tick<air.tick&&p.actor.grounded&&p.actor.speed>4);
  for(const [swing,plant] of [['left','right'],['right','left']]){
    assert.ok(sprint.some(p=>p[swing].knee>.31&&p[swing].lift>.02&&
      p[plant].lift<.015&&p[plant].knee<.16),'No distinct '+swing+' step in '+name);
  }
  const flying=take.filter(p=>!p.actor.grounded);
  assert.ok(flying.length>0&&flying[0].actor.vy>0&&flying.at(-1).actor.vy<0&&flying.every(p=>p.land===0),
    'Incorrect takeoff or midair impact in '+name);
  assert.ok(air.jump>.8&&air.left.lift>.018&&air.right.lift>.018&&
    Math.abs(air.left.knee-air.right.knee)>.07,'Missing tucked jump in '+name);
  const landing=take.filter(p=>p.tick>flying.at(-1).tick).slice(0,30);
  const compression=landing.find(p=>p.land>.4&&p.hip<-.024&&p.heave<-.18);
  assert.ok(compression&&
    landing.at(-1).land<.05&&landing.at(-1).hip>-.018&&Math.abs(landing.at(-1).heave)<.15,
    'Missing compression or rebound in '+name);

  // A seek in either direction must discard old hair velocity and landing
  // impulses. Compare with a fresh renderer at the same time and location.
  for(const anchor of [turn,compression])for(const gap of [-.5,.5]){
    const resume=dollMotion();
    for(const p of take.slice(0,anchor.tick-first+1))resume(p.actor,p.tick/60,1);
    const t=anchor.tick/60+gap;
    assert.deepEqual(resume(anchor.actor,t,1),dollMotion()(anchor.actor,t,1),'Stale pose after seek in '+name);
  }
}

// A short turn across ±π in either direction should be equivalent to
// the same turn through zero, including the delayed motion of the hair.
for(const sign of [-1,1]){
  const straight=dollMotion(),wrapped=dollMotion();
  for(let tick=0;tick<=30;tick++){
    const yaw=sign*(tick-15)*.023;
    const actor={x:0,y:0,z:0,fx:Math.sin(yaw),fz:Math.cos(yaw)};
    const a=straight(actor,tick/60,1);
    const b=wrapped({...actor,fx:-actor.fx,fz:-actor.fz},tick/60,1);
    assert.ok(Math.abs(angleDelta(a.heading+Math.PI,b.heading))<.001&&
      Math.abs(a.head-b.head)<.001&&Math.abs(a.trail-b.trail)<.001,
      'Wrapped turn diverged at tick '+tick+' direction '+sign);
  }
}
console.log('Duet motion, landing, seek and wrapped turns passed on both courts.');

// Decorative trim need not have a collider. Test the actual moving camera
// against oriented panels on the rooftop and street-level routes.
function checkCamera(stage,route,ground=false){
  const arena=stages[stage],room=new RoomGame(stage,route.seed);
  try {
    const set=[];
    const collect=({mesh},[x,y,z,i,j,k,w,a,b,c],detail=false)=>{
      if((!detail&&mesh!=='cube')||Math.max(Math.abs(x),Math.abs(z))>22||y<(ground?.5:2))return;
      set.push({x,y,z,q:{x:-i,y:-j,z:-k,w},a:a*.5,b:b*.5,c:c*.5});
    };
    arena.draw(collect);
    if(stage===2)streetDistrict((spec,pose)=>collect(spec,pose,true));
    if(stage===0)sunHorizon((spec,pose)=>collect(spec,pose,true));
    if(stage===1)moonGarden((spec,pose)=>collect(spec,pose,true));
    let min=Infinity,previous;
    for(const [i,input] of route.inputs.entries()){
      const tick=i+1;
      room.step(new Map([[0,input]]));
      if(ground)checkLanes(room,tick);
      else checkLanding(room,stage,tick);
      if(tick<route.first)continue;
      const {eye,dir,first}=room.personal(0);
      assert.equal(first,ground);
      if(ground){
        if(previous)assert.ok(previous.x*dir.x+previous.y*dir.y+previous.z*dir.z>.998,
          'Street camera snapped at '+tick);
        previous=dir;
        const field=fieldFor(arena);
        if(tick===290){
          const deck=field.clip(eye,{x:0,y:1,z:0},8);
          assert.ok(Math.abs(eye.y+deck-3.15)<.01,'Expected the underside of the east bridge');
        }
        if(tick>=524&&tick<=582){
          const a=room.frame().members[8];
          const ray={x:a.x-eye.x,y:a.y+1.29-eye.y,z:a.z-eye.z};
          assert.equal(field.clip(eye,ray),1,'Teammate occluded at '+tick);
        }
      }
      for(const box of set){
        const local=math.rotate(box.q,math.sub(eye,box));
        const distance=Math.hypot(Math.max(0,Math.abs(local.x)-box.a),Math.max(0,Math.abs(local.y)-box.b),Math.max(0,Math.abs(local.z)-box.c));
        min=Math.min(min,distance);
      }
    }
    assert.ok(min>.12,'Camera too close to scenery in '+arena.name+' ('+min+' m)');
  } finally {room.dispose()}
}
for(const stage of stages.keys())checkCamera(stage,routeTake(stage));
checkCamera(2,lanesTake(),true);

function packet(room){
  const frame=room.frame();
  const msg=JSON.stringify({type:'frame',frame:encodeFrame(frame),personal:room.personal(0)});
  return decodeMessage(msg);
}

// Check the whole descent against all colliders, including overhangs.
// Radii include the roll of the lid and the lower rim of the canopy.
for(const [stage,arena] of stages.entries())for(const [id,site] of arena.drops.entries()){
  for(let t=descent;t>=0;t--){
    const f=flight(t,stage,id);
    const x=site.x+f.x,y=site.y+f.y,z=site.z+f.z;
    const radius=Math.max(.56,1.14*f.fold+Math.abs(Math.sin(f.roll))*2.8);
    const height=.77+2.14*f.fold;
    assert.ok(!arena.blocks.some(b=>Math.abs(b.x-x)<b.w*.5+radius&&
      Math.abs(b.z-z)<b.d*.5+radius&&b.h>y&&y+height>(b.bottom??0)),
      'Blocked parcel at '+arena.name+' site '+id+' ETA '+t);
    if(t===0)assert.equal(f.x*f.x+f.y*f.y+f.z*f.z,0);
  }
}

// No mutations of game state or random rolls.
const preview=new RoomGame(0,7);
try{
  const shown=new Set();
  let last;
  for(const [i,input] of dressingTake().inputs.entries()){
    preview.step(new Map([[0,input]]));
    const {frame,personal}=packet(preview);
    const actor=frame.members[0];
    const ready=poseAt(personal);
    if(!ready.dip)shown.add(ready.slot);
    assert.deepEqual(ready,poseAt(actor));
    if(i===32)assert.equal(personal.reload,loadout[0].reload);
    if(i===100)assert.equal(personal.ammo,loadout[0].size);
    if(i===106){
      assert.equal(personal.slot,1);
      assert.equal(personal.last,0);
      assert.equal(personal.swap,swapTicks);
      assert.equal(ready.slot,0);
    }
    if(i===115)assert.ok(ready.dip>.99);
    if(i%3===0){
      for(const t of [0,.25,.5,.75,1]){
        const state=interpolatePose(last,actor,t);
        const pose=poseAt(state);
        assert.ok(Number.isInteger(pose.slot)&&pose.slot>=0&&pose.slot<6);
        for(const key of ['roll','dip','wrist','pull','kick','progress','catchUp']){
          assert.ok(Number.isFinite(pose[key])&&pose[key]>=0&&pose[key]<=1);
        }
      }
      last=actor;
    }
  }
  assert.deepEqual([...shown],[0,1,2,3,4,5]);
  assert.equal(preview.personal(0).slot,4);
}finally{preview.dispose();}

const delivery=new RoomGame(1,30);
let restored;
try{
  for(const [i,input] of parcelTake().inputs.entries()){
    const t=i+1,commands=new Map([[0,input]]);
    delivery.step(commands);
    if(restored){
      restored.step(commands);
      if(t%9===0||[1800,1849,1888].includes(t)){
        assert.equal(delivery.hash(),restored.hash());
        assert.deepEqual(packet(delivery),packet(restored));
      }
    }else if(t===1702)restored=RoomGame.load(delivery.save());
    if(t===1589)assert.equal(delivery.frame().incoming,null);
    if(t>=1590&&t<=1849){
      const {frame,personal}=packet(delivery);
      if(t<1800){
        assert.deepEqual(frame.incoming,{index:3,eta:1800-t});
        assert.equal(frame.drop,-1);
      }else{
        assert.equal(frame.incoming,null);
        assert.equal(frame.drop,t<1849?3:-1);
      }
      assert.equal(personal.ammo,t<1849?23:24);
      if(t===1849)assert.match(personal.notice,/补给完成/);
    }
  }
  for(let i=0;i<=descent;i++){
    const ids=new Set();
    const a=flight(i);
    if(i>0)assert.ok(a.y>flight(i-1).y);
    drawDelivery(({id},pose)=>{
      assert.ok(!ids.has(id)&&id>=36800&&id<37000);
      assert.ok(pose.length===10&&pose.every(Number.isFinite));
      ids.add(id);
    },{x:0,y:0,z:0},0,i);
    assert.ok(ids.size>=30);
  }
  const base={phase:'fight',nextDrop:1,drop:-1};
  for(const t of [600,1500,3000,4500,6000,7500,9000]){
    assert.equal(incoming({...base,left:survival-t+descent+1},survival),null);
    assert.equal(incoming({...base,left:survival-t+descent},survival)?.eta,descent);
    assert.equal(incoming({...base,left:survival-t+1},survival)?.eta,1);
    assert.equal(incoming({...base,left:survival-t},survival),null);
  }
}finally{delivery.dispose();restored?.dispose();}
console.log('Six cosmetic transitions, refill timing, delivery, checkpoint and display geometry passed.');
