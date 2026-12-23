import type {Stage} from './classic.ts';

// Bot perception and conversion timing, measured in fixed 60 Hz steps.
// Seat and round are already part of the save. Rotate their offsets without
// consuming the map's random stream or changing the timing of human inputs.
export const openingSteps=650;

export function noticeDistance(id:number,round:number,elapsed:number,stage:Stage){
  if(elapsed>=openingSteps)return 480;
  // The open court has fewer breaks in sight than the night maps.
  const base=stage===0?13:14;
  const radius=base+((id*7+round*3)%6)*.4+elapsed*(22-base)/openingSteps;
  return Math.min(480,radius*radius);
}

export function turnDelay(id:number,round:number,elapsed:number){
  return elapsed<openingSteps?18+((id*7+round*5)%19):13;
}
