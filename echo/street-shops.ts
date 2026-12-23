import type { Block } from './arena.ts';
import type { StreetPart } from './street-district.ts';

const ink=0x292038, copper=0xa05838, brass=0xf1aa48, ivory=0xffedba;
const pine=0x164b48, leaf=0x388456, lime=0x84bd72, rose=0xe4525e;
const sides=[-1,1] as const;

// Work from the wall plane, +v pointing into the street. Shallow relief
// keeps the signboards within the existing clearance around each house.
function wall(add:StreetPart,b:Block,face:number){
  const a=face*Math.PI/2, c=Math.cos(a), s=Math.sin(a);
  const half=(face%2?b.w:b.d)*.5;
  function stamp(color:number,u:number,y:number,v:number,w:number,h:number,d:number,
      roll=0,glow=0,round=false){
    add(color,b.x+c*u+s*(half+v),y,b.z-s*u+c*(half+v),w,h,d,
      a,glow,round?'sphere':'cube',roll);
  }
  function bead(color:number,u:number,y:number,v:number,w:number,h:number,d:number,
      roll=0,glow=0){
    stamp(color,u,y,v,w,h,d,roll,glow,true);
  }
  return {stamp,bead,width:face%2?b.d:b.w};
}
type Wall=ReturnType<typeof wall>;

// The inn's crescent and the scored loaf read from the opposite end
// of the tram lane. Two enamel colours distinguish the crossing.
function shopSign(panel:Wall,y:number,inn:boolean){
  const {stamp,bead}=panel, enamel=inn?0x243067:0x983746;
  const u=-.65;
  stamp(ink,u,y,.042,2.12,.794,.103);
  stamp(brass,u,y,.099,2.04,.733,.035,0,.14);
  stamp(enamel,u,y,.123,1.963,.656,.032);
  for(const s of sides){
    const x=u+s*1.04;
    stamp(ink,x,y,.051,.48,.48,.111,Math.PI/4);
    stamp(brass,x,y,.112,.398,.398,.044,Math.PI/4,.14);
    stamp(enamel,x,y,.139,.321,.321,.035,Math.PI/4);
    bead(ivory,x,y,.164,.117,.117,.091,0,.23);
    stamp(copper,u+.78*s,y+.416,.086,.102,.206,.146);
    bead(brass,u+.78*s,y+.379,.166,.058,.058,.046);
    for(const j of [-1,0,1])bead(ivory,u+s*(.618+.127*j),y+.086*j,.155,
      .176,.08,.058,-s*.37,.13);
  }
  if(inn){
    bead(0xffca54,u-.116,y,.163,.518,.52,.09,0,.44);
    bead(enamel,u-.025,y+.056,.20,.417,.394,.057);
    stamp(ivory,u+.136,y+.075,.238,.132,.132,.025,Math.PI/4,.5);
    for(const s of sides)bead(ivory,u+.21+.122*s,y-.153,.211,.24,.13,.073,0,.34);
    bead(ivory,u+.21,y-.106,.225,.252,.185,.082,0,.34);
  }else{
    bead(0x622338,u,y-.04,.166,.892,.445,.094,.16);
    bead(brass,u,y,.204,.86,.422,.114,.16,.32);
    for(const i of [-1,0,1])bead(ivory,u+i*.192,y+.096+i*.03,.252,
      .068,.19,.046,-.528,.23);
    for(const s of sides)bead(ink,u+s*.128,y-.059,.261,.042,.06,.031);
  }
}

function tailor({stamp,bead}:Wall){
  // A covered button, yarn and two pearl-tipped needles on the narrow pier.
  const y=1.5;
  stamp(ink,0,2.229,.055,.067,.829,.094);
  stamp(copper,0,2.621,.07,.224,.125,.168);
  bead(brass,0,2.62,.154,.076,.076,.056);
  bead(ink,0,y,.061,.87,.88,.157);
  bead(brass,0,y,.128,.798,.808,.078,0,.12);
  bead(0x11646e,0,y,.159,.715,.718,.069);
  for(const s of sides){
    stamp(ivory,.117*s,y+.193,.198,.029,.524,.032,-.59*s);
    bead(brass,.26*s,y+.41,.204,.095,.095,.083,0,.3);
  }
  bead(0x9d284c,0,y-.021,.21,.509,.481,.087);
  for(const s of sides)for(let i=0;i<3;i++)
    bead(i%2?0xffac94:0xf06178,s*(.034+i*.059),y-.057+i*.038,.237+i*.009,
      .104,.393-i*.023,.052,s*.496);
}

