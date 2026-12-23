import assert from 'node:assert/strict';

// All three seats are occupied from tick 1. The server picks Camellia as
// one of the two initial hosts. The camera always belongs to Night Raven.
export const reactionPlayers=[
  {id:0,skin:1,name:'夜鸦',online:true,ready:true},
  {id:1,skin:0,name:'紫罗兰',online:true,ready:true},
  {id:2,skin:7,name:'山茶',online:true,ready:true},
];
const stage=1,seed=18,first=1020,last=1378;
function turn(t,first,last,angle){
  const at=n=>{
    const s=Math.max(0,Math.min(1,(n-first+1)/(last-first+1)));
    return Math.round(angle*s*s*(3-2*s));
  };
  return at(t)-at(t-1);
}
const idle=()=>({live:true,moveX:0,moveZ:0,zoom:0,lookX:0,lookY:0});
function command(t){
  const lens=idle(),v=idle(),s=idle();
  if(t===1)lens.slot6=true;
  // Walk the three characters from their real spawns onto the south
  // apron, then hold the composition until the rest of the team is clear.
  if(t<=10)lens.moveZ=1;
  if(t<=127)v.moveX=-1;
  if(t>127&&t<=157)v.moveZ=-1;
  if(t<=82)s.moveX=1;
  if(t>82&&t<=124)s.moveZ=1;

  // Close in, pause for eye contact, and let Camellia enter from the
  // right. No seat moves between tick 1184 and the first second of play.
  if(t>=1025&&t<=1033)lens.moveZ=-1;
  lens.lookY=turn(t,180,240,30)+turn(t,1018,1054,-8);
  v.lookX=turn(t,180,260,968)+turn(t,1128,1165,-90);
  s.lookX=turn(t,180,260,-726)+turn(t,1144,1184,-82);
  if(t>=1113&&t<=1128)s.moveZ=-1;

  // Violet steps back and then left, keeping both faces clear as the
  // camera follows her and Camellia starts to close the gap.
  if(t>=1260&&t<=1264)v.moveZ=1;
  if(t>=1270&&t<=1275)v.moveX=1;
  if(t>=1278&&t<=1284)lens.moveZ=1;
  if(t>=1285&&t<=1287)lens.moveX=-1;
  if(t>=1300&&t<=1302)s.moveZ=-1;
  return new Map([[0,lens],[1,v],[2,s]]);
}
export function reactionTake(){
  const inputs=Array.from({length:last},(_,i)=>command(i+1));
  const stops=new Map([
    [1020,'approach'],[1090,'friendly'],[1120,'join'],[1172,'pair'],
    [1198,'before'],[1200,'change'],[1206,'notice'],[1216,'startle'],
    [1232,'look'],[1256,'hold'],[1264,'back'],[1276,'aside'],
    [1304,'closer'],[1378,'rest'],
  ]);
  return {stage,seed,first,inputs,stops};
}

const range=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const facing=(a,b)=>(a.fx*(b.x-a.x)+a.fz*(b.z-a.z))/range(a,b);

// Keep both heads inside the 16:9 picture with room for the hood and hair.
// Test camera-space coordinates with the seat's actual pitch and lens.
function project(view,p,tick){
  const {eye,dir,fov}=view;
  const dx=p.x-eye.x,dy=p.y+(p.mother?1.49:1.35)-eye.y,dz=p.z-eye.z;
  const depth=dx*dir.x+dy*dir.y+dz*dir.z;
  const halfHeight=depth*Math.tan(fov*Math.PI/360);
  const x=.5+dx*9/(32*halfHeight);
  const y=.5-(-dir.z*dy+dir.y*dz)/(2*halfHeight);
  assert.ok(depth>1.75&&depth<3.42&&x>.16&&x<.82&&y>.27&&y<.56,
    'Head out of shot at '+tick+' for seat '+p.id);
  return x;
}

export function checkReaction(game,tick,field){
  if(tick<first)return;
  const f=game.frame(),view=game.personal(0);
  assert.equal(f.stage,stage);
  assert.equal(f.tick,tick);
  assert.equal(f.phase,tick<1200?'prepare':'fight');
  assert.ok(view.first&&view.watch===0&&Math.abs(view.dir.x)<1e-6);
  const [lens,v,s,...others]=f.members;
  assert.ok(!lens.infected&&!v.infected&&lens.hp===100&&v.hp===100);
  assert.equal(s.mother,tick>=1200);
  assert.equal(s.infected,tick>=1200);
  assert.equal(s.hp,tick<1200?100:5000);
  assert.equal(s.change,tick<1200?0:Math.max(0,1239-tick));
  for(const p of [lens,v,s]){
    assert.ok(p.grounded&&p.y===0&&Math.abs(p.x)<2&&p.z>11&&p.z<15);
    assert.ok(others.every(o=>range(p,o)>3.4),'Another player entered the shot at '+tick);
  }
  // A supplied Field also verifies visibility against every solid, using
  // precisely the segment endpoints the room supplies for the three eyes.
  if(field){
    const eyes=[view.eye,game.personal(1).eye,game.personal(2).eye];
    for(const [a,b] of [[0,1],[0,2],[1,2]]){
      const from=eyes[a],to=eyes[b];
      const delta={x:to.x-from.x,y:to.y-from.y,z:to.z-from.z};
      assert.equal(field.clip(from,delta,1,.25),1,'Blocked view at '+tick);
    }
  }
  assert.ok(project(view,s,tick)-project(view,v,tick)>.26,'Overlapping faces at '+tick);
  if(tick<=1112)assert.ok(facing(v,lens)>.995&&range(v,lens)<range(v,s)+.5);
  if(tick>=1184&&tick<1260){
    assert.ok(lens.speed===0&&v.speed===0&&s.speed===0);
    assert.ok(range(v,s)>1.32&&range(v,s)<1.39);
    assert.ok(facing(v,s)>.63&&facing(v,s)<.66);
  }
  if(tick===1264)assert.ok(v.speed>4.9&&v.z<11.7);
  if(tick===last)assert.ok(range(v,s)>1.8&&v.speed===0&&s.speed===0);
}
