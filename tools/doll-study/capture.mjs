import {spawnSync} from 'node:child_process';
import {backdrop} from './stage.mjs';
import {cpSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
const root=process.cwd(),engine=resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine');
const work=join(root,'.echo/native'),review=join(work,'portrait-review');
const exe=resolve(process.env.ECHO_ENGINE_BIN||join(engine,'core/target/release/engine-core.exe'));
const game=join(review,'review.js');
const assets=join(review,'assets');
mkdirSync(assets,{recursive:true});
mkdirSync(join(root,'docs/doll-study'),{recursive:true});
cpSync(join(root,'assets/portrait-cast'),join(assets,'cast'),{recursive:true});
const run=(command,args,cwd)=>{
 const res=spawnSync(command,args,{cwd,encoding:'utf8',windowsHide:true});
 if(res.error)throw res.error;
 if(res.status)throw Error(res.stderr+' '+res.stdout.slice(-900));
 return JSON.parse(res.stdout);
};
run(process.execPath,['--import','tsx','tools/bundle-game.ts','--entry',join(root,'echo/portrait-review.ts'),'--game','plush-biohazard','--out',game],engine);
for(const [n,key] of ['fox-yun','infection','squad','pair','profile','fox-close','yun-close','rose-close','swat-pair','yun','rose-pair','fox-pair'].entries()){
 if(process.argv.length>2&&!process.argv.slice(2).includes(key))continue;
 writeFileSync(join(assets,'studio.glb'),backdrop(n));
 const input=join(review,key+'.json');
 writeFileSync(input,JSON.stringify([{moveX:0,moveZ:0,ticks:n+1}]));
 const out=join(root,'docs/doll-study',key+'.png');
 const r=run(exe,['run','--game',game,'--assets',assets,'--seed','7','--inputs',input,'--out',out,'--size',key==='yun'?'1024x1536':n>=8?'1536x1024':'1920x1080','--dpi','1'],root);
 if(!r.ok||r.tick!==n+1)throw Error(JSON.stringify({key,ok:r.ok,tick:r.tick}));
 console.log(r.adapter,key,r.tick);
}
