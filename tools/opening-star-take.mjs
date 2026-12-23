import assert from 'node:assert/strict';

// One occupied seat. Advance from the start of the round to preserve
// the bots' routes and star placement before the first recorded frame.
const stage=2, seed=288, first=1260, last=1738;
function drag(t,from,to,pixels){
  const position=i=>{
    const u=Math.max(0,Math.min(1,(i-from+1)/(to-from+1)));
    return Math.round(pixels*u*u*(3-2*u));
  };
  return position(t)-position(t-1);
}

function command(t){
  const a={live:true,zoom:0,moveX:0,moveZ:0,lookX:0,lookY:0};
  if(t<=24)a.moveZ=-1;
  else if(t<=81)a.moveX=-1;
  else if(t<=181)a.moveZ=-1;

  // At the dyer's, follow the mother and then drop into the west alley.
  a.lookX=drag(t,1215,1292,123)+drag(t,1322,1378,-647)+drag(t,1415,1451,-610);
  a.lookY=drag(t,1364,1428,336)+drag(t,1429,1451,-297)+drag(t,1452,1475,-39);
  if(t>=1379&&t<=1422)a.moveZ=-1;
  if(t===1452)a.fire=true;

  // Pass the runner, clear the stair and jump onto the crate. Follow
  // the star with the camera and step off the crate to collect it.
  a.lookX+=drag(t,1505,1541,-437)+drag(t,1557,1599,-523)+drag(t,1668,1704,48);
  a.lookY+=drag(t,1510,1540,-30)+drag(t,1550,1590,43)+drag(t,1593,1627,208)
    +drag(t,1627,1651,116)+drag(t,1653,1699,-330);
  if(t>=1465&&(t<1649||t>=1660))a.moveZ=-1;
  if(t>=1465&&t<1473)a.moveX=-1;
  if(t===1529){a.jump=true;a.dash=true;}
  if(t===1601||t===1682)a.jump=true;
  // Pull back for the crown, then land in first person.
  if(t===1671||t===1720)a.camera=true;
  return a;
}

export function starTake(){
  const inputs=Array.from({length:last},(_,i)=>command(i+1));
  const stops=new Map([
    [1260,'mother'],[1340,'turned'],[1428,'drop'],[1448,'runner'],
    [1456,'tag'],[1548,'leap'],[1620,'approach'],[1636,'star'],
    [1650,'close'],[1668,'evolved'],[1680,'edge'],[1700,'crown'],[1726,'land'],[1738,'team'],
  ]);
  return {stage,seed,first,inputs,stops};
}

export function checkStar(game,tick){
  if(tick<first)return;
  const frame=game.frame(), {eye,dir,first:fp,watch}=game.personal(0);
  const p=frame.members[0], runner=frame.members[3];
  const star=frame.stars.find(s=>s.owner===2);
  assert.ok(frame.stage===stage&&frame.tick===tick&&frame.phase==='fight');
  assert.equal(fp,tick<1671||tick>=1720,'Unexpected camera at '+tick);
  assert.ok(watch===0&&p.hp>0&&!p.mother,'Lost the street route at '+tick);
  assert.equal(p.infected,tick>=1332);
  assert.equal(p.tags,Number(tick>=1452));
  assert.equal(p.growth,tick<1452?0:tick<1662?1:2);
  assert.equal(p.maxHp,tick<1332?100:tick<1662?2000:3000);
  if(tick===1451||tick===1452){
    assert.ok(p.grounded&&p.y===0&&runner.infected===(tick===1452));
    assert.equal(p.swing,tick===1452?21:0);
  }
  if(tick===1548)assert.ok(!p.grounded&&p.dash>0&&p.y>1.5);
  if(tick>=1610&&tick<=1656){
    assert.ok(star&&star.y===0,'Missing alley star at '+tick);
    const x=star.x-eye.x, y=star.y+.77-eye.y, z=star.z-eye.z;
    const distance=Math.hypot(x,y,z);
    assert.ok(dir.x*x+dir.y*y+dir.z*z>.99*distance,'Star off centre at '+tick);
    if(tick===1640)assert.ok(p.grounded&&p.y===1&&distance<2.2);
  }
  if(tick===1661)assert.ok(star&&!p.grounded&&p.hp===289);
  if(tick===1662)assert.ok(!star&&p.grounded&&p.bloom===45&&p.hp===1289);
  if(!fp)assert.ok(Math.hypot(eye.x-p.x,eye.y-p.y-1.44,eye.z-p.z)>3.5,'Blocked crown view at '+tick);
  if(tick===1700)assert.ok(p.bloom>0&&!p.grounded&&p.y>1.5);
  if(tick===last)assert.ok(p.grounded&&p.y===0&&p.z< -2.7&&runner.infected&&runner.hp>0);
}
