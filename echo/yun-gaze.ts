import type {Attention} from './attention.ts';

// Cosmetic pose only. Sample by display tick, including fractional ticks in
// a room, so seeking or missing a packet never queues a delayed blink.
const clamp=(x:number)=>Math.max(-1,Math.min(1,x));
const smooth=(n:number)=>{const x=Math.min(1,Math.max(0,n));return x*x*(3-2*x);};
const blinks=[1.55,4.81,7.44,7.79,11.63,15.85,19.2,22.05,26.34,29.87];
const glances=[
  [0,0,0],[.55,.56,-.18],[1.68,-.19,.14],[2.74,-.53,-.09],
  [3.57,.05,.02],[4.94,.47,.21],[6.15,.13,-.13],[7.56,-.42,.1],
  [9.14,.05,0],[10.62,.35,-.27],[11.83,-.08,.18],[13.21,-.46,-.16],
  [14.08,-.25,.07],[15.97,.18,-.22],[17.15,.57,.06],[18.64,0,0],
  [20.22,-.46,-.12],[21.31,.06,-.05],[22.16,.27,.27],[23.46,-.31,.01],
  [25.17,-.08,-.16],[26.47,.46,-.08],[28.68,-.33,.21],[30.03,0,0],
] as const;

export function yunGaze(time:number,seat:number,look?:Partial<Attention>,turn=0,flash=0){
  const phase=((time+seat*2.137)%32+32)%32;
  let blink=0;
  for(const start of blinks){
    const d=phase-start;
    if(d>0&&d<.226){
      blink=smooth(d/.070)*(1-smooth((d-.105)/.121));
      break;
    }
  }
  let x=0,y=0;
  for(const [start,h,v] of glances){
    if(phase<start)break;
    const t=smooth((phase-start)/.117);
    x+=(h-x)*t;
    y+=(v-y)*t;
  }
  const focus=look?.focus??0;
  const idle=(1-.95*focus)*(1-.84*flash);
  // Follow a visible actor with the eyes first. Tiny fixation corrections
  // fade during the shot, as the shooter looks down the sights.
  const dx=clamp((x+.036*Math.sin(phase*5.3))*idle+(look?.eyes??0)*1.24+turn*1.65);
  const dy=clamp((y+.042*Math.cos(phase*3.5))*idle+(look?.pitch??0)*3.4);
  const shut=Math.min(1,blink+.12*flash*(1-blink));
  return [shut,dx*(1-shut),dy*(1-shut)] as const;
}
