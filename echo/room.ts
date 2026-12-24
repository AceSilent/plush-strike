import {defineGame,labRecords} from '../.echo/sdk.ts';
import {fieldFor} from './arena.ts';
import {stairY} from './stair-view.ts';
import {soundWindow} from './contact.ts';
import {incoming} from './delivery.ts';
import {advanceMatch,matchCamera,players,roundKit,matchArena,startMatch,readMatch,survival,isStage,
  type Actor,type Controller,type Match,type Panel,type Stage} from './classic.ts';
import {game,type View} from './game.ts';
import {botWeapon,weaponId} from './equipment.ts';
import {readKit,type Input,type World} from './kit.ts';

type Seat=Controller & {occupied:boolean;cues:string[]};
type RoomWorld=World & {match:Match;seats:Seat[]};
type Frames=readonly (Input|null)[];

function panel(p:Actor):Panel{
  // Recover the heading of a moving bot without trigonometric functions.
  const norm=Math.sqrt(p.fx*p.fx+p.fz*p.fz);
  const z=norm?Math.min(1,Math.max(-1,p.fz/norm)):-1;
  const yawY=(p.fx>0?-1:1)*Math.sqrt((1+z)/2),yawW=Math.sqrt((1-z)/2);
  return {aim:{yawW,yawY,pitchX:-.031},watch:p.id,focus:false,notice:'',noticeTime:0,playerHit:0};
}
function createWorld(stage:Stage,seed:number,corners=true,contact=true,expanded=true):RoomWorld{
  if(!isStage(stage))throw new RangeError('Invalid room stage');
  const w=game.create(seed),match=startMatch(w,stage,undefined,true,true,corners,expanded);
  const seats=match.members.map(p=>({
    occupied:false,panel:panel(p),kit:p.id===0?w.kit!:roundKit(),cues:[] as string[],
  }));
  return Object.assign(w,{match,seats,legacyContact:!contact});
}
function stepRoom(w:RoomWorld,frames:Frames){
  const before=w.match;
  const controls=w.seats.map((s,id)=>{
    const occupied=frames[id]!=null;
    s.cues.length=0;
    if(s.occupied!==occupied){
      const p=before.members[id]!;
      // Possession changes the driver of the existing actor, never its
      // position, team, score, health, inventory or respawn eligibility.
      p.path.length=0;p.repath=0;p.stuck=0;p.target=-1;p.wind=0;
      s.kit.held=false;s.kit.buffer=0;s.kit.burst=0;s.kit.sound='';
      s.occupied=occupied;
      if(occupied){
        const watch=p.hp?p:before.members.find(a=>a.hp)??p;
        s.panel=panel(watch);
        if(!w.tick)s.cues.push('wave');
      }
    }
    return occupied?s:null;
  });
  w.tick++;
  advanceMatch(w,before,controls,frames);
  if(w.match!==before){
    for(const [id,s] of w.seats.entries()){
      s.panel=panel(w.match.members[id]!);
      s.kit=id===0?w.kit!:roundKit(s.kit);
      if(s.occupied)s.cues.push('wave');
    }
  }
}

function readSeat(value:unknown):Seat{
  const s=value as Seat|undefined;
  const v=s?.panel,a=v?.aim;
  if(!s||typeof s.occupied!=='boolean'||!v||!a||
    !Number.isFinite(a.yawY)||!Number.isFinite(a.yawW)||!Number.isFinite(a.pitchX)||
    Math.abs(a.yawY**2+a.yawW**2-1)>.00001||Math.abs(a.pitchX)>1||
    !Number.isSafeInteger(v.watch)||v.watch<0||v.watch>=players||
    typeof v.focus!=='boolean'||typeof v.notice!=='string'||v.notice.length>80||
    !Number.isSafeInteger(v.noticeTime)||v.noticeTime<0||v.noticeTime>160||
    !Number.isSafeInteger(v.playerHit)||v.playerHit<0||v.playerHit>9||
    !Array.isArray(s.cues)||s.cues.length>32||s.cues.some(c=>typeof c!=='string'||c.length>32))
    throw new Error('Invalid multiplayer seat');
  return {occupied:s.occupied,panel:{aim:{yawW:a.yawW,yawY:a.yawY,pitchX:a.pitchX},watch:v.watch,
    focus:v.focus,notice:v.notice,noticeTime:v.noticeTime,playerHit:v.playerHit},
    kit:readKit(s.kit),cues:[...s.cues]};
}

