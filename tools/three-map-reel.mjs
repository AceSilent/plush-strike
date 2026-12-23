// Assemble the gallery overview from the same 30 fps captures as the stills.
// Run art-replay.mjs --film with --routes, --reaction --hud, --lanes and --last first.
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve('.echo/Online');
const out=resolve(process.argv[2]??join(root,'three-maps.mp4'));
const takes=[['routes',540],['reaction-hud',180],['lanes',270],['last',240]];
const probe=path=>{
  const info=execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries',
    'stream=width,height,r_frame_rate,nb_frames','-of','json',path],{encoding:'utf8',windowsHide:true});
  const {width,height,r_frame_rate,nb_frames}=JSON.parse(info).streams[0];
  return [width,height,r_frame_rate,Number(nb_frames)];
};
const inputs=takes.flatMap(([name,frames])=>{
  const path=join(root,name,'web.mp4');
  assert.deepEqual(probe(path),[1600,900,'30/1',frames],name);
  return ['-i',path];
});
// The rooftops and underpass are two separate runs in the same street.
const edits=[[0,0,300],[1,0,180],[0,300,540],[2,55,145],[3,0,240]];
const chain=edits.map(([index,start,end],i)=>
  `[${index}:v]trim=start_frame=${start}:end_frame=${end},setpts=PTS-STARTPTS[v${i}];`).join('')+
  edits.map((_,i)=>`[v${i}]`).join('')+`concat=n=${edits.length}:v=1:a=0[out]`;
execFileSync('ffmpeg',['-loglevel','error','-y',...inputs,'-filter_complex',chain,'-map','[out]',
  '-an','-r','30','-c:v','libx264','-threads','5','-preset','fast','-crf','18','-pix_fmt','yuv420p',
  '-movflags','+faststart',out],{stdio:'inherit',windowsHide:true});
assert.deepEqual(probe(out),[1600,900,'30/1',1050]);
console.log('Three maps, 35 seconds, 1050 frames',out);
