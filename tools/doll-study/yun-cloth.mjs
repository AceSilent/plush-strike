// Yun's source is a lit studio portrait. A bright rim projected around a
// sleeve reads as a permanent metallic highlight in the night level. Keep
// detail on the fronts and finish the rest as dyed cloth, in chart space.
const clamp=x=>Math.max(0,Math.min(1,x));
const ramp=(x,a,b)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const stripe=(x,w)=>Math.max(0,1-Math.abs(x)/w);
function fibre(x,y){
  let n=Math.imul(x,73856093)^Math.imul(y,19349663);
  n=Math.imul(n^(n>>>16),0x85ebca6b);
  return ((n^(n>>>13))&65535)/65535-.5;
}
const dyes={
  sleeve:[66,53,96],coat:[67,54,98],skirt:[74,59,110],leg:[76,55,64],
  glove:[59,46,56],boot:[60,45,55],belt:[59,43,52]
};
export function finishCloth(q,atlas){
  const {W,buf,pad}=atlas,{w,h,kind,joint,y0}=q;
  if(joint==='head'||joint==='hairSwing'||kind==='metal')return;
  const skirt=kind==='skirt',pleats=skirt&&y0===810,flap=skirt&&y0===853,train=skirt&&y0===947;
  const tunic=kind==='coat'&&y0===536,arm=kind==='sleeve';
  const cuff=arm&&y0===672,skin=kind==='face',boot=kind==='boot',leg=kind==='leg';
  const strap=kind==='belt',band=strap&&q.breadth>86;
  const gaiter=strap&&joint==='rightLeg'&&(y0===1097||y0===1144);
  const tint=q.dye;
  const dye=skin?[tint>>16,(tint>>8)&255,tint&255]:skirt&&!pleats?[55,42,76]:
    leg&&joint==='rightLeg'?[82,54,61]:kind==='coat'&&!tunic?[77,63,112]:dyes[kind];
  if(!dye)return;
  const lum=.25*dye[0]+.6*dye[1]+.15*dye[2];
  const fullTurn=2*Math.PI;
  for(let row=0;row<h;row++){
    const v=row/(h-1),y=y0+q.height*v;
    const [,,,,,L,R,Y]=q.at(y);
    const radius=(R-L)*.5-Math.min(3,(R-L)*.05);
    const hem=Math.min(row,h-1-row);
    for(let col=0;col<w;col++){
      const a=(col/(w-1)-.5)*fullTurn,side=Math.abs(a);
      const X=(L+R)*.5+radius*Math.sin(a);
      const o=3*((q.y+row)*W+q.x+col),r=buf[o],g=buf[o+1],b=buf[o+2];
      const value=(r+2*g+b)/4;
      const front=1-ramp(side,.58,1.23);
      // A bounded dye-value variation retains sewn folds, but discards warm
      // outlines, shadows of overlapping straps and spill from the backdrop.
      const cloth=arm||kind==='coat'||skirt;
      const clean=cloth?ramp(b-r,-6,17):1-ramp(value,92,156);
      const gain=skin||flap||train?1:1+.39*Math.tanh((value-lum-7)/39)*front*clean;
      const noise=fibre(col,row);
      const grain=skin ? .115 : (strap||boot) ? .145 : .27;
      let shade=gain*(1+grain*noise+.019*Math.sin(col*1.6+row*.9)
        +.019*Math.cos(row*2.2-col*.55)+.073*fibre(col>>2,row>>2));
      // Extend the pleat rhythm and knit around the sides and back, with no
      // mirrored front details. Side hems and cuff binding follow the rings.
      if(pleats){
        const phase=18*a+.002*y;
        shade*=1+ramp(v,.09,.36)*(.115*Math.sin(phase)-.11*Math.cos(2*phase+.7));
      }
      if(leg)shade*=1+.076*Math.sin(a*82+.012*y);
      if(arm||tunic)shade*=1+.037*Math.sin(.115*y+2.8*Math.cos(5*a+.038*y));
      if(!skin){
        shade*=1-.16*stripe(hem,5);
        const selvage=Math.abs((side-1.91)*w/fullTurn);
        const seam=arm||tunic||leg||boot?selvage:100;
        const border=strap||boot||arm||skirt?Math.abs(hem-6):100;
        const stitch=Math.max((row%9<5?stripe(seam-2,1.4):0),(col%9<5?stripe(border,1.4):0));
        shade*=1-.32*stripe(seam,1.65)-.23*stripe(border-2,1.5)+.49*stitch;
        if(cuff){
          const edge=Math.abs(row-h*.37);
          shade*=1+.15*ramp(v,.34,.4)-.36*stripe(edge,3)+.17*stripe(edge-3,2);
        }
      }
      // Keep local emblems and clasps visible. The separate straps and
      // buckles carry their own print, so they don't repeat on the coat.
      let motif=0;
      if(strap&&!band)motif=.86;
      if(gaiter&&X>545&&X<587)motif=.95;
      if(strap&&y0===548)motif=.93;
      if(cuff&&Math.hypot(X-278,Y-676)<17)motif=1;
      if(tunic&&Y>570&&Y<665&&X>496+(Y-550)*.73&&X<610)motif=.92;
      if(tunic&&Y>604&&Y<662&&X>608&&X<663)motif=.86;
      if(boot&&v>.43&&value>73)motif=ramp(value,73,127);
      // Both charts are unwrapped along the panel. The studded facing
      // follows the front bias cut and continues along the sloping hem.
      const u=col/(w-1);
      const frontEdge=flap&&u<.047;
      const trim=(flap||train)&&(v>.963||frontEdge);
      const along=frontEdge?v*10:u*11,across=frontEdge?u/.047:(1-v)/.037;
      const facets=trim?(.84+.23*Number(across>along%1)+.15*Number(across<1-along%1)):1;
      if(flap||train)shade*=.93+.052*Math.sin(12*u+3*v)+.035*Math.cos(21*u-4*v);
      const blend=motif*front;
      for(let k=0;k<3;k++){
        const paper=buf[o+k],base=dye[k]*shade;
        const ink=base+(paper-base)*blend;
        const inlay=(k===0?190:k===1?158:142)*facets;
        buf[o+k]=Math.max(0,Math.min(255,Math.round(ink+(inlay-ink)*trim)));
      }
    }
  }
  // Extend finished edge texels through the gutter to protect mip levels.
  for(let row=-pad;row<h+pad;row++)for(let col=-pad;col<w+pad;col++){
    if(row>=0&&row<h&&col>=0&&col<w)continue;
    const src=3*((q.y+Math.min(h-1,Math.max(row,0)))*W+q.x+Math.min(w-1,Math.max(col,0)));
    const dst=3*((q.y+row)*W+q.x+col);
    buf[dst]=buf[src];buf[dst+1]=buf[src+1];buf[dst+2]=buf[src+2];
  }
}

