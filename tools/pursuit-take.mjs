import assert from 'node:assert/strict';

// An analysis view over the real zero-input match. No player receives a
// command. Only the offline spectator lens and one tracking mark are added.
const eye={x:-7,y:14,z:-6},aim={x:-4.16,y:1.15,z:-7.33};
const dx=aim.x-eye.x,dy=aim.y-eye.y,dz=aim.z-eye.z;
const r=Math.hypot(dx,dy,dz),h=Math.hypot(dx,dz);
const dir={x:dx/r,y:dy/r,z:dz/r};
const fov=53;
export function pursuitTake(){
  return {stage:0,seed:7,first:1860,inputs:Array.from({length:2338},()=>new Map()),stops:new Map([
    [1860,'entry'],[1910,'choose'],[1960,'turn'],[2040,'corner'],[2120,'foot'],
    [2160,'ramp'],[2200,'climb'],[2240,'top'],[2280,'guard'],[2338,'finish'],
  ])};
}
export function pursuitLens(message,prior){
  const {frame,personal}=message;
  assert.equal(frame.phase,'fight');
  const actor=frame.members[9];
  assert.ok(actor.infected&&actor.hp>0);
  if(frame.tick===2120)assert.ok(prior?actor.z>-7:actor.z<-12);
  if(frame.tick===2240)assert.equal(actor.y,prior?0:3);
  Object.assign(personal,{first:false,focus:false,eye,dir,fov});
  const x=actor.x-eye.x,y=actor.y+2.18-eye.y,z=actor.z-eye.z;
  const depth=x*dir.x+y*dir.y+z*dir.z;
  const scale=450/(depth*Math.tan(fov*Math.PI/360));
  const left=800+scale*(-dz*x+dx*z)/h;
  const top=450-scale*(h*y-dy*(x*dx+z*dz)/h)/r;
  assert.ok(depth>1&&left>30&&left<1570&&top>38&&top<855,'Subject out of frame '+frame.tick);
  return [left,top];
}
