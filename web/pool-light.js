// Fade every local lamp before it leaves the fixed shader array. The next
// closest distance is continuous even at a tie, regardless of sort order.
function ease(x){
  const u=Math.min(1,Math.max(0,x));
  return u*u*(3-2*u);
}
export function lightPool(lamps,lights,eye){
  for(const lamp of lamps)lamp.d=lamp.position.distanceTo(eye);
  lamps.sort((a,b)=>a.d-b.d);
  const fringe=lamps[lights.length]?.d??Infinity;
  for(const [i,light] of lights.entries()){
    const lamp=lamps[i];
    if(!lamp){light.intensity=0;continue;}
    light.position.copy(lamp.position);
    light.color.setHex(lamp.color);
    light.distance=lamp.radius;
    light.intensity=lamp.power*.5*ease((fringe-lamp.d)/1.25)*ease((13-lamp.d)/6);
  }
}
