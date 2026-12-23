import assert from 'node:assert/strict';
import './test-routes.ts';
import { initSim, lab } from '../.echo/sdk.ts';
import { game } from './game.ts';
import { game as review, sitting } from './review.ts';
import { game as study, modelStudy } from './model-study.ts';
import { game as daylightReview, shots, sunStudy } from './sun-study.ts';
import { game as dayReview, dayStudy } from './day-study.ts';
import { game as loftReview } from './loft-study.ts';
import { game as acting, animate, blink, glance, portrait, rest, smile } from './expression-study.ts';
import { game as reel } from './reel.ts';
import { game as motionReview, motionShot } from './motion-study.ts';
import { game as motion } from './motion.ts';
import { rigAt, projectBone } from './rig.ts';
import { loadout, swapTicks, readKit, type Input, type World } from './kit.ts';

await initSim();
const idle: Input = { live: true, moveX: 0, moveZ: 0, lookX: 0, lookY: 0, zoom: 0 };
const step = (w: World, patch: Partial<Input> = {}, n = 1) => {
  for (let j = 0; j < n; j++) game.step(w, { ...idle, ...patch });
  return w.kit!;
};
function scenario(test: (w: World) => void) {
  const w = game.create(7);
  try {
    test(w);
  } finally {
    game.dispose(w);
  }
}

