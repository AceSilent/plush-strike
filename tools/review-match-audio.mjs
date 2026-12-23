// node tools/review-match-audio.mjs [--demo]
// One 60 Hz match with recorded input, no save editing or synthetic cues.
// --demo renders its listener mix to stereo using the same samples as play.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {audioTake} from './audio-take.mjs';

const dir=mkdtempSync(join(tmpdir(),'plush-audio-'));
const file=join(dir,'match.cjs');
const duration=23;
try{
  const contents=[
    "export {RoomGame} from './echo/room.ts'",
    "export {initSim} from './.echo/sdk.ts'",
    "export {silentVillage} from './echo/silent-village.ts'",
    "export {renderMatchWav} from './tools/match-audio.mjs'",
    "export {soundQueue} from './echo/sound-mix.ts'",
  ].join(';');
  await build({stdin:{contents,resolveDir:process.cwd()},bundle:true,platform:'node',
    target:'node22',format:'cjs',outfile:file,loader:{'.terrain':'binary'}});
  const {RoomGame,initSim,renderMatchWav,silentVillage,soundQueue}=createRequire(import.meta.url)(file);
  await initSim();
  const game=new RoomGame(3,101);
  const packets=[],queue=soundQueue(),played=[];
  const {blocks}=silentVillage;
  try{
    for(let t=1;t<=duration*60;t++){
      game.step(new Map([[0,audioTake(t)]]));
      const {tick,stage,phase,round,left,sounds}=game.frame(),personal=game.personal(0);
      const frame={tick,stage,phase,round,left,sounds};
      packets.push({time:(tick-1)/60,frame,personal});
      for(const p of queue(frame,personal,0,blocks))played.push([tick,p.voice,p.slot]);
    }
  }finally{game.dispose();}
  const events=voice=>played.filter(p=>p[1]===voice);
  const ticks=voice=>events(voice).map(p=>p[0]);
  assert.deepEqual(ticks('wave'),[1]);
  assert.deepEqual(ticks('equip'),[182,415,521,667,772,970]);
  assert.deepEqual(ticks('reload-start'),[308,839]);
  assert.deepEqual(ticks('reload-click'),[344,885]);
  assert.deepEqual(ticks('reload-end'),[361,907]);
  assert.deepEqual(ticks('countdown'),[900,960,1020,1080,1140]);
  assert.deepEqual(ticks('outbreak'),[1200]);
  assert.deepEqual(ticks('confirm'),[1256]);
  assert.equal(new Set(events('shot').map(p=>p[2])).size,6);
  console.log('Village listening test passed, 6 slots, 2 reloads, outbreak and confirmed impact.');
  if(process.argv.includes('--demo')){
    const output=resolve('docs/quality');
    mkdirSync(output,{recursive:true});
    writeFileSync(join(output,'match-audio.wav'),renderMatchWav(packets,{duration,blocks}));
  }
}finally{
  rmSync(dir,{recursive:true,force:true});
}