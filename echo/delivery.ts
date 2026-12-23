import type { Match } from './classic.ts';
import type { Spot } from './arena.ts';
import type { Put } from './presentation.ts';

// Project settings, in 60 Hz steps. A falling box is only a visual preview
// of the already seeded landing place. Only the host can award its contents.
export const firstArrival=600, interval=1500, descent=210;
export function incoming(m:Match,duration:number){
  if(m.phase!=='fight'||m.drop>=0)return null;
  const elapsed=duration-m.left;
  const eta=elapsed<firstArrival?firstArrival-elapsed:interval-elapsed%interval;
  return eta<=descent?{index:m.nextDrop,eta}:null;
}
// Horizontal clearance on the approach to each of the two map's four
// landing spots. The long approaches enter below a bridge or gallery.
const lanes=[[[ -.85,0],[-3,0],[0,0],[0,0]],[[0,3.8],[.82,0],[0,0],[0,0]]] as const;
export function flight(eta:number,stage=0,site=-1){
  const t=Math.min(1,Math.max(0,eta/descent));
  const [dx,dz]=lanes[stage]?.[site]??[0,0];
  const covered=Math.abs(dx)+Math.abs(dz)>2;
  const ease=(k:number)=>k*k*(3-2*k);
  const drift=ease(Math.min(1,t/.26));
  const fold=covered?ease(Math.min(1,Math.max(0,(t-.24)/.15))):Math.min(1,eta/21);
  const wind=(dx||dz)?.32:1;
  return {x:dx*drift+.83*wind*t*Math.sin(t*6.28),y:t*(4.7+2.6*t),
    z:dz*drift+.37*wind*t*Math.cos(t*8.65),roll:t*.145*Math.sin(7*t),fold};
}

export function drawDelivery(put:Put,site:Spot,tick:number,eta:number,stage=0,index=-1){
  const fall=flight(eta,stage,index);
  let id=36800;
  const pine=0x156361,mint=0x47ffbe,gold=0xf8bc66,ivory=0xffedc0;
  const cos=Math.cos(fall.roll),sin=Math.sin(fall.roll);
  function shape(x:number,y:number,z:number,w:number,h:number,d:number,color:number,
                 mesh:'cube'|'sphere'|'cylinder'='cube',roll=0,glow=0){
    const a=(roll+fall.roll)*.5;
    put({id:id++,mesh,color,material:'tint',glow},[site.x+fall.x+cos*x-sin*y,site.y+fall.y+sin*x+cos*y,
      site.z+fall.z+z,0,0,Math.sin(a),Math.cos(a),w,h,d]);
  }
  shape(0,.335,0,.87,.55,.74,pine);
  shape(0,.081,0,.906,.103,.77,0x183c42);
  shape(0,.61,0,.931,.139,.82,0x38ad8d);
  shape(0,.681,0,.889,.034,.779,0x84e2b8);
  for(const s of [-1,1]){
    shape(.326*s,.365,0,.068,.68,.839,gold);
    for(const t of [-1,1]){
      shape(.438*t,.355,.36*s,.074,.516,.064,0x205159);
      shape(.323*t,.525,.427*s,.106,.111,.02,ivory);
      shape(.323*t,.526,.441*s,.059,.052,.019,pine);
    }
    shape(0,.341,.38*s,.353,.353,.031,ivory,'cube',Math.PI/4);
    shape(0,.341,.402*s,.268,.081,.016,pine);
    shape(0,.341,.402*s,.081,.268,.016,pine);
    shape(.443*s,.34,0,.02,.094,.278,ivory);
    shape(.443*s,.34,0,.02,.278,.094,ivory);
  }
  if(eta>0&&fall.fold>.005){
    // Each quilt lobe folds inwards during the last fraction of a second.
    const spread=fall.fold;
    const y=.74+1.44*spread;
    for(let i=-4;i<=4;i++){
      const x=i*.218,dy=.31-.021*i*i;
      shape(x*spread,y+dy*spread,0,.43*spread,.46*spread,1.61*spread,
        i%2?ivory:0x37bba0,'sphere',-i*.115);
    }
    for(const s of [-1,1]){
      const reach=.888*spread-.34;
      for(const t of [-1,1])
        shape(s*(.34+reach*.5),(.68+y)*.5,.356*t,.018,Math.hypot(y-.68,reach),.018,ivory,
          'cylinder',-s*Math.atan2(reach,y-.68));
    }
  }else if(!eta){
    const y=1.12+.07*Math.sin(.06*tick);
    shape(0,y,0,.5,.139,.139,mint,'cube',0,1.45);
    shape(0,y,0,.139,.5,.139,mint,'cube',0,1.45);
    shape(0,y,0,.139,.139,.5,mint,'cube',0,1.45);
  }
}
