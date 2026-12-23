import type {MoonPart} from './moon-garden.ts';

const {cos,sin,PI}=Math;
const ivory=0xffdfa6, gold=0xe1a257, bronze=0x96543f, plum=0x40283c, ink=0x20283f;
const jade=0x197172, malachite=0x47a693, cobalt=0x294d89, claret=0x902942, chestnut=0x914633;
const sides=[-1,1] as const;
const quarter=PI/2;

// Local +Z looks out from the edge of a landing. The quarter-turn
// cylinder gives a round brass inset on a wall, even on the east lodge.
function frame(add:MoonPart,x:number,z:number,angle:number){
  const c=cos(angle),s=sin(angle);
  function tile(color:number,u:number,y:number,v:number,w:number,h:number,d:number,
    glow=0,roll=0,yaw=0){
    add(color,x+c*u+s*v,y,z-s*u+c*v,w,h,d,angle+yaw,glow,'cube',roll);
  }
  function coin(color:number,u:number,y:number,v:number,size:number,glow=0){
    add(color,x+c*u+s*v,y,z-s*u+c*v,size,.019,size,angle+quarter,glow,'cylinder',quarter);
  }
  function moon(u:number,y:number,v:number,size:number,back:number,side:number){
    coin(back,u,y,v,size);
    coin(ivory,u,y,v+.009,size*.78,.43);
    coin(back,u+side*.135*size,y+.075*size,v+.017,size*.67);
    tile(gold,u+side*.18*size,y+.038*size,v+.03,.139*size,.139*size,.015,.44,PI/4);
  }
  return {tile,coin,moon};
}

// Narrow runners lap over the front edges, leaving pale stone at the
// sides and the two original low lamps on every third step unobstructed.
function stairs(add:MoonPart,x:number,z:number,angle:number,height:number,dye:number){
  const {tile}=frame(add,x,z,angle);
  for(let i=1;i<height*4;i++){
    const y=height-i*.25,v=(i-.5)*.5;
    tile(dye,0,y+.003,v,1.424,.012,.478);
    tile(dye,0,y-.112,v+.267,1.422,.247,.022);
    tile(plum,0,y-.202,v+.279,1.392,.046,.012);
    for(const k of sides){
      tile(gold,k*.622,y+.011,v,.046,.008,.482,.24);
      tile(gold,k*.622,y-.092,v+.288,.047,.213,.018,.22);
      tile(ivory,k*.525,y+.01,v,.031,.013,.205,.15,0,k*.15);
      // Low relief in the stair stringer, becoming taller with the step.
      if(y>.25){
        tile(0x496080,k*1.255,(y-.115)*.5,v,.03,y-.19,.442);
        tile(ink,k*1.273,(y-.115)*.5,v,.018,y-.302,.339);
        tile(gold,k*1.287,y-.265,v,.123,.123,.018,.25,PI/4,k*quarter);
        if(y>.75)tile(dye,k*1.287,(y-.28)*.5,v,.016,y-.55,.188,.15);
      }
    }
    if(i%3===0)tile(ivory,0,y+.012,v,.135,.009,.135,.24,0,PI/4);
  }
}

// Thin corner stays with folded tips. The pale coping remains visible
// across the whole edge. Do not cover the observatory dial or jump arrows.
function edging(add:MoonPart,x:number,z:number,w:number,d:number,h:number,dye:number){
  const wide=w>3;
  const a=w*.5-.193,b=d*.5-.193;
  for(const s of sides){
    add(dye,x+a*s,h+.006,z,.07,.009,2*b-.219);
    add(dye,x,h+.006,z+b*s,2*a-.219,.009,.07);
    for(const t of sides){
      const u=x+s*a,v=z+t*b;
      add(bronze,u,h+.007,v,.221,.011,.221,PI/4);
      add(gold,u,h+.013,v,.158,.009,.158,PI/4,.25);
      add(dye,u,h+.018,v,.088,.008,.088,PI/4);
      if(wide){
        add(dye,u-s*.428,h+.006,v-t*.412,.66,.01,.072,-t*s*PI/4);
        add(gold,u-s*.247,h+.01,v-t*.235,.12,.009,.12,PI/4,.25);
      }
    }
  }
  if(!wide)return;
  for(let j=1;j<w;j++)add(0x586687,x-w*.5+j,h+.005,z,.018,.006,d-.508);
  for(let j=1;j<d;j++)add(0x586687,x,h+.006,z-d*.5+j,w-.508,.006,.018);
}

