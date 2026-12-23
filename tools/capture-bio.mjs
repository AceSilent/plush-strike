import assert from 'node:assert/strict';
import {join} from 'node:path';
import {cpSync,mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

const input=(actions={})=>({live:true,moveX:0,moveZ:0,...actions});
function overview(){
  const inputs=[],stops=new Map();
  for(const [key,label] of [['sunCourt','sun'],['moonHouse','moon']]){
    for(let i=1;i<=204;i++){
      const d={};
      if(i===1)d[key]=true;
      if(i>=27 && i<=123)d.moveZ=-1;
      if(i===45)d.jump=true;
      if(i>=36 && i<=44)d.fire=true;
      if(i===55)d.reload=true;
      if(i===124)d.camera=true;
      if(i===165)d.slot2=true;
      if(i>171)d.lookX=2;
      if(i===201)d.camera=true;
      inputs.push(input(d));
      for(const [n,name] of [[18,'spawn'],[41,'team'],[84,'leap'],[155,'third'],[204,'court']]){
        if(n===i)stops.set(inputs.length,label+'-'+name);
      }
    }
  }
  return {inputs,stops};
}
export async function capture(stage,data,work,film,args){
  const {inputs,stops}=(film||args.includes('--round'))?
    await (await import('./round-take.mjs')).round(film,args):overview();
  const shots=Array.from(stops.keys());
  const output=join(stage,'EchoRuntime/Saved/Echo/plush-biohazard');
  const folder=join(work,'classic-shots');
  mkdirSync(folder,{recursive:true});
  writeFileSync(join(data,'take.json'),JSON.stringify({inputs,shots}));
  const start=Date.now();
  function run(exe,params,cwd=stage){
    const r=spawnSync(exe,params,{cwd,timeout:625000,stdio:['ignore','inherit','inherit']});
    if(r.error)throw r.error;
    assert.equal(r.status,0,exe+' failed');
  }
  run(join(stage,'EchoRuntime/Binaries/Win64/EchoRuntime.exe'),[
    '-EchoTest','-EchoTake','-EchoProject=plush-biohazard','-EchoNatural','-d3d12','-sm6',
    '-RenderOffscreen','-windowed','-ResX=1600','-ResY=900','-unattended','-nop4','-nosound','-NoAnalytics']);
  const log=readFileSync(join(stage,'EchoRuntime/Saved/Logs/EchoRuntime.log'),'utf8');
  assert.ok(log.includes('Echo take complete: '+shots.length+' frames, '+shots.at(-1)+' ticks'));
  assert.match(log,/Echo natural: GI=Lumen Reflections=Lumen Panels=0 VSM=1 DistanceFields=1 Diffuse=1 Reflections=1/);
  assert.doesNotMatch(log,/Lumen is enabled but cannot render|Lumen is disabled|Virtual Shadow Map Page Pool overflow/i);
  for(const [i,key] of shots.entries()){
    const file=join(output,'take-'+String(i).padStart(4,'0')+'.png');
    const s=statSync(file);
    assert.ok(s.mtimeMs>=start && s.size>1024);
    const name=stops.get(key);
    if(name)cpSync(file,join(folder,name+'.png'));
  }
  if(film){
    run('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate','30','-i','take-%04d.png',
      '-frames:v',String(shots.length),'-vcodec','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',
      join(folder,'classic.mp4')],output);
  }
  console.log('Classic captures verified',folder);
}
