// Each group uses the same poses, light target and three lenses. The private
// review package uses static batches for the garden (8) and model (12).
import { game as play, type View } from './game.ts';
import { modelStudy } from './model-study.ts';
import type { Put } from './presentation.ts';

export const shots=[
  [54,80,165],
  [214,247,280],
  [313,360,430],
] as const;

// Manual EV bias, sun, sky, three panel intensities, aperture, sun travel
// yaw and downward angle in degrees, centre height in metres.
const lighting={
  sun:[-1.57,16,4.35,42,38,86,1.65,-48,36,1.08],
  rim:[-1.32,15,5.15,53,27,28,1.62,43,58,1.08],
};
const discard: Put=()=>{};
export function sunStudy(tick:number, put:Put, preset:keyof typeof lighting='sun') {
  const garden=tick>=297;
  const full=(tick>=68 && tick<122) || (tick>=232 && tick<264) || (tick>=342 && tick<392);
  const wide=(tick>=122 && tick<193) || (tick>=264 && tick<297) || tick>=392;
  const ref=modelStudy(wide ? 430 : full ? 80 : 214,garden ? discard : put);
  const figures=wide ? [[100,12,21,0,0,.1,1,0,0,0,0]] : ref.figures;
  if(garden) figures.push([101,8,21,0,0,0,1,0,0,0,0]);
  return {...ref,figures,replaceLab:true,...(tick>=193 ? {daylight:lighting[preset]} : {})};
}

export function shoot(preset:keyof typeof lighting) {
  return {
    ...play,
    desktop(view:View,put:Put) {
      if(view.tick>=450) return play.desktop(view,put);
      const base=play.desktop(view,discard);
      if(!base) return base;
      return {...base,...sunStudy(view.tick,put,preset),hidePlayer:true,gear:undefined};
    }
  };
}

export const game=shoot('sun');
