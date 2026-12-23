// Tailoring guides in local millimetres. Conform each pass to the actual
// garment mesh so its trim follows the folds from all review angles.
import {Vector3} from 'three';
const guides=[
  // Turned edges of the lapels.
  [[-104,1000],[-79,977],[-57,949],[-33,916],[4,877]],
  [[67,982],[53,947],[36,912],[17,879]],
  [[116,939],[78,922],[39,900],[23,886]],
  // Double row on the left cuff.
  [[-366,671],[-343,667],[-317,655],[-291,642],[-280,634]],
  [[-383,629],[-351,616],[-326,602],[-305,589],[-297,580]],
  // Jacket tail and folded skirt pleats.
  [[-201,655],[-175,644],[-136,631],[-96,619],[-69,611]],
  [[-232,479],[-208,472],[-192,469]],
  [[-181,467],[-151,463],[-137,462]],
  [[-126,462],[-100,460],[-85,460]],
  [[-68,466],[-52,465],[-32,464]],
  // Inner edge of the dark wrap, just above the woven trim.
  [[4,641],[18,589],[34,533],[53,474],[64,467],[119,445],[177,422],[236,399],[286,375],[312,365]],
];
const point=(x,y,z)=>new Vector3(x,y,z);
const round=x=>Math.round(x*1e5)/1e5;

// XY lookup limited to the front panels. Reject contrasting material or a
// jump in depth rather than spanning a strap or bridging a pleat.
function garment(base,dye,bind) {
  const bins=new Map();
  const cell=v=>Math.floor(v*80);
  for(const {vertices:v,indices:ix} of base){
    for(let t=0;t<ix.length;t+=3){
      const i=ix[t]*11,j=ix[t+1]*11,k=ix[t+2]*11;
      if(v[i+1]>1.05||v[i+1]<.32||v[i+2]<.02)continue;
      const x=v[i],y=v[i+1],bx=v[j]-x,by=v[j+1]-y,cx=v[k]-x,cy=v[k+1]-y;
      const det=bx*cy-by*cx;
      if(det<1e-10)continue;
      const row={i,j,k,v,x,y,bx,by,cx,cy,det};
      const low=cell(Math.min(x,v[j],v[k])),high=cell(Math.max(x,v[j],v[k]));
      for(let a=low;a<=high;a++){
        for(let b=cell(Math.min(y,v[j+1],v[k+1]));b<=cell(Math.max(y,v[j+1],v[k+1]));b++) {
          const key=a*256+b;
          if(!bins.has(key))bins.set(key,[]);
          bins.get(key).push(row);
        }
      }
    }
  }
  return (x,y)=>{
    const entries=bins.get(cell(x)*256+cell(y));
    let front=null;
    if(!entries)return null;
    for(const r of entries) {
      const {v,i,j,k,bx,by,cx,cy,det}=r;
      const u=((x-r.x)*cy-(y-r.y)*cx)/det,w=((y-r.y)*bx-(x-r.x)*by)/det;
      if(u<0||w<0||u+w>1)continue;
      const blend=o=>v[i+o]*(1-u-w)+v[j+o]*u+v[k+o]*w;
      if(front && front.p.z>=blend(2))continue;
      const p=point(x,y,blend(2)),n=point(blend(3),blend(4),blend(5)).normalize();
      const [red,green,blue]=dye(blend(6),blend(7));
      front={p,n,skin:bind?.({v,i,j,k,u,w}),blue:blue>red*1.32 && blue>green*1.32 && blue>44};
    }
    return front?.blue && front.n.z>.25 ? front : null;
  };
}

function loop(part,a,b,wrap) {
  const distance=b.p.distanceTo(a.p);
  if(distance>.018 || distance<.002 || a.n.dot(b.n)<.67)return false;
  const along=b.p.clone().sub(a.p).normalize();
  const index=part.vertices.length/11;
  const color=wrap ? [108,98,139] : [121,123,180];
  const radius=wrap ? .00118 : .00108;
  // Both ends turn down into the fabric. A narrow diamond cross section
  // keeps a curved thread legible in sunlight without an emissive line.
  const rings=[0,.24,.76,1];
  for(const [i,t] of rings.entries()){
    const n=a.n.clone().lerp(b.n,t).normalize();
    const side=n.clone().cross(along).normalize();
    const root=i===0||i===3;
    const pos=a.p.clone().lerp(b.p,t).addScaledVector(n,root ? -.0006 : .0035);
    for(let j=0;j<4;j++) {
      const offset=[n,side,n.clone().negate(),side.clone().negate()][j];
      const p=pos.clone().addScaledVector(offset,radius);
      const normal=n.clone().addScaledVector(offset,.68).normalize();
      part.vertices.push(...p.toArray().map(round),...normal.toArray().map(round),.5,.5,...color);
      part.pile.push(0,0,0,0,0);
      if(a.skin)part.skin.push(...(t<.5?a.skin:b.skin));
      if(!i)continue;
      const k=index+(i-1)*4,q=k+j,r=k+(j+1)%4;
      part.indices.push(q,q+4,r,r,q+4,r+4);
    }
  }
  return true;
}

export function topstitch(base,dye,parts,bind) {
  const sample=garment(base,dye,bind);
  let count=0;
  for(const guide of guides){
    let carry=0;
    const wrap=guide===guides.at(-1);
    for(let i=1;i<guide.length;i++){
      const [x,y]=guide[i-1],dx=guide[i][0]-x,dy=guide[i][1]-y;
      const length=Math.hypot(dx,dy);
      const at=t=>sample((x+dx*t/length)*.001,(y+dy*t/length)*.001);
      for(;carry<length;carry+=10){
        if(wrap && x+dx*carry/length>229 && x+dx*carry/length<282)continue;
        const a=at(carry),b=at(carry+7.9);
        if(a && b && loop(parts[count%parts.length],a,b,wrap))count++;
      }
      carry-=length;
    }
  }
  return count;
}