// Echo owns one authoritative world, including all twelve input slots.
// Null frames hand an actor to its bot. Room inputs never select a map.
const rules=defineGame<RoomWorld,Frames,View,never>({
  ...game,name:'plush-strike-room',seats:players,roam:undefined,benchPhysics:undefined,
  create:seed=>createWorld(0,seed),
  records:{
    ...labRecords,name:'plush-strike-room',version:1,
    write(w){return {...labRecords.write(w),match:w.match,seats:w.seats,...(w.legacyContact?{}:{contact:'fabric'})};},
    read(data,base){
      if(!Array.isArray(data.seats)||data.seats.length!==players)throw new Error('Invalid seat count');
      const match=readMatch(data.match),seats=data.seats.map(readSeat);
      if('contact' in data&&data.contact!=='fabric'||match.fx&&data.contact!=='fabric')throw Error('Invalid contact version');
      return Object.assign(labRecords.read(data,base),{match,seats,kit:seats[0]!.kit,legacyContact:data.contact!=='fabric'});
    },
  },
  step:stepRoom,
});

export class RoomGame{
  private readonly world:RoomWorld;
  constructor(stage:Stage,seed:number,saved?:string,edition:'fabric'|'fabric36'|'corners'|'staggered'='fabric'){
    this.world=saved===undefined?createWorld(stage,seed,edition!=='staggered',
      edition==='fabric'||edition==='fabric36',edition==='fabric'):rules.load(saved);
  }
  // Regression captures use the historical rules for the whole match,
  // including after a save or a round reset. Live rooms use the latest.
  static staggeredReplay(stage:Stage,seed:number){return new RoomGame(stage,seed,undefined,'staggered');}
  static cornersReplay(stage:Stage,seed:number){return new RoomGame(stage,seed,undefined,'corners');}
  step(commands:ReadonlyMap<number,Input>){
    rules.step(this.world,this.world.seats.map((_,id)=>commands.get(id)??null));
  }
  frame(space:'display'|'collision'='display'){
    const w=this.world;
    const {stage,phase,round,left,blue,red,reason,drop,dropTime,events,members}=w.match;
    return {tick:w.tick,stage,stars:(w.match.stars??[]).map(s=>({...s})),phase,round,left,blue,red,reason,drop,dropTime,incoming:incoming(w.match,survival),
      events:events.map(e=>({...e})),sounds:soundWindow(w.match.fx,w.tick),
      fx:w.match.fx?.filter(e=>e.kind==='impact').map(e=>({...e}))??[],
      members:members.map(p=>{
        const s=w.seats[p.id]!;
        const {id,x,z,fx,fz,hp,maxHp,frags,tags,score,speed,step,flash,swing,change,dash,dead,mother,infected}=p;
        const y=space==='display'?stairY(matchArena(w.match),p):p.y;
        return {id,x,y,z,fx,fz,hp,maxHp,frags,tags,score,speed,step,flash,swing,change,dash,dead,mother,infected,
          grounded:p.grounded,vy:p.vy,growth:p.growth??0,bloom:p.bloom??0,
          slot:s.occupied?s.kit.slot:0,kick:s.occupied?s.kit.kick:0,
          last:s.occupied?s.kit.last:0,swap:s.occupied?s.kit.swap:0,reload:s.occupied?s.kit.reload:0,
          ...(s.occupied?s.kit.rack?{rack:{pick:[...s.kit.rack.pick],from:s.kit.rack.from}}:{}:{model:botWeapon(p.id,round)}),
          ...(s.occupied&&weaponId(s.kit)===17?{ammo:[...s.kit.ammo]}:{})};
      })};
  }
  personal(id:number){
    const {seats,match}=this.world;
    if(!Number.isInteger(id)||id<0||id>=players)throw new RangeError('Invalid room seat');
    const {panel,kit,cues}=seats[id]!;
    const {eye,dir,first}=matchCamera(match,kit,fieldFor(matchArena(match)),panel,id);
    const {focus,watch,notice,playerHit}=panel;
    const {slot,last,reload,swap,kick,swayX,swayY}=kit;
    const fov=focus?(slot===3?28:48):first?67:59;
    return {eye,dir,first,focus,watch,ammo:kit.ammo[slot]!,reserve:kit.reserve[slot]!,slot,
      model:weaponId(kit),last,reload,swap,kick,swayX,swayY,sprint:match.members[id]!.sprint,notice,hit:playerHit,cues:[...cues],fov};
  }
  hash(){return rules.hash(this.world);}
  save(){return rules.saveText(rules.save(this.world));}
  static load(text:string){return new RoomGame(0,0,text);}
  dispose(){rules.dispose(this.world);}
}
