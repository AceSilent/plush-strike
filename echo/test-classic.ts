import assert from 'node:assert/strict';
import {noticeDistance,turnDelay,openingSteps} from './opening.ts';
import {initSim} from '../.echo/sdk.ts';
import {game} from './game.ts';
import {game as sand,openArena} from './bio.ts';
import {game as night} from './manor.ts';
import {rounds,preparation,stages,survival,readMatch,stepMatch,type Match} from './classic.ts';
import type {Input,World} from './kit.ts';

await initSim();
const idle:Input={moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0,live:true};

function checkGuards(m:Match){
  const map=stages[m.stage];
  const guards=m.members.slice(1);
  for(const p of guards){
    const h=map.holds[p.goal]!;
    const corner=Math.floor(p.id/map.holds.length);
    const dx=corner===0?-.8:corner===1?.8:0,dz=corner===2?.92:-.46;
    const label=map.name+' guard '+p.id+' on hold '+p.goal;
    assert.ok(p.grounded && p.speed===0 && p.y===h.y,label+' did not settle');
    assert.ok(Math.hypot(p.x-h.x-dx,p.z-h.z-dz)<.2,label+' missed its corner');
    assert.ok((-p.fx*p.x-p.fz*p.z)/Math.hypot(p.x,p.z)>.999,label+' faces away from the courtyard');
    for(const q of guards)if(q.id<p.id){
      assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>1.18,label+' too close to '+q.id);
    }
  }
}

const street=openArena('bellStreet');
for(const [index,entry] of [sand,night,street].entries()){
  const w=entry.create(7);
  try{
    entry.step(w,idle);
    const m=w.match!,arena=stages[index]!;
    assert.equal(m.stage,index);
    assert.equal(m.members.length,12);
    for(let i=1;i<preparation-1;i++)entry.step(w,idle);
    assert.equal(m.left,1);
    assert.ok(m.members.every(p=>!p.infected));
    assert.ok(m.members.slice(1).every(p=>Math.abs(p.y-arena.holds[p.goal]!.y)<.01));
    checkGuards(m);
    const save=entry.saveText(entry.save(w)),copy=game.load(save);
    try{
      for(let t=0;t<146;t++){
        const command:Input=t===13?{...idle,camera:true}:t===33?{...idle,slot4:true}:idle;
        entry.step(w,command);game.step(copy,command);
        assert.equal(entry.hash(w),game.hash(copy));
        if(!t){
          assert.equal(m.phase,'fight');
          assert.equal(m.members.filter(p=>p.mother).length,2);
          assert.equal(m.members.filter(p=>p.infected).length,2);
          assert.equal(m.left,survival);
        }
      }
    }finally{game.dispose(copy);}
    const visual=game.desktop(entry.describe(w),()=>{});
    assert.ok(visual&&'classic' in visual);
    assert.equal(visual.classic.map,arena.name);
    assert.equal(visual.classic.round,1);
    assert.equal(visual.sconces!.length%7,0);
    assert.equal(visual.carried.length,visual.classic.survivors-1);
    assert.throws(()=>readMatch({...m,nextDrop:999}));
    assert.throws(()=>readMatch({...m,watch:-1}));
    assert.throws(()=>readMatch({...m,members:m.members.slice(1)}));
    const p=m.members[0]!;
    assert.equal(p.infected,false);
    m.left=survival-1499;
    Object.assign(p,arena.drops[m.nextDrop]!);
    w.kit!.reserve.fill(0);
    entry.step(w,idle);
    assert.ok(w.kit!.reserve.every(n=>n>0));
    assert.equal(m.drop,-1);
    m.left=1;
    entry.step(w,idle);
    assert.equal(m.blue,1);
    assert.equal(m.phase,'result');
    entry.step(w,{...idle,[index?'sunCourt':'moonHouse']:true});
    assert.equal(w.match!.stage,index?0:1);
    assert.equal(w.match!.phase,'prepare');
  }finally{entry.dispose(w);}
}

// Each possible rotation of the opening holds occurs in these seeds.
for(const [index,entry] of [sand,night,street].entries()){
  const rotations=new Set<number>();
  for(const seed of [7,12,6,1,4]){
    const w=entry.create(seed);
    try{
      for(let t=1;t<preparation;t++)entry.step(w,idle);
      rotations.add(w.match!.members[0]!.goal);
      checkGuards(w.match!);
    }finally{entry.dispose(w);}
  }
  assert.equal(rotations.size,stages[index]!.holds.length);
}

