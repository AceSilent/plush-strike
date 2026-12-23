import type {Attention} from './attention.ts';

// Shared facial performance, sampled in display time. A short saccade
// anticipates the head turn. Hold the new gaze instead of sweeping nonstop.
const sat=(t:number)=>Math.max(0,Math.min(1,t));
const ease=(x:number)=>{const u=sat(x);return u*u*(3-2*u);};
export function expression(time:number,id:number,pace=0,turn=0,jump=0,land=0,lobby=false,look?:Attention){
  const phase=time+id*.487;
  const cycle=phase-7.84*Math.floor(phase/7.84);
  const blink=1-ease((Math.min(Math.abs(cycle-1.96),Math.abs(cycle-5.58))-.012)/.09);
  const attention=ease((cycle-.72)*8)-ease((cycle-1.82)*6)
    -.86*(ease((cycle-4.72)*8)-ease((cycle-5.43)*6));
  const gaze=(1-blink)*Math.max(-.78,Math.min(.78,attention*.51+turn*.97+.061*Math.sin(phase*2)));
  const rest=1-sat(pace);
  const cheer=.5+.5*Math.sin(phase*2.18+.64);
  const smile=sat(.43+cheer*.21+rest*.11+land*.24-jump*.24+(lobby?.09:0));
  const open=sat(.24+cheer*.22+pace*.075+jump*.32+land*.24+(lobby?.14:0));
  const brow=sat(.39+cheer*.22+jump*.39+Math.abs(turn)*.35-.25*blink);
  const tilt=(.076*Math.sin(phase*1.32)-.028*attention)*rest*(lobby?1.32:1)-.053*turn;
  if(!look)return {gaze,blink,smile,open,brow,tilt,alarm:0};
  const alarm=look.danger, shock=look.startle;
  const lid=blink*(1-.93*shock);
  const settle=1-.85*look.focus;
  // Raised inside corners and a narrow, rounded mouth on surprise. Keep
  // a little eye motion after the neck catches up with the gaze.
  return {
    gaze:(1-lid)*Math.max(-.91,Math.min(.91,look.eyes+gaze*settle)),
    blink:lid,
    smile:smile*(1-alarm)+.09*look.focus*(1-alarm)-.39*shock-.13*alarm,
    open:sat(open*(1-.65*alarm)+.71*shock+.13*alarm),
    brow:sat(brow+.34*alarm+.37*shock),
    tilt:tilt*(1-.81*alarm)-.058*look.yaw-.054*shock,alarm,
  };
}
export function faceWeights(f:ReturnType<typeof expression>){
  return [f.gaze,1-Math.abs(1-2*f.blink),f.blink,f.smile,f.open,f.brow];
}
export function mouthScale(f:ReturnType<typeof expression>,reserved:boolean){
  return {x:.83+.31*f.smile-.32*f.alarm,y:(reserved?.13:.32)+f.open*(reserved?.61:1.21),z:1};
}
