import {swapTicks,weapons} from '../echo/equipment.ts';

function ease(t,a,b){
  const x=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return x*x*(3-2*x);
}
const mix=(a,b,t)=>a+(b-a)*t;

// Smooth only the visual timers between two actual snapshots. A newly
// pressed action should never blend through an unrelated older action.
export function interpolatePose(a,b,t){
  if(!a||a.watch!==b.watch||a.infected!==b.infected)return b;
  const transition=(key,span)=>{
    const now=b[key]??0,old=a[key]??0;
    if(now>old||a.slot!==b.slot||a.model!==b.model)return now?mix(span,now,t):0;
    if(key==='reload'&&old-now>6)return now;
    return mix(old,now,t);
  };
  return {...b,swap:transition('swap',swapTicks),reload:transition('reload',weapons[b.model??b.slot].reload),
    kick:transition('kick',10),swing:transition('swing',21),
    dash:transition('dash',b.infected?45:14),
    swayX:mix(a.swayX??0,b.swayX??0,t),swayY:mix(a.swayY??0,b.swayY??0,t),
    zoom:mix(Number(a.focus??false),Number(b.focus??false),ease(t,0,1))};
}

// Slot identity and grip motion come from the same solver as native Echo.
export {poseAt} from '../echo/hand-pose.ts';
