import {bioNames} from './bio-looks.ts';
import { racks } from './equipment.ts';
import {lastStand} from './last-stand.ts';
import {standings} from './standings.ts';
import {uiColor as ink, type WindowScene} from '../.echo/sdk.ts';
import type { View } from './game.ts';
import type { desktop } from './presentation.ts';

const ivory = 0xfff4d7, blue = 0x80e2ff, coral = 0xff8371, mint = 0x77fac2, amber = 0xffca60;
export function drawHud(scene: WindowScene, view: View, panel: ReturnType<typeof desktop>) {
  const ui = scene.ui;
  const [width,height] = scene.uiViewport?.() ?? [1280,720];
  const s = Math.min(width/1210,height/680);
  const w = width/s, h = height/s, cx = w/2, cy = h/2;
  const match = panel && 'classic' in panel ? panel.classic : undefined;
  const bar = (x:number,y:number,a:number,b:number,c:number,opacity=1,r=2) =>
    ui.rect(x*s,y*s,a*s,b*s,{fill:ink(c,opacity),radius:r*s});
  const card = (x:number,y:number,a:number,b:number) => bar(x,y,a,b,0x111a32,.84,11);
  const text = (t:string,x:number,y:number,size:number,c=ivory,align:'left'|'center'|'right'='left') =>
    ui.text(t,x*s,y*s,{size:size*s,color:ink(c),baseline:'middle',align,shadowOffsetY:s,
      shadowColor:ink(0x050c17,.75),weight:.025});
  const team = match?.team === 'mutant' ? coral : blue;
  const phase = match?.phase;
  if (match) {
    // Keep the tower dial and the crown on the central gate unobstructed.
    card(cx-151,13,302,50);
    bar(cx-149,15,95,46,0x19526a,.51,9);
    bar(cx+54,15,95,46,0x823844,.41,9);
    text(String(match.blue),cx-75,38,24,blue,'center');
    text(String(match.red),cx+75,38,24,coral,'center');
    text(match.clock,cx,43,22,ivory,'center');
    text('第 '+match.round+' / '+match.total+' 局',cx,24,11,ivory,'center');
    text('人类',cx-117,29,13,blue,'center');
    text(String(match.survivors),cx-117,47,15,ivory,'center');
    text('幽灵',cx+117,29,13,coral,'center');
    text(String(match.infected),cx+117,47,15,ivory,'center');
    const rx=87, ry=87;
    card(rx-56,160,112,29);
    text(match.map,rx,174,15,ivory,'center');
    if(phase==='prepare'){
      const choice=view.match?.bio;
      card(22,197,207,34);
      bar(29,203,22,22,0x355866,.95,5);
      text('Y',40,214,14,mint,'center');
      text(choice===undefined?'选择生化角色':bioNames[choice]!,60,214,14,ivory);
    }
    ui.circle(rx*s,ry*s,69*s,{fill:ink(0x0a2232,.76),stroke:ink(0xf4e4ba,.6),borderWidth:s});
    ui.circle(rx*s,ry*s,35*s,{fill:ink(0,0),stroke:ink(0xbde7e7,.3),borderWidth:s});
    for (const sign of [-1,1]) {
      ui.line(rx*s,ry*s,(rx+sign*43)*s,(ry-51)*s,{thickness:s,color:ink(0xa8fcf0,.45)});
    }
    for (let i=0; i<match.radar.length; i+=3) {
      const x=rx+match.radar[i]!*65, y=ry+match.radar[i+1]!*65, kind=match.radar[i+2]!;
      if (kind===4) {
        ui.circle(x*s,y*s,6*s,{fill:ink(0x322538),stroke:ink(mint),borderWidth:s});
        ui.circle(x*s,y*s,3.8*s,{fill:ink(amber)});
      } else if (kind===3) ui.rect((x-4)*s,(y-4)*s,8*s,8*s,{fill:ink(0,0),stroke:ink(amber),borderWidth:1.5*s});
      else if (kind===1) {
        ui.circle(x*s,y*s,8*s,{fill:ink(0x103029,.95),stroke:ink(mint),borderWidth:s});
        bar(x-5,y-1.5,10,3,mint);
        bar(x-1.5,y-5,3,10,mint);
      } else ui.circle(x*s,y*s,(kind?4:3)*s,{fill:ink(kind===0?team:coral)});
    }
    ui.circle(rx*s,ry*s,4*s,{fill:ink(ivory)});
    const summary = phase === 'end' || phase === 'result';
    if (phase==='end' && view.match) {
      const rows=standings(view.match.members,phase);
      const mine=rows.find(r=>r.id===0)!;
      const tied=rows.some(r=>r.id!==mine.id&&r.rank===mine.rank);
      const shared=rows.filter(r=>r.mvp).length>1;
      const left=cx-376, top=cy-195, mid=left+154, list=left+306;
      bar(left,top,752,390,0x121931,.96,16);
      bar(list,top+17,428,356,0x282f4a,.95,10);
      text(match.map+'    /    '+match.round+' 局',mid,top+43,16,amber,'center');
      text(match.title,mid,top+88,28,ivory,'center');
      text('人类   '+match.blue,mid-59,top+128,18,blue,'center');
      text('–',mid,top+128,16,ivory,'center');
      text(match.red+'   感染者',mid+60,top+128,18,coral,'center');
      bar(left+26,top+164,256,1,0x58617d);
      text('个人排名    '+(tied?'并列':'')+'第 '+mine.rank+' 名',mid,top+197,18,mint,'center');
      text((mine.mvp?'MVP   ':'')+mine.score+' 分',mid,top+244,32,amber,'center');
      const stats=[['击退',mine.frags],['同化',mine.tags],['胜局奖励',mine.bonus]] as const;
      stats.forEach(([label,n],i)=>{
        const x=mid+81*(i-1);
        text(label,x,top+302,14,0xbccde6,'center');
        text(String(n),x,top+334,20,ivory,'center');
      });
      const cols=[29,61,220,276,332,391];
      ['名次','队员','击退','同化','奖励','总分'].forEach((label,i)=>
        text(label,list+cols[i]!,top+37,14,0xbccde6,i===1?'left':'center'));
      rows.forEach((row,i)=>{
        const y=top+65+i*26, rgb=row.mvp?amber:row.id===0?blue:ivory;
        if(!row.id||i%2===0)bar(list+6,y-12,416,24,row.id?0x141c36:0x255677,row.id ? .45 : .86,5);
        text(String(row.rank),list+cols[0]!,y,14,rgb,'center');
        text(row.id?'陪练 '+(row.id+1):'我',list+cols[1]!,y,15,rgb);
        if(row.mvp)text(shared?'并列 MVP':'MVP',list+158,y,13,amber,'center');
        [row.frags,row.tags,row.bonus,row.score].forEach((n,k)=>
          text(String(n),list+cols[k+2]!,y,k===3?16:14,k===3?rgb:ivory,'center'));
      });
      card(cx-256,cy+208,512,40);
      text('B 日轮古庭   /   N 月岭庄园   /   M 雾铃街   /   H 寂静村   /   L 风车港',cx,cy+228,16,mint,'center');
    } else if (phase==='result') {
      card(cx-206,88,412,118);
      text(match.title,cx,117,27,amber,'center');
      text(match.hint,cx,150,16,ivory,'center');
      text('击退 '+match.frags+'     同化 '+match.tags+'     下一局  '+match.clock,cx,182,16,mint,'center');
    } else if (summary) {
      card(cx-218,cy-101,436,202);
      text(match.title,cx,cy-53,32,amber,'center');
      text(match.hint,cx,cy-8,17,ivory,'center');
      text('击退 '+match.frags+'     同化 '+match.tags,cx,cy+27,16,team,'center');
      text(phase==='end'?'B 日轮古庭   /   N 月岭庄园   /   M 雾铃街   /   H 寂静村   /   L 风车港':'下一局  '+match.clock,cx,cy+68,16,mint,'center');
    } else {
      const message=match.title||(view.match?lastStand(view.match,0):'');
      if (message) {
        card(w-230,15,214,34);
        text(message,w-123,32,15,amber,'center');
      }
      if (match.notice) {
        const span=Math.max(176,match.notice.length*16+28);
        card(w-16-span,message?55:15,span,34);
        text(match.notice,w-16-span/2,message?72:32,15,ivory,'center');
      }
      const span=Math.max(166,match.hint.length*15+32);
      card(cx-span/2,h-54,span,31);
      text(match.hint,cx,h-39,14,ivory,'center');
    }
    if (view.match?.playerHit) {
      for (const x of [-1,1]) for (const y of [-1,1]) {
        ui.line((cx+x*9)*s,(cy+y*9)*s,(cx+x*17)*s,(cy+y*17)*s,{color:ink(amber),thickness:3*s});
      }
    }
    if (view.match?.members[0]?.flash) {
      for (const x of [0,w-10]) bar(x,0,10,h,coral,.68);
    }
  } else {
    card(cx-165,18,330,58);
    text(panel?.hud.wave.label ?? '实验室',cx,36,17,ivory,'center');
    text(panel?.hud.wave.goal ?? view.wave.phase,cx,59,15,amber,'center');
  }
  const watched=view.match?.members[view.match.watch];
  if (watched?.infected && !watched.mother && watched.growth!==undefined && phase==='fight'){
    const level=watched.growth;
    card(22,h-144,210,38);
    text(level===2?'进化体':'进化  '+level+' / 2',38,h-125,16,level===2?amber:mint);
    for(let i=0;i<2;i++){
      const x=153+i*43,y=h-125;
      ui.circle(x*s,y*s,12*s,{fill:ink(i<level?0x624528:0x26364e),stroke:ink(i<level?amber:0x677891),borderWidth:s});
      for(let j=0;j<5;j++){
        const a=j*2*Math.PI/5;
        ui.line(x*s,y*s,(x+7*Math.sin(a))*s,(y-7*Math.cos(a))*s,{color:ink(i<level?amber:0x758aa6),thickness:3*s});
      }
    }
  }
  const hp = Math.max(0,Math.ceil(watched?.hp??view.hp));
  card(22,h-98,265,76);
  text(match?.team === 'out' ? '观战' : match?.team === 'mutant' ? (watched?.mother?'母体':watched?.growth===2?'进化体':'幽灵') : '人类',38,h-74,16,team);
  text(hp+' HP',267,h-74,22,ivory,'right');
  bar(38,h-53,229,9,0x40516a);
  const vitality=hp/(watched?.maxHp??view.maxHp);
  bar(38,h-53,229*vitality,9,vitality<.3?coral:team);
  bar(38,h-37,229*(match ? match.ready : view.infection/100),4,match?mint:coral);

  const kit = panel?.hud.kit;
  if (kit && (!match || match.team === 'human')) {
    card(w-284,h-124,262,102);
    text(kit.name,w-262,h-101,16);
    text(kit.ammo,w-41,h-73,22,amber,'right');
    // One pip per model in this slot, beside the key that steps through them.
    const row=racks[kit.slot-1]!;
    const pips=w-41-row.length*19+4;
    text('G',pips-15,h-101,13,0xa9b6c4);
    row.forEach((id,i)=>bar(pips+i*19,h-104,15,6,id===kit.model?amber:0x4d5f77));
    for (let i=1; i<=6; i++) {
      const x=w-262+(i-1)*37;
      bar(x,h-54,32,22,i===kit.slot?amber:0x374960);
      text(String(i),x+16,h-43,14,i===kit.slot?0x142135:ivory,'center');
    }
    if (kit.action) {
      card(cx-75,cy+50,150,40);
      text(kit.action,cx,cy+67,15,amber,'center');
      bar(cx-60,cy+81,120*kit.progress,3,amber);
    }
  }
  if (scene.pointerLocked?.()===false && phase!=='end' && phase!=='result') {
    card(cx-146,cy-23,292,46);
    text('单击进入游戏   ·   Esc 退出',cx,cy,17,ivory,'center');
  } else if (hp && match?.team!=='out' && phase!=='end' && phase!=='result') {
    const gap=(match?.focus?3:6)+(match?.combo??0)*8;
    ui.crosshair(width/2,height/2,{gap:gap*s,armLength:8*s,thickness:3.5*s,color:ink(0x08141d,.83)});
    ui.crosshair(width/2,height/2,{gap:gap*s,armLength:8*s,thickness:1.5*s,color:ink(0xfffbe1)});
  }
}
