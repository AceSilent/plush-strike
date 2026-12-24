/** Independent Node/Rapier oracle. No host screenshots or project catalog are input data. */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { initSim, lab, readScript } from '../.echo/sdk.ts';
import { game } from '../echo/game.ts';
import {stepMatch} from '../echo/classic.ts';
import { routeTake } from './route-take.mjs';
import { round } from './round-take.mjs';

const out = process.argv[2];
await initSim();
const seed = 7;
const labInput = JSON.parse(readFileSync(new URL('./native-run-lab.json', import.meta.url)));
const old = readScript(game, labInput);
const reference = lab.create(seed);
const project = game.create(seed);
try {
  assert.equal(old.length, 1165);
  assert.equal(game.hash(project), '3909ae26');
  for (let i = 0; i <= old.length; i++) {
    if (i) {
      game.step(project, old[i - 1]);
      lab.step(reference, old[i - 1]);
    }
    assert.equal(game.hash(project), lab.hash(reference), 'Original lab diverged at tick ' + i);
  }
  assert.equal(game.hash(project), '583c19e5');
  assert.equal(project.wave.phase, 'won');
  console.log('Seed 7: 1166 lab states matched, final 583c19e5.');
} finally {
  lab.dispose(reference);
  game.dispose(project);
}

// Use the actual manor take to check the camera cut, pursuit and conversion together.
for(const historical of [true,false]){
  const chase = game.create(seed);
  try {
    let waiting, converted = 0;
    for (const cmd of round(false).inputs) {
      if(historical)stepMatch(chase,cmd,'evolution');
      else game.step(chase,cmd);
      const members = chase.match.members;
      if (chase.tick === 1194) waiting = game.describe(chase).lens;
      if (chase.tick === 1200) {
        const lens = game.describe(chase).lens;
        assert.deepEqual(lens.eye, waiting.eye);
        assert.deepEqual(lens.dir, waiting.dir);
      }
      if (chase.tick >= 1200) {
        const [a, b] = members.filter(p => p.mother);
        const sep = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        assert.ok(sep >= .64, 'Overlapping pursuers at tick ' + chase.tick);
        if (chase.tick === 1330) assert.ok(sep > 1.45, 'Crowded stair chase');
      }
      if (!converted && members[0].infected) converted = chase.tick;
    }
    assert.equal(converted,historical?1378:1399);
    assert.ok(chase.match.members[0].hp > 0);
  } finally {
    game.dispose(chase);
  }
}

const idle = { moveX: 0, moveZ: 0 };
// One uninterrupted first-person run from the manor gate. Two dropped
// stars can be collected by walking around the luggage cart.
const firstStar=[{...idle,moonHouse:true,ticks:1845},{...idle,lookX:-155,lookY:87,ticks:1},{...idle,moveZ:-1,ticks:96}];
// Same actor under the warm porch window, before and after conversion.
const porch=[{...idle,moonHouse:true,ticks:1},{...idle,ticks:650},{...idle,moveX:1,ticks:147},
  {...idle,moveZ:-1,ticks:148},{...idle,moveX:-1,ticks:18},{...idle,lookX:16,lookY:1,ticks:34}];
