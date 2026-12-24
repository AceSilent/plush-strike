import {clipBlocks,type Block,type Spot} from './arena.ts';
import {rate,renderTake,type Voice,type Take} from './sound-bank.ts';

type SoundEvent=Spot & {
  kind:'shot'|'impact';tick:number;from:number;to:number;slot:number;strong:boolean;
};
type Listener={eye:Spot;dir:Spot;slot:number;watch:number;cues:readonly string[]};
type Snapshot={tick:number;stage:number;round:number;phase?:string;left?:number;sounds?:readonly SoundEvent[]};
export type Playback=Take & {
  key:string;position?:Spot;gain:number;pan:number;tone:number;priority:number;
};
const levels:Record<Voice,number>={
  shot:.78,impact:.70,confirm:.48,equip:.44,'reload-start':.45,'reload-click':.46,
  'reload-end':.43,empty:.33,footstep:.143,'mutant-step':.21,dash:.31,
  wave:.43,countdown:.21,outbreak:.53,bite:.49,alert:.37,defeat:.41,won:.47,lost:.47,supply:.36,
};
// By weapon ID. The rotary barrels fire twenty times a second.
const slotGain=[1,.86,1.12,1.15,.96,.99,1.04,1.1,.74,.9,1.04,1.18,1.24,1.08,.88,.58,1.08,1.1];
export function action(key:string):key is Voice {
  return Object.hasOwn(levels,key);
}

// The authoritative events are a rolling window. Use the last received
// simulation tick, never wall time, to discard duplicates on repaint.
export function soundQueue(){
  let last=-1,session='',countdown=0,opened=false;
  const counts=new Map<string,number>();
  return (frame:Snapshot,me:Listener,seat:number,blocks:readonly Block[]=[],serial=0)=>{
    const next=serial+'/'+frame.stage+'/'+frame.round;
    const plays:Playback[]=[];
    if(next!==session||frame.tick<last){last=-1;countdown=0;opened=false;counts.clear();session=next;}
    if(frame.tick===last)return plays;
    const {eye,dir}=me;
    const emit=(voice:Voice,slot:number,from:number,position?:Spot)=>{
      const counter=voice+'/'+slot+'/'+from;
      const variant=counts.get(counter)??((frame.tick+3*from)&3);
      counts.set(counter,(variant+1)&3);
      let pan=0,tone=0,gain=levels[voice];
      if(voice==='shot')gain*=slotGain[slot]??1;
      if(position){
        const x=position.x-eye.x,y=position.y-eye.y,z=position.z-eye.z;
        const dist=Math.hypot(x,y,z);
        const dot=(dir.x*x+dir.z*z)/Math.max(.01,Math.hypot(x,z)*Math.hypot(dir.x,dir.z));
        pan=.88*(dir.x*z-dir.z*x)/Math.max(.1,Math.hypot(x,z)*Math.hypot(dir.x,dir.z));
        // Only actual walls and decks muffle a source. Cosmetic props
        // and arena bounds are excluded from this point-to-point test.
        const muffled=dist>1&&clipBlocks(blocks,eye,{x,y,z},1,0,Infinity)<.997;
        tone=muffled?2:dist>11||dot<-.32?1:0;
        const own=from===seat||from===me.watch;
        gain*=(own?.91:.27)/(1+.12*Math.max(0,dist-2));
        if(muffled)gain*=.48;
        if(dot<0)gain*=1+.16*dot;
      }
      const priority=position?(from===seat?2:1):voice==='footstep'?1:3;
      const key='plush/'+voice+'/'+slot+'/'+variant+'/'+tone;
      plays.push({voice,slot,variant,key,position,gain,pan,tone,priority});
    };
    for(const s of frame.sounds??[]){
      if(s.tick<=last||s.tick>frame.tick||s.tick<frame.tick-5)continue;
      const at={x:s.x,y:s.y,z:s.z};
      if(s.kind==='shot')emit('shot',s.slot,s.from,s.from===me.watch?undefined:at);
      if(s.kind==='impact'){
        emit('impact',s.strong?1:0,s.from,s.to===me.watch?undefined:at);
        if(s.from===seat)emit('confirm',0,s.from);
      }
    }
    const seconds=frame.phase==='prepare'?Math.ceil((frame.left??0)/60):0;
    if(seconds>0&&seconds<=5&&seconds!==countdown)emit('countdown',0,seat);
    const outbreak=frame.phase==='fight'&&countdown>0;
    countdown=seconds;
    // A first snapshot can be sent before or just after assignment to
    // the seat. A supply crate also uses "wave" during the fight.
    if(frame.phase==='prepare'&&!opened&&(frame.tick<=3||me.cues.includes('wave'))){
      emit('wave',0,seat);opened=true;
    }
    if(outbreak)emit('outbreak',0,seat);
    for(const key of me.cues){
      if(key==='wave'&&frame.phase==='fight'){emit('supply',0,seat);continue;}
      if(key==='alert'&&outbreak)continue;
      if(key==='wave'&&frame.phase==='prepare')continue;
      if(key==='shot'||key==='hit'||key.startsWith('pop-')){
        if(frame.sounds)continue;
        if(key==='hit'){emit('impact',0,seat);emit('confirm',0,seat);}
        else emit('shot',me.slot,seat);
      }else if(action(key))emit(key,key==='equip'||key==='empty'||key.startsWith('reload-')?me.slot:0,seat);
    }
    // Preserve close, personal transients in dense scenes. Other actors
    // share a power budget, even when several events arrive together.
    let energy=0;
    for(const p of plays)if(p.priority===1)energy+=p.gain*p.gain;
    if(energy>.29)for(const p of plays)if(p.priority===1)p.gain*=Math.sqrt(.29/energy);
    last=frame.tick;
    return plays;
  };
}