// Replay the original rules independently, including the near-end snapshot.
// On tick one the initial paths already differ, before anyone starts moving.
const legacy=game.create(7);
try{
  const opening=game.create(7);
  try{
    const input={...idle,sunCourt:true} as const;
    assert.equal(game.hash(legacy),game.hash(opening));
    stepMatch(legacy,input,'legacy');
    stepMatch(opening,input,'patrol');
    assert.equal(game.hash(legacy),'a236a1ac');
    assert.equal(game.hash(opening),'bef84324');
    const omitPath=({path,...rest}:Match['members'][number])=>rest;
    assert.deepEqual(legacy.match!.members.map(omitPath),opening.match!.members.map(omitPath));
    assert.notDeepEqual(legacy.match!.members[1]!.path,opening.match!.members[1]!.path);
  }finally{game.dispose(opening);}
  while(legacy.tick<22200)stepMatch(legacy,idle,'legacy');
  const copy=game.load(game.saveText(game.save(legacy)));
  try{
    while(legacy.tick<22243){
      assert.notEqual(legacy.match!.phase,'end');
      stepMatch(legacy,idle,'legacy');
      stepMatch(copy,idle,'legacy');
      assert.equal(game.hash(legacy),game.hash(copy));
    }
  }finally{game.dispose(copy);}
  assert.equal(legacy.match!.phase,'end');
  assert.equal(legacy.match!.round,9);
  assert.equal(game.hash(legacy),'f2b90889','Legacy seed-7 match changed');
  console.log('Legacy match',legacy.tick,'ticks, hash',game.hash(legacy));
}finally{game.dispose(legacy);}

// Walk to the east deck through ordinary input. A pursuer can drop into
// the narrow space between the opposite staircase and its jumping stone.
const gap=game.create(12);
try{
  for(let tick=1;tick<=2100;tick++){
    stepMatch(gap,{...idle,moonHouse:tick===1?true:undefined,moveX:tick<=153?1:0,moveZ:tick>153&&tick<=318?-1:0},'evolution');
    const bot=gap.match!.members[2]!;
    if(tick===1661)assert.ok(bot.infected&&bot.grounded&&bot.x< -8.5&&bot.z< -5.6);
    if(tick===1720)assert.ok(bot.grounded&&bot.z> -3,'Pursuer still inside the stair gap');
    if(tick===2100)assert.ok(bot.x>8,'Pursuer never resumed the route to the east deck');
  }
}finally{game.dispose(gap);}

// The same player route with staggered reactions takes a different bot
// into the unmapped side gap. It must rejoin the lane without teleporting.
const escape=game.create(813);
try{
  for(let tick=1;tick<=1880;tick++){
    game.step(escape,{...idle,moonHouse:tick===1?true:undefined,moveX:tick<=153?1:0,moveZ:tick>153&&tick<=318?-1:0});
    const bot=escape.match!.members[3]!;
    if(tick===1720)assert.ok(bot.infected&&bot.grounded&&bot.x< -8.5&&bot.z< -5.6&&bot.stuck===11);
    if(tick===1765)assert.ok(bot.grounded&&bot.z> -3&&!bot.stuck);
    if(tick===1880)assert.ok(bot.x> -6.2&&bot.z>2&&bot.hp&&bot.speed>2);
  }
}finally{game.dispose(escape);}

// The only remaining infected is an idle player. A guard starts looking
// after twelve uninterrupted seconds, without moving the player or
// disabling regeneration. The search must also survive a saved game.
const watch=game.create(13);
try{
  game.step(watch,{...idle,sunCourt:true});
  const m=watch.match!,p=m.members[0]!;
  while(watch.tick<4000&&(!p.infected||p.immobile<=720))game.step(watch,idle);
  assert.equal(p.immobile,721);
  assert.equal(m.members.filter(q=>q.infected&&q.hp).length,1);
  const guards=m.members.filter(q=>!q.infected);
  assert.ok(guards.every(q=>q.speed===0));
  const distance=(q:typeof p)=>Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z);
  const nearest=guards.reduce((a,b)=>distance(a)<=distance(b)?a:b);
  const before=[p.x,p.y,p.z,p.hp];
  game.step(watch,idle);
  assert.deepEqual(guards.filter(q=>q.speed>0).map(q=>q.id),[nearest.id]);
  assert.deepEqual([p.x,p.y,p.z,p.hp],before);
  const copy=game.load(game.saveText(game.save(watch)));
  try{
    for(let i=0;i<60;i++){
      game.step(watch,idle);game.step(copy,idle);
      assert.equal(game.hash(watch),game.hash(copy));
    }
  }finally{game.dispose(copy);}
  while(watch.tick<preparation+90*60&&m.phase==='fight')game.step(watch,idle);
  assert.equal(m.reason,'感染者已清空');
  assert.equal(p.hp,0);
}finally{game.dispose(watch);}

