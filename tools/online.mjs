import {build as pack} from 'esbuild';
import {build as web} from 'vite';
import {join} from 'node:path';
import {mkdirSync} from 'node:fs';
import {buildGear} from './gear.mjs';
import {atelier} from './web-doll.mjs';
export async function buildOnline(project,output,backendOnly=false){
  mkdirSync(join(output,'www'),{recursive:true});
  buildGear(output,true);
  await pack({entryPoints:[join(project,'online/server.mjs')],platform:'node',format:'cjs',target:'node22',
    bundle:true,minify:true,outfile:join(output,'rooms.cjs'),loader:{'.terrain':'binary'}});
  if(!backendOnly)await web({root:join(project,'web'),configFile:false,publicDir:false,base:'/',worker:{format:'es'},
    plugins:[await atelier(project,output)],
    build:{outDir:join(output,'www'),target:'es2022',emptyOutDir:true,chunkSizeWarningLimit:1200}});
}