// The two sides of the sash in the front view are the front and back of
// one cloth wrap. Sweep thin lined panels around the pleats, joining at
// the right hip. The back edge hangs farther down than the pointed front.
export function finishSkirt(q,batch,local){
  if(q.y0===810){
    // Tuck the raised pleat ridges under the wrap at the hip and back.
    // Keep the exposed side of the flared skirt at its measured width.
    const v=batch.vertices,o=local(513,810,-9),unit=local(514,810,-9).x-o.x;
    for(let i=0;i<v.length;i+=11){
      const x=v[i]-o.x,z=v[i+2]-o.z,a=Math.atan2(x,z),y=810+(o.y-v[i+1])/unit;
      const overlap=ramp(a,-.38,-.12)*(1-ramp(a,2.79,3.12));
      const tuck=.092*(1-ramp(y,899,967))+.067*ramp(y,990,1026);
      v[i]-=x*overlap*tuck;
      v[i+2]-=z*overlap*tuck;
    }
    return batch;
  }
  const front=q.y0===853;
  if(!front&&q.y0!==947)return batch;
  const {vertices:v,indices:ix}=batch;
  const u0=v[6],v0=v[7];
  let u1=u0,v1=v0;
  for(let i=0;i<v.length;i+=11){
    u1=Math.max(u1,v[i+6]);v1=Math.max(v1,v[i+7]);
  }
  v.length=ix.length=0;
  const cols=26,rows=26,stride=cols+1,count=(rows+1)*stride;
  function at(u,t,lining){
    const hem=front?1044+111*u:1155+60*u;
    const y=826+t*(hem-826);
    const a=front?1.39*u+(1-u)*(-.166+.485*t):
      1.39+u*(1.47-.24*t);
    const flare=clamp((y-826)/161);
    const offset=lining?10:0;
    const rx=131+111*flare+5*ramp(y,987,1058)-offset;
    const rz=156+85*flare-35*ramp(y,1017,1186)-offset;
    const fold=3*Math.sin(10*a+.004*y)*flare;
    return local(513+(rx+fold)*Math.sin(a),y,-9+(rz+fold)*Math.cos(a));
  }
  for(const lining of [false,true]){
    const dye=lining?.55:1;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,t=j/rows,p=at(u,t,lining);
      const dx=at(u+.002,t,lining).sub(at(u-.002,t,lining));
      const dy=at(u,t+.002,lining).sub(at(u,t-.002,lining));
      const normal=dy.cross(dx).normalize().multiplyScalar(lining?-1:1);
      const k=v.length/11;
      v.push(...p.toArray(),...normal.toArray(),u0+u*(u1-u0),v0+t*(v1-v0),dye,dye,dye);
      if(j&&i){
        const a=k-stride-1,b=k-1,c=k,d=k-stride;
        if(lining)ix.push(a,c,b,a,d,c);else ix.push(a,b,c,a,c,d);
      }
    }
  }
  // Round the binding. Interpolating opposite normals across a narrow
  // edge without turning them first produces a black line down the centre.
  const vec=i=>local(0,0,0).fromArray(v,i*11);
  function edge(a,b){
    ix.push(a,a+count,b+count,a,b+count,b);
    const tangent=vec(b).sub(vec(a)).normalize();
    const normal=vec(a+count).sub(vec(a)).cross(tangent).normalize();
    for(const i of [a,b,a+count,b+count]){
      const k=i*11+3;
      vec(i).fromArray(v,k).addScaledVector(normal,.5).normalize().toArray(v,k);
    }
  }
  for(let i=0;i<cols;i++){edge(i+1,i);edge(rows*stride+i,rows*stride+i+1);}
  for(let j=0;j<rows;j++){edge(j*stride,(j+1)*stride);edge((j+1)*stride+cols,j*stride+cols);}
  return batch;
}
