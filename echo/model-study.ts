// Separate offline turntable entry. Slots 8, 11 and 12 in this private package
// contain static batches, so the preview never supplies a gait or arm pose.
import { game as play, type View } from './game.ts';
import type { Put } from './presentation.ts';
import { sitting } from './review.ts';

export function modelStudy(tick: number, put: Put) {
  const close = (tick >= 122 && tick < 232) || (tick >= 264 && tick < 297);
  const base = sitting(close ? 214 : 54, put);
  const figures: number[][] = [];
  function doll(skin: number, x=0, yaw=0) {
    figures.push([100+figures.length,skin,21+x,0,0,yaw,1,0,0,0,0]);
  }
  const lens=(height:number, distance:number, fov:number, front:number, up=.12)=>({
    camera:[21,height+up,distance,21,height,0,fov],
    portraitFocus:Math.hypot(distance,up)-front,figures,
  });
  if (tick>=392) {
    doll(11,-.85,.1); doll(12,.85,.1);
    return {figures,camera:[21,1.65,4.6,21,.89,0,59]};
  }
  if (close) {
    doll(tick<193?8:tick<232?12:11,-.11,.36);
    return {...base,figures};
  }
  if (tick<122) {
    doll(tick<69?11:12);
    return lens(.844,4.6,23.8,.17);
  }
  if (tick<264) {
    doll(11,-.33,1.3); doll(12,.33,1.3);
    return lens(.205,3.3,12.6,.09,.32);
  }
  if (tick<342) {
    doll(12,-.58,Math.PI); doll(12,.58,1.48);
  } else {
    doll(11,-.63); doll(12,.63);
  }
  return lens(.846,4.6,24.3,.17);
}

export const game={
  ...play,
  desktop(view:View,put:Put) {
    const base=play.desktop(view,put);
    if(!base || view.tick>=450) return base;
    return {...base,...modelStudy(view.tick,put), hidePlayer:true,gear:undefined};
  }
};