// Keep the previous triangle layout and its original supply schedule as
// an independent full-length replay. The new first drop is at fight +10s.
const triangle=game.create(7);
try{
  while(triangle.tick<42345){
    assert.notEqual(triangle.match?.phase,'end');
    stepMatch(triangle,triangle.tick?idle:{...idle,sunCourt:true},'triangle');
    if(triangle.tick===1800){
      assert.equal(triangle.match!.drop,-1);
      assert.equal(game.hash(triangle),'d6814585');
    }
  }
  assert.equal(triangle.match!.phase,'end');
  assert.equal(triangle.match!.round,9);
  assert.equal(game.hash(triangle),'258e556c','Triangle seed-7 match changed');
  console.log('Triangle match',triangle.tick,'ticks, hash',game.hash(triangle));
}finally{game.dispose(triangle);}

// Historical patrol match, with normal time progression, no fixture edits.
const world=game.create(7);
try{
  const results=new Set<string>();
  let transitions=0,was=false;
  for(let i=0;i<(preparation+survival+360)*rounds;i++){
    stepMatch(world,i? idle:{...idle,sunCourt:true},'patrol');
    const m=world.match!;
    if(world.tick===1800){
      assert.equal(m.drop,0);
      assert.equal(game.hash(world),'76ddbb11');
    }
    if(m.phase==='prepare' && m.left===1)checkGuards(m);
    if(m.phase==='result'||m.phase==='end')results.add(m.reason);
    if(!was&&m.members[0]!.infected)transitions++;
    was=m.members[0]!.infected;
    if(m.phase==='end')break;
  }
  const m=world.match!;
  assert.equal(m.phase,'end');
  assert.equal(m.round,rounds);
  assert.equal(m.blue+m.red,rounds);
  assert.equal(world.tick,32479);
  assert.equal(game.hash(world),'721e168c','Patrol seed-7 match changed');
  assert.ok(transitions>0);
  assert.ok(results.has('全员感染'));
  const final=game.load(game.saveText(game.save(world)));
  try{assert.equal(game.hash(world),game.hash(final));}finally{game.dispose(final);}
  console.log('Full match',m.round,'rounds,',m.blue,'vs',m.red,'ticks',world.tick,'hash',game.hash(world));
}finally{game.dispose(world);}

// Bell Street's original patrol baseline. Confirm both outcomes occur
// and resume the last round without changing the remaining random stream.
const lanes=street.create(7);
let resumed:World|undefined;
try{
  const outcomes=new Set<string>();
  while(lanes.tick<(preparation+survival+360)*rounds){
    stepMatch(lanes,lanes.tick?idle:{...idle,bellStreet:true},'patrol');
    const m=lanes.match!;
    if(resumed){
      game.step(resumed,idle);
      assert.equal(game.hash(resumed),game.hash(lanes));
    }
    if(m.phase==='prepare'&&m.left===1)checkGuards(m);
    if(!resumed&&m.round===rounds&&m.phase==='fight')resumed=game.load(game.saveText(game.save(lanes)));
    if(m.phase==='result'||m.phase==='end')outcomes.add(m.reason);
    if(m.phase==='end')break;
  }
  const m=lanes.match!;
  assert.ok(resumed);
  assert.deepEqual([m.stage,m.phase,m.round,m.blue,m.red],[2,'end',9,2,7]);
  assert.equal(outcomes.size,2);
  assert.equal(lanes.tick,26665);
  assert.equal(game.hash(lanes),'2076499f');
  console.log('Bell Street seed 7:',lanes.tick,game.hash(lanes));
}finally{
  street.dispose(lanes);
  if(resumed)game.dispose(resumed);
}