// A trailing stem and paired leaves break up the long straight corners.
function vine({stamp,bead}:Wall,u:number,top:number,n:number,sign:number){
  stamp(pine,u,top-.086*n,.058,.045,.172*n,.073);
  for(let i=0;i<n;i++){
    const s=i%2?sign:-sign, y=top-i*.168-.081, size=1-i*.034;
    bead(i%3?leaf:pine,u+s*.075,y,.112,.152*size,.279*size,.137,-s*.77);
    bead(i%2?lime:leaf,u-s*.062,y+.045,.142,.117*size,.206*size,.095,s*.87);
    if(i%4===1){
      bead(rose,u+s*.043,y+.03,.183,.156,.157,.109,0,.18);
      bead(0xffc552,u+s*.045,y+.054,.236,.067,.07,.028,0,.26);
    }
  }
}

function arcade(panel:Wall,h:number){
  const {stamp,bead,width}=panel;
  // Winged bell keystone, on the outer face of the existing stone arch.
  const y=h-.288;
  stamp(ink,0,y,.138,.391,.391,.086,Math.PI/4);
  stamp(brass,0,y,.181,.341,.341,.042,Math.PI/4,.24);
  stamp(0x15616a,0,y,.206,.291,.291,.038,Math.PI/4);
  bead(brass,0,y+.015,.231,.167,.189,.085,0,.24);
  stamp(ivory,0,y-.058,.251,.217,.046,.048,0,.28);
  bead(brass,0,y-.098,.237,.059,.062,.06,0,.42);
  for(const s of sides){
    for(let i=0;i<3;i++)bead(i===1?ivory:brass,s*(.402-.062*i),y+.094-.079*i,.209,
      .383-.068*i,.071,.074,s*.367,.23);
    const u=s*(width*.5-.112);
    stamp(copper,u,h-.41,.085,.225,.647,.158);
    for(const r of [.24,.694])stamp(brass,u,h-r,.139,.277,.083,.137,0,.16);
    vine(panel,s*(width*.5-.292),h-.092,4,s);
  }
}

export function streetShops(add:StreetPart,houses:readonly Block[],bridges:readonly Block[]):void{
  const front=(i:number,face=0)=>wall(add,houses[i]!,face);
  tailor(front(0,1));
  shopSign(front(1),2.911,false);
  shopSign(front(1,1),2.911,false);
  shopSign(front(2),3.048,true);
  shopSign(front(2,3),3.048,true);
  for(const b of bridges)for(const face of [0,2])arcade(wall(add,b,face),b.h);

  // Stop each return before a stair, bridge abutment or hanging lantern.
  for(const [i,face,side,n] of [
    [0,0,1,8],[1,0,1,7],[1,1,1,5],[2,0,1,9],[2,2,-1,8],
    [3,3,1,6],[3,2,1,8],[4,0,1,9],[4,1,-1,7],
    [6,3,1,5],[9,0,1,9],[10,3,-1,6],
  ] as const){
    const p=front(i,face);
    vine(p,side*(p.width*.5-.169),houses[i]!.h-.164,n,side);
  }
  for(const [i,face] of [
    [0,1],[1,0],[1,1],[2,0],[2,3],[3,3],[4,0],[4,1],[9,0],[9,3],[10,3],
  ] as const){
    const {stamp,bead,width}=front(i,face);
    const h=houses[i]!.h, u=-.247*width;
    // Cup-shaped valance edging beneath each canvas stripe.
    for(let j=-4;j<=4;j++)bead(j%2?ivory:i%3===0?0x367d90:i%3===1?0xb95649:0x2a9897,
      u+j*.203,2.221,.246,.201,.172,.1);
    for(const s of sides){
      stamp(copper,u+s*.783,2.118,.124,.064,.259,.209);
      stamp(brass,u+s*.783,2.156,.207,.122,.053,.079,0,.14);
      const x=s*(width*.5-.49);
      stamp(ink,x,h-.314,.057,.167,.246,.127);
      stamp(brass,x,h-.316,.128,.098,.098,.059,Math.PI/4,.18);
    }
  }
}
