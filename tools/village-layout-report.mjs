// From the project root, run node tools/village-layout-report.mjs after echo:check.
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';

const engine=resolve(process.env.ECHO_ENGINE_ROOT||'D:/AI/echo-engine');
const plans=[36,45,54].map(width=>{
  const run=spawnSync(process.execPath,['--import','tsx',resolve('tools/test-village-layout.mjs'),String(width)],
    {cwd:engine,env:{...process.env,LAYOUT_REPORT:'1'},encoding:'utf8',windowsHide:true});
  if(run.error)throw run.error;
  if(run.status!==0)throw Error(run.stderr);
  const [summary,plan]=run.stdout.split('PLAN ');
  console.log(summary.trim());
  return JSON.parse(plan);
});
writeFileSync('docs/quality/layout-data.js','const plans = '+JSON.stringify(plans)+';\n');
