// Eighteen models in six slots: selection, magazines, saves, poses and sound.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initSim} from '../.echo/sdk.ts';
import {game} from './game.ts';
import {readKit,type Input,type World} from './kit.ts';
import {botWeapon,loadout,racks,slots,swapTicks,weaponId,weaponIn,weapons} from './equipment.ts';
import {carry,eyePose,holds,poseAt,spin,cuffs} from './hand-pose.ts';
import {renderTake} from './sound-bank.ts';
import {RoomGame} from './room.ts';

await initSim();
const idle:Input={live:true,moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
const step=(w:World,patch:Partial<Input>={},n=1)=>{for(let i=0;i<n;i++)game.step(w,{...idle,...patch});return w.kit!;};

// The first six IDs are the original tools and their original numbers.
assert.equal(weapons.length,18);
loadout.forEach((t,i)=>{const {name,size,interval,reload,power,mode}=weapons[i]!;
  assert.deepEqual({name,size,interval,reload,power,mode},{...t});});
assert.deepEqual(racks.map(r=>r.length),[3,3,3,3,3,3]);
assert.deepEqual(racks.flat().sort((a,b)=>a-b),weapons.map((_,i)=>i));
assert.equal(holds.length,weapons.length);
for(const t of weapons)assert.ok(t.size*4<=480&&t.interval>=3&&t.reload>swapTicks&&t.impact>0);
assert.equal(new Set(Array.from({length:12},(_,i)=>botWeapon(i,1))).size,12,'Every seat shows its own model');

{
  const w=game.create(7),plain=game.create(7);
  try{
    for(const g of [w,plain])step(g,{sunCourt:true});
    step(w,{},30);step(plain,{},30);
    assert.equal(w.kit!.rack,undefined,'No extra state before the first change');
    assert.equal(game.hash(w),game.hash(plain));
    // Use part of a magazine, walk through the slot and return to it.
    let k=step(w,{fire:true},40);
    const spent=k.ammo[0]!;
    assert.ok(spent<24);
    k=step(w,{nextModel:true});
    assert.equal(weaponId(k),racks[0]![1]);
    assert.equal(k.swap,swapTicks);
    assert.equal(poseAt(k).model,0,'The old model leaves the hands first');
    k=step(w,{fire:true},swapTicks-1);
    assert.equal(k.ammo[0],weaponIn(k).size,'No shot during the change');
    assert.equal(poseAt(k).model,racks[0]![1]);
    k=step(w,{},2);
    assert.equal(k.rack!.from,-1);
    k=step(w,{fire:true},60);
    const second=k.ammo[0]!;
    assert.ok(second<30&&k.ammo[0]!>0);
    step(w,{},12);
    k=step(w,{nextModel:true});step(w,{},swapTicks+1);
    k=step(w,{nextModel:true});step(w,{},swapTicks+1);
    assert.equal(weaponId(k),0);
    assert.equal(k.ammo[0],spent,'A partly used magazine stays on the rack');
    assert.equal(k.rack!.ammo[racks[0]![1]!],second);
    // The change survives a save, mid-swap, with an identical continuation.
    step(w,{slot4:true});step(w,{},swapTicks+1);
    step(w,{nextModel:true});step(w,{},4);
    const copy=game.load(game.saveText(game.save(w)));
    try{
      assert.equal(game.hash(copy),game.hash(w));
      for(let i=0;i<220;i++){
        const input={fire:i>30&&i<33,reload:i===40||undefined,nextModel:i===190||undefined} as Partial<Input>;
        step(w,input);step(copy,input);
        if(i%20===0)assert.equal(game.hash(copy),game.hash(w));
      }
      assert.equal(game.hash(copy),game.hash(w));
      assert.equal(JSON.stringify(game.describe(copy).kit),JSON.stringify(game.describe(w).kit));
    }finally{game.dispose(copy);}
    // Reload completes on the timing of the model in hand.
    k=step(w,{slot5:true});step(w,{},swapTicks+1);
    k=step(w,{nextModel:true});step(w,{},swapTicks+1);
    assert.equal(weaponIn(k).name,weapons[14]!.name);
    step(w,{fire:true},60);step(w,{},20);
    k=step(w,{reload:true});
    assert.equal(k.reload,weapons[14]!.reload);
    k=step(w,{},weapons[14]!.reload+1);
    assert.equal(k.ammo[4],80);
    const bad=(patch:object)=>assert.throws(()=>readKit({...k,rack:{...k.rack!,...patch}}));
    bad({pick:[3,0,0,0,0,0]});bad({from:18});bad({ammo:[1]});bad({reserve:weapons.map(()=>1e4)});
    readKit(structuredClone(k));
  }finally{game.dispose(w);game.dispose(plain);}
}

// A room sends the choice of every seat, and a displayed model for the rest.
{
  const room=new RoomGame(0,7);
  try{
    const frame=(patch:Partial<Input>)=>new Map([[3,{...idle,...patch}]]);
    for(let i=0;i<4;i++)room.step(frame({}));
    room.step(frame({nextModel:true}));
    const {members}=room.frame(),mine=members[3]!;
    assert.deepEqual('rack' in mine&&mine.rack,{pick:[1,0,0,0,0,0],from:0});
    assert.equal(poseAt({...mine,swap:0}).model,racks[0]![1]);
    assert.equal(room.personal(3).model,racks[0]![1]);
    for(const p of members)if(p.id!==3)assert.equal('model' in p&&p.model,botWeapon(p.id,1));
    const copy=RoomGame.load(room.save());
    assert.equal(copy.hash(),room.hash());
    copy.dispose();
  }finally{room.dispose();}
}

// Every model keeps both wrists on its contacts through the whole reload.
type V={x:number;y:number;z:number};
const distance=(p:V,q:V)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);
let count=0,worst=0;
for(const [key,points] of Object.entries(cuffs)){
  if(key==='standIn')continue;
  const bytes=readFileSync(new URL('../assets/portrait-cast/'+key+'.glb',import.meta.url));
  const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12))) as {nodes:{name:string;translation:number[]}[]};
  const pivot=(joint:string)=>{const [x,y,z]=doc.nodes.find(a=>a.name===joint)!.translation as [number,number,number];return {x,y,z};};
  const left=pivot('leftArm'),right=pivot('rightArm');
  for(let model=6;model<weapons.length;model++)for(let t=-swapTicks;t<=weapons[model]!.reload;t+=2){
    const slot=weapons[model]!.slot,state={slot,model,last:slot,swap:Math.max(0,-t),reload:Math.max(0,t),kick:t%10===0?9:0};
    const p=carry(key,state,left,right),fp=eyePose(state,1,0,0,0);
    assert.equal(p.model,model);assert.equal(fp.model,model);
    for(const [k,arm] of [p.main,p.support].entries()){
      const palm=points[k]!,{at,q,s,target}=arm;
      const o=spin(q,{x:palm.x*s.x,y:palm.y*s.y,z:palm.z*s.z});
      assert.ok(distance({x:at.x+o.x,y:at.y+o.y,z:at.z+o.z},target)<1e-6,'Detached sleeve '+key+' '+model);
      worst=Math.max(worst,distance(at,k?right:left));
    }
    for(const q of [fp.q,fp.turn,p.turn])assert.ok(Math.abs(Math.hypot(q.x,q.y,q.z,q.w)-1)<1e-6);
    assert.deepEqual(fp.turn,p.turn);
    count++;
  }
}
assert.ok(worst<.12,'Sleeve outside its socket '+worst);
// The hinge stays put while the barrels drop, and the crane closes again.
{
  const reload=weapons[11]!.reload,state=(t:number)=>eyePose({slot:2,model:11,reload:Math.round(reload*(1-t))},1,0,0,0);
  const hinge={x:0,y:-.031,z:-.092};
  for(const t of [.1,.3,.5,.8]){
    const p=state(t),moved=spin(p.turn,hinge);
    assert.ok(distance({x:moved.x+p.travel.x,y:moved.y+p.travel.y,z:moved.z+p.travel.z},hinge)<1e-9);
  }
  assert.ok(spin(state(.5).turn,{x:0,y:0,z:-.5}).y<-.25,'Muzzles point down when open');
  const shut=eyePose({slot:5,model:17,ammo:[0,0,0,0,0,6]},1,0,0,0);
  assert.ok(Math.abs(shut.turn.z)<1e-9&&distance(shut.travel,{x:0,y:0,z:0})<1e-9);
}

for(let slot=0;slot<weapons.length;slot++){
  let peak=0,energy=0;
  const shot=renderTake({voice:'shot',slot,variant:0});
  for(const x of shot){peak=Math.max(peak,Math.abs(x));energy+=x*x;}
  assert.ok(peak>.2&&peak<=1&&energy>20,'Weak report '+slot);
  for(const voice of ['equip','empty','reload-start','reload-click','reload-end'] as const)
    assert.ok(renderTake({voice,slot,variant:1}).some(x=>Math.abs(x)>.02),voice+' '+slot);
}
assert.equal(slots.length,6);
console.log('Arsenal passed:',weapons.length,'models,',count,'poses, max sleeve adjustment',worst.toFixed(4));
