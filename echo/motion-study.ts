import {game as play,type View} from './game.ts';
import type {Put} from './presentation.ts';
import {dayStudy} from './day-study.ts';
import {rigAt} from './rig.ts';

const discard:Put=()=>{};
// EV bias, sun, sky, unused portrait panels, aperture, light yaw and pitch.
const amber=[-.43,14.8,5.72,0,0,0,2.42,157,51,1.08];
const west=[-.49,12.7,5.7,0,0,0,2.65,26,43,1.08];
function terrace(put:Put){
  let id=37400;
  const block=(x:number,y:number,z:number,w:number,h:number,d:number,color:number,glow=0)=>
    put({id:id++,mesh:'cube',material:'tint',color,glow},[21+x,y,z,0,0,0,1,w,h,d]);
  block(0,-.22,1.36,15,.36,6.32,0xcfae85);
  block(0,.24,-1.93,3.35,.45,.24,0xdfbe96);
  for(const s of [-1,1]){
    block(s*1.97,1.02,-2.02,.43,2,.51,0xdcb997);
    block(s*4.59,s<0?1.76:1.69,-2.64,4.62,s<0?3.4:3.25,1.02,0xd1a07c);
  }
  // Distant sky behind the modelled hills. The narrow bands are below a
  // pixel of contrast apart once filtered by distance haze and lens blur.
  for(let i=0;i<72;i++){
    const f=i/71;
    const color=(Math.round(255-195*f)<<16)+(Math.round(218-91*f)<<8)+Math.round(182+52*f);
    block(0,.22+i*.145,-22,51,.147,.18,color,1.35+.52*f);
  }
  block(0,16,-22,51,10.86,.18,0x3c7fea,1.87);
}
const phase=(t:number,l:number,h:number)=>{
  const x=Math.max(0,Math.min(1,(t-l)/(h-l)));
  return x*x*x*(10+x*(-15+6*x));
};

export function motionShot(tick:number,put:Put,movie:boolean){
  const garden=!movie && tick<193;
  const index=movie?360:tick<68?313:tick<122?360:tick<193?430:
    tick<232?313:tick<264?360:tick<297?430:tick;
  const shot=dayStudy(index,garden?put:discard);
  if(!garden)terrace(put);
  const daylight=!movie && tick>=193 && tick<297 ? west : amber;
  const rig=rigAt(movie?tick:0);
  const tr=shot.figures[0]!.slice(2);
  const camera=[...shot.camera];
  if(movie){
    // Gentle dolly with a hold for eye contact. The feet remain planted.
    const push=phase(tick,3,115)-phase(tick,193,299);
    const angle=.15*(phase(tick,14,130)-phase(tick,173,295));
    const height=.85+.28*push,dist=4.62-.76*push;
    camera.splice(0,7,21+angle,height+.147,dist,21,height,0,25.1-6.1*push);
    tr[0]=21;tr[3]=.096;
    if('portraitFocus' in shot)shot.portraitFocus=Math.hypot(dist,.147,angle)-.235;
  }
  const neutral=[0,0,0,0,0,0];
  const figures=[[100,12,...tr,...neutral,...rig.transforms],
    [101,garden?10:8,21,0,0,0,1,0,0,0,0],
    [102,11,...tr,...neutral,...rig.transforms],[103,9,...tr,...rig.face,...rig.transforms]];
  return {...shot,camera,daylight,figures};
}

export const shoot=(movie:boolean)=>({
  ...play,
  desktop(view:View,put:Put){
    if(view.tick>=450)return play.desktop(view,put);
    const base=play.desktop(view,discard);
    if(!base&&!movie)return base;
    return {...base,...motionShot(view.tick,put,movie),hidePlayer:true,gear:undefined};
  },
});
export const game=shoot(false);
