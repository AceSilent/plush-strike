import assert from 'node:assert/strict';

// A smooth mouse movement expressed as ordinary per-tick integer deltas.
function drag(t,from,to,pixels){
  const position=i=>{
    const u=Math.max(0,Math.min(1,(i-from+1)/(to-from+1)));
    return Math.round(pixels*u*u*(3-2*u));
  };
  return position(t)-position(t-1);
}

export function lanesTake(){
  // From the gate, squeeze between the crates, curve around the bakery,
  // pass under the bridge, and step left of the tram stop. The final
  // sweep picks up the bell tower, then follows a teammate overhead.
  const inputs=Array.from({length:600},(_,i)=>{
    const t=i+1;
    const right=t<=17||(t>=204&&t<=237);
    return {live:true,zoom:0,moveZ:t<=390?-1:0,moveX:right?1:t>=319&&t<=349?-1:0,
      lookX:drag(t,130,185,524)+drag(t,194,245,-524)
        +drag(t,388,495,-994)+drag(t,496,594,-190),
      lookY:drag(t,1,70,-32)+drag(t,154,201,-35)+drag(t,186,235,-74)
        +drag(t,302,353,93)+drag(t,359,498,-167)};
  });
  const stops=new Map([
    [62,'gate'],[134,'lane'],[180,'bakery'],[238,'arch'],[290,'under'],
    [332,'exit'],[424,'tower'],[488,'roofs'],[524,'look'],[554,'cross'],[590,'east'],
  ]);
  return {first:62,seed:4,inputs,stops};
}

const path=new Map([[134,[1.01,3.25]],[180,[3.45,.89]],[238,[7.98,.6]],
  [290,[7.99,-3.73]],[332,[7.16,-6.89]],[390,[6.16,-11.31]],[600,[6.16,-11.31]]]);
export function checkLanes(game,tick){
  const {eye,dir,first}=game.personal(0),{members}=game.frame();
  const target=path.get(tick),p=members[0];
  assert.ok(first&&p.grounded&&p.y===0,'Left the first-person ground route at '+tick);
  if(target)assert.ok(Math.hypot(p.x-target[0],p.z-target[1])<.1,'Missed street turn at '+tick);
  if(tick>=524&&tick<=582){
    const a=members[8];
    assert.ok(a.grounded&&a.y===4&&a.x>=6&&a.x<=10,'Missing teammate on bridge at '+tick);
    const x=a.x-eye.x,y=a.y+1.29-eye.y,z=a.z-eye.z;
    assert.ok(dir.y>.42&&dir.x*x+dir.y*y+dir.z*z>.96*Math.hypot(x,y,z),
      'Lost sight of teammate at '+tick);
  }
}
