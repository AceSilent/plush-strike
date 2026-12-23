import { game as play, type View } from './game.ts';
import { dayStudy } from './day-study.ts';
import type { Put } from './presentation.ts';

// Look, half-blink correction, close, smile, mouth opening, brow. Poses are local to the
// presentation. No clip time, animation input or state enters the simulation.
export const rest = [0,0,0,.39,.68,.12];
export const glance = [-.98,0,0,.04,.05,.58];
export const blink = [0,0,1,.72,0,.06];
export const smile = [.1,0,0,1,1,.43];
const ease = (n:number,a:number,b:number)=>{
  const t=Math.min(1,Math.max(0,(n-a)/(b-a)));
  return t*t*(3-2*t);
};
const mix=(a:number[],b:number[],w:number)=>a.map((x,i)=>x+(b[i]!-x)*w);

export function animate(t:number){
  const w=(a:number,b:number,c:number,d:number)=>ease(t,a,b)-ease(t,c,d);
  const turn=w(28,57,66,100);
  const look=w(19,27,63,74);
  const close=w(74,78,84,88);
  const laugh=w(81,108,133,166);
  const face=mix(mix(rest,glance,w(15,42,64,86)),smile,laugh);
  face[0]=glance[0]!*look+.15*smileLift(t);
  face[1]=1-Math.abs(1-2*close);
  face[2]=close;
  face[4]=face[4]!*(1-close);
  return {face,yaw:-.255*turn+.054*smileLift(t),bob:-.012*w(62,78,79,100)+.007*smileLift(t)};
}
function smileLift(t:number){return ease(t,89,110)-ease(t,121,170);}

const discard:Put=()=>{};
export function portrait(tick:number,put:Put,reel:boolean) {
  const pose = reel ? animate(tick) : {
    face:tick<68?glance:tick<122?blink:tick<193?smile:tick<232?rest:tick<264?blink:tick<297?smile:rest,
    yaw:0,bob:0,
  };
  const shot=dayStudy(reel||tick<297?313:tick,put);
  const figure=[...shot.figures[0]!];
  if(!reel&&tick>=193&&tick<297) {figure[5]=0;figure[2]=21;}
  figure[5]=figure[5]!+pose.yaw;
  figure[7]=pose.bob;
  const transform=figure.slice(2);
  const figures=[figure,shot.figures[1]!,[102,11,...transform],[103,9,...transform,...pose.face]];
  return {...shot,figures};
}

export const shoot = (reel:boolean)=>({
  ...play,
  desktop(view:View, put:Put) {
    if(view.tick>=450)return play.desktop(view,put);
    const base=play.desktop(view,discard);
    // Recorded input has no live kit. Supply the art camera even at tick 0
    // so its temporal histories warm up on the portrait, not the lab.
    if(!base && !reel)return base;
    return {...base,...portrait(view.tick,put,reel),hidePlayer:true,gear:undefined};
  }
});
export const game=shoot(false);
