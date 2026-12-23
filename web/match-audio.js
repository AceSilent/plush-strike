import {rate} from '../echo/sound-bank.ts';
import {channelGain,limit,renderStereo,soundQueue} from '../echo/sound-mix.ts';

// Unlock only from a user gesture. Mute the local bus without touching
// system volume, including when M was pressed before the first gesture.
export const sound={
  ctx:null,masterGain:null,muted:false,
  init(){
    if(!this.ctx){
      const Context=window.AudioContext||window.webkitAudioContext;
      if(!Context)return;
      this.ctx=new Context({latencyHint:'interactive'});
      this.masterGain=this.ctx.createGain();
      this.masterGain.gain.value=this.muted?0:1;
      this.masterGain.connect(this.ctx.destination);
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
  },
  toggleMute(){
    this.muted=!this.muted;
    if(this.masterGain)this.masterGain.gain.setTargetAtTime(this.muted?0:1,this.ctx.currentTime,.004);
    return this.muted;
  },
};

// The stereo samples and equal-power gains are shared with the recorder.
export function matchAudio(ctx,master){
  const queue=soundQueue(),buffers=new Map();
  const bus=ctx.createGain(),curve=ctx.createWaveShaper();
  const response=new Float32Array(4097);
  for(let i=0;i<response.length;i++)response[i]=limit(i/512-4);
  curve.curve=response;
  bus.gain.value=.25;
  bus.connect(curve).connect(master);
  function clip(p){
    let b=buffers.get(p.key);
    if(!b){
      const [l,r]=renderStereo(p);
      b=ctx.createBuffer(2,l.length,rate);
      b.copyToChannel(l,0);b.copyToChannel(r,1);
      buffers.set(p.key,b);
    }
    return b;
  }
  return (frame,me,seat,blocks,serial)=>{
    for(const p of queue(frame,me,seat,blocks,serial)){
      const src=ctx.createBufferSource();
      src.buffer=clip(p);
      if(p.pan){
        const split=ctx.createChannelSplitter(2),merge=ctx.createChannelMerger(2);
        src.connect(split);
        channelGain(p).forEach((value,i)=>{
          const gain=ctx.createGain();
          gain.gain.value=value;
          split.connect(gain,i).connect(merge,0,i);
        });
        merge.connect(bus);
      }else{
        const gain=ctx.createGain();
        gain.gain.value=p.gain;
        src.connect(gain).connect(bus);
      }
      src.start();
    }
  };
}