function dial(add:MoonPart,x:number,z:number,h:number,dye:number,direction:number){
  const disc=(color:number,u:number,v:number,y:number,r:number,glow=0)=>
    add(color,x+u,h+y,z+v,r,.008,r,0,glow,'cylinder');
  disc(ink,0,0,.01,2.25);
  disc(gold,0,0,.016,2.16,.18);
  disc(dye,0,0,.021,2.055);
  disc(ivory,0,0,.027,1.13,.19);
  disc(dye,direction*.183,.112,.032,.97);
  for(let j=0;j<16;j++){
    const a=j*PI/8,r=.854;
    add(j%4?gold:ivory,x+sin(a)*r,h+.026,z+cos(a)*r,.074,.008,j%4?.081:.183,a,.23);
  }
  for(const [u,v,r] of [[.177,-.118,.172],[.39,.078,.075],[.129,.23,.047]] as const)
    add(ivory,x+u*direction,h+.037,z+v,r,.006,r,PI/4,.27);
}

function pier(add:MoonPart,x:number,h:number){
  const z=2;
  edging(add,x,z,2,2.5,h,cobalt);
  for(const k of sides){
    const {tile,moon}=frame(add,x+k,z,k*quarter);
    const y=h-.455;
    // The double chevrons are part of the original pier. These layers
    // sit behind their face, outlining the landing from the approach.
    tile(ink,0,y,.004,2.32,.394,.02);
    for(const s of sides){
      tile(cobalt,s*.751,y,.021,.737,.289,.012,.16);
      tile(gold,s*.748,y,.03,.563,.045,.016,.26);
      for(const u of [.356,1.108]){
        tile(gold,s*u,y,.034,.132,.132,.022,.21,PI/4);
        tile(ink,s*u,y,.048,.077,.077,.017,0,PI/4);
      }
      if(h>1){
        tile(0x516480,s*.977,.777,.015,.205,1.103,.058);
        tile(gold,s*.977,.784,.047,.051,.934,.021,.23);
        tile(ink,s*.613,.79,.025,.271,.271,.065,0,PI/4);
        tile(gold,s*.613,.79,.064,.133,.133,.021,.22,PI/4);
      }
    }
    if(k>0)moon(0,y,.035,.326,ink,-1);
    if(h>1){
      tile(ink,0,.795,.009,1.655,1.014,.029);
      tile(cobalt,0,.795,.026,1.558,.933,.015);
      moon(0,.795,.046,.789,ink,k);
    }
    const back=frame(add,x,z-1.25,PI);
    back.tile(bronze,k*.663,h-.496,.024,.093,.422,.063);
    back.tile(gold,k*.663,h-.471,.062,.157,.157,.024,.26,PI/4);
  }
  for(let j=0;j<12;j++){
    const a=j*PI/6;
    add(j%3?cobalt:bronze,x+.623*sin(a),h+.007,z+.623*cos(a),.062,.011,j%3?.073:.148,a);
  }
}

// Extend the old narrow diamond panels into three matching bays.
function bays(add:MoonPart,x:number,z:number,angle:number,h:number,spacing:number,dye:number){
  const {tile,moon}=frame(add,x,z,angle);
  const width=spacing*3;
  for(const y of [.118,h-.368]){
    tile(ink,0,y,.029,width,.112,.081);
    tile(gold,0,y+.014,.073,width-.043,.033,.017,.18);
  }
  for(let i=-1;i<=1;i++){
    const u=i*spacing,y=h*.44;
    for(const s of sides){
      tile(gold,u+s*.313,y,.083,.038,h*.522,.021,.26);
      tile(0xb3bbcf,u+s*.63,y,.069,.118,h*.757,.036);
      tile(dye,u+s*.63,y,.094,.072,h*.64,.019);
      for(const t of sides)tile(gold,u+s*.63,y+t*h*.279,.104,.102,.102,.028,.26,PI/4);
    }
    if(i===0)moon(u,y,.116,h*.322,ink,1);
    else{
      tile(dye,u,y,.107,.181,.181,.02,.12,PI/4);
      for(const s of sides)tile(gold,u,y+s*h*.185,.091,.113,.113,.022,.39,PI/4);
    }
  }
}

