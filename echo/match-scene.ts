import {drawStars} from './stardust.ts';
import {drawLint,yarnTint} from './fabric.ts';
import {bioModel} from './bio-looks.ts';
import {drawCrown} from './star-crown.ts';
import {math} from '../.echo/sdk.ts';
import {drawDelivery,incoming} from './delivery.ts';
import {nativePaws} from './native-paws.ts';
import {matchArena,rounds,survival,type Match,type Actor} from './classic.ts';
import {dist2,type Spot} from './arena.ts';
import type {Put} from './presentation.ts';
import type {Kit,lens} from './kit.ts';

type Lens=ReturnType<typeof lens>;
const {add,rotate,scale}=math;
const yaw=(a:number)=>({x:0,y:Math.sin(a/2),z:0,w:Math.cos(a/2)});
const teamLooks=[0,7,2,9,3,8,1,10,11,12,0,2];

function radar(m:Match,cam:Lens){
  const p=m.members[m.watch]!,a=matchArena(m),points:number[]=[];
  const forward=rotate(cam.q,{x:0,y:0,z:-1});
  const n=Math.max(.01,Math.hypot(forward.x,forward.z));
  function point(q:Spot,kind:number){
    const u=q.x-p.x,v=q.z-p.z,r=n*Math.max(23*(a.halfExtent??18)/18,Math.hypot(u,v)*1.12);
    points.push((-forward.z*u+forward.x*v)/r,(-forward.x*u-forward.z*v)/r,kind);
  }
  if(p.infected&&m.stars)for(const star of m.stars)point(star,4);
  if(m.phase==='prepare')for(const h of a.holds)point(h,3);
  const site=incoming(m,survival)?.index??m.drop;
  if(site!==-1&&!p.infected)point(a.drops[site]!,1);
  let closest:Actor|undefined;
  for(const q of m.members){
    if(!q.hp||p.id===q.id)continue;
    if(q.infected===p.infected)point(q,0);
    else if(p.infected&&(!closest||dist2(p,q)<dist2(p,closest)))closest=q;
  }
  if(closest)point(closest,2);
  return points;
}
function display(m:Match,cam:Lens,k:Kit){
  const p=m.members[0]!,seconds=Math.ceil(m.left/60);
  const team=!p.hp?'out':p.infected?'mutant':'human';
  const survivors=m.members.filter(p=>!p.infected).length,infected=m.members.filter(p=>p.hp&&p.infected).length;
  const clock=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  let title='',hint='';
  if(m.phase==='prepare'){
    title=seconds>5?'寻找据点  ·  等待变异':'变异倒计时   '+seconds;
    hint='雷达方框标记高地';
  }else if(m.phase==='fight'){
    hint=!p.hp?'观战  '+(m.watch+1)+' 号   ·   点击切换':p.infected?
      '追上幸存者  ·  点击同化':'守住阵地  ·  至少一人幸存';
    if(p.infected&&!p.mother&&p.hp&&p.growth!==undefined)hint=p.growth===2?
      '已进化  ·  生命上限 3000':'同化或拾星  ·  收集两颗星进化';
    const air=incoming(m,survival);
    if(air&&p.hp&&!p.infected)hint='补给将在 '+Math.ceil(air.eta/60)+' 秒后降落  ·  留意雷达绿十字';
  }else{
    const blue=!!survivors;
    title=m.phase==='end'?(m.blue>m.red?'人类赢得比赛':'感染者赢得比赛'):(blue?'人类获胜':'感染者获胜');
    hint=m.reason+'    个人积分 '+p.score;
  }
  return {map:matchArena(m).name,phase:m.phase,clock,round:m.round,total:rounds,survivors,infected,
    blue:m.blue,red:m.red,team,title,hint,notice:m.notice,hp:p.hp,maxHp:p.maxHp,frags:p.frags,tags:p.tags,
    focus:m.focus,ready:1-p.sprint/(p.infected?390:216),combo:Math.min(1,k.kick*.072+p.speed*.045),radar:radar(m,cam)};
}
export function drawMatch(m:Match,cam:Lens,k:Kit,tick:number,put:Put,modelArms=false){
  const a=matchArena(m),p=m.members[m.watch]!;
  a.draw(put);
  const figures:(number|boolean)[][]=[],carried:number[][]=[];
  if(!modelArms&&cam.first&&p.infected&&p.hp)nativePaws(put,cam,tick,p);
  for(const q of m.members){
    if((cam.first&&m.watch===q.id)||(!q.hp&&!q.dead))continue;
    const angle=Math.atan2(q.fx,q.fz),rot=yaw(angle);
    const speed=Math.min(1,q.speed/4.6),stride=Math.sin(q.step*3.14159)*speed;
    const bob=.039*stride*stride+.007*Math.sin(tick*.061+q.id);
    const lean=.07*speed+.17*Math.sin(Math.PI*q.swing/21)-.11*q.flash/6;
    const size=(q.mother?1.32:q.infected?1.2:1.13)*(q.hp?1:Math.max(.06,q.dead/42));
    const skin=q.mother?4:q.infected?5+q.id%2:teamLooks[q.id]!;
    const id=q.id===0&&!q.infected?0:40+q.id;
    const row:(number|boolean)[]=[id,skin,q.x,q.y,q.z,angle,size,bob,stride,lean,Math.max(q.flash/6,q.change/62)];
    if(!q.infected){
      row.push(true);
      if(q.id){
        const stowed=add(q,rotate(rot,{x:-.295,y:.885+bob,z:.38}));
        const facing=yaw(angle+Math.PI);
        const pose=[stowed.x,stowed.y,stowed.z,facing.x,facing.y,facing.z,facing.w,.95,.95,.95];
        carried.push([id,q.id%6,...pose,...pose]);
      }
    }
    figures.push(row);
    drawCrown(put,q,tick,size);
  }
  if(m.stars)drawStars(put,m.stars,tick);
  drawLint(put,m.fx,tick,cam.eye,cam.first?m.watch:-1,id=>
    yarnTint(bioModel(id,m.members[id]!.mother,m.bio)));
  const air=incoming(m,survival);
  const site=air?.index??m.drop;
  if(site>=0)drawDelivery(put,a.drops[site]!,tick,air?.eta??0,m.stage,site);
  for(const e of m.events){
    const from=m.members[e.from]!,to=m.members[e.to]!;
    if(!e.from||!from.hp||from.infected)continue;
    const start=add(from,{x:.295*from.fz+.72*from.fx,y:.96,z:-.295*from.fx+.72*from.fz});
    const end=m.fx?.find(hit=>hit.from===e.from&&hit.to===e.to&&hit.tick===tick-5+e.time)??add(to,{x:0,y:1.13,z:0});
    const d=math.sub(end,start),len=math.length(d);
    if(len<.05)continue;
    const mag=Math.hypot(d.x,d.y,d.z+len);
    const q=mag<1e-6?yaw(Math.PI):{x:-d.y/mag,y:d.x/mag,z:0,w:(d.z+len)/mag};
    const t=add(start,scale(d,1-e.time/6));
    put({id:37000+e.from,mesh:'sphere',material:'tint',color:0xffca6b,glow:3},
      [t.x,t.y,t.z,q.x,q.y,q.z,q.w,.034,.034,len*.29]);
  }
  const {eye,dir}=cam,target=add(eye,dir);
  const fov=m.focus?(k.slot===3?28:48):cam.first?67:59;
  return {replaceLab:true,daylight:a.daylight,sconces:a.sconces,figures,carried,classic:display(m,cam,k),
    camera:[eye.x,eye.y,eye.z,target.x,target.y,target.z,fov]};
}
