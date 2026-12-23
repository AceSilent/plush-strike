// SM6 lighting study. All direct light comes from one world-space sun.
// The neutral set and courtyard use matching floor, bounce volume and optics.
import {game as play, type View} from './game.ts';
import type { Put } from './presentation.ts';
import {sunStudy} from './sun-study.ts';

const discard:Put=()=>{};
// Bias, sun, sky, three disabled panels, aperture, yaw, elevation, target height.
const natural=[-.37,10.2,5.5,0,0,0,2.03,159,56,1.08];
const afternoon=[-.37,10.2,5.5,0,0,0,2.03,36,56,1.08];

function setPieces(put:Put, neutral:boolean) {
  let id=37200;
  function block(x:number,y:number,z:number,w:number,h:number,d:number,color:number,round=false){
    put({id:id++,mesh:round?'sphere':'cube',material:'tint',color,glow:0},
      [21+x,y,z,0,0,0,1,w,h,d]);
  }
  // The visible procedural masonry has no offline distance field. Solid
  // structural cores are cooked UE primitives so offscreen bounce sees them.
  const wall=neutral ? 0xb4b4b4 : 0xc39772;
  const pavement=neutral ? 0xaaaaaa : 0xbfa687;
  for(const x of [-6,0,6]){
    block(x,neutral ? -.153 : -.179,0,6,.30,12,pavement);
    block(x,2.45,-3.127,6,4.94,.40,wall);
  }
  for(const side of [-1,1]) {
    block(side*8.35,1.65,.8,.42,3.32,8,wall);
    if(neutral) {
      // Plinths give the eye a grey reference and a readable cast shadow.
      block(side*1.53,.214,-.91,.68,.43,.68,0xbcbcbc);
      block(side*1.53,.73,-.91,.6,.6,.6,side<0 ? 0xe8e8e8 : 0x757575,true);
      block(side*2.63,1.38,-2.6,.44,2.77,.64,0xcacaca);
    }
  }
}

export function dayStudy(tick:number, put:Put) {
  const gray=tick<193;
  const shot=sunStudy(tick,discard);
  setPieces(put,gray);
  const figures=[shot.figures[0]!];
  if(!gray)figures.push([101,8,21,0,0,0,1,0,0,0,0]);
  return {...shot,figures,daylight:tick>=193 && tick<297 ? afternoon : natural};
}

export const game={
  ...play,
  desktop(view:View,put:Put) {
    if(view.tick>=450) return play.desktop(view,put);
    const base=play.desktop(view,discard);
    if(!base) return base;
    return {...base,...dayStudy(view.tick,put),hidePlayer:true,gear:undefined};
  }
};
