import {routeTake} from './route-take.mjs';

// Seat 0, stage 3, seed 101. One input per tick, t=1..1380.
const route=routeTake(3).inputs;
const slots=new Map([[182,2],[415,6],[521,4],[667,5],[772,1],[970,3]]);
export function audioTake(t){
  const a={live:true,moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
  if(t<=234){
    const {camera,...walk}=route[t-1];
    Object.assign(a,walk);
  }
  if(t>260&&t<=300){
    const sweep=value=>Math.round(value*(t-260)/40)-Math.round(value*(t-261)/40);
    a.lookX=sweep(726);a.lookY=sweep(-41);
  }
  const slot=slots.get(t);
  if(slot)a['slot'+slot]=true;
  if(t>=249&&t<=261||[455,483,575,714,811,818,825,1256].includes(t))a.fire=true;
  if([308,839].includes(t))a.reload=true;
  return a;
}
