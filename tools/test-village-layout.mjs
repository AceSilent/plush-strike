// Run with the Echo engine's tsx loader. Each candidate gets a fresh
// module graph, including the precomputed guard corners and field cache.
import assert from 'node:assert/strict';
import {Field,radius,clipBlocks} from '../echo/arena.ts';
import {stairY} from '../echo/stair-view.ts';
import {silentVillage,village36} from '../echo/silent-village.ts';
import {villageTrial} from '../echo/village-trials.ts';
const width=Number(process.argv[2]);
assert.ok([36,45,54].includes(width));
const {arena:candidate,arcade}=villageTrial(width),live=process.argv.includes('--live');
if(live)assert.equal(width,54);
const arena=live?silentVillage:candidate;
const field=new Field(arena);
const point=(x,z,y=0)=>({x,y,z});
const stand=p=>({x:p.x,y:p.y,z:p.z,grounded:true,vy:0});
const eps=1e-6;
const pos=p=>'('+[p.x,p.z,p.y].join(', ')+')';
const round=x=>Math.round(x*100)/100;
const sort=values=>values.slice().sort((x,y)=>x-y);
const median=values=>{
  const v=sort(values);
  return round((v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2);
};
const count=new Set(),layers=new Set();
const start=field.node(arena.spawns[0]);
count.add(start);
let ground=0;
for(const id of count){
  const node=field.nodes[id];
  layers.add(node.x+','+node.z);
  if(node.y===0)ground++;
  for(const adj of node.edges)count.add(adj);
}
const area={projected:layers.size/4,walkable:count.size/4,ground:ground/4};
console.log('Width',width,area);

for(const b of arena.blocks)assert.ok(b.w>0&&b.d>0&&b.h>b.bottom);
for(const p of [...arena.spawns,...arena.holds,...arena.drops]){
  assert.equal(field.floor(p.x,p.z,p.y),p.y,'Floating/obstructed spot '+pos(p));
}
const edge=width/2;
for(const axis of ['x','z'])for(const sign of [-1,1]){
  const direction={...point(0,0),[axis]:sign};
  const start=point(0,0,15);
  assert.equal(field.clip(start,direction,width,.125),edge-.125);
  assert.equal(clipBlocks([],start,direction,width,.125,edge),edge-.125);
  const p={...stand(start),[axis]:sign*(edge-.5)};
  field.move(p,direction.x,direction.z);
  assert.equal(Math.abs(p[axis]),edge-radius);
  assert.equal(field.floor(p.x+direction.x,p.z+direction.z,20),-1);
}
// Fixed-step walker follows every navigation edge, walking off ledges
// under gravity and never warping to the next node.
function reach(p,to,jump=false){
  for(let t=0;t<120;t++){
    const x=to.x-p.x,z=to.z-p.z,d=Math.hypot(x,z);
    if(p.grounded&&d<eps&&Math.abs(to.y-p.y)<eps&&(!jump||t))return t;
    const k=d>5/60?(5/60)/d:1;
    field.move(p,x*k,z*k,jump&&t===0);
    if(jump&&!t)assert.ok(!p.grounded&&p.vy>0);
  }
  assert.fail('Blocked at '+pos(p)+' going to '+pos(to));
}
const walks=[],tracks=[];
for(const from of arena.spawns)for(const to of arena.holds){
  const p=stand(from);
  const path=[field.node(from),...field.path(from,to)];
  assert.equal(path.at(-1),field.node(to));
  let ticks=0;
  for(const id of path)ticks+=reach(p,field.nodes[id]);
  ticks+=reach(p,to);
  walks.push(ticks/60);
  const steps=[from,...path.map(id=>field.nodes[id]),to];
  tracks.push([round(ticks/60),steps.filter((p,i)=>{
    const a=steps[i-1],b=steps[i+1];
    return !a||!b||a.x+b.x!==2*p.x||a.z+b.z!==2*p.z||a.y!==p.y||b.y!==p.y;
  }).map(p=>[p.x,p.z])]);
}
assert.equal(walks.length,72);
const routes={min:round(Math.min(...walks)),median:median(walks),max:round(Math.max(...walks))};
console.log('Walks',routes);
for(const flight of arena.flights){
  const {x,z,dx,dz,base,risers}=flight,top=risers.at(-1);
  const p=stand(point(x-.4*dx,z-.4*dz,base));
  assert.equal(field.floor(p.x,p.z,base),base,pos(p));
  const n=Math.ceil((top.at+.5)*12);
  for(const direction of [1,-1]){
    for(let i=0;i<n;i++){
      const y=stairY(arena,p);
      field.move(p,direction*dx/12,direction*dz/12);
      assert.ok(p.grounded&&Math.abs(stairY(arena,p)-y)<.054,'Step at '+pos(p));
    }
    assert.equal(p.y,direction===1?top.y:base);
  }
}
for(const [x,z,h] of [[1,-11,2.5],[15.5+arcade,-6,2.5],[-2.25,.75,2.25]]){
  assert.equal(field.floor(x,z,0),0);
  assert.equal(field.floor(x,z,h),h);
}
const p=stand(point(-1.5,7.5));
reach(p,point(-1.5,4.75,1.125),true);
reach(p,point(-1.5,3.15,1.125));
reach(p,point(-1.5,.72,2.25),true);
reach(p,point(-2.75,.72,2.25));
reach(p,point(-2.75,-7,4.25));
reach(stand(point(15.5+arcade,4.1,2.5)),point(15.5+arcade,1.1,2.5),true);
reach(stand(point(-6.69,-6.53,4)),point(-3.87,-6.53,4.25),true);
reach(stand(point(3,-10.15,3.55)),point(3,-7.47,4.25),true);
console.log('All flights, underpasses, jumps passed');

if(process.argv.includes('--geometry'))process.exit(0);
// No production registration or persisted records. Install the candidate
// into this worker's module graph before classic computes guard corners.
if(!live&&width!==36)Object.assign(village36,arena);
const {initSim}=await import('../.echo/sdk.ts');
await initSim();
const {RoomGame}=await import('../echo/room.ts');
const {stages,rounds,preparation,survival,breakTicks}=await import('../echo/classic.ts');
assert.equal(stages[3],silentVillage);
const bots=new Map(),seeds=process.argv.slice(3).filter(v=>v!=='--live').map(Number);
if(!seeds.length)seeds.push(1,2,4,7,9,11,14);
let settled=0,unsettled=[],wins=0,stalls=0;
const durations=[],contacts=[],conversion=[],spacing=[],hashes=[];
for(const seed of seeds){
  const room=new RoomGame(3,seed,undefined,live?'fabric':'fabric36');
  try{
    let last='prepare',start=0,contact=null,converted=null,density=0;
    const anchors=new Map();
    for(let t=1;t<=rounds*(preparation+survival+breakTicks);t++){
      room.step(bots);
      const frame=room.frame('collision');
      const {members,phase,left}=frame;
      if(phase==='prepare'){
        if(last!=='prepare')density=0;
        if(left%6===0){
          for(let i=0;i<members.length;i++)for(let j=i+1;j<members.length;j++){
            const a=members[i],b=members[j];
            if(Math.abs(a.y-b.y)<.6&&Math.hypot(a.x-b.x,a.z-b.z)<.9)density++;
          }
        }
        if(left===1){
          spacing.push(density/10);
          const m=JSON.parse(room.save()).game.match;
          for(const a of m.members){
            const h=arena.holds[a.goal],dx=a.id<6?-.8:.8;
            if(a.grounded&&!a.speed&&a.y===h.y&&Math.hypot(a.x-h.x-dx,a.z-h.z+.46)<.2)settled++;
            else unsettled.push([seed,frame.round,a.id,a.goal,round(a.x),round(a.z),a.y]);
          }
        }
      }
      if(last==='prepare'&&phase==='fight'){
        start=t;anchors.clear();contact=null;converted=null;
      }
      if(phase==='fight'||last==='fight'){
        if(converted===null&&members.some(a=>a.infected&&!a.mother))converted=(t-start)/60;
        if(contact===null&&(frame.events.length||converted!==null))contact=(t-start)/60;
        if((t-start)%6===0)for(const a of members){
          if(!a.hp||!a.infected)continue;
          const mark=anchors.get(a.id);
          if(!mark||Math.hypot(a.x-mark.x,a.z-mark.z)>1)anchors.set(a.id,{x:a.x,z:a.z,t});
          else if(t-mark.t===180)stalls++;
        }
      }
      if(last==='fight'&&phase!=='fight'){
        durations.push((t-start)/60);
        if(contact!==null)contacts.push(contact);
        if(converted!==null)conversion.push(converted);
      }
      if(phase==='end'){
        wins+=frame.blue;
        hashes.push(room.hash());
        break;
      }
      last=phase;
    }
  }finally{room.dispose();}
}
const games=seeds.length*rounds;
assert.equal(durations.length,games);
assert.equal(settled+unsettled.length,games*12);
const results={width,seeds,games,settled,unsettled:unsettled.slice(0,5),stalls,
  meanNearbyPairSec:round(spacing.reduce((a,b)=>a+b,0)/games),
  firstContact:median(contacts),firstConversion:median(conversion),convertedRounds:conversion.length,
  duration:median(durations),longest:round(Math.max(...durations)),wins,hashes};
console.log('Bot sample',JSON.stringify(results));
if(process.env.LAYOUT_REPORT==='1'){
  const blocks=arena.blocks.slice().sort((a,b)=>a.h-b.h)
    .map(b=>[b.kind,round(b.x-b.w/2),round(b.z-b.d/2),round(b.w),round(b.d)]);
  const plan=list=>list.map(p=>[p.x,p.z]);
  console.log('PLAN '+JSON.stringify({...results,area,routes,tracks,blocks,spawns:plan(arena.spawns),holds:plan(arena.holds)}));
}