const cases = {
  camellia:[...porch,{...idle,ticks:168}],
  porch:[...porch,{...idle,ticks:202},{...idle,moveX:1,ticks:25},{...idle,lookX:-8,ticks:52},{...idle,ticks:1}],
  fleece:[{...idle,moonHouse:true,moveZ:-1,ticks:1},{...idle,moveZ:-1,ticks:26},{...idle,moveX:-1,ticks:102},
    {...idle,moveZ:-1,ticks:26},{...idle,ticks:4},{...idle,lookX:-13,ticks:60},{...idle,lookY:1,ticks:8},
    {...idle,ticks:907},{...idle,moveZ:-1,ticks:28},{...idle,moveX:1,ticks:14},{...idle,lookX:2,ticks:17},
    {...idle,ticks:73},{...idle,lookX:5,lookY:3,ticks:12}],
  alone:[{...idle,ticks:2122}],
  finish:[{...idle,ticks:2518}],
  star:firstStar,
  evolved:[...firstStar,{...idle,moveZ:-1,lookY:-3,ticks:30},{...idle,moveZ:-1,ticks:75},
    {...idle,moveX:1,lookX:20,lookY:-4,ticks:3},{...idle,lookX:20,lookY:-4,ticks:15}],
  courtyard: [{ ...idle, ticks: 60 }],
  violet: [{ ...idle, ticks: 670 }, { ...idle, moveZ: -1, ticks: 186 }, { ...idle, lookY: 19, ticks: 1 }],
  portrait: [{ ...idle, ticks: 670 }, { ...idle, moveZ: -1, ticks: 199 }, { ...idle, lookY: 24, ticks: 1 }],
  supply: [{ ...idle,ticks:1650 }, { ...idle,lookX:-21,lookY:-35,ticks:1 }],
  street: [{ ...idle, bellStreet: true, camera: true, ticks: 55 }],
  rooftops: routeTake(2).inputs.map(({live,...input},i)=>({...input,...(i===0?{bellStreet:true}:{}),ticks:1})),
  village: [{ ...idle, silentVillage:true, moveX:1, ticks:64 }, { ...idle,lookX:-291,lookY:-95,ticks:1 }],
  villageRoof: routeTake(3).inputs.map(({live,...input},i)=>({...input,...(!i?{silentVillage:true}:{}),ticks:1})),
  // No map input: this is also the first thing a new session shows.
  harbor: [{ ...idle, camera: true, ticks: 1 }, { ...idle, moveZ: -1, ticks: 90 }, { ...idle, slot2: true, nextModel: true, ticks: 60 }],
  harborFight: [{ ...idle, harbor: true, ticks: 1230 }, { ...idle, moveX: 1, fire: true, ticks: 90 }],
  manor: [{ ...idle, moonHouse: true, camera: true, ticks: 120 }],
  ghoul: [{ ...idle, moonHouse: true, ticks: 1530 }],
  mother: [{ ...idle, ticks: 1260 }],
  motion: [{ ...idle, ticks: 1260 }, { ...idle, fire: true, ticks: 10 }],
  transition: [{ ...idle, ticks: 15 }, { ...idle, moonHouse: true, ticks: 30 },
    { ...idle, sunCourt: true, camera: true, ticks: 1250 }],
};
// The 22243- and 42345-tick predecessors remain covered in echo/test-classic.ts.
// The live native bundle runs the guard patrol and earlier first drop.
const matchTicks = 26381;
if (process.argv.includes('--long')) cases.match = [{ ...idle, ticks: matchTicks }];
// The host now opens on the harbour. Every older take names its own map, so
// its recorded hash stays the one it always had.
const maps = ['sunCourt','moonHouse','bellStreet','silentVillage','harbor'];
for (const [id, values] of Object.entries(cases))
  if (id !== 'harbor' && !maps.some(k => values[0][k])) values[0] = { ...values[0], sunCourt: true };
