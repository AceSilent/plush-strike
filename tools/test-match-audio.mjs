import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {rate,renderTake} from '../echo/sound-bank.ts';
import {renderStereo,soundQueue} from '../echo/sound-mix.ts';
import {renderMatchWav} from './match-audio.mjs';

const actor={watch:0,slot:0,cues:[],eye:{x:0,y:1.4,z:0},dir:{x:0,y:0,z:-1}};
const shot={kind:'shot',tick:120,from:0,to:-1,slot:0,x:0,y:1.35,z:0,strong:false};
const hit={...shot,kind:'impact',to:1,x:-1,y:1.2,z:-5};
const at=(tick,sounds=[])=>({stage:3,round:1,tick,sounds});
const queue=soundQueue();
const first=at(120,[shot,hit]),personal={...actor,cues:['shot','hit']};
assert.deepEqual(queue(first,personal,0).map(p=>p.voice),['shot','impact','confirm']);
assert.deepEqual(queue(first,personal,0),[]);
assert.deepEqual(queue(at(122,[shot,hit]),actor,0),[]);
assert.equal(queue(first,personal,0).length,3,'seek back');
assert.equal(queue(first,personal,0,[],2).length,3,'new session');
assert.deepEqual(queue(at(130,[shot,hit]),actor,0,[],2),[],'expired history');
const spectator=soundQueue()(first,actor,4);
assert.equal(spectator[0].position,undefined);
assert.deepEqual(spectator.map(p=>p.voice),['shot','impact']);
const variants=Array.from({length:4},(_,variant)=>renderTake({voice:'shot',slot:0,variant}));
for(const [i,a] of variants.entries()){
  assert.deepEqual(a,renderTake({voice:'shot',slot:0,variant:i}));
  for(const b of variants.slice(i+1))assert.notDeepEqual(a,b);
}
const intro=soundQueue();
const round=(tick,phase,left,cues=[],round=1)=>intro({...at(tick),phase,left,round},{...actor,cues},0).map(p=>p.voice);
assert.deepEqual(round(0,'prepare',1200),['wave']);
assert.deepEqual(round(1,'prepare',1199,['wave']),[],'no double-opening on seat assignment');
assert.deepEqual(round(900,'prepare',300),['countdown']);
assert.deepEqual(round(902,'prepare',298),[]);
assert.deepEqual(round(1200,'fight',9600,['alert']),['outbreak']);
assert.deepEqual(round(1500,'fight',9300,['wave']),['supply']);
assert.deepEqual(round(1504,'fight',9296,['alert']),['alert']);
assert.deepEqual(round(5200,'prepare',1199,['wave'],2),['wave']);
const kinds=['shot','impact','confirm','equip','reload-start','reload-click','reload-end','empty',
  'footstep','mutant-step','dash','wave','countdown','outbreak','bite','alert','supply','defeat','won','lost'];
for(const voice of kinds){
  const [l,r]=renderStereo({voice,slot:0,variant:0,tone:0});
  for(const data of [l,r]){
    assert.ok(data[0]===0&&data.at(-1)===0,'silent endpoints');
    assert.ok(data.every(Number.isFinite)&&data.some(x=>Math.abs(x)>.08),voice);
  }
}
const remote={...shot,from:1,z:-5,x:5};
const clear=soundQueue()(at(120,[remote]),actor,0)[0];
const behind=soundQueue()(at(120,[remote]),actor,0,[{x:2.5,z:-2.5,w:1,d:1,h:4}])[0];
assert.equal(behind.tone,2);
assert.ok(clear.gain>behind.gain&&clear.pan>.5);
assert.ok(soundQueue()(at(120,[{...remote,x:-5}]),actor,0)[0].pan<-.5);
const busy=Array.from({length:12},(_,i)=>({...shot,from:i,z:-2,x:1,slot:i%6}));
const wav=renderMatchWav([{time:0,frame:at(120,busy),personal:actor}],{duration:1});
assert.equal(wav.length,44+4*rate);
assert.equal(wav.readUInt32LE(24),rate);
assert.equal(wav.readUInt16LE(22),2);
let peak=0,left=0,right=0;
for(let i=44;i<wav.length;i+=4){
  const l=wav.readInt16LE(i),r=wav.readInt16LE(i+2);
  peak=Math.max(peak,Math.abs(l),Math.abs(r));left+=l*l;right+=r*r;
}
assert.ok(peak>1000&&peak<30400&&right>left);
console.log('Audio passed: deterministic variants, cues, replay, occlusion and stereo, 12-player peak', (20*Math.log10(peak/32768)).toFixed(1),'dBFS');

if(process.argv.includes('--demo')){
  // A listening sheet, not a gameplay capture. First twelve seconds:
  // one slot per two seconds, then soft and heavy fabric contacts and a
  // left-to-right pass, last sound behind a wall.
  const packets=[];
  function add(time,slot,events,cues=[]){
    const tick=120+Math.round(time*60);
    packets.push({time,frame:at(tick,events.map(a=>({...a,tick,slot}))),
      personal:{...actor,slot,cues}});
  }
  for(let i=0;i<6;i++){
    const t=2*i;
    add(t,i,[],['equip']);
    add(t+.34,i,[shot]);add(t+.78,i,[shot]);
    add(t+1.14,i,[],['reload-start']);
    add(t+1.55,i,[],['reload-click']);
    add(t+1.76,i,[],['reload-end']);
  }
  add(12.18,0,[hit]);add(12.67,2,[{...hit,strong:true}]);
  add(13.22,0,[shot,hit]);
  add(13.84,0,[{...remote,x:-5}]);add(14.4,0,[remote]);add(14.96,0,[{...remote,x:0}]);
  const out=new URL('../docs/quality/',import.meta.url);
  mkdirSync(out,{recursive:true});
  const file=fileURLToPath(new URL('six-voices.wav',out));
  writeFileSync(file,renderMatchWav(packets,{duration:15.7,blocks:[{x:0,z:-2.5,w:.5,d:.5,h:4}]}));
  console.log(file);
}
