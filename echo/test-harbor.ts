import assert from 'node:assert/strict';
import {initSim} from '../.echo/sdk.ts';
import {Field,clipBlocks,height,radius,stepHeight,type Spot,type Walker} from './arena.ts';
import {harbor,harborLots,ground} from './harbor.ts';
import {firstId,harborLife} from './harbor-scene.ts';
import {isStage,matchArena,preparation,stages,survival} from './classic.ts';
import {openArena} from './bio.ts';
import {game} from './game.ts';
import {RoomGame} from './room.ts';
import type {Input} from './kit.ts';

await initSim();
const idle:Input={moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
assert.equal(stages[4],harbor);
assert.ok(isStage(4)&&!isStage(5));
assert.equal(game.controls.keys.actions.KeyL,'harbor');
assert.equal(harbor.halfExtent,48);

const field=new Field(harbor),eps=1e-6;
const at=(x:number,z:number,y=ground):Spot=>({x,y,z});
const stand=(p:Spot):Walker=>({...p,vy:0,grounded:true});
for(const b of harborLots)assert.ok(b.w>0&&b.d>0&&b.h>b.bottom&&Math.abs(b.x)+b.w/2<=48&&Math.abs(b.z)+b.d/2<=48,b.kind);
for(const p of [...harbor.spawns,...harbor.drops,...harbor.holds.flatMap(h=>
  [h,{x:h.x-.8,y:h.y,z:h.z-.46},{x:h.x+.8,y:h.y,z:h.z-.46},{x:h.x,y:h.y,z:h.z+.92}])])
  assert.equal(field.floor(p.x,p.z,p.y),p.y,'Blocked spot '+JSON.stringify(p));

// Everything reachable from the square leads back to it, across all layers.
const start=field.node(harbor.spawns[0]!),reached=new Set([start]);
for(const id of reached)for(const next of field.nodes[id]!.edges)reached.add(next);
const back:number[][]=field.nodes.map(()=>[]);
for(const id of reached)for(const next of field.nodes[id]!.edges)back[next]!.push(id);
const home=new Set([start]);
for(const id of home)for(const from of back[id]!)home.add(from);
assert.equal(home.size,reached.size,'A place without a way out');
const area=reached.size/4;
assert.ok(area>6000,'Walkable area '+area);

// The collider has to agree with every edge of the graph, drops included.
let edges=0;
for(const id of reached){
  const n=field.nodes[id]!;
  for(const to of n.edges){
    const m=field.nodes[to]!,p=stand(n);
    for(let t=0;t<90&&!(p.grounded&&p.x===m.x&&p.z===m.z);t++){
      const y=p.y,dx=m.x-p.x,dz=m.z-p.z;
      field.move(p,Math.max(-.08,Math.min(.08,dx)),Math.max(-.08,Math.min(.08,dz)));
      assert.ok(p.y-y<=stepHeight+eps);
    }
    assert.ok(Math.abs(p.y-m.y)<eps&&p.x===m.x&&p.z===m.z,`Edge ${n.x},${n.y},${n.z} to ${m.x},${m.y},${m.z} ended at ${p.x},${p.y},${p.z}`);
    edges++;
  }
}

// The town is a metre above the water. Anyone in the canal can jump out.
const wader=stand(at(10,-5,0));
for(let t=0;t<60;t++)field.move(wader,-.08,0,t===0);
assert.equal(wader.y,ground);
// The bed runs below all three bridges, and both faces of a deck are solid.
for(const z of [0,-18,13.5]){
  const p=stand(at(11.5,z+3.5,0));
  for(let t=0;t<90;t++)field.move(p,0,-5/60);
  assert.ok(p.y===0&&p.z<z-3);
  assert.equal(field.floor(11.5,z,2.25),2.25);
  assert.ok(field.clip(at(11.5,z,3.25),{x:0,y:-3,z:0})<.4);
}
assert.ok(harborLots.every(b=>!(b.kind==='deck'||b.kind==='plank')||b.bottom<=1||b.bottom>=height+stepHeight));
for(const axis of ['x','z'] as const)for(const sign of [-1,1]){
  const d={x:0,y:0,z:0,[axis]:sign};
  assert.equal(clipBlocks([],at(0,0,20),d,99,.125,48),48-.125);
  assert.equal(field.floor(axis==='x'?sign*48:0,axis==='z'?sign*48:0,20),-1);
}
assert.ok(radius<.5);

// The scene names every piece once, with finite poses and unit rotations.
const seen=new Set<number>();
harbor.draw((spec,pose)=>{
  assert.ok(spec.id>=firstId&&!seen.has(spec.id));seen.add(spec.id);
  assert.equal(pose.length,10);
  assert.ok(pose.every(Number.isFinite)&&pose.slice(7).every(v=>v>0),'Bad pose '+spec.id);
  assert.ok(Math.abs(Math.hypot(...pose.slice(3,7))-1)<1e-6);
});
const life=(tick:number)=>{const list:unknown[]=[];harborLife((spec,pose)=>{assert.ok(spec.id<firstId&&pose.every(Number.isFinite));list.push([spec,pose]);},tick);return list;};
assert.deepEqual(life(431),life(431));
assert.notDeepEqual(life(431),life(432));

// All guards reach their corners before the outbreak. They man one district
// with three to a hold, and every district gets its turn.
const group=harbor.district!,turns=new Set<number>();
assert.equal(harbor.holds.length%group,0);
for(const seed of [1,2,3,4,5,6]){
  const room=new RoomGame(4,seed);
  for(let t=1;t<preparation;t++)room.step(new Map());
  const m=JSON.parse(room.save()).game.match;
  assert.equal(m.left,1);
  for(const p of m.members){
    const h=harbor.holds[p.goal]!;
    assert.ok(p.y===h.y&&Math.hypot(p.x-h.x,p.z-h.z)<1.2&&p.speed===0,`Seed ${seed}: guard ${p.id} is late for hold ${p.goal}`);
  }
}
for(let seed=1;seed<=30;seed++){
  const goals:number[]=JSON.parse(new RoomGame(4,seed).save()).game.match.members.map((p:{goal:number})=>p.goal);
  const first=goals[0]!-goals[0]!%group;
  turns.add(first/group);
  for(let i=0;i<group;i++)assert.equal(goals.filter(g=>g===first+i).length,3);
}
assert.equal(turns.size,harbor.holds.length/group);
// Within a district the holds cover each other, which is what makes them hold.
for(let i=0;i<harbor.holds.length;i++){
  const p=harbor.holds[i]!,first=i-i%group;
  const seen=harbor.holds.slice(first,first+group).filter(q=>q!==p&&
    field.clip({x:p.x,y:p.y+1.32,z:p.z},{x:q.x-p.x,y:q.y-p.y-.17,z:q.z-p.z})>=.999);
  assert.ok(seen.length>=1,'Hold '+i+' stands alone');
}

// A live session on this map is saved, restored and hashed like the others.
const town=openArena('harbor'),world=town.create(7);
town.step(world,{...idle,live:true});
assert.equal(world.match!.stage,4);
assert.equal(matchArena(world.match!),harbor);
for(let t=0;t<1500;t++)town.step(world,{...idle,live:true,moveZ:t<70?-1:0,moveX:t%240<90?1:0,fire:t%50<20,jump:t%97===0} as Input);
assert.equal(world.match!.phase,'fight');
assert.ok(world.match!.left<survival);
const copy=town.load(town.saveText(town.save(world)));
for(let t=0;t<900;t++){
  const input={...idle,moveZ:t%160<80?-1:1,lookX:t%30===0?25:0,fire:t%40<12} as Input;
  town.step(world,input);town.step(copy,input);
  if(t%60===0)assert.equal(town.hash(copy),town.hash(world));
}
assert.equal(town.hash(copy),town.hash(world));
town.step(copy,{...idle,sunCourt:true});
assert.equal(copy.match!.stage,0);
town.dispose(copy);town.dispose(world);
console.log('Harbour passed:',area,'m2 walkable,',edges,'edges walked,',seen.size,'pieces.');