const expected = { lab: { ticks: old.length, hash: '583c19e5' } };
for (const [id, values] of Object.entries(cases)) {
  const inputs = readScript(game, values);
  const caseSeed = id==='camellia'||id==='porch'?10:id==='alone'||id==='finish'?9:id==='star'||id==='evolved'?16:id==='rooftops'||id==='villageRoof'||id==='village'?11:id === 'mother' || id === 'motion' ? 4 : seed;
  const w = game.create(caseSeed);
  let restored;
  try {
    for (const [i, input] of inputs.entries()) {
      // Only the native host supplies the default live map. Verify it against explicit project rules.
      game.step(w, i === 0 ? { ...input, live: true, harbor: maps.some(k => input[k]) ? input.harbor : true } : input);
      if(id==='evolved'&&[1953,2046,2047].includes(w.tick)){
        const p=w.match.members[0];
        assert.equal(p.growth,w.tick===2047?2:1);
        if(w.tick>1953)assert.equal(p.hp,w.tick===2046?1450:2450);
      }
      if (restored) {
        game.step(restored, input);
        assert.equal(game.hash(w), game.hash(restored), id + ' snapshot mismatch at ' + w.tick);
      } else if (w.tick === (id === 'match' ? matchTicks - 43 : id==='evolved'?1960:17)) restored = game.load(game.saveText(game.save(w)));
    }
    assert.equal(w.tick, inputs.length);
    assert.equal(w.match?.stage, id === 'harbor' ? 4 : maps.findIndex(k => values[0][k]));
    if(id==='star'||id==='evolved'){
      const historical=game.create(caseSeed);
      try{
        for(const [i,c] of inputs.entries())stepMatch(historical,i?c:{...c,live:true},'staggered');
        assert.equal(game.hash(historical), id==='star'?'42fea126':'e6b55405');
        assert.deepEqual(historical.match.members,w.match.members);
      }finally{game.dispose(historical);}
      // Preserve the pre-fabric pursuit goldens. This route never fires
      // a player weapon, so only the transient contact list may differ.
      const corners=game.create(caseSeed);
      corners.legacyContact=true;
      try{
        for(const [i,c] of inputs.entries())game.step(corners,i?c:{...c,live:true});
        assert.equal(game.hash(corners),id==='star'?'a1c211a0':'71c73777');
        const {fx,...match}=w.match;
        assert.deepEqual(match,corners.match);
        assert.deepEqual(w.kit,corners.kit);
        if(fx)assert.ok(fx.every(event=>event.from!==0));
      }finally{game.dispose(corners);}
      const p=w.match.members[0];
      assert.ok(p.infected&&!p.mother&&p.hp);
      if(id==='star')assert.ok(p.growth===0&&[1,4].every(id=>w.match.stars.some(s=>s.owner===id)));
      else assert.ok(p.growth===2&&p.maxHp===3000&&p.bloom>0);
    }
    if (id==='ghoul' || caseSeed===4) {
      assert.ok(w.match.members[0].infected && w.match.members[0].hp>0);
      assert.equal(!!w.match.members[0].mother,caseSeed===4);
    }
    assert.equal(w.match.members.length, 12);
    if(id==='villageRoof'){
      const player=w.match.members[0];
      assert.ok(player.grounded&&player.y===4.25&&player.fx<-.8&&player.fz>.45);
      assert.equal(game.describe(w).lens.first,false);
    }
    if (id === 'rooftops') {
      const p=w.match.members[0];
      assert.ok(p.grounded&&p.y===4&&Math.hypot(p.x-12,p.z+5.22)<.1,'Missed the east rooftop');
    }
    if(id==='alone')assert.deepEqual(w.match.members.filter(a=>!a.infected).map(a=>a.id),[0]);
    if(id==='finish')assert.equal(w.match.phase,'result');
    if(id==='porch'||id==='fleece'||id==='camellia'){
      const actor=w.match.members[id==='fleece'?7:8];
      assert.equal(actor.mother,id!=='camellia');
      const {eye,dir}=game.describe(w).lens;
      const range=Math.hypot(eye.x-actor.x,eye.z-actor.z);
      assert.ok(range>1.9&&range<3.2&&((actor.x-eye.x)*dir.x+(actor.z-eye.z)*dir.z)>.93*range,
        'Subject out of frame: '+id);
    }
    if (id === 'transition') assert.equal(w.match.phase, 'fight');
    if (id === 'supply')assert.equal(w.match.phase,'fight');
    if (id === 'match') {
      assert.equal(w.match.phase, 'end');
      assert.equal(w.match.round, 9);
      assert.equal(w.match.blue + w.match.red, 9);
      // The 29,933-tick evolution match is still replayed in echo/test-classic.ts.
      // Its 27,332-tick successor is also retained in echo/test-classic.ts.
      assert.equal(game.hash(w), 'b6ca45b3', 'Seeded pursuit match changed');
    }
    writeFileSync(join(out, id + '.json'), JSON.stringify(values) + '\n');
    expected[id] = { seed: caseSeed, ticks: w.tick, hash: game.hash(w), stage: w.match.stage, phase: w.match.phase };
    console.log(id, 'seed', caseSeed, 'tick', w.tick, 'hash', expected[id].hash);
  } finally {
    if (restored) game.dispose(restored);
    game.dispose(w);
  }
}
writeFileSync(join(out, 'expected.json'), JSON.stringify(expected, null, 2) + '\n');
