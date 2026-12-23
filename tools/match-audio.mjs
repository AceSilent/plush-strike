// Render the same server snapshots and sound layers as the browser.
// Packet times are in seconds relative to the first video frame.
import {rate,wave} from '../echo/sound-bank.ts';
import {channelGain,limit,renderStereo,soundQueue} from '../echo/sound-mix.ts';

export function renderMatchWav(packets,{duration,seat=0,blocks=[]}){
  if(!(duration>0&&Number.isFinite(duration)))throw RangeError('Expected positive duration in seconds');
  const n=Math.round(duration*rate),l=new Float32Array(n),r=new Float32Array(n);
  const queue=soundQueue(),cache=new Map();
  for(const {time,frame,personal,serial=0} of packets){
    if(!Number.isFinite(time))throw RangeError('Invalid audio packet time');
    const begin=Math.round(time*rate);
    for(const p of queue(frame,personal,seat,blocks,serial)){
      if(!cache.has(p.key))cache.set(p.key,renderStereo(p));
      const [a,b]=cache.get(p.key),[left,right]=channelGain(p);
      for(let i=Math.max(0,-begin);i<a.length&&begin+i<n;i++){
        l[begin+i]+=left*a[i];r[begin+i]+=right*b[i];
      }
    }
  }
  for(let i=0;i<n;i++){
    const edge=Math.min(1,i/12,(n-1-i)/720);
    l[i]=limit(l[i])*edge;r[i]=limit(r[i])*edge;
  }
  return Buffer.from(wave(l,r));
}