function gallery(add:MoonPart){
  // The centre of the gallery already has a red carpet and an owl crest.
  // Stop the two outer marquetry borders before they reach the runner.
  for(const s of sides){
    const x=-3+s*3.342;
    edging(add,x,-8,4,4,3,claret);
    for(let j=0;j<5;j++){
      const u=x+(j-2)*.693;
      add(bronze,u,2.804,-5.966,.17,.205,.062);
      add(gold,u,2.798,-5.924,.124,.124,.031,0,.39,'cube',PI/4);
    }
  }
  for(const [x,z,angle,w] of [[2.5,-6.5,quarter,1],[-8.5,-8,-quarter,4],[1.75,-7,PI,1.5]] as const){
    const {tile,moon}=frame(add,x,z,angle);
    const n=w>2?3:1;
    for(let i=0;i<n;i++){
      const u=(i-(n-1)*.5)*w/n;
      tile(ink,u,1.36,.043,.723,1.605,.046);
      tile(claret,u,1.36,.071,.64,1.494,.032);
      for(const s of sides){
        tile(gold,u+s*.259,1.36,.089,.031,1.321,.024,.29);
        tile(gold,u,1.36+s*.522,.092,.159,.159,.018,.32,PI/4);
      }
      moon(u,1.36,.109,.497,ink,1);
    }
  }
}

function cellar(add:MoonPart){
  // Seen at eye level on the pursuit route. Leave the opening between
  // the two grape plaques as wide as the stair flight.
  const end=frame(add,-8,11.5,quarter);
  for(const [u,w] of [[-2,.78],[1.75,1.25]] as const){
    end.tile(plum,u,.763,.022,w,1.36,.068);
    end.tile(bronze,u,.763,.056,w-.087,1.263,.032);
    end.tile(chestnut,u,.763,.074,w-.155,1.174,.026);
    for(const s of sides){
      end.tile(gold,u+s*(w/2-.111),.763,.095,.039,1.165,.025,.23);
      end.tile(gold,u,.763+s*.537,.092,w-.272,.046,.021,.24);
      end.tile(jade,u+s*.103,1.093,.099,.222,.111,.033,.21,s*.466);
    }
    for(let j=0;j<3;j++)for(let k=0;k<=j;k++){
      const x=u+.155*(k-.5*j);
      end.coin(plum,x,.559+j*.139,.093,.18);
      end.coin(j%2?0xdd7c85:0xc16b75,x,.559+j*.139,.109,.134,.23);
      end.coin(ivory,x-.021,.583+j*.139,.12,.043,.28);
    }
  }
  const vault=frame(add,-11.5,9,PI);
  for(let i=-2;i<=2;i++){
    const u=i*1.3;
    // Gilt rivets follow the old iron bands. The brass bung in the
    // original centre stays clear of all of the new details.
    for(let j=0;j<8;j++){
      const a=(j+.5)*PI/4;
      vault.coin(gold,u+.505*sin(a),.68+.505*cos(a),.067,.057,.21);
    }
    for(const s of sides)vault.tile(bronze,u+s*.097,.68,.096,.017,.871,.016);
  }
}

export function moonPath(add:MoonPart){
  stairs(add,-6.75,-6,0,3,claret);
  stairs(add,-13.75,-4,PI,2.25,jade);
  stairs(add,12.25,6,0,2.5,cobalt);
  stairs(add,-8,11.75,quarter,1.75,chestnut);
  gallery(add);
  cellar(add);
  pier(add,4,1);
  pier(add,7,2);
  edging(add,12,2.5,4,7,2.5,cobalt);
  edging(add,-11.5,11.5,7,5,1.75,chestnut);
  edging(add,-13.5,-1.5,5,5,2.25,jade);
  dial(add,12,2.5,2.5,cobalt,-1);
  dial(add,-11.5,11.5,1.75,chestnut,1);
  for(let i=0;i<24;i++){
    const a=i*PI/12;
    add(i%3?malachite:gold,-13.5+sin(a)*1.379,2.275,-1.5+cos(a)*1.379,
      i%3?.054:.091,.012,i%3?.124:.199,a,.31);
  }
  bays(add,10,2.5,-quarter,2.5,2.2,cobalt);
  bays(add,-11.5,14,0,1.75,2.2,chestnut);
  bays(add,-13.5,1,0,2.25,1.56,jade);
  bays(add,-11,-1.5,quarter,2.25,1.56,jade);
}
