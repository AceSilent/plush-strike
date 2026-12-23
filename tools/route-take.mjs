import assert from 'node:assert/strict';

// Each sample is one ordinary relative look delta. Integer deltas add up
// exactly, including at the end of a turn, just like a recorded mouse drag.
function turn(t,start,end,total){
  const angle=t=>{
    const u=Math.max(0,Math.min(1,(t-start+1)/(end-start+1)));
    return Math.round(total*u*u*(3-2*u));
  };
  return angle(t)-angle(t-1);
}

function sun(t,a){
  // From spawn move left, climb the west stair, then face across the court.
  if(t<=141)a.moveX=-1;
  if((t>141&&t<=337)||(t>=413&&t<=675))a.moveZ=-1;
  a.lookX=turn(t,338,412,483)+turn(t,665,696,-410);
  a.lookY=turn(t,338,412,75)+turn(t,532,578,57)+turn(t,654,696,-100);
  // Keep the chase camera through the last jump to check pennant clearance.
  // Two stone caps to the dial. Run across it, then jump via the red cap.
  if([427,467,506,584,635].includes(t))a.jump=true;
}
function moon(t,a){
  // Run in from the gate. Arc right across the two garden beds, then turn
  // back toward the house from the veranda to show its defensive sightline.
  if(t<=267)a.moveZ=-1;
  a.lookX=turn(t,117,164,524)+turn(t,270,367,-792);
  a.lookY=turn(t,60,164,85)+turn(t,270,367,-70);
  if([157,195,229].includes(t))a.jump=true;
}
function street(t,a){
  // Walk left from the gate to the west stairs. Jump the lane, take six
  // ticks to settle on each roof, and follow the elevated east walkway.
  // Walk around the foot of the side stair before lining up with the roof.
  if(t<=47||(t>=77&&t<=89))a.moveX=-1;
  if((t>=48&&t<=76)||(t>=90&&t<=257)||(t>=264&&t<=348)||(t>=355&&t<=489))a.moveZ=-1;
  // Step aside for the teammate at the east hold before looking back.
  if(t>=491&&t<=499)a.moveX=-1;
  a.lookX=turn(t,264,305,524)+turn(t,495,570,920);
  a.lookY=turn(t,90,180,70)+turn(t,495,570,31);
  if(t===224||t===313)a.jump=true;
}

function village(t,a){
  // Two running jumps to the loading bay and the half landing. The narrow
  // left flank gets us around the corner without colliding with the box.
  if(t<=24||(t>=124&&t<=139))a.moveX=-1;
  if((t>=25&&t<=123)||(t>=140&&t<=234)||(t>=392&&t<=470))a.moveZ=-1;
  if(t>=235&&t<=301)a.moveX=1;
  if(t===43||t===93)a.jump=true;
  // Sweep past the tower, cross the roof and look back at the shop.
  a.lookX=turn(t,302,390,1220)+turn(t,452,500,171);
  a.lookY=turn(t,1,49,62)+turn(t,118,160,-38)+turn(t,190,236,50)+turn(t,333,410,67);
}

export function routeTake(stage){
  const first=[400,80,100,26][stage];
  const stops=new Map(stage===3?[
    [14,'spawn'],[26,'approach'],[60,'leap'],[68,'step1'],[92,'slab'],[110,'second'],
    [118,'step2'],[140,'corner'],[200,'stair'],[234,'roof'],[300,'cross'],[326,'tower'],
    [356,'sweep'],[392,'deck'],[464,'edge'],[504,'arrival'],
  ]:stage===2?[
    [14,'spawn'],[60,'west'],[100,'approach'],[144,'stair'],[198,'roof'],
    [242,'leap'],[262,'step1'],[288,'turn'],[332,'second'],[354,'step2'],
    [378,'cross'],[442,'bridge'],[490,'deck'],[534,'sweep'],[578,'arrival'],
  ]:stage?[
    [14,'spawn'],[80,'approach'],[140,'turn'],[174,'leap'],[184,'step1'],
    [212,'second'],[222,'step2'],[248,'cross'],[266,'deck'],[338,'sweep'],[378,'arrival'],
  ]:[
    [14,'spawn'],[400,'approach'],[446,'leap'],[464,'step1'],[486,'second'],
    [502,'step2'],[524,'cross'],[546,'center'],[602,'vault'],[620,'step3'],
    [654,'bridge'],[698,'arrival'],
  ]);
  // Inclusive at 30 fps: five seconds each for the two courts, eight for
  // the longer rooftop walk. All approaches are still played at 60 Hz.
  const command=[sun,moon,street,village][stage];
  const inputs=Array.from({length:first+(stage>=2?478:298)},(_,i)=>{
    const t=i+1;
    const a={live:true,moveX:0,moveZ:0,lookX:0,lookY:0,zoom:0};
    if(t===1)a.camera=true;
    command(t,a);
    return a;
  });
  return {first,inputs,stops,seed:stage===2?4:11};
}

// Check the server's actual landings. A mistimed jump must not produce a
// plausible-looking movie from the floor or the wrong side of the tower.
const landings=[
  new Map([[464,[-7.45,2.5,-2.86]],[502,[-4.31,2.75,-3.24]],
    [541,[-1.08,3,-3.64]],[617,[5.21,3.5,-4.41]],[670,[9.59,3.75,-4.96]]]),
  new Map([[184,[4.05,1,1.96]],[222,[7.05,2,1.96]],[262,[10.38,2.5,1.97]]]),
  new Map([[198,[-5,3.25,2.5]],[257,[-5,3.75,-2.42]],[263,[-5,3.75,-2.42]],
    [348,[.74,4,-4.49]],[354,[.74,4,-4.49]],[381,[2.99,4,-4.49]],
    [441,[7.99,4,-4.48]],[490,[11.99,4,-4.47]],[578,[12,4,-5.22]]]),
  new Map([[68,[-1.5,1.125,5.33]],
    [118,[-1.5,2.25,1.17]],[139,[-2.83,2.25,.75]],[200,[-2.83,3.25,-4.33]],
    [234,[-2.83,4.25,-7.17]],[301,[2.75,4.25,-7.17]],[504,[-.6,4.25,-1.5]]]),
];
export function checkLanding(game,stage,tick){
  if(stage===3&&(tick===60||tick===110)){
    const p=game.frame().members[0];
    assert.ok(!p.grounded&&Math.abs(p.y-(tick===60?1.26:2.39))<.025,'Jump arc at '+tick);
    assert.equal(game.personal(0).first,false);
    return;
  }
  const at=landings[stage].get(tick);
  if(!at)return;
  const [x,y,z]=at,p=game.frame('collision').members[0];
  assert.ok(p.y===y&&Math.hypot(p.x-x,p.z-z)<.1,'Missed landing at tick '+tick);
  if(stage===2){
    assert.equal(p.grounded,true,'Expected solid footing at '+tick);
    if([263,354,490,578].includes(tick))assert.equal(p.speed,0,'Expected pause at '+tick);
    if(tick===578)assert.ok(p.fx<-.9&&p.fz>0,'Expected a view back over the street');
  }
  if(stage===3){
    assert.equal(p.grounded,true,'Expected a village landing at '+tick);
    if(tick===504){
      assert.equal(p.speed,0);
      assert.ok(p.fx<-.8&&p.fz>.45,'Expected the rooftop view back toward the shop');
    }
  }
  assert.equal(game.personal(0).first,false,'Unexpected view at tick '+tick);
}