// The new round-local state first changes the record on tick one.
// Movement and the random stream remain identical until a new rule applies.
for(const [index,entry] of [sand,night,street].entries()){
  const current=entry.create(7),prior=game.create(7);
  let restored:World|undefined;
  try{
    const [ticks,hash]=([[29933,'889370a4'],[25687,'e105d0d1'],[26158,'f596037c']] as const)[index]!;
    let changed=false;
    while(current.tick<ticks){
      if(!current.tick)stepMatch(current,{...idle,[['sunCourt','moonHouse','bellStreet'][index]!]:true},'evolution');
      else entry.step(current,idle);
      if(current.tick===1){
        stepMatch(prior,{...idle,[['sunCourt','moonHouse','bellStreet'][index]!]:true},'patrol');
        const {stars,members,...now}=current.match!;
        assert.deepEqual(stars,[]);
        const bare=members.map(({growth,bloom,...p})=>p);
        assert.deepEqual({...now,members:bare},prior.match);
        assert.notEqual(game.hash(current),game.hash(prior));
      }
      const m=current.match!;
      if(restored){
        game.step(restored,idle);
        assert.equal(game.hash(restored),game.hash(current));
        if(!m.stars!.length){game.dispose(restored);restored=undefined;}
      }
      if(!changed&&m.stars!.length){
        restored=game.load(game.saveText(game.save(current)));
        changed=true;
      }
    }
    assert.ok(changed);
    assert.equal(current.match!.phase,'end');
    assert.equal(game.hash(current),hash);
    console.log(stages[index]!.name,'evolution replay',ticks,hash);
  }finally{
    game.dispose(current);game.dispose(prior);
    if(restored)game.dispose(restored);
  }
}

// All seats take different amounts of time to react. There is no frame
// clock or extra RNG draw, and the offset rotates on the next round.
for(let round=1;round<=rounds;round++){
  const times=new Set<number>();
  for(let id=0;id<12;id++){
    const delay=turnDelay(id,round,0);
    assert.ok(delay>=18&&delay<=36);
    times.add(delay);
    assert.notEqual(delay,turnDelay(id,round+1,0));
    assert.equal(turnDelay(id,round,openingSteps-1),delay);
    assert.equal(turnDelay(id,round,openingSteps),13);
    for(const stage of [0,1,2] as const){
      const base=stage===0?13:14;
      let distance=noticeDistance(id,round,0,stage);
      assert.ok(distance>=base**2&&distance<=(base+2)**2);
      for(let t=1;t<=openingSteps;t++){
        const next=noticeDistance(id,round,t,stage);
        assert.ok(next>=distance&&next<=480);
        distance=next;
      }
      assert.equal(distance,480);
    }
  }
  assert.equal(times.size,12);
}

// Compare all fields with the evolution-era record through the actual
// behavioural fork. Restore a pending turn and then cross a round boundary.
for(const [stage,entry] of [sand,night,street].entries()){
  const [fork,ticks,hash,blue]=([[1239,27332,'8f9a49f8',3],[1239,24855,'fde9f6a7',6],[1203,26833,'9f9facdf',3]] as const)[stage]!;
  const live=entry.create(7),prior=entry.create(7);
  let copy:World|undefined, restoredTurn=false, restoredRound=false;
  try{
    for(let tick=1;tick<=ticks;tick++){
      if(tick===1)stepMatch(live,{...idle,[['sunCourt','moonHouse','bellStreet'][stage]!]:true},'staggered');
      else entry.step(live,idle);
      const m=live.match!;
      assert.equal(m.opening,'staggered');
      assert.equal(m.pursuit,undefined);
      if(tick<=fork){
        if(tick===1)stepMatch(prior,{...idle,[['sunCourt','moonHouse','bellStreet'][stage]!]:true},'evolution');
        else entry.step(prior,idle);
        const {opening,...rest}=m;
        if(tick<fork)assert.deepEqual(rest,prior.match);
        else assert.notDeepEqual(m.members,prior.match!.members);
        if(tick===1){
          assert.notEqual(game.hash(live),game.hash(prior));
          assert.throws(()=>readMatch({...m,opening:'bad'}));
          const {stars,...invalid}=m;
          assert.throws(()=>readMatch(invalid));
        }
      }
      if(copy){
        game.step(copy,idle);
        assert.equal(game.hash(copy),game.hash(live),'Opening restore diverged at '+tick);
        if(m.round===2||m.phase==='fight'&&m.left<survival-160){
          if(m.round===2)restoredRound=true;
          game.dispose(copy);copy=undefined;
        }
      }
      const activeWind=m.members.some(p=>p.wind>13);
      if(!copy&&((!restoredTurn&&activeWind)||(!restoredRound&&m.phase==='result'&&m.left===10))){
        if(activeWind)restoredTurn=true;
        copy=game.load(game.saveText(game.save(live)));
        assert.equal(game.hash(copy),game.hash(live));
      }
      if(tick<ticks)assert.notEqual(m.phase,'end');
    }
    assert.ok(restoredTurn&&restoredRound);
    assert.equal(live.match!.phase,'end');
    assert.equal(live.match!.blue,blue);
    assert.equal(game.hash(live),hash);
    console.log(stages[stage]!.name,'staggered opening fork',fork,'match',ticks,hash);
  }finally{
    game.dispose(prior);game.dispose(live);
    if(copy)game.dispose(copy);
  }
}