// Damped, asymmetric early reflections preserve a clear centre image.
// Distant cues lose high frequencies; behind masonry the top octave is
// rolled off twice. All backends use these same samples.
export function renderStereo(take:Take & {tone:number}){
  const dry=renderTake(take);
  const cut=take.tone===2?980:take.tone===1?4400:15800;
  const alpha=1-Math.exp(-2*Math.PI*cut/rate);
  const l=new Float32Array(dry.length),r=new Float32Array(dry.length);
  const report=take.voice==='shot'||take.voice==='outbreak';
  const wet=report?.145:take.voice==='impact'?.095:.058;
  // Parallel damped cross-feedback paths soften the distinct wall
  // returns on exposed reports, with a short centre image for hands.
  const left=new Float32Array(1853),right=new Float32Array(2633);
  let diffuseL=0,diffuseR=0;
  let lp=0,hf=0;
  for(let i=0;i<dry.length;i++){
    lp+=alpha*(dry[i]!-lp);hf+=alpha*(lp-hf);
    dry[i]=(take.tone===2?hf:lp)*Math.min(1,(dry.length-1-i)/96);
    const send=wet*Math.min(1,(dry.length-1-i)/840);
    const a=i%left.length,b=i%right.length;
    diffuseL+=.32*(left[a]!-diffuseL);
    diffuseR+=.28*(right[b]!-diffuseR);
    const reflect=report?.424:.19;
    left[a]=hf+reflect*(diffuseL+diffuseR);
    right[b]=hf+reflect*(diffuseL-diffuseR);
    l[i]=dry[i]!+send*((dry[i-1059]??0)-.67*(dry[i-2407]??0)+diffuseL);
    r[i]=dry[i]!+send*((dry[i-1441]??0)-.62*(dry[i-3289]??0)+diffuseR);
  }
  return [l,r] as const;
}

// Equal power centre, bounded soft knee. Shared with the offline recorder.
export function channelGain(p:Playback){
  return [p.gain*Math.sqrt(1-p.pan),p.gain*Math.sqrt(1+p.pan)];
}
export function limit(v:number){
  return .92*v/Math.sqrt(1+v*v);
}
