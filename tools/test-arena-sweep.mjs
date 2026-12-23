// Standalone balance sample, outside the build. From the Echo engine directory:
// node --import tsx "<project>/tools/test-arena-sweep.mjs" [seedCount] [firstSeed] [--patrol|--evolution|--staggered]
import assert from 'node:assert/strict';
import {initSim} from '../.echo/sdk.ts';
import {RoomGame} from '../echo/room.ts';
import {players,rounds,stages,matchArena,breakTicks,preparation,survival} from '../echo/classic.ts';

const historical=process.argv.includes('--patrol');
const evolution=process.argv.includes('--evolution');
const staggered=process.argv.includes('--staggered');
assert.ok([historical,evolution,staggered].filter(Boolean).length<=1,'Select one revision');
const args=process.argv.slice(2).filter(x=>x!=='--patrol'&&x!=='--evolution'&&x!=='--staggered');
const count=Number(args[0]??12),first=Number(args[1]??1);
assert.ok(Number.isSafeInteger(first)&&first>=1&&first+count<=0x100000000);
assert.ok(Number.isSafeInteger(count)&&count>0,'Expected a positive seed count');
assert.equal(players,12);
assert.equal(rounds,9);
await initSim();

// Check the last all-human tick against the same per-seat corner and arrival
// radius as echo/test-classic.ts. A moving or misplaced guard is not necessarily
// stuck. Record the navigation counter separately from the arrival check.
function checkPreparation(room,arena,seed,moved,stats){
  const {match,seats}=JSON.parse(room.save()).game;
  assert.equal(match.phase,'prepare');
  assert.equal(match.left,1);
  assert.equal(seats.length,players);
  assert.ok(seats.every(s=>s.occupied===false),'Unexpected player input');
  assert.equal(match.members.length,players);
  for(const p of match.members){
    assert.ok(p.hp>0&&!p.infected);
    const h=arena.holds[p.goal],corner=Math.floor(p.id/arena.holds.length);
    const dx=corner===0?-.8:corner===1?.8:0,dz=corner===2?.92:-.46;
    const distance=Math.hypot(p.x-h.x-dx,p.z-h.z-dz);
    const arrived=p.grounded&&p.y===h.y&&distance<.2;
    stats.guards++;
    stats.neverMoved+=Number(!moved.has(p.id));
    stats.notAtCorner+=Number(!arrived);
    stats.moving+=Number(p.speed>0);
    stats.stuckCounter+=Number(p.stuck>0);
    if(!arrived||p.speed>0||p.stuck>0){
      stats.guardExceptions++;
      if(stats.examples.length<5)stats.examples.push({
        seed,round:match.round,id:p.id,hold:p.goal,distance,height:p.y-h.y,speed:p.speed,stuck:p.stuck,
      });
    }
  }
}

function createSampleRoom(stage,seed){
  if(staggered)return RoomGame.staggeredReplay(stage,seed);
  const room=new RoomGame(stage,seed,undefined,historical||evolution?'fabric36':'fabric');
  if(!historical&&!evolution)return room;
  // Reconstruct an old round through the public versioned save reader.
  const saved=JSON.parse(room.save());
  room.dispose();
  delete saved.game.match.pursuit;
  delete saved.game.match.opening;
  if(historical){
    delete saved.game.match.stars;
    for(const p of saved.game.match.members){delete p.growth;delete p.bloom;}
  }
  return RoomGame.load(JSON.stringify(saved));
}

