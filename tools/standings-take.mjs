import assert from 'node:assert/strict';
import {encodeFrame,practiceSkins} from '../online/frames.mjs';

// Keep the expected rows independent of the ranking routine used by the UI.
// A tied score skips places, including when more than two seats share it.
function expectedRows(members,id){
  return [...members].sort((a,b)=>b.score-a.score||a.id-b.id).map(m=>{
    const rank=1+members.filter(other=>other.score>m.score).length;
    return {rank,name:m.name,score:m.score,me:m.id===id,mvp:rank===1&&m.score>0};
  });
}

async function inspect(p,expected,host){
  const result=await p.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    const panel=document.querySelector('#pause.final');
    const rect=panel.getBoundingClientRect();
    const rows=Array.from(document.querySelectorAll('#ranks .rankRow'),row=>{
      const number=selector=>Number.parseInt(row.querySelector(selector).textContent.trim(),10);
      return {
        rank:number('.rankNumber'),name:row.querySelector('.rankName').textContent.trim(),
        score:number('.totalPoints'),me:row.classList.contains('me'),mvp:!!row.querySelector('.rankBadge'),
      };
    });
    return {
      rows,again:document.querySelector('#again').getClientRects().length>0,
      width:innerWidth,body:document.body.scrollWidth,root:document.documentElement.scrollWidth,
      left:rect.left,right:rect.right,overflow:panel.scrollWidth-panel.clientWidth,
    };
  });
  assert.deepEqual(result.rows,expected);
  assert.equal(result.again,host);
  const {width,body,root,left,right,overflow}=result;
  assert.ok(body<=width+1&&root<=width+1&&left>=-1&&right<=width+1&&overflow<=1,
    'Final panel exceeds viewport '+JSON.stringify({width,body,root,left,right,overflow}));
}

export async function captureStandings({p,RoomGame,shot}){
  const viewport={width:1600,height:900};
  const idle=new Map();
  let serial=0;
  // These are the two seed-1 finals checked by test-standings.mjs. Attach
  // names only after the AI simulation to leave the entire match intact.
  for(const [stage,ticks,hash,views] of [
    [2,24040,'60f10dc6',[[0,'street-tie'],[3,'street-guest']]],
    [1,24668,'7e767119',[[0,'moon-end']]],
  ]){
    const game=RoomGame.cornersReplay(stage,1);
    try{
      for(let i=1;i<ticks;i++)game.step(idle);
      assert.notEqual(game.frame().phase,'end');
      game.step(idle);
      const frame=game.frame();
      assert.equal(frame.phase,'end');
      assert.equal(frame.tick,ticks);
      assert.equal(game.hash(),hash);
      assert.equal(frame.members.length,12);
      for(const m of frame.members){
        m.name=m.id===0?'紫罗兰':'陪练 '+(m.id+1);
        m.skin=practiceSkins[m.id];
      }
      const packed=encodeFrame(frame);
      for(const [id,file] of views){
        const expected=expectedRows(frame.members,id);
        if(stage===2)assert.deepEqual(expected.slice(0,3).map(r=>[r.name,r.rank,r.score]),
          [['紫罗兰',1,21],['陪练 7',1,21],['陪练 4',3,20]]);
        else assert.deepEqual(expected.filter(r=>r.mvp).map(r=>r.name),['陪练 5']);
        const players=frame.members.filter(m=>m.id===0||m.id===id)
          .map(({id,name,skin})=>({id,name,skin,online:true,ready:true}));
        const seat={type:'seat',id,code:'STUDIO',token:'local-'+id};
        const room={type:'room',host:0,players,code:seat.code,running:true,serial:++serial,stage};
        const msg={type:'frame',frame:packed,personal:game.personal(id),ack:0,serial};
        // A fresh serial clears the prior table and the interpolation
        // history before showing the next seat's view of the same final.
        await p.evaluate(({seat,room,msg,time})=>{
          window.setTick(time);
          window.playRecord(seat);
          window.playRecord(room);
          window.setTick(time+100);
          window.playRecord(msg);
          window.setTick(time+152);
        },{seat,room,msg,time:5000+serial*500000+ticks*1000/60});
        await p.waitForFunction(()=>document.querySelector('#pause.final')&&
          document.querySelectorAll('#ranks .rankRow').length===12,null,{timeout:10000});
        await p.waitForTimeout(400);
        await inspect(p,expected,id===0);
        await shot(file);
        for(const [width,height] of [[1280,720],[390,840]]){
          await p.setViewportSize({width,height});
          await inspect(p,expected,id===0);
        }
        await p.setViewportSize(viewport);
      }
    }finally{
      game.dispose();
      await p.setViewportSize(viewport);
    }
  }
}
