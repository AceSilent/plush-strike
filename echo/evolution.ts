import type {Actor,Match} from './classic.ts';
import type {Field} from './arena.ts';
import type {Star} from './stardust.ts';

export const life=12*60, settle=30, bloomTicks=45, bonus=1000;
export function growing(p:Actor){
  return p.hp>0 && p.infected && !p.mother && (p.growth??2)<2;
}

// This is round-local. Lifetime scoreboard totals never carry power across rounds.
export function grow(p:Actor){
  if(!growing(p))return false;
  p.growth=(p.growth??0)+1;
  if(p.growth===2){
    p.maxHp+=bonus;
    p.hp+=bonus;
    p.bloom=bloomTicks;
  }
  return true;
}

export function shed(m:Match,p:Actor,field:Field){
  if(!m.stars)return;
  // Project a mid-jump drop to the highest support below the actor, never
  // up through a bridge to a different floor.
  const y=field.floor(p.x,p.z,p.y);
  if(y>=0)m.stars.push({owner:p.id,x:p.x,y,z:p.z,life});
}

// Resolve each pickup exactly once after all 12 actors have moved.
// The nearest eligible visitor wins a tie by ascending seat ID.
export function collect(m:Match,field:Field,onGain:(p:Actor)=>void){
  if(!m.stars?.length)return;
  const keep:Star[]=[];
  for(const star of m.stars){
    if(--star.life<=0)continue;
    let recipient:Actor|undefined,closest=1.1**2;
    if(star.life<=life-settle)for(const p of m.members){
      if(!growing(p)||p.change||!p.grounded||Math.abs(p.y-star.y)>.54)continue;
      const d=(star.x-p.x)**2+(star.z-p.z)**2+(star.y-p.y)**2;
      if(d>=closest||!field.canWalk(p,star))continue;
      recipient=p;closest=d;
    }
    if(recipient&&grow(recipient))onGain(recipient);
    else keep.push(star);
  }
  m.stars=keep;
}

