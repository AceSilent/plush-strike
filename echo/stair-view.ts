import {radius,type Arena,type Spot,type Walker} from './arena.ts';

// A riser is the leading edge of the higher tread, including the one on
// the landing. The generators supply them in ascending order.
type Riser = {at:number; y:number};
export type Flight = {x:number;z:number;dx:number;dz:number;width:number;base:number;risers:Riser[]};

export function flight(x:number,z:number,dx:number,dz:number,width:number,base:number,count:number):Flight{
  const risers=Array.from({length:count},(_,i)=>({at:i*.5,y:base+(i+1)*.25}));
  return {x,z,dx,dz,width,base,risers};
}

// Other arenas author their flights from the high landing downwards.
export function descending(x:number,z:number,dx:number,dz:number,width:number,top:number){
  const length=(top*4-1)*.5;
  return flight(x+dx*length,z+dz*length,-dx,-dz,width,0,top*4);
}

// Sample the centre-to-centre slope and the physical support together.
function profile(f:Flight,s:number){
  const steps=f.risers;
  let below=f.base,left=-.25;
  for(let i=0;i<steps.length;i++){
    const {at,y}=steps[i]!,next=steps[i+1];
    const right=next?(at+next.at)/2:at+.25;
    if(s<=right){
      const t=Math.max(0,(s-left)/(right-left));
      return {floor:s>at+1e-7?y:below,height:below+(y-below)*t};
    }
    below=y;left=right;
  }
  return {floor:below,height:below};
}

// Shift each boundary by the radius exactly as Field.move does. No time
// history, so stopping, reversing and replaying give the same pose.
export function stairY(arena:Arena,p:Walker){
  if(!p.grounded||!arena.flights)return p.y;
  for(const f of arena.flights){
    const x=p.x-f.x,z=p.z-f.z;
    if(Math.abs(x*f.dz-z*f.dx)>=f.width/2+radius-1e-7)continue;
    const s=x*f.dx+z*f.dz+radius,steps=f.risers;
    if(s<-.25||s>steps[steps.length-1]!.at+.25)continue;
    const {floor,height}=profile(f,s);
    if(p.y===floor)return height;
  }
  return p.y;
}

// Looking down a flight puts the chase camera uphill. The exact box
// sweep alone repeatedly catches/releases the vertical faces. Bound the
// arm by a plane through the tread noses, then retain the real wall test.
export function stairReach(arena:Arena,p:Walker,offset:Spot,lift:number,pad:number){
  let reach=1;
  if(!arena.flights)return reach;
  for(const f of arena.flights){
    const uphill=offset.x*f.dx+offset.z*f.dz;
    if(uphill<=0)continue;
    const x=p.x-f.x,z=p.z-f.z,s=x*f.dx+z*f.dz+radius;
    const side=Math.abs(x*f.dz-z*f.dx)-f.width/2-radius;
    const steps=f.risers,top=steps[steps.length-1]!;
    // Return to full length over two metres of landing. Never shorten
    // the arm in the lane below the stairs or on a different storey.
    const blend=2;
    let beyond=Math.max(-.25-s,s-top.at-.25,side,0);
    if(beyond>=blend||p.y<f.base)continue;
    if(side>0){
      if(p.y===f.base)beyond=Math.max(beyond,s);
      else if(p.y===top.y)beyond=Math.max(beyond,top.at-s);
      else continue;
      if(beyond>=blend)continue;
    }
    const surface=profile(f,s);
    if(side<=0&&(p.grounded?p.y!==surface.floor:p.y<surface.floor))continue;
    const airborne=p.grounded?0:Math.max(0,p.y-surface.height);
    let grade=0,rise=0;
    for(let i=0;i<steps.length;i++){
      const step=steps[i]!,prev=steps[i-1];
      rise=Math.max(rise,step.y-(prev?.y??f.base));
      grade=Math.max(grade,(step.y-(prev?.y??f.base))/(prev?step.at-prev.at:.5));
    }
    const closing=uphill*grade-offset.y;
    if(closing<=0)continue;
    const cap=(lift+airborne-pad-rise*.5+(radius-pad)*grade)/closing;
    reach=Math.min(reach,cap+(1-cap)*beyond/blend);
  }
  return reach;
}
