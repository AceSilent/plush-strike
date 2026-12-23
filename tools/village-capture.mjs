import {spawnSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {routeTake} from './route-take.mjs';
const project=process.cwd(),engine=resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine');
const root=join(project,'.echo/native'),work=join(root,'village-review'),out=join(project,'docs/silent-village');
const exe=resolve(process.env.ECHO_ENGINE_BIN||join(engine,'core/target/release/engine-core.exe'));
mkdirSync(work,{recursive:true});mkdirSync(out,{recursive:true});
const run=(exe,args,cwd)=>{
 const res=spawnSync(exe,args,{cwd,encoding:'utf8',windowsHide:true});
 if(res.error)throw res.error;
 if(res.status)throw Error(res.stderr+' '+res.stdout.slice(-700));
 return JSON.parse(res.stdout);
};
const idle={moveX:0,moveZ:0};
const take=routeTake(3);
const request=process.argv.slice(2);
const named={survey:[{...idle,ticks:1}],top:[{...idle,ticks:2}]};
for(const [tick,key] of [[60,'leap'],[110,'landing'],[234,'stair'],[326,'tower'],[464,'edge'],[504,'return']]){
 named[key]=take.inputs.slice(0,tick).map(({live,...input},i)=>({...input,...(!i?{silentVillage:true}:{}),ticks:1}));
}
named.street=[{...idle,silentVillage:true,ticks:10},{...idle,lookX:-155,lookY:-103,ticks:1}];
named.court=[{...idle,silentVillage:true,moveX:1,ticks:64},{...idle,ticks:124},{...idle,lookX:-285,lookY:-67,ticks:1}];
named.alley=[{...idle,silentVillage:true,moveX:1,ticks:64},{...idle,moveZ:-1,ticks:217},{...idle,lookX:-524,lookY:-17,ticks:1}];
named.arcade=[{...idle,silentVillage:true,moveX:1,ticks:77},{...idle,moveZ:-1,ticks:90},{...idle,lookX:207,lookY:-102,ticks:1}];
named.watch=[{...idle,silentVillage:true,moveX:1,ticks:46},{...idle,ticks:185},{...idle,lookX:58,lookY:-109,ticks:1}];
named.panorama=[...named.return,{...idle,camera:true,lookX:22,lookY:-57,ticks:1}];
named.gallery=[{...idle,silentVillage:true,moveX:1,ticks:82},{...idle,moveZ:-1,ticks:53},{...idle,lookX:857,lookY:-106,ticks:1}];
named.lantern=[{...idle,silentVillage:true,moveX:-1,ticks:43},{...idle,lookX:-261,lookY:-87,ticks:1}];
named.roof=[...named.tower,{...idle,camera:true,ticks:1}];
const bundled=new Set();
for(const k of request.length?request:Object.keys(named)){
 const board=k==='survey'||k==='top',entries=named[k];
 if(!entries)throw Error('No such frame '+k);
 const entry=board?'village-review':'native',bundle=join(work,entry+'.js');
 if(!bundled.has(entry)){
   run(process.execPath,['--import','tsx','tools/bundle-game.ts','--entry',join(project,'echo',entry+'.ts'),'--game','plush-biohazard','--out',bundle],engine);
   bundled.add(entry);
 }
 const input=join(work,k+'.json');
 writeFileSync(input,JSON.stringify(entries));
 const frame=run(exe,['run','--game',bundle,'--assets',join(root,'assets'),'--seed',String(take.seed),
   '--inputs',input,'--out',join(out,k+'.png'),'--size',board?k==='survey'?'1758x1167':'1536x1536':'1920x1080','--dpi','1','--replay','1'],project);
 if(!frame.ok||frame.hash!==frame.replayHash||(!board&&frame.stage!==3))throw Error('Frame validation failed: '+k);
 console.log(k,frame.tick,frame.hash,frame.camera.position,frame.camera.target);
}
