// Stand-alone, offline geometry review. Run from the project root.
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
const app=await build({entryPoints:['tools/scale-walk-client.mjs'],write:false,bundle:true,minify:true,
  format:'iife',target:'es2022',platform:'browser',legalComments:'inline'});
const page=readFileSync('tools/scale-walk.html','utf8');
const license=readFileSync('node_modules/three/LICENSE','utf8');
const bundle=app.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const output=page.replace('<!--APP-->',()=>'<!--'+license+'--><script>'+bundle+'</script>');
writeFileSync('docs/quality/scale-walk.html',output);
console.log('Standalone scale walk',Buffer.byteLength(output),'bytes');
