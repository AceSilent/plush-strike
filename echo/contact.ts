import type {Spot} from './arena.ts';

// One record per actor, kind and simulation tick. A three-tick window covers
// a complete room snapshot. Impacts outlive the sound for the falling lint.
export type Contact=Spot & {
  tick:number;kind:'shot'|'impact';from:number;to:number;slot:number;
  strong:boolean;nx:number;ny:number;nz:number;
};
export const fabricTicks=27;
export function soundWindow(events:Contact[]|undefined,tick:number){
  return events?.filter(e=>tick-e.tick<3).map(e=>({...e}))??[];
}
export function readContacts(value:unknown,players:number,slots:number){
  if(!Array.isArray(value)||value.length>players*10)throw Error('Invalid contact history');
  const index=(i:number,count:number)=>Number.isSafeInteger(i)&&i>=0&&i<count;
  const seen=new Set<string>();
  return value.map((e:Contact)=>{
    if(!e||Object.keys(e).length!==12||!index(e.tick,2147483647)||!index(e.from,players)||
       !index(e.slot,slots)||typeof e.strong!=='boolean'||
       !(e.kind==='shot'?e.to===-1:e.kind==='impact'&&index(e.to,players)&&e.to!==e.from)||
       ![e.x,e.y,e.z].every(v=>Number.isFinite(v)&&Math.abs(v)<64)||
       ![e.nx,e.ny,e.nz].every(v=>Number.isFinite(v)&&Math.abs(v)<=1.00001))throw Error('Invalid contact');
    const id=e.tick+'/'+e.from+'/'+e.kind;
    if(seen.has(id))throw Error('Duplicate contact');
    seen.add(id);
    return {...e};
  });
}
