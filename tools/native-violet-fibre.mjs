// Offline only. Ribbons share Violet's existing skinned draw and inherit the
// local palette on the source surface. No camera-facing sprites or alpha pass.
import {Vector3} from 'three';
import {groom} from './comb.mjs';
import * as binding from './skin.mjs';

const hair={metallic:0,roughness:.81,fuzz:.35,sheen:[.19,.135,.245],sheenRoughness:.58,
  subsurface:.47,subsurfaceColor:[.87,.69,1],emissive:[0,0,0],doubleSided:true};
const wool={...hair,sheen:[.074,.076,.161],sheenRoughness:.82,subsurface:.27,fuzz:.44};
const linear=n=>Math.max(0,Math.min(1,n/255))**2.2;
const batch=finish=>({finish,vertices:[],skin:[],indices:[]});

// The detailed, curved ribbons of the portrait comb follow the principal
// curvature of the individual curls. Use one winding and keep the lapel
// stitches on their original blue fabric, far below the face.
function curls(parts,dye,splitLeg){
  const {parts:cards}=groom(parts,dye,8200,binding);
  const ribbons=batch(hair),edging=batch(wool);
  for(const {vertices:v,skin,indices,surface} of cards){
    const count=surface[1], offset=ribbons.vertices.length/11;
    const seamOffset=edging.vertices.length/11-count;
    for(let i=0;i<v.length/11;i++){
      const root=(i-i%5)*11, p=i*11, target=i<count?ribbons:edging;
      // Shorten flyaways slightly for motion at game scale; keep the root
      // anchored and taper the dye towards the light-catching end.
      if(i<count){
        for(let k=0;k<3;k++)v[p+k]=v[root+k]+.78*(v[p+k]-v[root+k]);
      }
      target.vertices.push(...v.slice(p,p+8),...v.slice(p+8,p+11).map(linear));
      target.skin.push(...splitLeg(skin,4*i,v[p],v[p+1]));
    }
    for(let i=0;i<indices.length;){
      const strand=indices[i]<count, target=strand?ribbons:edging;
      const base=strand?offset:seamOffset;
      target.indices.push(base+indices[i],base+indices[i+1],base+indices[i+2]);
      i+=strand?6:3;
    }
  }
  return [ribbons,edging];
}

// Distribute shorter pile by area on the flannel, felt and the back of the
// hair. Reserve the smooth cheek and all appliqué and hardware entirely.
function undercoat(parts,dye,splitLeg,ribbons,cloth){
  const bind=binding.seamBinder(parts);
  const cells=[];
  const p=new Vector3(),q=new Vector3(),n=new Vector3(),t=new Vector3(),w=new Vector3();
  let area=0,seed=274833;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const {vertices:v,indices:ix,surface} of parts){
    const nap=new Uint8Array(v.length/11);
    for(let j=0;j<surface.length;j+=6){
      const [start,count,,,fuzz]=surface.slice(j,j+5);
      const kind=fuzz===.62?1:fuzz===.55?2:fuzz===.38?3:0;
      if(kind)nap.fill(kind,start,start+count);
    }
    for(let a=0;a<ix.length;a+=3){
      const kind=nap[ix[a]];
      if(!kind||nap[ix[a+1]]!==kind||nap[ix[a+2]]!==kind)continue;
      const i=ix[a]*11,j=ix[a+1]*11,k=ix[a+2]*11;
      if(kind===1&&v[i+2]>.038)continue;
      p.fromArray(v,i);
      const tri=q.fromArray(v,j).sub(p).cross(n.fromArray(v,k).sub(p)).length();
      const weight=kind===1?1.17:kind===2?1:.68;
      if(tri>1e-10)cells.push({v,i,j,k,kind,end:area+=weight*tri});
    }
  }
  let cursor=0;
  const count=6450;
  for(let a=0;a<count;a++){
    const goal=(a+random())*area/count;
    while(cells[cursor].end<goal)cursor++;
    const {v,i,j,k,kind}=cells[cursor];
    const r=Math.sqrt(random()),u=r*random(),b=r-u;
    const attr=c=>v[i+c]*(1-r)+u*v[j+c]+b*v[k+c];
    p.set(attr(0),attr(1),attr(2));
    n.set(attr(3),attr(4),attr(5)).normalize();
    t.set(.42*(random()-.5),-1,.27*(random()-.5)).projectOnPlane(n);
    if(t.lengthSq()<1e-4)t.set(1,0,0).projectOnPlane(n);
    t.normalize();
    w.crossVectors(t,n).normalize();
    const weights=splitLeg(bind({v,i,j,k,u,w:b}),0,p.x,p.y);
    const rgb=Array.from(dye(attr(6),attr(7)),linear);
    const strand=kind===1;
    const target=strand?ribbons:cloth;
    const length=(strand?.012:.005)*(.65+.76*random());
    const height=(strand?.007:.004)*(.66+.67*random());
    const width=(strand?.00064:.00052)*(.85+.3*random());
    const first=target.vertices.length/11;
    for(let j=0;j<3;j++){
      const tip=j===2;
      q.copy(p).addScaledVector(n,tip?height:-.00029)
        .addScaledVector(t,tip?length:0).addScaledVector(w,tip?0:j?-width:width);
      target.vertices.push(q.x,q.y,q.z,n.x,n.y,n.z,.5,.5,
        ...rgb.map(c=>Math.min(1,c*(tip?1.17:.94)+(tip?.012:0))));
      target.skin.push(...weights);
    }
    target.indices.push(first,first+1,first+2);
  }
}

export function violetFibre(parts,{data,info:{width,height}},splitLeg){
  const dye=(u,v)=>{
    const x=Math.max(0,Math.min(width-1,Math.floor(u*width)));
    const y=Math.max(0,Math.min(height-1,Math.floor(v*height)));
    const i=3*(y*width+x);
    return data.subarray(i,i+3);
  };
  const [ribbons,cloth]=curls(parts,dye,splitLeg);
  undercoat(parts,dye,splitLeg,ribbons,cloth);
  return [ribbons,cloth];
}
