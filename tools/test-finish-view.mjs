import assert from 'node:assert/strict';
import {initSim,math} from '../.echo/sdk.ts';
import {clipBlocks,height} from '../echo/arena.ts';
import {stages} from '../echo/classic.ts';
import {finishView,portraitPose} from '../echo/finish-view.ts';
import {RoomGame} from '../echo/room.ts';
import {lastStandTake,checkLastStand} from './last-stand-take.mjs';
import {encodeFrame,decodeMessage} from '../online/frames.mjs';

const personal={watch:0,first:true};
const actor=(id,x,y,z)=>({id,x,y,z,hp:2000,infected:true,fx:id?-1:1,fz:0});
const pair=(x,y,z)=>[actor(0,x-.5,y,z),actor(1,x+.5,y,z)];
const result=members=>({phase:'result',members});
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;

// Check the actual rays and vertical field of view in both rendering paths.
function visible(camera,subjects,blocks,label){
  assert.ok(camera,label);
  const {eye,dir,q,first,fov}=camera;
  assert.equal(first,false,label);
  assert.ok(Math.abs(eye.x)<18&&Math.abs(eye.z)<18&&eye.y>0,label);
  assert.ok(fov>0&&fov<180,label);
  const forward=math.rotate(q,{x:0,y:0,z:-1});
  const right=math.rotate(q,{x:1,y:0,z:0});
  const up=math.rotate(q,{x:0,y:1,z:0});
  assert.ok(Math.abs(dot(dir,dir)-1)<1e-5&&Math.abs(dot(dir,forward)-1)<1e-5,label);
  const sides=[];
  for(const p of subjects){
    for(const dy of [.02,height/2,height]){
      const delta={x:p.x-eye.x,y:p.y+dy-eye.y,z:p.z-eye.z};
      assert.equal(clipBlocks(blocks,eye,delta),1,label+' blocked');
      const depth=dot(delta,dir),half=depth*Math.tan(fov*Math.PI/360);
      assert.ok(depth>0&&Math.abs(dot(delta,up))<half&&Math.abs(dot(delta,right))<half*16/9,
        label+' outside the frame');
      if(dy===height/2)sides.push(dot(delta,right)/half);
    }
  }
  assert.ok(Math.abs(sides[0]-sides[1])>.15,label+' overlapping subjects');
}

const a=actor(0,0,0,0),b=actor(1,1,0,0);
const open=result([a,b]);
for(const phase of ['prepare','fight','end'])assert.equal(finishView({...open,phase},personal,[]),undefined);
for(const p of [{watch:0,first:false},{watch:7,first:true}])assert.equal(finishView(open,p,[]),undefined);
for(const members of [[],[a],[b],[{...a,hp:0},b],[a,{...b,hp:0}],[a,{...b,x:0}],
  [{...a,infected:false},{...b,infected:false}],[a,{...b,infected:false}],
  [a,{...b,x:1.65001}],[a,{...b,x:1.2,z:1.2}],[a,{...b,y:.86001}],[a,{...b,y:-.86001}]]){
  assert.equal(finishView(result(members),personal,[]),undefined);
}
for(const other of [{...b,x:1.65},{...b,y:.86}]){
  const members=[a,other];
  visible(finishView(result(members),personal,[]),members,[],'inclusive limit');
}
const walls=[-1,1].map(z=>({x:.5,z:z*.57,w:16,d:.2,h:9}));
const ends=[-1,1].map(x=>({x:.5+x*1.04,z:0,w:.2,d:2,h:9}));
assert.equal(finishView(open,personal,[...walls,...ends]),undefined);
assert.equal(finishView(open,personal,walls),undefined,'narrow passage');
assert.equal(finishView(open,personal,[{x:.5,z:0,w:.1,d:8,h:5}]),undefined,'divided by a wall');
const lowDeck=[{x:.5,z:0,w:10,d:10,h:3,bottom:2.05}];
const lowCamera=finishView(open,personal,lowDeck);
visible(lowCamera,[a,b],lowDeck,'low deck');
assert.ok(lowCamera.eye.y<lowDeck[0].bottom);
for(const [label,blocks,members] of [
  ['one wall',walls.slice(0,1),[a,b]],
  ['north edge',[],pair(0,0,-17.65)],
  ['south edge',[],pair(0,0,17.65)],
  ['manor',stages[1].blocks,pair(0,0,14)],
  ['rooftop',stages[2].blocks,pair(3,4,-4.5)],
  ['below bridge',stages[2].blocks,pair(8,0,-4.5)],
  ['on bridge',stages[2].blocks,pair(8,4,-4.5)],
]){
  visible(finishView(result(members),personal,blocks),members,blocks,label);
}

await initSim();
const take=lastStandTake(),game=new RoomGame(take.stage,take.seed),blocks=stages[take.stage].blocks;
const archive=RoomGame.cornersReplay(take.stage,take.seed);
try{
  let initial;
  for(const [index,input] of take.inputs.entries()){
    game.step(new Map([[0,input]]));
    archive.step(new Map([[0,input]]));
    const tick=index+1;
    if(tick<take.first)continue;
    checkLastStand(archive,tick);
    assert.deepEqual(game.frame().members,archive.frame().members);
    const f=game.frame(),p=game.personal(0),camera=finishView(f,p,blocks);
    if(tick<2439){
      assert.equal(camera,undefined);
      continue;
    }
    if(!initial){
      initial=camera;
      assert.deepEqual(initial.pair,[0,7]);
      for(const actor of f.members){
        const pose=portraitPose(actor,initial);
        if(!initial.pair.includes(actor.id))assert.equal(pose,actor);
        else{
          assert.notEqual(pose,actor);
          assert.deepEqual({...pose,fx:actor.fx,fz:actor.fz},actor);
          const dx=initial.eye.x-actor.x,dz=initial.eye.z-actor.z;
          assert.ok((pose.fx*dx+pose.fz*dz)/Math.hypot(dx,dz)>.999);
        }
      }
      visible(camera,[f.members[0],f.members[7]],blocks,'seed 9');
      const web=decodeMessage(JSON.stringify({type:'frame',frame:encodeFrame(f)})).frame;
      visible(finishView(web,p,blocks),[web.members[0],web.members[7]],blocks,'web seed 9');
    }
    assert.deepEqual(camera,initial,'Camera moved during the result freeze');
  }
  assert.ok(initial);
  assert.equal(archive.hash(),'7e41827e');
  assert.deepEqual(game.frame(),archive.frame());
}finally{game.dispose();archive.dispose();}
console.log('Finish view passed on all three stages and seed 9');
