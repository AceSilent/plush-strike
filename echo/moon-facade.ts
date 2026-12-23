import type {MoonPart} from './moon-garden.ts';

const {PI,cos,sin}=Math;
const quarter=PI/2, sides=[-1,1];
const bronze=0xb56e40, gold=0xffc168, honey=0xffdc96, slate=0x282e50;
const teal=0x1e6368, dark=0x222138, stone=0xb3a6af, plum=0x742e50;
const shingles=[0x416284,0x38577b,0x466788,0x39557b,0x354c71,0x436581];

// Use the same front plane and local +Z convention as moon-house.ts.
// v is the distance from the masonry towards the courtyard.
function wall(add:MoonPart,cx:number,cz:number,a:number){
  const c=cos(a),s=sin(a);
  function put(color:number,u:number,y:number,v:number,w:number,h:number,d:number,
      roll=0,glow=0,mesh:'cube'|'sphere'='cube'){
    add(color,cx+c*u+s*v,y,cz-s*u+c*v,w,h,d,a,glow,mesh,roll);
  }
  function pitched(color:number,u:number,y:number,v:number,w:number,h:number,d:number,pitch:number){
    // A quarter turn places local X along the facade normal. Local Y
    // then leans back into the roof, with the lower lip standing proud.
    add(color,cx+c*u+s*v,y,cz-s*u+c*v,d,h,w,a-quarter,0,'cube',pitch);
  }
  return {put,pitched};
}
type Wall=ReturnType<typeof wall>;

// The roof deck is already watertight. Short, overlapping slate courses
// break the reflected sky into a fish-scale pattern around the dormers.
function roof(face:Wall,width:number,base:number,rise:number,inset:number,
    end:boolean,dormer=0,tower=false){
  const {put,pitched}=face;
  const slope=Math.atan2(inset,rise),rows=Math.ceil(rise/.55);
  const step=rise/rows,span=width+(end?.56:.42),n=Math.ceil(span/.68);
  const pitch=slope+.087;
  for(let j=0;j<rows;j++){
    const dy=(j+.5)*step;
    const v=(end?.27:.32)-dy*inset/rise+(end?.112:.1);
    // Alternating courses start with a half tile. Inset their ends a
    // little farther under the flashing to keep the laps distinct.
    for(let i=0;i<n+(j%2);i++){
      const start=Math.max(0,i-(j%2)*.5),stop=Math.min(n,i+1-(j%2)*.5);
      const x=((start+stop)/n-1)*span*.5,w=span*(stop-start)/n-.018-(j%2)*.012;
      if(tower&&Math.abs(x)+w*.5<2.1)continue;
      if(dormer&&dy<1.56&&Math.abs(Math.abs(x)-dormer)+w*.5<.68)continue;
      pitched(shingles[(i*5+j*3+Math.floor(i/3))%shingles.length]!,
        x,base+dy,v,w,step/cos(pitch)+.045,.081,pitch);
    }
  }
  put(bronze,0,base+.075,end?.492:.496,width+.918,.069,.056,0,.15);
  for(const s of sides){
    const u=s*(width/2+(end?.24:.181));
    pitched(slate,u,base+.5*rise,(end?.27:.32)-.5*inset+.158,.147,Math.hypot(inset,rise),.114,slope);
    pitched(bronze,u,base+.5*rise,(end?.27:.32)-.5*inset+.218,.059,Math.hypot(inset,rise),.038,slope);
  }
}

function bay(face:Wall,x:number,y:number,lit:boolean,box=false){
  const {put}=face;
  // Fan-shaped stones sit outside the pane and behind the existing
  // keystone. Leave the uppermost centre open for its brass diamond.
  for(const s of sides){
    for(let i=1;i<=3;i++){
      const a=s*i*PI/7;
      put(i===2?0xdcccc4:stone,x+sin(a)*.676,y+.79+cos(a)*.676,.099,
        .266,.175,.108,-a);
    }
    const u=x+.61*s;
    put(gold,u,y+.782,.182,.157,.101,.078,0,.24);
    put(bronze,u,y-.68,.189,.141,.171,.073);
    // Pleated curtains meet at brass tiebacks, leaving the warm
    // panes open in the middle so silhouettes read from far away.
    if(lit){
      put(0xa34452,x+s*.484,y+.344,.166,.165,.842,.032,s*.178,.26);
      put(0xd26762,x+s*.422,y+.48,.174,.072,.612,.027,s*.272,.31);
      put(plum,x+s*.496,y-.45,.168,.138,.676,.036,-s*.18,.24);
      put(honey,x+s*.527,y-.113,.195,.14,.079,.052,0,.38);
    }
  }
  if(box){
    // Leaf sprays and small primroses break up the large rounded
    // bushes in the upper window boxes.
    for(const s of sides){
      for(let k=0;k<3;k++)
        put(k===1?0x6bb457:0x32855e,x+s*(.094+k*.23),y-.654+.063*k,
          .542,.145,.407,.093,-s*(.42+.26*k),.2,'sphere');
      for(let k=0;k<5;k++){
        const a=k*2*PI/5;
        put(0xf49782,x+s*.29+.097*sin(a),y-.493+.097*cos(a),.574,
          .125,.146,.097,-a,.33,'sphere');
      }
      put(honey,x+s*.29,y-.493,.623,.115,.123,.066,0,.59,'sphere');
    }
    put(gold,x,y-.969,.447,.46,.087,.046,0,.34);
  }else{
    put(gold,x,y-.909,.26,1.59,.06,.064,0,.17);
    for(const s of sides){
      put(slate,x+s*.52,y-1.119,.111,.145,.261,.192);
      put(bronze,x+s*.52,y-1.162,.203,.164,.16,.067,PI/4,.18);
    }
  }
}

