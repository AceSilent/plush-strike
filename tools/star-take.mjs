import assert from 'node:assert/strict';

// Eight seconds at 30 fps. Simulate the full opening from tick 1 with
// a single occupied seat, including the walk up the west stairs.
const stage=2, seed=288, first=1260, last=1738;
function drag(t,from,to,pixels){
  const position=i=>{
    const u=Math.max(0,Math.min(1,(i-from+1)/(to-from+1)));
    return Math.round(pixels*u*u*(3-2*u));
  };
  return position(t)-position(t-1);
}

function command(t){
  const input={live:true,zoom:0,moveX:0,moveZ:0,lookX:0,lookY:0};
  if(t<=24)input.moveZ=-1;
  else if(t<=81)input.moveX=-1;
  else if(t<=181)input.moveZ=-1;

  // Follow the mother on the roof, look over the edge, then catch the
  // runner in the alley. Sidestep to let the new teammate pass.
  input.lookX=drag(t,1215,1292,123)+drag(t,1314,1378,-647)+drag(t,1415,1451,-524);
  input.lookY=drag(t,1364,1428,336)+drag(t,1429,1451,-297)+drag(t,1452,1475,-39);
  if(t>=1379&&t<=1422)input.moveZ=-1;
  if((t>=1384&&t<=1389)||(t>=1451&&t<=1463))input.moveX=1;
  if(t>=1449&&t<=1454)input.fire=true;

  // Dash-jump onto the side of the stairs. Pause just outside pickup
  // range as the star turns to face us, then join the runner downstairs.
  input.lookX+=drag(t,1486,1534,-524)+drag(t,1527,1573,-522)+drag(t,1561,1590,180)
    +drag(t,1626,1676,-149)+drag(t,1694,1737,37);
  input.lookY+=drag(t,1502,1545,-42)+drag(t,1557,1598,155)+drag(t,1611,1629,38)
    +drag(t,1630,1677,-205)+drag(t,1681,1728,47);
  if(t>=1459&&(t<=1599||t>=1615))input.moveZ=-1;
  if(t===1516){input.dash=true;input.jump=true;}
  // Use the actual camera toggle to show the crown and landing, then
  // return to the first-person view before entering the alley.
  if(t===1639||t===1696)input.camera=true;
  return input;
}

export function starTake(){
  const inputs=Array.from({length:last},(_,i)=>command(i+1));
  const stops=new Map([
    [1260,'mother'],[1318,'turned'],[1428,'drop'],[1448,'runner'],
    [1454,'tag'],[1534,'leap'],[1588,'approach'],[1602,'star'],
    [1622,'close'],[1630,'evolved'],[1652,'edge'],[1666,'crown'],[1688,'land'], [1728,'team'],
  ]);
  return {stage,seed,first,inputs,stops};
}

// Inspect the public post-step frame only. One conversion and a star,
// in that order, must account for both increments of the growth meter.
export function checkStar(game,tick){
  if(tick<first)return;
  const frame=game.frame(), {eye,dir,first:fp,watch}=game.personal(0);
  const p=frame.members[0], runner=frame.members[3];
  const star=frame.stars.find(s=>s.owner===2);
  assert.ok(frame.stage===stage&&frame.tick===tick&&frame.phase==='fight');
  assert.equal(fp,tick<1639||tick>=1696,'Unexpected camera at '+tick);
  assert.ok(watch===0&&p.hp>0&&!p.mother,'Lost the street route at '+tick);
  assert.equal(p.infected,tick>=1304);
  assert.equal(p.tags,Number(tick>=1449));
  assert.equal(p.growth,tick<1449?0:tick<1625?1:2);
  assert.equal(p.maxHp,tick<1304?100:tick<1625?2000:3000);
  if(tick===1448||tick===1449){
    assert.ok(p.grounded&&p.y===0&&runner.infected===(tick===1449));
    assert.equal(p.swing,tick===1449?21:0);
  }
  if(tick===1534)assert.ok(!p.grounded&&p.dash>0&&p.y>1.5);
  if(tick>=1588&&tick<=1624){
    assert.ok(star&&star.y===3.25&&p.y===star.y&&p.grounded,'Missed rooftop star at '+tick);
    const x=star.x-eye.x, y=star.y+.77-eye.y, z=star.z-eye.z;
    const distance=Math.hypot(x,y,z);
    assert.ok(dir.x*x+dir.y*y+dir.z*z>.99*distance,'Star off centre at '+tick);
    if(tick===1602)assert.ok(distance<2&&p.speed<.05);
  }
  if(tick===1624)assert.equal(p.hp,601);
  if(tick===1625)assert.ok(!star&&p.bloom===45&&p.hp===1601);
  if(tick===last)assert.ok(p.grounded&&p.y===0&&p.z< -5&&runner.infected&&runner.hp>0);
}
