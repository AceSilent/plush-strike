import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {packGlb} from '../native-glb.mjs';
import {sculpt} from './loft.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=join(root,'assets/portrait-cast');
await mkdir(out,{recursive:true});
const list={},hash=b=>createHash('sha256').update(b).digest('hex');
const group=process.argv.slice(2);
for(const name of group.length?group:['girls','men','monsters']){
  const {default:specs}=await import('./'+name+'.mjs');
  for(const spec of specs){
    const image=join(root,'docs/character-art',spec.source+'.png');
    const model=await sculpt(spec,image);
    const {bytes,stats}=packGlb(model);
    assert(!list[spec.id]);
    await writeFile(join(out,spec.id+'.glb'),bytes);
    list[spec.id]={...stats,source:spec.source,reference:hash(await readFile(image)),sha256:hash(bytes),bytes:bytes.length};
    console.log(spec.id,bytes.length,stats.triangleCount,stats.nodes.length);
  }
}
if(!group.length){
  assert.equal(Object.keys(list).length,12);
  await writeFile(join(out,'manifest.json'),JSON.stringify(list,null,2)+'\n');
}
