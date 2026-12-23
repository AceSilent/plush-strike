import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {carry,eyePose,poseAt,spin,cuffs} from './hand-pose.ts';
import {loadout,swapTicks} from './equipment.ts';

type V={x:number;y:number;z:number};
type Joint={name:string;translation:[number,number,number]};
const distance=(p:V,q:V)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);
let count=0,worst=0;
for(const [key,points] of Object.entries(cuffs)){
  if(key==='standIn')continue;
  const bytes=readFileSync(new URL('../assets/portrait-cast/'+key+'.glb',import.meta.url));
  const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12))) as {nodes:Joint[]};
  const pivot=(joint:string)=>{
    const [x,y,z]=doc.nodes.find(a=>a.name===joint)!.translation;
    return {x,y,z};
  };
  const left=pivot('leftArm'),right=pivot('rightArm');
  for(const [slot,item] of loadout.entries()){
    const last=(slot+5)%6;
    for(let t=-swapTicks;t<=item.reload;t++){
      const state={slot,last,swap:Math.max(0,-t),reload:Math.max(0,t)};
      const p=carry(key,state,left,right),fp=eyePose(state,1,0,0,0);
      assert.equal(p.slot,fp.slot);
      // Compare the two wrist anchors transformed from weapon space to
      // the endpoints of the sleeves, including the moving off hand.
      for(const [i,hand] of [p.gloves.main,p.gloves.support].entries()){
        const anchor=i?spin(p.gloves.supportTurn,{x:-.040,y:-.028,z:.046}):{x:.041,y:-.028,z:.046};
        const {size}=p.gloves;
        const end=spin(p.q,{x:(hand.x+size*anchor.x)*p.factor,
          y:(hand.y+size*anchor.y)*p.factor,z:(hand.z+size*anchor.z)*p.factor});
        assert.ok(distance({x:p.at.x+end.x,y:p.at.y+end.y,z:p.at.z+end.z},
          (i?p.support:p.main).target)<1e-6,'Wrist separated on '+key);
      }
      assert.equal(p.slot,t<-swapTicks/2?last:slot);
      assert.equal(poseAt(state).dip===1,t===-swapTicks/2);
      if(t===-swapTicks/2)assert.ok(fp.at.y<-.56);
      for(const [k,arm] of [p.main,p.support].entries()){
        const palm=points[k]!,{at,q,s,target}=arm;
        const offset=spin(q,{x:palm.x*s.x,y:palm.y*s.y,z:palm.z*s.z});
        const point={x:at.x+offset.x,y:at.y+offset.y,z:at.z+offset.z};
        assert.ok(distance(point,target)<1e-6,'Detached sleeve on '+key);
        const slip=distance(at,k?right:left);
        assert.ok(slip<(key==='swat'||key==='omoh'?.097:.074),'Sleeve outside its socket '+key+' '+slot+' '+t);
        worst=Math.max(worst,slip);
      }
      assert.ok(Math.hypot(fp.q.x,fp.q.y,fp.q.z,fp.q.w)>.999);
      assert.deepEqual(fp.travel,p.travel);
      if(t===Math.round(item.reload*.5)){
        if(slot===2||slot===5)assert.ok(p.travel.z>.02&&!p.travel.y);
        else assert.ok(p.travel.y<-.12);
      }
      count++;
    }
  }
}
console.log('Full equip and reload tracks checked',count,'poses, max sleeve adjustment',worst);
