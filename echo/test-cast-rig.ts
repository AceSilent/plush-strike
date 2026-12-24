// The soft doll skeleton: every portrait, over full strides, turns, hops and swings.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bones,boneIndex as B} from './cast-bones.ts';
import {chestPose,footfall,poseRig,readRig,solve,spin,writeRows,type Stance} from './cast-rig.ts';
import {dollMotion} from './doll-motion.ts';
import {carry} from './hand-pose.ts';
import {weapons} from './equipment.ts';
// @ts-expect-error The offline model builder is plain JavaScript.
import {skeletonOf} from '../tools/soft-cast.mjs';

const team=['yun','fox_gr','fox_bl','rose','zero','swat','omoh'],infected=['titan','titan_b','red','nurse','nurse_b'];
type P={x:number;y:number;z:number};
const gap=(a:P,b:P)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

// A stride is continuous, plants each foot in turn and keeps one on the ground at a walk.
for(const pace of [.2,.6,1]){
  let last=footfall(0,pace),planted=0;
  for(let i=1;i<=720;i++){
    const phase=i*Math.PI/180,step=footfall(phase,pace);
    assert.ok(Math.abs(step.x-last.x)<.04&&Math.abs(step.y-last.y)<.05&&Math.abs(step.pitch-last.pitch)<.09,'stride '+i);
    assert.ok(step.y>=0&&(!step.plant||step.y===0));
    planted+=step.plant;
    last=step;
  }
  assert.ok(planted/720>.38&&planted/720<.52);
}
// Two bones reach any target inside their span and stretch no further than allowed.
for(let i=0;i<400;i++){
  const a=Math.sin(i*1.3)*1.4,b=i*.7,d=.02+.7*((i*.618)%1);
  const target={x:Math.cos(a)*Math.cos(b)*d,y:Math.sin(a)*d,z:Math.cos(a)*Math.sin(b)*d};
  const limb=solve({x:0,y:0,z:0},target,.2,.18,{x:0,y:-1,z:-.4},1.2);
  assert.ok(Object.values(limb.joint).every(Number.isFinite));
  if(d>.03&&d<.45)assert.ok(gap(limb.end,target)<2e-3,'reach '+d);
  assert.ok(limb.stretch<=1.2);
  assert.ok(Math.abs(Math.hypot(limb.joint.x,limb.joint.y,limb.joint.z)-.2*limb.stretch)<1e-6);
}

let checked=0,worst=0;
for(const id of [...team,...infected]){
  const source=readFileSync(new URL('../assets/portrait-cast/'+id+'.glb',import.meta.url));
  const rig=readRig(skeletonOf(id,source)),rows=new Float32Array(bones.length*12),sick=infected.includes(id);
  const at=(name:string)=>rig.pivots[B[name]!]!;
  assert.ok(at('thighL').x<at('thighR').x&&at('shinL').y<at('thighL').y&&at('footL').y<at('shinL').y,id);
  const local=(name:string)=>({x:at(name).x-at('chest').x,y:at(name).y-at('chest').y,z:at(name).z-at('chest').z});
  const motion=dollMotion();
  let x=0,z=0,y=0,vy=0,step=0,speed=0,aim=0,last:P[]|undefined;
  for(let tick=0;tick<600;tick++){
    // Stand, run, strafe, stop, hop, then turn on the spot.
    const goal=tick>60&&tick<220||tick>300&&tick<430?4.8:0,strafe=tick>150&&tick<220;
    speed+=(goal-speed)*.16;
    if(tick>470)aim+=.045;
    const heading=aim+(strafe?Math.PI/2:0);
    x+=Math.sin(heading)*speed/60;z+=Math.cos(heading)*speed/60;step=(step+speed/60)%20;
    if(tick===330)vy=5.2;
    if(vy||y>0){y+=vy/60;vy-=14/60;if(y<=0){y=0;vy=0;}}
    const grounded=y===0,t=tick/60;
    const m=motion({x,y,z,fx:Math.sin(aim),fz:Math.cos(aim),speed,step,grounded,vy},t,2);
    const swing=sick&&tick%60<21?(tick%60)/21:-1;
    const stance:Stance={motion:m,aim,time:t,seat:2,infected:sick,lean:.07*speed/4.6,swing,fold:0,flash:0};
    const frame=chestPose(rig,stance),model=Math.floor(tick/34)%weapons.length;
    const hands=sick?undefined:carry(id,{slot:weapons[model]!.slot,model},local('upperL'),local('upperR'),frame.stride,frame.breath);
    const pose=poseRig(rig,stance,hands,frame);
    assert.equal(pose.length,bones.length);
    writeRows(rig,pose,1,rows);
    assert.ok(rows.every(Number.isFinite),id+' '+tick);
    // The gun points where the player aims, however far the hips lag.
    const face=spin(frame.chest.q,{x:0,y:0,z:1});
    assert.ok(Math.abs(Math.atan2(Math.sin(Math.atan2(face.x,face.z)-aim),Math.cos(Math.atan2(face.x,face.z)-aim)))<.24,id+' aim '+tick);
    for(const L of ['L','R'] as const){
      const foot=pose[B['foot'+L]!]!,rest=at('foot'+L).y;
      assert.ok(foot.at.y>rest-.035,id+' foot below ground '+tick);
      if(speed<.05&&grounded&&tick>20&&tick<60)assert.ok(Math.abs(foot.at.y-rest)<.012,id+' standing foot '+foot.at.y);
      if(hands){
        const target=spin(frame.chest.q,(L==='L'?hands.main:hands.support).target),c=frame.chest.at;
        const hand=pose[B['hand'+L]!]!.at;
        const miss=gap(hand,{x:c.x+target.x,y:c.y+target.y,z:c.z+target.z});
        assert.ok(miss<.03,`${id} ${weapons[model]!.name} hand ${L} misses by ${miss.toFixed(3)}`);
        worst=Math.max(worst,miss);
      }
    }
    // No bone may jump between two frames, apart from a change of weapon. At a
    // full run the body covers 0.08 m a frame and a swinging knee twice that.
    // A raking claw is faster still.
    const now=pose.map(b=>b.at);
    if(last&&tick%34)now.forEach((p,i)=>assert.ok(gap(p,last![i]!)<(swing<0?.16:.24),`${id} ${bones[i]![0]} jumps at ${tick}: ${gap(p,last![i]!).toFixed(3)}`));
    last=now;checked++;
  }
}
console.log(`${team.length+infected.length} soft dolls, ${checked} poses, hands within ${(worst*1000).toFixed(1)} mm.`);
