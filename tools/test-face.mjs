// Verify the delivered GLB independently of the UE staging directory.
import { readMesh } from './tripo-glb.mjs';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const asset=name=>readMesh(new URL('../assets/yun-study/'+name+'.glb',import.meta.url));
const before=asset('dense'), after=asset('smooth');
assert.deepEqual(after.indices,before.indices);
assert.deepEqual(after.uv,before.uv);
const maps=await Promise.all([before,after].map(async m=>{
  const {data,info}=await sharp(m.dye).removeAlpha().raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height,info.channels],[4096,4096,3]);
  return data;
}));
let eye=0,mouth=0,chin=0,cheek=0;
for(let i=0;i<after.indices.length;i+=3){
  const [a,b,c]=after.indices.subarray(i,i+3);
  const mean=(v,n,k)=>(v[n*a+k]+v[n*b+k]+v[n*c+k])/3;
  const z=mean(before.pos,3,2), y=mean(before.pos,3,1), x=Math.abs(mean(before.pos,3,0));
  if(z<.103 || y<.63 || y>.79)continue;
  const q=(Math.floor(4096*mean(before.uv,2,1))*4096+Math.floor(4096*mean(before.uv,2,0)))*3;
  const diff=Math.max(...[0,1,2].map(ch=>Math.abs(maps[0][q+ch]-maps[1][q+ch])));
  if(x>.042 && x<.081 && y>.731 && y<.763){
    assert.equal(diff,0,'Eye pigment changed');
    eye++;
  }
  if(x<.012 && y>.685 && y<.695){
    assert.equal(diff,0,'Mouth pigment changed');
    mouth++;
  }
  if(x<.032 && y<.665 && diff>4)chin++;
  if(x>.06 && x<.106 && y>.68 && y<.703 && diff>4)cheek++;
}
assert.ok(Math.min(eye,mouth,chin,cheek)>5);
console.log({eye,mouth,chin,cheek});
