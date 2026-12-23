import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const project = 'plush-biohazard';
const hello = { hello: 1, project };
const at = 3601;


// Use the staged project's runtime and bundle. Consume frames as they arrive so
// 60 seconds of scene and pose updates need not fit in a spawnSync buffer.
async function run(data, requests, receive) {
  const child = spawn(join(data, 'node.exe'), [join(data, 'desktop.cjs')], {
    cwd: data, stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true, timeout: 180000,
  });
  let failure;
  child.on('error', error => { failure = error; });
  child.stdin.on('error', error => { failure ??= error; });
  const closed = new Promise(resolve => child.once('close', resolve));
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  let index = 0;
  try {
    child.stdin.end(requests.map(request => JSON.stringify(request)).join('\n') + '\n');
    for await (const line of lines) receive(JSON.parse(line), index++);
    const code = await closed;
    if (failure) throw failure;
    assert.equal(code, 0, 'Desktop simulation exited early');
    assert.equal(index, requests.length, 'Missing or extra desktop responses');
  } finally {
    lines.close();
    if (child.exitCode === null && !child.signalCode) child.kill();
    await closed;
  }
}

function checksum({ version, project, terrainHash, tick, hash, snapshot }) {
  return createHash('sha256').update(JSON.stringify([version, project, terrainHash, tick, hash, snapshot])).digest('hex');
}

// Restores send full geometry, while a live tick carries only sparse changes.
function applyFrame(scene, { remove, spawn, poses, tints }) {
  for (const id of remove) scene.delete(id);
  for (const part of spawn) scene.set(part.id, { ...part });
  for (let i = 0; i < poses.length; i += 11) scene.get(poses[i]).pose = poses.slice(i + 1, i + 11);
  for (let i = 0; i < tints.length; i += 3) {
    const part = scene.get(tints[i]);
    part.color = tints[i + 1];
    part.glow = tints[i + 2];
  }
  return scene;
}

export async function testBioSave(data) {
  for(const [entry,name] of [['sunCourt','日轮古庭'],['moonHouse','月岭庄园'],['bellStreet','雾铃街']]){
    await checkMap(data,entry,name);
  }
}

async function checkMap(data,entry,name){
  const step=tick=>({ tick, input: { live: true, ...(tick === 1 ? { [entry]: true } : {}), moveX: 0, moveZ: 0 } });
  let sawStar=false;
  const before = Array.from({ length: at }, (_, i) => step(i + 1));
  const after = Array.from({ length: 20 }, (_, i) => step(at + 1 + i));
  const scene = new Map(), reference = [];
  let last, save;
  await run(data, [hello, ...before, { save: true }, ...after], (frame, i) => {
    assert.ok(!frame.error, 'Desktop response ' + i + ' failed: ' + frame.error);
    if (i <= at) {
      assert.equal(frame.tick, i);
      if(i===1)assert.equal(frame.hud?.classic?.map,name);
      if(frame.spawn.some(p=>p.id>=38000&&p.id<38500))sawStar=true;
      applyFrame(scene, frame);
      if (i === at) last = frame;
    } else if (i === at + 1) {
      assert.deepEqual(Object.keys(frame), ['save']);
      assert.ok(Buffer.byteLength(JSON.stringify(frame)) <= 1024 * 1024);
      save = frame.save;
      assert.equal(save.version, 2);
      assert.equal(save.project, project);
      assert.equal(save.tick, at);
      assert.equal(save.hash, last.hash);
      assert.equal(typeof save.snapshot, 'string');
      assert.ok(save.snapshot.length && !('inputs' in save));
      assert.equal(save.checksum, checksum(save));
    } else {
      assert.equal(frame.tick, i - 1);
      reference.push(frame);
    }
  });

  assert.ok(sawStar,name+' did not exercise the pickup geometry');
  // Keep the envelope valid but claim another world hash. This must fail
  // after deserialization, without replacing the running world or delta cache.
  const wrong = { ...save, hash: save.hash === 'deadbeef' ? '00000000' : 'deadbeef' };
  wrong.checksum = checksum(wrong);
  const corrupt = { ...save, snapshot: save.snapshot + ' ' };
  const replies = [];
  await run(data, [hello, { load: save }, after[0], { load: corrupt }, { load: wrong },
    { save: true }, ...after.slice(1)], frame => replies.push(frame));
  const [, restored, first, rejected, mismatched, again, ...tail] = replies;
  assert.equal(restored.restored, true, restored.error);
  assert.deepEqual(restored.cues, []);
  assert.deepEqual(restored.remove, []);
  assert.deepEqual(restored.tints, []);
  for (const key of ['tick', 'hash', 'hud', 'dolls', 'camera', 'gear', 'daylight', 'portraitFocus']) {
    assert.deepEqual(restored[key], last[key], 'Restore changed ' + key);
  }
  assert.deepEqual(applyFrame(new Map(), restored), scene, 'Restored visible scene differs from live geometry');
  assert.match(rejected.error, /checksum/i);
  assert.match(mismatched.error, /does not match/i);
  assert.equal(again.save.version, 2);
  assert.equal(again.save.tick, at + 1);
  assert.equal(again.save.hash, reference[0].hash);
  assert.equal(again.save.checksum, checksum(again.save));
  for (const [i, frame] of [first, ...tail].entries()) {
    const expected = reference[i];
    assert.equal(frame.hash, expected.hash, 'World diverged at tick ' + expected.tick);
    assert.deepEqual(frame.hud, expected.hud, 'HUD diverged at tick ' + expected.tick);
    assert.deepEqual(frame.cues, expected.cues, 'Audio events diverged at tick ' + expected.tick);
    assert.deepEqual(frame, expected, 'Desktop frame diverged at tick ' + expected.tick);
  }
  console.log(name,'live infection save at tick ' + at + ' restored across processes, rejected two corrupt saves and matched 20 subsequent frames.');
}
