import assert from 'node:assert/strict';

// Two occupied seats from the first step. Seat 0 supplies the picture and
// seat 1 is the teammate. The rest of the room plays normally.
export const duetPlayers=[
  {id:0,skin:1,name:'夜鸦',online:true,ready:true},
  {id:1,skin:0,name:'紫罗兰',online:true,ready:true},
];

function turn(t,start,end,amount){
  const angle=t=>{
    const s=Math.max(0,Math.min(1,(t-start+1)/(end-start+1)));
    return Math.round(amount*s*s*(3-2*s));
  };
  return angle(t)-angle(t-1);
}
const first=720;
const idle=()=>({live:true,moveX:0,moveZ:0,zoom:0,lookX:0,lookY:0});
// Real spawns differ by map. Walk both players to the open gate apron
// and let the other ten players finish climbing to their holds.
function command(stage,tick){
  const lens=idle(),violet=idle(),t=tick-first;
  if(tick===1)lens.slot6=true;
  if(stage){
    if(tick<=9)lens.moveX=1;
    if(tick>9&&tick<=16)lens.moveZ=1;
    if(tick<=117)violet.moveX=-1;
    if(tick>117&&tick<=133)violet.moveZ=-1;
  }else{
    if(tick<=30)violet.moveX=1;
    if(tick>30&&tick<=55)violet.moveZ=1;
  }

  // The two runs face opposite ways. Match the runner's pace with a
  // lateral walk and follow the arc of the jump with a relative look.
  const side=stage?-1:1;
  lens.lookY=turn(tick,150,220,11)+turn(t,17,51,34)+turn(t,90,110,-117)
    +turn(t,111,134,117)+turn(t,164,194,-34);
  violet.lookX=turn(tick,150,220,930)+turn(t,16,43,stage?-145:362)
    +turn(t,stage?44:48,79,stage?-1309:-768)+turn(t,137,169,stage?-547:500)+turn(t,191,220,-174);
  if(t>=23&&t<=37)lens.moveZ=1;
  if(t>=38&&t<38+(stage?14:7))lens.moveX=-side;
  if(t>=34&&t<=47)violet.moveX=side;
  if(t>=80&&t<134)violet.moveZ=-1;
  if(t>=80-2*side&&t<134-2*side)lens.moveX=side;
  if(t===92)violet.jump=true;
  if(t>=169&&t<=186)violet.moveZ=-1;
  if(t>=180&&t<=185)lens.moveZ=-1;
  if(t>=186&&t<=187)lens.moveX=-1;
  return new Map([[0,lens],[1,violet]]);
}
export function duetTake(stage){
  const inputs=Array.from({length:first+238},(_,i)=>command(stage,i+1));
  const stops=new Map([
    [12,'face'],[40,'slide'],[64,'turn'],[86,'run'],
    [110,'air'],[130,'land'],[180,'approach'],[238,'rest'],
  ].map(([n,k])=>[first+n,k]));
  return {seed:11,first,inputs,stops};
}

// Inspect the actual server frame and both personal views, never adjust
// the pose or place a camera. The same checks cover the archive and live
// capture so a missed stride or an intervening teammate is easy to spot.
export function checkDuet(game,tick){
  if(tick<first)return;
  const t=tick-first,frame=game.frame();
  assert.equal(frame.tick,tick);
  assert.equal(frame.phase,'prepare');
  for(const id of [0,1]){
    const v=game.personal(id),p=frame.members[id];
    assert.equal(v.watch,id);
    assert.ok(v.first&&p.hp>0&&!p.infected);
    assert.ok(Math.hypot(v.eye.x-p.x,v.eye.y-p.y-1.39,v.eye.z-p.z)<1e-6);
    assert.ok(p.fx*v.dir.x+p.fz*v.dir.z>.96);
  }
  const [lens,violet,...others]=frame.members;
  const x=violet.x-lens.x,z=lens.z-violet.z;
  assert.ok(z>1.2&&z<3.6&&Math.abs(x)<z*.55,'Teammate outside frame at '+tick);
  for(const q of others){
    const u=Math.max(0,Math.min(1,(lens.z-q.z)/z));
    assert.ok(Math.hypot(lens.x+u*x-q.x,lens.z-u*z-q.z)>.75,'Obstructed at '+tick);
  }
  assert.equal(lens.y,0);
  if(t===12||t===238)assert.ok(violet.speed===0&&violet.fz>.8&&z<1.6);
  if(t===40)assert.ok(violet.speed>4.9&&Math.abs(violet.fx)>.5);
  if(t===64)assert.ok(frame.stage?violet.fz<-.99:violet.fz>.8);
  if(t===86)assert.ok(lens.speed>4.9&&violet.speed>4.9&&Math.abs(violet.fx)>.99);
  if(t===110)assert.ok(violet.y>1.25&&violet.y<1.3);
  if(t===130)assert.ok(violet.y===0&&violet.speed>4.9);
}