// The studio uses the live rig, but its close focus never follows a player into the arena.
scenario(w => {
  const intro=reel.desktop(game.describe(w),()=>{});
  assert.ok(intro && 'daylight' in intro && intro.figures[3]?.length===17);
  const opening=motion.desktop(game.describe(w),()=>{});
  assert.ok(opening && 'daylight' in opening && opening.figures[3]?.length===129);
  step(w, {desert: true});
  const current = game.describe(w);
  const digest = game.hash(w);
  for (const tick of [54,80,165,214,247,280,313,360]) {
    const shot = sitting(tick, () => {});
    const [x,y,z,u,v,wz] = shot.camera as [number,number,number,number,number,number,number];
    const centre = Math.hypot(x-u,y-v,z-wz);
    assert.ok(shot.portraitFocus < centre && shot.portraitFocus > centre-.55);
    assert.ok(shot.figures.every(row => row.length===11 && row.every(Number.isFinite)));
  }
  const close = review.desktop({...current, tick:80}, () => {});
  assert.ok(close && 'portraitFocus' in close);
  const frames=[54,80,165,214,247,280,313,360].map(t=>modelStudy(t,()=>{}));
  for (const [a,b] of [[0,1],[2,3],[3,5]] as const) {
    assert.deepEqual(frames[a]!.camera,frames[b]!.camera);
    const left=frames[a]!, right=frames[b]!;
    assert.ok('portraitFocus' in left && 'portraitFocus' in right);
    assert.equal(left.portraitFocus,right.portraitFocus);
    assert.deepEqual(frames[a]!.figures[0]!.slice(2),frames[b]!.figures[0]!.slice(2));
  }
  assert.deepEqual(frames[3]!.camera,sitting(214,()=>{}).camera);
  for(const frame of frames) for(const row of frame.figures) {
    assert.deepEqual(row.slice(7),[0,0,0,0]);
    assert.ok([8,11,12].includes(row[1]!));
  }
  const wide=modelStudy(430,()=>{});
  for (let lens=0;lens<3;lens++) {
    const variants=shots.map(row=>{
      const set:number[]=[];
      const shot=sunStudy(row[lens]!,spec=>set.push(spec.id));
      return {shot,set};
    });
    const [prior,lit,garden]=variants;
    assert.ok(prior && lit && garden);
    assert.ok(prior.set.length>0 && garden.set.length===0);
    assert.deepEqual(prior.set,lit.set);
    assert.ok(!('daylight' in prior.shot));
    assert.deepEqual(lit.shot.daylight,garden.shot.daylight);
    assert.equal(lit.shot.daylight?.length,10);
    for(const {shot} of variants) {
      assert.deepEqual(shot.camera,prior.shot.camera);
      assert.equal('portraitFocus' in shot,lens!==2);
      assert.deepEqual(shot.figures[0],prior.shot.figures[0]);
      assert.equal(shot.figures[0]?.[1],12);
    }
    assert.equal(garden.shot.figures[1]?.[1],8);
    const rim=sunStudy(shots[2][lens]!,()=>{},'rim');
    assert.deepEqual(rim.figures,garden.shot.figures);
    assert.deepEqual(rim.camera,garden.shot.camera);
    assert.notDeepEqual(rim.daylight,garden.shot.daylight);
    const neutral=dayStudy(shots[0][lens]!,()=>{});
    const sunlight=dayStudy(shots[2][lens]!,()=>{});
    assert.deepEqual(neutral.daylight,sunlight.daylight);
    assert.equal(neutral.figures.length,1);
    assert.deepEqual(sunlight.figures,garden.shot.figures);
    for(const row of shots) {
      const ids=new Set<number>();
      const frame=dayStudy(row[lens]!,({id,glow},pose)=>{
        assert.ok(id>=30005 && id<40000 && !ids.has(id));
        ids.add(id);
        assert.equal(glow,0);
        assert.ok(pose.length===10 && pose.every(Number.isFinite));
      });
      assert.ok(ids.size>=8);
      assert.deepEqual(frame.daylight.slice(3,6),[0,0,0]);
      assert.deepEqual(frame.camera,garden.shot.camera);
      assert.equal('portraitFocus' in frame,lens!==2);
      assert.deepEqual(frame.figures[0],garden.shot.figures[0]);
      const loft=loftReview.desktop({...current,tick:row[lens]!},()=>{});
      assert.ok(loft && 'daylight' in loft);
      assert.deepEqual(loft.camera,frame.camera);
      assert.deepEqual(loft.daylight,frame.daylight);
      assert.deepEqual(loft.figures,[...frame.figures,[102,11,...frame.figures[0]!.slice(2)]]);
    }
  }
  assert.equal(wide.camera[6],59);
  const silent=()=>{};
  for(const [tick,target] of [[54,glance],[80,blink],[165,smile],[313,rest],[360,rest],[430,rest]] as const){
    const pose=portrait(tick,silent,false);
    const still=dayStudy(Math.max(tick,313),silent);
    assert.deepEqual(pose.camera,still.camera);
    assert.deepEqual(pose.figures.slice(0,2),still.figures);
    assert.deepEqual(pose.figures[3],[103,9,...pose.figures[0]!.slice(2),...target]);
  }
  assert.deepEqual(animate(0),animate(180));
  assert.equal(animate(80).face[2],1);
  assert.equal(animate(76).face[1],1);
  assert.equal(animate(86).face[1],1);
  assert.equal(animate(80).face[1],0);
  assert.ok(animate(52).face[0]!<-.9);
  assert.equal(animate(118).face[3],1);
  // The glance leads the head, then the shoulders catch up. Test hair
  // movement relative to the skull, not relative to the moving camera.
  assert.ok(rigAt(29).face[0]!<-.5);
  assert.equal(Math.abs(rigAt(29).bones[4]!.q[1]),0);
  assert.ok(rigAt(44).bones[4]!.q[1]<-.04 && Math.abs(rigAt(44).bones[2]!.q[1])<.001);
  assert.ok(rigAt(85).bones[2]!.q[1]<-.06);
  assert.equal(rigAt(113).face[2],1);
  assert.ok(projectBone(rigAt(175).bones[7]!,[-.37,.53,.08])[1]>.9);
  const lag=(t:number)=>{
    const at=(i:number)=>projectBone(rigAt(t).bones[i]!,[.34,.91,.16]);
    return at(12)[2]-at(4)[2];
  };
  assert.ok(lag(53)<-.01 && lag(85)>.01 && Math.abs(lag(298))<.001);
  for(let t=0;t<=300;t++){
    const {face,bones,transforms}=rigAt(t);
    assert.equal(bones.length,16);
    assert.equal(transforms.length,112);
    assert.ok(transforms.every(Number.isFinite) && face.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
    for(const b of bones)assert.ok(Math.abs(Math.hypot(...b.q)-1)<1e-6);
    assert.deepEqual(projectBone(bones[0]!,[.17,.01,0]),[.17,.01,0]);
    const shot=motionShot(t,silent,true);
    for(const i of [0,2,3]){
      const part=shot.figures[i]!;
      assert.equal(part.length,129);
      assert.deepEqual(part.slice(17),transforms);
      assert.deepEqual(part.slice(2,11),shot.figures[0]!.slice(2,11));
    }
    assert.deepEqual(shot.figures[3]!.slice(11,17),face);
  }
  assert.deepEqual(motionShot(0,silent,true),motionShot(300,silent,true));
  for(const [a,b,c] of [[54,210,313],[80,243,360],[165,275,430]] as const){
    const old=portrait(c,silent,false),garden=motionShot(a,silent,false);
    const alt=motionShot(b,silent,false),balcony=motionShot(c,silent,false);
    for(const shot of [garden,alt,balcony]){
      assert.deepEqual(shot.camera,old.camera);
      assert.deepEqual(shot.figures[3]!.slice(0,17),old.figures[3]);
    }
    assert.deepEqual(balcony.daylight,garden.daylight);
    assert.notDeepEqual(alt.daylight,garden.daylight);
  }
  for(let tick=0;tick<=180;tick++){
    const pose=portrait(tick,silent,true);
    const body=pose.figures[0]!,face=pose.figures[3]!;
    assert.equal(face.length,17);
    assert.ok(face.slice(11).every(n=>Number.isFinite(n)&&Math.abs(n)<=1));
    assert.deepEqual(face.slice(2,11),body.slice(2));
    assert.deepEqual(pose.figures[2]!.slice(2),body.slice(2));
  }
  assert.deepEqual(wide.figures.map(row=>row[1]),[11,12]);
  assert.ok(!('portraitFocus' in wide));
  for (const tick of [392,430,450,520]) {
    const view = {...current,tick};
    const play = game.desktop(view, () => {});
    assert.ok(play && !('portraitFocus' in play));
    assert.deepEqual(review.desktop(view, () => {}), play);
    if(tick>=450) {
      assert.deepEqual(study.desktop(view, () => {}), play);
      assert.deepEqual(daylightReview.desktop(view, () => {}), play);
      assert.deepEqual(dayReview.desktop(view, () => {}), play);
      assert.deepEqual(loftReview.desktop(view, () => {}), play);
      assert.deepEqual(acting.desktop(view, () => {}), play);
      assert.deepEqual(motionReview.desktop(view, () => {}), play);
      assert.deepEqual(motion.desktop(view, () => {}), play);
    }
    else assert.deepEqual(study.desktop(view, () => {})?.camera,wide.camera);
  }
  assert.equal(game.hash(w),digest);
});

scenario((w) => {
  const base = lab.create(7);
  assert.equal(game.hash(w), lab.hash(base));
  lab.step(base, idle);
  const k = step(w);
  assert.notEqual(game.hash(w), lab.hash(base));
  lab.dispose(base);
  assert.equal(k.first, true);
  step(w, { fire: true }, 13);
  assert.equal(w.facts.shots, 3);
  assert.equal(k.ammo[0], 21);
  step(w, { reload: true });
  step(w, {}, 20);
  assert.equal(k.ammo[0], 21);
  const saved = game.saveText(game.save(w));
  const copy = game.load(saved);
  const revived = game.revive!(game.keep!(w));
  try {
    for (let i = 0; i < 100; i++) {
      const patch: Partial<Input> = i === 72 ? { slot5: true } : i === 96 ? { fire: true } : { lookX: 1.5 };
      for (const world of [w, copy, revived]) step(world, patch);
      assert.equal(game.hash(w), game.hash(copy));
      assert.equal(game.hash(w), game.hash(revived));
    }
    assert.equal(k.ammo[0], 24);
    assert.equal(k.reserve[0], 93);
  } finally {
    game.dispose(copy);
    game.dispose(revived);
  }
  assert.throws(() => readKit({ ...k, slot: -1 }));
  assert.throws(() => readKit({ ...k, ammo: [999] }));
});

scenario((w) => {
  const k = step(w, { fire: true });
  step(w, { reload: true });
  step(w, {}, 15);
  step(w, { zoom: -1 });
  assert.equal(k.slot, 1);
  assert.equal(k.reload, 0);
  assert.equal(k.ammo[0], 23);
  assert.equal(k.reserve[0], 96);
  step(w, { fire: true }, swapTicks - 1);
  assert.equal(w.facts.shots, 1);
  step(w, { fire: true });
  assert.equal(k.ammo[1], 35);
  step(w, { last: true });
  assert.equal(k.slot, 0);
  step(w, { last: true });
  assert.equal(k.slot, 1);
  assert.equal(k.last, 0);
  step(w, {}, swapTicks);
  step(w, { last: true });
  step(w, {}, swapTicks);
  step(w, { zoom: 1 });
  assert.equal(k.slot, 5);
  step(w, {}, swapTicks);
  step(w, { fire: true }, 25);
  assert.equal(k.ammo[5], 9);
  step(w, { camera: true });
  assert.equal(k.first, false);
  assert.equal(game.desktop(game.describe(w), () => {})?.hidePlayer, false);
});

scenario((w) => {
  const k = step(w, { slot3: true });
  step(w, {}, swapTicks);
  step(w, { fire: true });
  step(w, {}, 32);
  step(w, { fire: true });
  step(w, { reload: true });
  step(w, {}, loadout[2].reload);
  assert.equal(k.ammo[2], 5);
  assert.equal(k.reserve[2], 23);
  step(w, {}, 5);
  step(w, { fire: true });
  assert.equal(k.reload, 0);
  assert.equal(k.ammo[2], 4);
  step(w, { slot5: true });
  step(w, {}, swapTicks);
  step(w, { fire: true });
  step(w, {}, 12);
  assert.equal(k.ammo[4], 15);
});
scenario((w) => {
  const k = step(w, { fire: true }, 140);
  assert.equal(k.ammo[0], 0);
  assert.ok(k.reload > 0);
  step(w, {}, k.reload);
  assert.equal(k.ammo[0], 24);
  assert.equal(k.reserve[0], 72);
  const digest = game.hash(w);
  k.reserve[0] = 0;
  assert.notEqual(game.hash(w), digest);
  k.ammo[0] = 0;
  step(w, { fire: true }, 20);
  assert.equal(k.reload, 0);
  assert.equal(w.facts.shots, 24);
});

// The crosshair must pick the visible doll in front, never a nearer off-axis
// doll or a doll behind the lab's central obstacle.
scenario((w) => {
  step(w, {}, 300);
  const [a, b] = w.mutants;
  assert.ok(a && b);
  Object.assign(a, { x: 0, y: 0, z: -7 });
  Object.assign(b, { x: 2, y: 0, z: 2 });
  step(w, { fire: true });
  assert.equal(w.facts.hits, 0);
  step(w, {}, 6);
  Object.assign(a, { x: 0, y: 0, z: 0 });
  step(w, { fire: true });
  assert.equal(w.facts.hits, 1);
  assert.equal(a.hp, 2);
  assert.equal(b.hp, 3);
});

scenario((w) => {
  const copy = game.create(7);
  try {
    for (let i = 0; i < 470; i++) {
      const patch: { -readonly [K in keyof Input]?: Input[K] } = {
        lookX: (i % 7) - 3,
        lookY: (i % 3) - 1,
        moveX: i % 2 ? 1 : -1,
      };
      if (i % 60 === 0) patch.zoom = -1;
      if (i % 23 === 0) patch.fire = true;
      if (i % 37 === 0) patch.reload = true;
      if (i % 89 === 0) patch.camera = true;
      step(w, patch);
      step(copy, patch);
      const ids = new Set<number>();
      const visual = game.desktop(game.describe(w), (spec, pose) => {
        assert.ok(!ids.has(spec.id));
        ids.add(spec.id);
        assert.ok(pose.length === 10 && pose.every(Number.isFinite));
      });
      assert.ok(visual?.gear && visual.gear.length === 21 && visual.gear.every(Number.isFinite));
      if (visual.hidePlayer) assert.ok(ids.size >= 15);
      assert.equal(game.hash(w), game.hash(copy));
    }
  } finally {
    game.dispose(copy);
  }
});
scenario((w) => {
  step(w, { desert: true });
  assert.ok(w.kit?.desert);
  for (const x of [-5.85, 5.85, 0, -2.4, 2.4]) {
    const target = { x, y: !x ? 1.5 : Math.abs(x) > 4 ? 1.8 : 1.1, z: !x ? -5 : 0.1 };
    const path = w.nav.query.findPath({ x: -5.5, y: 0, z: -8.5 }, target);
    assert.equal(path.status, 'complete', 'Unreachable perch ' + x);
    assert.equal(w.nav.query.findPath({ x: 5.5, y: 0, z: -8.5 }, target).status, 'complete');
  }
  const copy = game.load(game.saveText(game.save(w)));
  try {
    for (let j = 0; j < 140; j++) {
      const cmd: Partial<Input> = { moveX: -1 };
      step(w, cmd);
      step(copy, cmd);
      assert.equal(game.hash(w), game.hash(copy));
    }
  } finally {
    game.dispose(copy);
  }
});
scenario((w) => {
  step(w, { desert: true });
  w.player.position = { x: -5.85, y: 2.667, z: 0 };
  step(w, {}, 5);
  for (const [ticks, x, y] of [
    [39, -2.4, 1.1],
    [48, 2.4, 1.1],
    [39, 5.85, 1.8],
  ] as const) {
    step(w, { moveX: 1, jump: true });
    step(w, { moveX: 1 }, ticks - 1);
    step(w, {}, 18);
    assert.ok(w.player.ground && Math.abs(w.player.position.x - x) < 0.85);
    assert.ok(Math.abs(game.describe(w).feetY - y) < 0.02);
  }
});
// Path existence alone cannot catch steering that cuts a corner too early.
for (const x of [-5.85, 5.85, 0, -2.4, 2.4])
  scenario((w) => {
    step(w, { desert: true }, 5);
    const height = !x ? 1.5 : Math.abs(x) > 4 ? 1.8 : 1.1;
    w.player.position = { x, y: height + 0.86, z: x ? 0 : -5 };
    for (let i = 0; i < 1800 && !w.facts.bitesTaken; i++) step(w);
    assert.ok(w.facts.bitesTaken > 0, 'Unreachable in pursuit ' + x);
  });

// Seed 7, desert live controls. Run the whole round with recorded integer
// mouse deltas only, including the empty-slot reload and wave transition.
scenario((w) => {
  step(w, { desert: true, slot4: true });
  step(w, { moveZ: -1 }, 65);
  const commands = [
    [306, -228, -9, 1],
    [354, 478, 3, 0],
    [355, 19, 0, 0],
    [356, 1, 0, 1],
    [504, -29, -3, 0],
    [505, 1, 0, 0],
    [506, 0, 0, 1],
    [554, -305, 1, 0],
    [555, -6, 0, 0],
    [556, -1, 0, 1],
    [604, -49, 2, 0],
    [605, -1, 0, 0],
    [606, -1, 0, 1],
    [654, -65, 3, 0],
    [655, -2, 0, 0],
    [656, -1, 0, 1],
    [704, -73, 8, 0],
    [706, 0, 1, 1],
    [754, 649, 27, 0],
    [755, 45, 0, 0],
    [756, 0, 0, 1],
  ] as const;
  for (const [at, lookX, lookY, fire] of commands) {
    step(w, {}, at - w.tick);
    step(w, { lookX, lookY, fire: fire ? true : undefined });
  }
  step(w, {}, 805 - w.tick);
  assert.equal(w.wave.phase, 'won');
  assert.ok(w.doorOpen && w.facts.defeats === 5 && w.facts.waveStarts.length === 2);
  assert.ok(w.kit!.reserve[3]! < 20);
  console.log('Desert victory', w.tick, game.hash(w));
});
console.log('Live inventory, camera, snapshots, jump chain, five pursuit routes and replay passed.');