// Small leaded basement lights let into the end walls. The entire
// reveal fits within the depth of the existing stone foundation.
function cellar(face:Wall,x:number){
  const {put}=face;
  put(slate,x,1.644,.018,1.716,1.399,.069);
  put(bronze,x,1.663,.059,1.52,1.14,.058);
  put(0x223b5b,x,1.663,.098,1.406,1.017,.036);
  put(0xdb7b4a,x,1.924,.119,1.387,.438,.021,0,.81);
  for(let i=-1;i<=1;i++)put(dark,x+i*.364,1.663,.134,.062,1.02,.061);
  put(dark,x,1.663,.144,1.413,.088,.059);
  put(stone,x,2.375,.067,1.916,.147,.24);
  put(gold,x,2.377,.194,.172,.172,.042,PI/4,.33);
}

function panels(face:Wall,base:number,width:number,height:number){
  const {put}=face;
  for(const s of sides){
    const x=s*width*.25;
    put(bronze,x,base+height*.288,.153,width*.328,height*.338,.042);
    put(0x622936,x,base+height*.288,.178,width*.288,height*.305,.033);
    put(gold,x,base+height*.288,.206,.2,.2,.041,PI/4,.31);
    put(plum,x,base+height*.288,.23,.124,.124,.028,PI/4);
    for(const k of [-1,1])
      put(bronze,x,base+height*(.73+.079*k),.159,width*.359,.047,.052);
    put(bronze,s*.144,base+height*.51,.141,.164,.252,.042,PI/4);
    put(gold,s*.144,base+height*.468,.174,.098,.125,.045,0,.42,'sphere');
  }
}

export function moonFacade(add:MoonPart){
  const mansion=wall(add,-3,-10,0),lodge=wall(add,14,4,-quarter),chapel=wall(add,-15,3.5,quarter);
  roof(mansion,16,8,2.75,1.1,false,5.12,true);
  roof(lodge,12,7,2.22,.888,false,3.18);
  roof(chapel,5,6.5,2.22,.78,false);
  roof(wall(add,-3,-9.65,0),4.35,12.9,3.65,1.066,false);
  panels(mansion,3,2.34,3.02);
  panels(mansion,0,2.04,2.21);
  panels(lodge,2.5,1.7,2.75);
  panels(chapel,0,1.57,2.54);
  bay(chapel,0,4.5,true);
  for(const s of sides){
    const wing=wall(add,-3+s*8,-14,s*quarter);
    const innEnd=wall(add,16,4+s*6,s>0?0:PI);
    const chapelEnd=wall(add,-16.5,3.5+s*2.5,s>0?0:PI);
    roof(wing,8,8,2.75,1.1,true);
    roof(innEnd,4,7,2.22,.888,true);
    roof(chapelEnd,3,6.5,2.22,.78,true);
    roof(wall(add,-3+s*2.175,-11.7,s*quarter),4.1,12.9,3.65,1.066,true);
    for(let j=-1;j<=1;j++){
      bay(wing,j*2.35,5.45,j!==0);
      cellar(wing,j*2.35);
    }
    bay(innEnd,0,4.45,true);
    bay(chapelEnd,0,3.95,true);
    cellar(chapelEnd,0);
    if(s<0)cellar(innEnd,0);
    bay(mansion,s*6.37,5.27,true,true);
    bay(mansion,s*4.04,5.27,s<0);
    bay(lodge,s*4.25,4.7,true,true);
    bay(lodge,s*2.22,4.7,s>0);
    // Repeat the wing motif below the owl on the two house colours.
    for(const [f,x,y,color] of [[mansion,s*2.23,5.01,plum],[chapel,s*1.5,4.38,teal]] as const){
      for(const side of sides){
        f.put(gold,x+side*.46,y-.055,.197,.048,2.13,.054,0,.22);
        for(let i=0;i<3;i++)
          f.put(gold,x+side*(.195-i*.036),y-.488-i*.117,.211,.337-i*.048,.076,.052,
            side*.453,.36,'sphere');
      }
      f.put(honey,x,y,.258,.171,.171,.04,PI/4,.51);
      f.put(color,x,y,.284,.089,.089,.028,PI/4);
    }
  }
}