function play(stage,seed,stats){
  const room=createSampleRoom(stage,seed),moved=new Set(), noPlayers=new Map();
  const limit=rounds*(preparation+survival+breakTicks);
  let previous='prepare',start=0,pair,firstTag;
  const arena=matchArena(JSON.parse(room.save()).game.match),holds=arena.holds;
  const anchors=new Map();
  // Use the actual nearest roof or platform in 3D at the instant of the
  // outbreak. In a layered arena, an XZ match alone can be a player below.
  const distance=(p,h)=>(p.x-h.x)**2+(p.y-h.y)**2+(p.z-h.z)**2;
  const closest=p=>holds.reduce((best,h)=>distance(p,h)<distance(p,best)?h:best,holds[0]);
  try{
    for(let tick=1;tick<=limit;tick++){
      // Missing commands keep all seats under AI control, including seat 0.
      room.step(noPlayers);
      const f=room.frame();
      // Sample every sixth of a second. A back-and-forth run does not trip
      // the regular single-tick stuck counter, even when it gains no ground.
      if(f.phase==='fight'&&previous==='prepare')anchors.clear();
      if(f.phase==='fight'&&(tick-(previous==='prepare'?tick:start))%10===0){
        for(const a of f.members){
          if(!a.infected||!a.hp)continue;
          const mark=anchors.get(a.id);
          if(!mark||Math.hypot(a.x-mark.x,a.z-mark.z)>1){
            anchors.set(a.id,{x:a.x,z:a.z,tick});
          }else if(tick-mark.tick===180){
            stats.linger.push([seed,f.round,a.id,mark.tick]);
          }
        }
      }
      if(f.phase==='prepare'){
        if(previous!=='prepare')moved.clear();
        for(const p of f.members)if(p.speed>.1)moved.add(p.id);
        if(f.left===1)checkPreparation(room,arena,seed,moved,stats);
      }else if(f.phase==='fight'&&previous==='prepare'){
        start=tick;
        assert.equal(f.left,survival);
        const mothers=f.members.filter(p=>p.mother);
        assert.equal(mothers.length,2);
        const spots=mothers.map(closest);
        for(const [i,m] of mothers.entries())assert.ok(distance(m,spots[i])<1.15**2,'Mother outside hold');
        pair=spots[0]===spots[1]?stats.together:stats.apart;
        firstTag=null;
      }else if(f.phase==='fight'&&firstTag===null){
        const converted=f.members.filter(p=>p.infected&&!p.mother).length;
        if(converted){
          firstTag=tick-start;
          stats.firstConversions++;
          stats.firstTicks[firstTag]=(stats.firstTicks[firstTag]??0)+1;
          stats.firstAt52+=Number(firstTag===52);
          stats.simultaneousFirst+=Number(converted>1);
        }
      }else if(previous==='fight'&&f.phase!=='fight'){
        assert.ok(start>0&&tick-start<=survival);
        const duration=tick-start;
        pair.rounds++;
        pair.atMost10s+=Number(duration<=600);
        pair.humanWins+=Number(f.reason!=='全员感染');
        stats.durations.push(duration);
        stats.evolved+=f.members.filter(p=>p.growth===2).length;
        if(f.members.some(p=>p.growth===2))stats.evolutionRounds++;
        if(duration<=600&&f.reason==='感染者已清空')stats.quickDefence++;
        stats.reasons[f.reason]=(stats.reasons[f.reason]??0)+1;
        if(f.reason==='守到了最后一秒'){
          assert.equal(duration,survival);
          stats.timeouts.push([seed,f.round]);
        }
        if(duration>stats.longest.ticks)stats.longest={ticks:duration,seed,round:f.round};
        if(f.phase==='end'){
          assert.equal(f.round,rounds);
          assert.equal(f.blue+f.red,rounds);
          stats.humanWinsBySeed.push(f.blue);
          return;
        }
      }
      previous=f.phase;
    }
    assert.fail('Unfinished match at stage '+stage+' seed '+seed);
  }finally{room.dispose();}
}

const seconds=ticks=>Number((ticks/60).toFixed(2));
for(const [stage,arena] of stages.entries()){
  const stats={linger:[],humanWinsBySeed:[],durations:[],reasons:{},timeouts:[],longest:{ticks:0},
    together:{rounds:0,atMost10s:0,humanWins:0},apart:{rounds:0,atMost10s:0,humanWins:0},
    firstAt52:0,firstConversions:0,simultaneousFirst:0,firstTicks:{},
    evolved:0,evolutionRounds:0,quickDefence:0,guards:0,neverMoved:0,notAtCorner:0,moving:0,stuckCounter:0,guardExceptions:0,examples:[]};
  for(let seed=first;seed<first+count;seed++)play(stage,seed,stats);
  const {durations,humanWinsBySeed,longest,firstTicks,...checks}=stats;
  const n=rounds*count;
  assert.equal(durations.length,n);
  assert.equal(stats.guards,players*n);
  const blue=humanWinsBySeed.reduce((sum,v)=>sum+v,0);
  assert.equal(stats.together.rounds+stats.apart.rounds,n);
  assert.equal(stats.together.humanWins+stats.apart.humanWins,blue);
  assert.equal(stats.together.atMost10s+stats.apart.atMost10s,durations.filter(t=>t<=600).length);
  durations.sort((a,b)=>a-b);
  console.log(JSON.stringify({
    rules:historical?'patrol':evolution?'evolution':staggered?'staggered':'corners',stage:arena.name,seeds:[first,first+count-1],rounds:n,humanWins:blue,infectedWins:n-blue,
    humanMatchWins:humanWinsBySeed.filter(v=>v>rounds/2).length,humanWinsBySeed,
    fightSeconds:{min:seconds(durations[0]),mean:seconds(durations.reduce((sum,t)=>sum+t,0)/n),
      median:seconds((durations[Math.floor((n-1)/2)]+durations[Math.floor(n/2)])/2),
      p90:seconds(durations[Math.ceil(.9*n)-1]),max:seconds(longest.ticks)},
    mostFrequentFirst:Object.entries(firstTicks).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([tick,count])=>({tick:Number(tick),count})),
    longest,atMost10s:durations.filter(t=>t<=600).length,...checks,
  }));
}
