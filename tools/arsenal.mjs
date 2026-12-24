// Twelve more tools, built entirely from the hard-surface kit in
// gear-detail.mjs. Same units and tracks as the first six: 1000 units per
// scene unit, muzzle toward -Z, grip near z=0. Track `a` is the receiver,
// track `b` is whatever moves (magazine, barrels, rotor, slide or cylinder).
import {artist,tidy,tint,optic,rails,port,muzzle,grip,endCap,crown,palette} from './gear-detail.mjs';

const {iron,blue,dark,steel,bright,shadow,rubber,poly,olive,sand,bronze,brass,walnut,wood,ivory,lens,red}=palette;
const birch=[.05,.46,158,102,64],plum=[.12,.4,104,44,40],amber=[.16,.22,224,152,52],honey=[.1,.3,250,196,88],
  slate=[.2,.5,70,92,108],teal=[.2,.46,52,116,118],coral=[.14,.42,214,92,70],nickel=[.86,.24,176,180,178],
  gold=[.84,.25,222,176,88],oldGold=[.8,.34,168,124,58],moss=[.2,.6,84,98,66],cream=[.1,.52,214,200,170],
  gunblue=[.8,.3,54,66,92];
const {PI,cos,sin}=Math;

// A long grain drawn as thin inlaid strips that follow the lower edge.
function grainy(a,rows,w,base){
  rows.forEach(([z0,y0,z1,y1],i)=>a.slab([[z0,y0],[z0+9,y0+1.5],[z1,y1+1.2],[z1-12,y1-.9]],w,
    tint(base,.8+(i%3)*.2),0));
}
function tube(a,z0,z1,y,r,m,x=0,n=18){
  a.lathe([[z0,0],[z0,r-1.2],[z0+1.2,r],[z1-1.2,r],[z1,r-1.2],[z1,0]],y,m,n,2,x);
}
function bore(a,z,y,r,x=0){
  a.lathe([[z-.3,r*.98,steel],[z-.4,r*.7,steel],[z+7,r*.6,shadow],[z+7,0,shadow]].map(([u,v,m])=>[u,v,m]),y,shadow,18,2,x);
}
function guard(a,z0,z1,y,drop,w=5,m=iron){
  // Trigger bow: three thin bars around an open space, with the trigger.
  a.slab([[z0,y],[z0+6,y],[z0+10,y-drop+5],[z0+3,y-drop]],w,m,.9);
  a.slab([[z0+3,y-drop],[z1-2,y-drop],[z1-3,y-drop+5.5],[z0+8,y-drop+5.5]],w,m,.9);
  a.slab([[z1-7,y-drop+2],[z1-1,y-drop],[z1+3,y],[z1-4,y]],w,m,.9);
  a.slab([[(z0+z1)/2-2,y+1],[(z0+z1)/2+6,y+1],[(z0+z1)/2+3,y-drop*.38],[(z0+z1)/2-3,y-drop*.68],[(z0+z1)/2-6,y-drop*.66],[(z0+z1)/2-2,y-drop*.35]],
    3.2,steel,.7);
}
function ironSight(a,z,y,h,w=15){
  a.body(z-7,z+9,y+3,w*.62,4,2,dark,.8);
  for(const x of [-w*.48,w*.48])a.top(x,y+h*.5,z,3.4,h,11,iron,.9);
  a.top(0,y+h*.36,z,2.8,h*.7,3.6,dark,.4);
  a.top(0,y+h*.74,z+1,3.2,2.6,4,red,.3);
}
// Bent sheet magazine. `path` holds [z,y] centres from the top down.
function curved(b,path,half,w,m,foot,ribs=3){
  const side=path.map(([z,y],i)=>{
    const [p,q]=[path[Math.max(0,i-1)],path[Math.min(path.length-1,i+1)]];
    const dz=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dz,dy);
    return [z,y,-dy/l,dz/l];
  });
  const edge=(k,w0)=>side.map(([z,y,nz,ny])=>[z+nz*k,y+ny*k]).concat(side.map(([z,y,nz,ny])=>[z+nz*w0,y+ny*w0]).reverse());
  b.slab(edge(-half,half),w,m,2);
  for(let i=0;i<ribs;i++){
    const u=-half*.62+i*half*1.24/Math.max(1,ribs-1);
    b.slab(edge(u-2.7,u+2.7).slice(1,-1),w+1.1,tint(m,1.3),.7);
  }
  const [z,y,nz,ny]=side[side.length-1];
  const tz=-ny,ty=nz; // along the outgoing end
  const s=ty>0?-1:1;
  b.slab([[z-nz*(half+3),y-ny*(half+3)],[z+nz*(half+3),y+ny*(half+3)],
    [z+nz*(half+3)+s*tz*10,y+ny*(half+3)+s*ty*10],[z-nz*(half+3)+s*tz*10,y-ny*(half+3)+s*ty*10]],w+2.4,foot,1.4);
}
function scope(a,z0,z1,y,r,front,m=dark){
  const {lathe,ring,pad,screw}=a,mid=(z0+z1)/2;
  lathe([[z0,0],[z0,front-9,lens],[z0-4,front-9,shadow],[z0-4,front-1],[z0-2,front,steel],[z0+62,front],
    [z0+72,front-2,blue],[z0+96,r],[z1-54,r],[z1-40,r+6],[z1-34,r+8,steel],[z1,r+8],[z1,0]],y,m,30);
  ring(z0+8,z0+20,y,front+1.2,rubber,1,30);
  ring(z0+48,z0+53,y,front+.9,bronze,.6,30);
  for(let i=0;i<5;i++)ring(z1-30+i*5,z1-27+i*5,y,r+9,i===2?bronze:rubber,.5,28);
  optic(a,z1+4,y,r+8);
  for(const s of [-1,1]){
    const prof=[[r-2,11],[r+10,11],[r+11,13,steel],[r+19,13],[r+20,11,steel],[r+20,0,dark]];
    lathe(s<0?prof.map(([x,q,c])=>[-x,q,c]).reverse():prof,y,m,20,0,mid);
  }
  lathe([[y+r-2,12],[y+r+9,12],[y+r+10,14,steel],[y+r+20,14],[y+r+21,12,steel],[y+r+21,0,dark]],mid,m,20,1);
  crown(a,mid,y+r+21,11);
  return (z,base)=>{
    pad(z,(base+y-r)/2+2,18,y-r-base+10,13,iron,1.2,3);
    ring(z-9,z+9,y,r+3,iron,1.2,26);
    screw(z,base+7,13,3.6);
    for(const x of [-r-1,r+1])a.top(x,y+1,z,6,5,13,steel,.8);
  };
}

function lynx(a,b){
  const {slab,pad,body,ring,screw,vent,top,lathe,stamp}=a;
  // Slanted brake, tower sight, gas block and a separate piston tube.
  lathe([[-664,0],[-664,8,shadow],[-665,8],[-665,13],[-662,14.5,steel],[-622,14.5],[-620,12,steel],[-620,0]],10,dark,22);
  for(const z of [-652,-638])vent(z,12,7,12,14.2,-.3);
  tube(a,-622,-405,10,9,iron);
  ring(-606,-598,10,11.5,blue);
  slab([[-574,2],[-540,2],[-545,44],[-552,58],[-564,58],[-570,44]],8,iron,1.6);
  ring(-575,-541,10,15,dark,1.4);
  for(const x of [-8,8])top(x,63,-558,3.6,16,12,iron,1);
  top(0,62,-558,2.6,16,3.4,steel,.4);
  top(0,71,-557,3,3,4,red,.3);
  ring(-505,-478,10,14.5,dark,1.4);
  slab([[-506,8],[-478,8],[-462,38],[-490,42]],10,iron,1.4);
  tube(a,-489,-400,35,9.5,blue);
  tube(a,-614,-470,-13,3.2,steel);
  // Laminated handguards with cooling slots and steel ferrules.
  body(-412,-243,3,24,22,10,birch,3);
  body(-404,-248,35,17,15,11,birch,3);
  for(let i=0;i<5;i++)vent(-384+i*29,14,18,6,24.4);
  for(let i=0;i<4;i++)body(-400+i*39,-398+i*39,3,24.5,22.5,10,tint(birch,.7),0);
  grainy(a,[[-408,-3,-250,-1],[-408,-9,-250,-6],[-408,-14,-250,-13],[-400,34,-254,36],[-400,40,-254,41]],24.4,birch);
  for(const z of [-416,-246]){body(z,z+10,6,25.5,24.5,10,iron,1.6);screw(z+5,-2,25.2,3.6);}
  // Rear sight leaf.
  body(-245,-196,33,17,15,4,iron,1.6);
  slab([[-240,47],[-168,44],[-168,49],[-238,55]],8,blue,1);
  for(const x of [-6,6])top(x,55,-172,4,10,6,dark,.9);
  top(0,50.5,-196,17,4,12,steel,1);
  // Stamped receiver, ribbed dust cover, long ejection cut and selector.
  body(-240,34,-3,20,27,5,gunblue,1.8);
  body(-198,30,26,18.5,14,11,dark,2.4);
  for(let i=0;i<7;i++)body(-170+i*26,-163+i*26,26.6,19.3,14.6,11,iron,1.2);
  pad(-124,13,102,17,20.6,shadow,.4,4);
  pad(-118,14,84,11,21,bright,.7,3);
  tube(a,-112,-104,14,4,steel,24);
  lathe([[18,5],[34,5],[37,7,steel],[48,7],[50,5,steel],[50,0]],14,steel,14,0,-84);
  slab([[-88,-4],[-6,1],[4,6],[4,13],[-10,9],[-88,2]],21.8,iron,.9);
  screw(-1,8,21,5,steel);
  for(const [z,y] of [[-226,-12],[-196,-18],[-26,-14],[18,-14],[-226,14]])screw(z,y,20,3.4);
  stamp(-60,-17,20.35);
  pad(-198,-18,26,10,20.7,iron,.6,3);
  slab([[-74,-29],[-54,-29],[-60,-62],[-68,-60]],7,iron,1);
  guard(a,-58,6,-28,34);
  // Grip and sculpted laminated stock with a steel butt plate.
  grip(a,16,-86,36,88,17,-.36,plum);
  slab([[30,21],[58,20],[250,8],[266,-104],[242,-108],[72,-36],[30,-29]],19,birch,3.4);
  grainy(a,[[46,12,250,1],[46,5,250,-13],[50,-3,250,-28],[58,-11,250,-43],[72,-18,248,-59],[98,-28,247,-76],[136,-43,246,-92]],19.2,birch);
  slab([[34,24],[56,22],[58,-32],[34,-32]],21,iron,1.6);
  for(const y of [12,-22])screw(46,y,21,4);
  endCap(a,264,-49,19,60);
  pad(150,-20,28,8,19.9,dark,.8,3);
  tube(a,146,154,-20,3,steel,20);
  curved(b,[[-150,-20],[-156,-70],[-170,-118],[-194,-164],[-222,-200]],25,14,plum,tint(plum,.7),3);
  b.pad(-150,-30,48,12,15.4,iron,1,2);
}

function mesa(a,b){
  const {slab,pad,body,ring,screw,vent,top,stamp}=a;
  const tan=tint(sand,1.1);
  muzzle(a,-634,12,15,62);
  tube(a,-574,-420,12,11,iron);
  ring(-548,-530,12,14,blue);
  body(-520,-470,14,17,20,5,dark,2);
  ironSight(a,-494,33,34);
  screw(-494,14,17,4.6);
  // One-piece upper with a full rail and stepped side windows.
  body(-468,44,24,23,34,8,tan,2.6);
  rails(a,-462,38,64,14,dark);
  for(let i=0;i<6;i++){
    vent(-438+i*34,34,22,10,23.6);
    vent(-438+i*34,16,22,8,23.6);
  }
  for(const s of [-1,1]){
    a.slab([[-452,2],[-262,2],[-262,-8],[-452,-8]],4,dark,1,s*24);
    for(let i=0;i<9;i++)a.slab([[-448+i*21,4],[-438+i*21,4],[-438+i*21,-10],[-448+i*21,-10]],4,iron,.8,s*26);
  }
  body(-456,-258,-16,18,7,4,dark,1.4);
  for(let i=0;i<9;i++)top(0,-24,-446+i*21,34,5,10,iron,1);
  port(a,-112,26,23.4,96);
  body(-232,-206,24,24.4,35.4,8,tint(tan,.86),1.4);
  pad(-190,40,34,9,24,dark,.9,3);
  tube(a,-196,-184,40,5.4,steel,29);
  tube(a,-196,-184,40,5.4,steel,-29);
  for(const [z,y] of [[-452,44],[-246,44],[-216,8],[-24,42],[28,42],[28,6]])screw(z,y,23,3.7);
  // Dark lower with a deep magazine well and an enlarged bow.
  slab([[-182,-8],[50,-8],[50,-34],[14,-44],[-60,-44],[-66,-72],[-172,-72],[-182,-54]],20,poly,2.2);
  slab([[-174,-46],[-66,-46],[-68,-70],[-170,-70]],21.4,dark,1.4);
  stamp(-34,-22,20.6);
  screw(20,-24,20,5,steel);screw(-52,-26,20,3.4);
  pad(4,-22,18,5,21.6,steel,.7,2,-.2);
  pad(-14,-16,4,4,21,red,.4,1);
  guard(a,-62,6,-42,32,6);
  grip(a,14,-98,40,92,19,-.42);
  // The folding boot-shaped stock.
  body(42,62,14,21,38,6,dark,2);
  slab([[60,48],[162,50],[186,40],[270,38],[276,-96],[238,-100],[196,-54],[128,-30],[60,-26]],19,tan,3);
  slab([[84,30],[170,32],[190,22],[246,20],[250,-60],[214,-40],[138,-12],[84,-8]],20.2,tint(tan,.8),1.6);
  body(72,176,52,17,9,7,poly,2.2);
  for(let i=0;i<5;i++)pad(92+i*17,53,6,9,17.8,dark,.7,2);
  screw(74,2,19.4,6,steel);screw(226,2,20.4,4.4);
  pad(156,4,54,12,20.8,dark,1,4);
  endCap(a,272,-29,20,66);
  // Compact prism sight with a hood and a fibre strip.
  body(-128,-34,82,15,10,4,iron,2);
  a.lathe([[-140,0],[-140,18,lens],[-146,18,shadow],[-146,23],[-143,25,steel],[-96,25],[-84,19],[-52,19],[-40,23],[-16,23],[-16,0]],108,dark,28);
  ring(-122,-108,108,26,bronze,.8,28);
  optic(a,-13,108,22);
  body(-92,-56,130,6,5,3,coral,1);
  for(const z of [-112,-50])screw(z,84,15,4.4);
  crown(a,-70,129,8);
  b.pad(-120,-108,72,150,15,sand,2.2,4,.1);
  for(const z of [-140,-120,-100])b.pad(z,-112,7,112,16.2,tint(sand,.78),.9,2,.1);
  b.pad(-128,-182,82,13,18,rubber,1.6,4,.1);
  b.pad(-114,-52,72,8,16,iron,.9,2,.1);
}

function hive(a,b){
  const {slab,pad,body,ring,screw,vent,top,lathe,stamp}=a;
  muzzle(a,-318,18,15,46);
  tube(a,-262,-190,18,12,iron);
  ring(-232,-214,18,17,blue);
  // Wrap-around shell. Two open loops leave clear space around both hands.
  body(-214,232,16,25,24,11,slate,4);
  slab([[-214,6],[-52,6],[-40,-20],[-56,-34],[-150,-34],[-206,-16]],23,slate,3);
  slab([[-152,-22],[-104,-26],[-82,-74],[-72,-116],[-96,-128],[-128,-122],[-142,-80]],20,slate,4.4);
  slab([[-96,-128],[-76,-116],[-34,-108],[4,-114],[12,-126],[-20,-128]],17,slate,3.4);
  slab([[-8,-10],[44,-10],[52,-66],[36,-124],[2,-128],[-8,-74]],20,slate,4.4);
  slab([[44,-2],[232,0],[238,-98],[214,-106],[162,-82],[96,-40],[44,-26]],22,slate,4);
  slab([[118,-12],[214,-12],[217,-78],[188,-74],[128,-36]],23,tint(slate,.76),1.8);
  for(let i=0;i<5;i++){
    pad(8+i*3.4,-42-i*15,29,6,21,rubber,1.1,2,-.12);
    pad(-116+i*4.6,-44-i*15,26,6,21,rubber,1.1,2,-.24);
  }
  slab([[-52,-34],[-46,-34],[-42,-56],[-50,-66],[-56,-64],[-50,-52]],3.4,steel,.8);
  pad(-44,-24,24,6,24,red,.8,3);
  // Hex vents carry the name onto the side of the shell.
  for(let r=0;r<3;r++)for(let i=0;i<4-(r%2);i++)for(const s of [-1,1]){
    const z=66+i*21+(r%2)*10.5,y=24-r*16.5;
    lathe(s>0?[[24.6,9],[25.9,8,steel],[25.9,0,shadow]]:[[-25.9,0,shadow],[-25.9,8,shadow],[-24.6,9,steel]],y,shadow,6,0,z);
  }
  stamp(-184,10,25.4);
  for(const [z,y] of [[-196,26],[-58,26],[24,26],[210,26],[206,-88],[-120,-112]])screw(z,y,z>200&&y<0?22:25,3.6);
  pad(-92,20,66,9,25.8,dark,.8,3);
  tube(a,-124,-112,22,5,steel,29);tube(a,-124,-112,22,5,steel,-29);
  // Bridge above the magazine holds a round window sight.
  body(-150,-130,56,22,22,7,dark,2);
  body(4,22,56,22,22,7,dark,2);
  body(-152,24,84,15,8,4,dark,2);
  rails(a,-146,20,95,12,iron);
  lathe([[-116,0],[-116,20,lens],[-120,20,shadow],[-120,25],[-117,27,steel],[-58,27],[-55,25,steel],[-55,0]],122,poly,30);
  ring(-104,-90,122,28,honey,.9,30);
  optic(a,-52,122,24);
  body(-104,-68,97,15,7,3,iron,1.4);
  for(const z of [-96,-76])screw(z,98,15,3.8);
  endCap(a,234,-40,23,56);
  body(178,226,42,17,7,5,rubber,2);
  // Clear honey-coloured magazine. A row of brass is visible inside.
  b.body(-206,170,56,17,12,5,amber,2.2);
  b.body(-198,-150,56,18,13,5,tint(amber,.6),1.4);
  b.body(150,186,54,19,15,7,poly,2.4);
  for(let i=0;i<24;i++)b.lathe([[-15,0],[-15,4.4,brass],[4,4.4],[9,3.2,bronze],[16,.8,bronze],[16,0]],
    68.4,brass,8,0,-140+i*11.6);
  for(let i=0;i<4;i++)b.body(-118+i*62,-114+i*62,57,18,13.4,5,tint(amber,.66),1);
  b.top(0,70.6,168,20,3,18,honey,.8);
}

function drumline(a,b){
  const {slab,pad,body,ring,screw,vent,top,lathe,stamp}=a;
  // Slotted compensator, bead and a tapered barrel with machined fins.
  lathe([[-486,0],[-486,8,shadow],[-487,8],[-487,15],[-484,17,steel],[-428,17],[-424,13,steel],[-424,0]],10,gunblue,24);
  for(let i=0;i<4;i++)top(0,26,-474+i*12,17,4,5,shadow,.4);
  slab([[-452,24],[-436,24],[-441,42],[-449,42]],3.4,iron,1);
  top(0,43,-446,4,4,5,brass,.6);
  tube(a,-428,-222,10,11,gunblue);
  for(let i=0;i<19;i++)ring(-352+i*6.7,-348.6+i*6.7,10,15.5+i*.18,i%6===5?steel:gunblue,.8,24);
  // Milled receiver, actuator slot and a tall adjustable aperture.
  body(-226,66,0,20,29,6,gunblue,2.6);
  body(-222,58,27,17,8,7,iron,2.4);
  top(0,36,-90,10,3,150,shadow,.4);
  lathe([[33,5],[42,5],[44,10,steel],[53,10],[56,8,steel],[56,0]],-112,steel,18,1);
  port(a,-96,10,20.5,80);
  body(28,56,38,12,8,3,iron,1.4);
  slab([[34,44],[52,44],[48,66],[38,66]],11,blue,1.4);
  lathe([[33,0],[33,3,shadow],[34,7,shadow],[34,10,steel],[49,10]],57,iron,16);
  body(-226,60,-31,17,9,4,iron,2);
  for(const [z,y] of [[-208,14],[-208,-14],[-34,-16],[8,-16],[44,14],[44,-14]])screw(z,y,20,3.8);
  slab([[-22,-9],[8,-5],[10,1],[-20,-2]],21.6,steel,.7);
  slab([[24,-10],[48,-6],[50,0],[26,-3]],21.6,steel,.7);
  stamp(-196,1,20.4,brass);
  guard(a,-54,8,-38,32);
  // Ribbed front and rear grips, deep red walnut.
  slab([[-338,-6],[-268,-6],[-262,-22],[-276,-44],[-284,-118],[-316,-122],[-326,-60],[-342,-26]],17,walnut,4.6);
  for(let i=0;i<5;i++)pad(-304+i*2.4,-48-i*14.5,36,6.5,18.3,tint(walnut,i%2?.8:1.25),2,3,-.1);
  body(-340,-262,-3,16,7,5,iron,2);
  slab([[2,-32],[42,-32],[52,-70],[64,-134],[34,-144],[14,-84]],17,walnut,4.6);
  for(let i=0;i<5;i++)pad(28+i*4.8,-62-i*15,32,6.5,18.3,tint(walnut,i%2?.8:1.25),2,3,-.32);
  // Quick-detach stock with a brass inlay.
  slab([[62,-2],[92,-6],[132,-30],[296,-62],[306,-158],[280,-160],[128,-86],[62,-36]],18,walnut,4);
  grainy(a,[[128,-36,292,-70],[122,-43,293,-82],[122,-50,294,-95],[128,-60,295,-108],[142,-72,296,-122],[170,-88,297,-136],[204,-106,298,-149]],18.2,walnut);
  slab([[62,2],[84,0],[104,-14],[104,-26],[62,-22]],19.4,iron,1.6);
  for(const z of [74,94])screw(z,-14,19.4,3.8);
  pad(228,-92,34,12,18.9,brass,.8,4,-.2);
  endCap(a,304,-110,18,50);
  // The drum: ribbed face plate, winding key and a riveted rim.
  const cy=-104,cz=-124,R=70;
  b.lathe([[-29,0],[-29,20,steel],[-27,24,dark],[-27,46],[-29,50],[-29,61,iron],[-25,68],[-22,R,steel],[22,R],[25,68,steel],
    [29,61],[29,50,iron],[27,46],[27,24],[29,20,dark],[29,0,steel]],cy,gunblue,44,0,cz);
  for(let i=0;i<12;i++){
    const t=i*PI/6,z=cz+cos(t)*56,y=cy+sin(t)*56;
    b.screw(z,y,28.4,2.6,brass);
    const u=t+PI/12;
    b.slab([[cz+cos(u)*27,cy+sin(u)*27],[cz+cos(u+.1)*45,cy+sin(u+.1)*45],[cz+cos(u+.24)*45,cy+sin(u+.24)*45],[cz+cos(u+.24)*27,cy+sin(u+.24)*27]],
      28,iron,.7);
  }
  for(let i=0;i<20;i++){const t=i*PI/10;b.top(0,cy+sin(t)*R,cz+cos(t)*R,40,3.4,3.4,steel,.6);}
  b.pad(cz,cy,30,8,33,brass,1.4,3,.5);
  b.screw(cz,cy,31,5,brass);
  b.body(-160,-88,-40,13,14,3,iron,1.6);
}

function anvil(a,b){
  const {slab,pad,body,ring,screw,vent,top,lathe,stamp}=a;
  const coat=tint(poly,1.02);
  // Shrouded bore with a toothed breaching collar.
  lathe([[-486,0],[-486,12,shadow],[-488,12],[-488,20],[-485,22,steel],[-448,22],[-446,19,steel],[-446,0]],8,dark,26);
  for(let i=0;i<8;i++){const t=i*PI/4;a.lathe([[-496,0],[-496,3.4],[-486,4.4],[-486,0]],8+sin(t)*17,steel,8,2,cos(t)*17);}
  tube(a,-450,-290,8,18,iron,0,26);
  for(let i=0;i<4;i++)ring(-434+i*11,-428+i*11,8,20,blue,.9,26);
  tube(a,-440,-290,-24,9,dark);
  body(-420,-398,-6,22,34,8,dark,2.4);
  ironSight(a,-410,28,38,18);
  // Broad stamped housing with a high top cover, clearly heavier than a rifle.
  slab([[-310,44],[196,44],[222,26],[226,-96],[196,-100],[120,-34],[60,-38],[-190,-40],[-310,-30]],25,coat,4);
  body(-308,204,42,21,14,8,dark,3);
  rails(a,-296,-40,60,14);
  for(let i=0;i<9;i++)pad(-276+i*24,18,12,34,26.2,tint(coat,.68),1,3,.18);
  pad(-190,-18,214,16,26.4,dark,1.2,5);
  for(let i=0;i<9;i++)pad(-282+i*24,-19,10,9,27.2,poly,.8,2);
  port(a,-6,20,25.6,92);
  slab([[62,36],[186,36],[196,24],[196,2],[62,2]],26,tint(coat,.8),1.5);
  stamp(98,20,26.4);
  for(let i=0;i<4;i++)vent(148+i*12,19,6,20,26.4,.2);
  slab([[92,-14],[206,-14],[208,-84],[190,-86],[128,-40],[92,-32]],26,rubber,1.8);
  for(const [z,y] of [[-298,30],[-298,-20],[-66,30],[50,30],[50,-24],[206,14]])screw(z,y,25.4,4.4);
  tube(a,-150,-132,46,6.5,steel,24);tube(a,-150,-132,46,6.5,steel,-24);
  // Carry handle doubles as the rear sight channel.
  slab([[-28,52],[-10,52],[4,92],[-12,96]],9,dark,2);
  slab([[112,52],[134,52],[128,94],[112,96]],9,dark,2);
  slab([[-14,86],[126,86],[128,100],[118,106],[-4,106],[-14,98]],10,iron,2.6);
  for(let i=0;i<6;i++)pad(16+i*16,97,8,13,11,rubber,.9,3);
  for(const x of [-6,6])top(x,108,118,4,8,8,dark,.8);
  guard(a,-52,12,-38,36,7);
  grip(a,20,-92,42,92,20,-.36);
  endCap(a,224,-34,24,60);
  // Wide box. A window on each side shows the stacked shells.
  b.slab([[-164,-34],[-62,-34],[-68,-120],[-84,-196],[-178,-182],[-168,-116]],23,coral,3);
  b.slab([[-150,-64],[-80,-64],[-86,-122],[-98,-172],[-164,-162],[-154,-114]],24.2,shadow,1.2);
  for(let i=0;i<5;i++){
    const y=-76-i*20.5,z=-116-i*i*.75-i*.8;
    for(const s of [-1,1]){
      b.lathe([[z-29,0],[z-29,8,red],[z+14,8],[z+14,8.8,brass],[z+27,8.8,brass],[z+27,0,brass]],y,red,12,2,s*17.4);
    }
  }
  b.slab([[-184,-178],[-80,-192],[-82,-206],[-186,-192]],26,rubber,2);
  b.pad(-114,-42,108,14,24.6,dark,1.4,3);
}

function duet(a,b){
  const {slab,pad,body,screw,top,lathe,stamp}=a;
  const steelwork=nickel;
  // Rounded action body with scrolled inlay, side locks and rebounding hammers.
  slab([[-92,-8],[-44,-6],[-20,20],[6,22],[28,8],[34,-26],[-10,-44],[-92,-44]],24,steelwork,4);
  body(-60,-34,2,22,28,8,steelwork,3);
  slab([[-52,2],[2,8],[18,-6],[14,-26],[-40,-32],[-56,-20]],25.2,tint(steelwork,.8),1.2);
  for(let i=0;i<5;i++){
    const z=-44+i*11,y=-13+3*sin(i*1.7);
    for(const s of [-1,1])lathe(s>0?[[25.2,4.6],[26.1,3.6,gold],[26.1,0,shadow]]:[[-26.1,0,shadow],[-26.1,3.6,shadow],[-25.2,4.6,gold]],y,gold,10,0,z);
    pad(z+5.5,y-7,9,1.6,25.9,gold,.2,.6,.5);
  }
  screw(10,-12,25,4.4,gold);
  tube(a,-104,-84,-30,10,steelwork);
  a.lathe([[-24,11],[-22,13,steel],[22,13],[24,11,steel]],-31,iron,20,0,-92);
  for(const x of [-13,13]){
    a.slab([[-12,18],[2,20],[10,34],[20,44],[16,50],[2,42],[-8,30]],4.6,iron,1.4,x);
    top(x,48,14,8,4,10,steel,1);
  }
  slab([[-12,24],[26,14],[34,18],[14,28],[-8,30]],4,steel,1);
  // Double trigger, engraved bow and the English walnut stock.
  guard(a,-54,14,-42,32,5,steelwork);
  slab([[-10,-40],[-4,-40],[-8,-58],[-14,-62],[-15,-57]],3,gold,.7);
  slab([[4,14],[40,2],[92,-16],[286,-26],[294,-132],[266,-134],[116,-86],[52,-72],[18,-52],[4,-42]],20,walnut,5);
  grainy(a,[[70,-20,282,-36],[62,-28,283,-48],[58,-36,284,-60],[58,-44,285,-73],[64,-53,286,-86],[82,-63,287,-98],[116,-74,288,-110],[160,-90,289,-122]],20.2,walnut);
  slab([[24,-14],[64,-26],[68,-58],[40,-62],[22,-42]],21.2,tint(walnut,.68),1.6);
  for(let i=0;i<7;i++)slab([[26+i*6,-19-i*1.8],[28+i*6,-19-i*1.8],[31+i*6,-56],[29+i*6,-56]],21.7,tint(walnut,1.4),0);
  slab([[286,-22],[298,-24],[304,-136],[290,-136]],21,rubber,2.4);
  slab([[280,-24],[287,-25],[292,-134],[285,-134]],20.8,gold,.8);
  pad(196,-74,26,18,21,gold,.9,8);
  stamp(190,-74,22.3,dark);
  screw(250,-112,20.4,4,gold);
  // Everything forward of the hinge swings open with the second track.
  for(const x of [-15.5,15.5]){
    b.lathe([[-592,0],[-592,11,shadow],[-594,11],[-594,14],[-592,15.6,steel],[-560,15],[-230,15.4],[-120,17.4],[-60,18.4],[-60,0]],10,gunblue,26,2,x);
    b.lathe([[-60.4,15],[-58.8,15,brass],[-58.6,5,brass],[-58.6,4.4,steel],[-58.4,0,bronze]],10,brass,22,2,x);
    b.lathe([[-572,16.4],[-566,16.4,gold]],10,gold,22,2,x);
  }
  b.top(0,24,-330,9,5,520,iron,1.2);
  for(let i=0;i<40;i++)b.top(0,27,-582+i*13,7,1.5,5,gunblue,.3);
  b.lathe([[27,3.4],[31,3.4],[34,2,brass],[34,0]],-584,brass,12,1);
  b.top(0,-2,-330,10,6,470,iron,1);
  b.slab([[-352,-4],[-100,-4],[-96,-30],[-128,-42],[-318,-34],[-350,-16]],25,walnut,5);
  for(let i=0;i<10;i++)b.slab([[-296+i*14,-10],[-293+i*14,-10],[-283+i*14,-32],[-286+i*14,-32]],25.6,tint(walnut,1.35),0);
  grainy(b,[[-346,-10,-104,-10],[-346,-17,-104,-17],[-336,-25,-104,-26]],25.2,walnut);
  b.pad(-344,-13,14,20,25.6,gold,1,5);
  b.pad(-108,-19,14,28,25.4,steelwork,1.4,4);
}

function whale(a,b){
  const {slab,pad,body,ring,screw,vent,top,lathe,stamp}=a;
  const hull=slate;
  // Arrow brake with two swept chambers.
  for(const z of [-944,-906]){
    slab([[z,22],[z+20,24],[z+34,14],[z+34,-6],[z+20,-16],[z,-14]],27,dark,3);
    slab([[z+5,15],[z+15,17],[z+15,-9],[z+5,-7]],28.2,shadow,.6);
  }
  lathe([[-958,0],[-958,9,shadow],[-960,9],[-960,15],[-957,17,steel],[-862,17],[-858,14,steel],[-858,0]],4,iron,26);
  tube(a,-864,-440,4,13,gunblue,0,26);
  for(let i=0;i<8;i++){
    const t=i*PI/4+PI/8;
    a.lathe([[-820,0],[-820,2.6],[-520,3.4],[-520,0]],4+sin(t)*12.4,shadow,6,2,cos(t)*12.4);
  }
  ring(-846,-832,4,15.5,bronze);
  ring(-500,-440,4,20,dark,2,26);
  for(let i=0;i<5;i++)ring(-492+i*10,-487+i*10,4,21,iron,.7,26);
  // Folded, ribbed bipod legs beneath the housing.
  pad(-452,-28,44,26,25,iron,2,6);
  screw(-452,-28,25,7,steel);
  for(const x of [-19,19]){
    lathe([[-694,0],[-694,7],[-690,9,blue],[-664,9],[-660,6,iron],[-560,6],[-556,8,steel],[-470,8],[-466,5]],-40,dark,16,2,x);
    for(let i=0;i<4;i++)lathe([[-546+i*16,8.8],[-540+i*16,8.8]],-40,steel,14,2,x);
  }
  // Tall two-tone receiver. Slots lighten the forward shell.
  body(-440,116,8,25,35,9,hull,3.6);
  body(-436,110,-26,22,12,5,dark,2.4);
  rails(a,-430,84,46,15);
  for(let i=0;i<8;i++){
    vent(-414+i*27,20,17,20,25.8,.3);
    pad(-414+i*27,-10,17,10,25.8,tint(hull,.62),.9,4,.3);
  }
  port(a,-96,12,26,128);
  lathe([[24,6],[44,6],[47,9,steel],[66,9],[69,6,steel],[69,0]],24,steel,18,0,-24);
  body(-196,-184,8,26,36,9,coral,1);
  stamp(-168,-9,25.5);
  pad(44,10,80,42,26,tint(hull,.78),1.8,6);
  for(let i=0;i<5;i++)pad(20+i*12,10,5,30,27,dark,.7,2,.2);
  for(const [z,y] of [[-428,34],[-206,34],[-172,-28],[-6,-28],[100,32],[100,-18],[-428,-26]])screw(z,y,25,4.4);
  guard(a,-50,14,-36,36,7);
  pad(-22,-34,60,14,20,dark,1.6,4);
  grip(a,20,-94,42,94,20,-.38);
  // Skeleton stock, adjustable cheek rest and a rear monopod.
  body(110,268,20,17,18,7,dark,3);
  slab([[110,0],[142,0],[276,-92],[276,-116],[248,-116],[110,-26]],15,hull,3);
  body(128,248,46,21,9,8,rubber,3);
  for(const z of [150,222]){tube(a,z-5,z+5,34,5,steel,10);tube(a,z-5,z+5,34,5,steel,-10);}
  slab([[262,44],[292,44],[298,-128],[268,-128]],20,rubber,4);
  for(let i=0;i<9;i++)pad(290+i*.4,30-i*18,12,8,21,poly,1.2,2);
  lathe([[-158,0],[-158,13],[-154,15,steel],[-146,15],[-144,7],[-104,7]],246,iron,16,1);
  const mount=scope(a,-330,28,92,18,36,poly);
  for(const z of [-214,-60])mount(z,46);
  curved(b,[[-104,-22],[-106,-74],[-110,-132]],47,17,dark,rubber,4);
  b.pad(-104,-44,96,12,19,iron,1.2,3);
}

function falcon(a,b){
  const {slab,pad,body,ring,screw,vent,top,lathe,stamp}=a;
  // Slender barrel, long flash hider and a hooded post.
  lathe([[-744,0],[-744,7,shadow],[-746,7],[-746,11],[-743,12.5,steel],[-690,12.5],[-682,9,steel],[-682,0]],8,dark,22);
  for(let i=0;i<4;i++)vent(-734+i*12,8,7,8,12);
  tube(a,-690,-400,8,8.6,iron);
  body(-640,-612,10,12,17,4,iron,2);
  slab([[-636,24],[-616,24],[-622,46],[-630,46]],3,dark,.7);
  lathe([[-634,12],[-632,13.5,steel],[-618,13.5],[-616,12,steel]],48,iron,20);
  body(-524,-494,20,14,24,5,iron,2.2);
  tube(a,-500,-388,32,7,blue);
  // Ventilated birch handguard, thinner in the middle.
  slab([[-410,40],[-236,42],[-230,-22],[-262,-28],[-390,-20],[-412,-10]],20,birch,5);
  for(let i=0;i<5;i++)pad(-388+i*30,22,19,9,21,shadow,.5,4);
  grainy(a,[[-406,4,-238,3],[-406,-3,-236,-5],[-400,-11,-236,-13],[-390,-18,-240,-21]],20.2,birch);
  body(-420,-406,12,21,30,8,iron,2);
  body(-242,-226,10,21.6,33,8,iron,2);
  // Machined receiver with a side rail.
  body(-228,38,4,20,31,7,gunblue,3);
  body(-214,34,30,17,11,9,dark,2.6);
  for(let i=0;i<6;i++)body(-186+i*30,-180+i*30,30.8,17.8,11.6,9,iron,1);
  port(a,-108,14,20.6,92);
  lathe([[20,4.6],[38,4.6],[41,7,steel],[50,7],[52,5,steel],[52,0]],14,steel,14,0,-72);
  for(const [z,y] of [[-212,-10],[-44,-14],[10,-12],[26,20]])screw(z,y,20,3.8);
  stamp(-196,8,20.4);
  slab([[-60,-6],[18,2],[20,9],[-60,1]],21.4,steel,.8);
  a.slab([[-150,0],[-20,0],[-20,-16],[-150,-16]],4,iron,1.4,-23);
  guard(a,-56,10,-28,34);
  // Thumbhole stock from three laminated bars, with a leather cheek pad.
  slab([[-8,-24],[36,-26],[50,-62],[66,-126],[38,-140],[18,-128],[4,-70]],18,birch,5);
  for(let i=0;i<5;i++)pad(28+i*4.7,-54-i*15,30,6,19,tint(birch,.74),1.6,3,-.32);
  slab([[36,26],[92,22],[266,8],[270,-26],[118,-18],[74,-24],[36,-24]],19,birch,5);
  slab([[62,-128],[92,-114],[242,-96],[270,-100],[272,-122],[224,-124],[96,-140],[66,-142]],17,birch,4.4);
  slab([[240,10],[276,8],[284,-124],[250,-126]],18.4,birch,4);
  grainy(a,[[48,18,262,1],[48,10,263,-6],[48,2,264,-13],[54,-7,264,-20],[84,-124,262,-106],[90,-131,262,-114]],19.2,birch);
  body(120,226,20,21,12,8,plum,3.4);
  for(const z of [134,212])for(const s of [-1,1])a.slab([[z-3,12],[z+3,12],[z+3,30],[z-3,30]],1,brass,.4,s*21.3);
  slab([[276,10],[290,8],[298,-126],[282,-128]],19,rubber,3);
  for(const [z,y] of [[52,-4],[258,-108],[246,-6]])screw(z,y,19,4,brass);
  const mount=scope(a,-246,34,86,15,27,dark);
  for(const z of [-150,-42])mount(z,40);
  curved(b,[[-128,-20],[-132,-62],[-140,-106]],37,13,gunblue,iron,3);
}

function storm(a,b){
  const {slab,pad,body,ring,screw,vent,top,lathe,stamp}=a;
  muzzle(a,-676,12,15,56);
  tube(a,-606,-400,12,11.5,iron,0,22);
  ring(-588,-566,12,15,blue);
  ironSight(a,-552,22,36);
  body(-570,-534,8,15,17,5,dark,2);
  // Perforated heat shield over the barrel, piston tube below it.
  body(-532,-300,20,19,20,10,gunblue,3);
  for(let i=0;i<10;i++){
    pad(-516+i*22,25,12,9,20,shadow,.4,4.2);
    top(0,40,-516+i*22,14,2,12,shadow,.3,4);
  }
  tube(a,-560,-300,-14,8.5,steel);
  body(-470,-286,-20,24,18,8,moss,3.4);
  for(let i=0;i<8;i++)pad(-456+i*21,-22,9,25,25.2,tint(moss,.66),1.2,3);
  pad(-556,-26,32,20,22,iron,2,5);
  for(const x of [-17,17]){
    lathe([[-556,5],[-452,5],[-448,7,steel],[-330,7],[-322,10],[-296,10],[-292,0]],-44,dark,14,2,x);
  }
  screw(-552,-28,22,6,steel);
  // Deep receiver and a hinged feed cover.
  body(-300,92,0,24,34,6,gunblue,3);
  body(-292,92,-30,20,10,4,iron,2);
  slab([[-262,32],[-250,56],[-20,58],[8,50],[14,32]],22,iron,4);
  for(let i=0;i<5;i++)body(-232+i*42,-216+i*42,46,22.8,12,4,tint(gunblue,1.15),1.4);
  body(-6,18,46,15,9,4,coral,2);
  lathe([[-25,6],[-23,8,steel],[23,8],[25,6,steel]],36,steel,16,0,-256);
  rails(a,-224,-36,66,12);
  port(a,40,6,24.6,66);
  pad(-150,-4,162,24,25,tint(gunblue,.76),1.6,4);
  stamp(-60,-4,25.6);
  lathe([[24,5],[42,5],[45,8,steel],[60,8],[62,6,steel],[62,0]],4,steel,16,0,-12);
  for(const [z,y] of [[-284,16],[-284,-14],[-236,-14],[-20,-16],[74,18],[74,-16]])screw(z,y,24.2,4.2);
  // Offset carrying handle.
  slab([[-300,40],[-284,40],[-268,92],[-282,96]],6,iron,1.6);
  slab([[-286,84],[-168,88],[-164,98],[-172,104],[-280,100]],11,rubber,3.6);
  for(let i=0;i<5;i++)pad(-262+i*20,94,9,17,12,poly,1.2,4,.05);
  guard(a,-46,20,-36,36,7);
  grip(a,24,-94,42,92,20,-.36,moss);
  // Tubular stock with a padded shoulder.
  body(90,112,-4,22,34,7,dark,2.6);
  tube(a,108,262,18,12,iron,0,22);
  slab([[108,-10],[132,-10],[268,-84],[268,-106],[236,-106],[108,-34]],13,moss,3);
  body(132,238,24,19,16,9,rubber,3.4);
  slab([[254,38],[286,36],[294,-116],[264,-118]],21,rubber,4);
  slab([[250,36],[260,36],[270,-116],[260,-116]],20,moss,2);
  for(let i=0;i<8;i++)pad(284+i*.9,22-i*18,11,8,22,poly,1.1,2);
  // Ammunition case with a folded handle and the exposed belt.
  b.pad(-138,-112,132,118,36,moss,4,9);
  b.pad(-138,-112,104,84,37.4,tint(moss,.78),1.6,7);
  b.pad(-138,-58,138,15,38,tint(moss,.62),2,5);
  b.pad(-138,-166,138,14,37.6,rubber,2,5);
  b.pad(-138,-104,64,7,38.4,honey,.7,2);
  b.pad(-138,-117,42,5,38.4,honey,.7,2);
  for(const z of [-190,-86])b.screw(z,-70,37,4.4,steel);
  for(let i=0;i<9;i++){
    const t=i/8,y=-48+t*66,x=-28-10*sin(PI*t)+t*6;
    b.lathe([[-170,0],[-164,1.8,bronze],[-150,4.6,bronze],[-148,5.6,brass],[-106,5.8],[-102,5],[-102,0]],y,brass,10,2,x);
    b.top(x,y,-128,13,4,8,iron,.8);
  }
}

function cyclone(a,b){
  const {slab,pad,body,ring,screw,vent,top,lathe,stamp}=a;
  const shell=tint(teal,.92);
  // Rear gearbox, motor and twin intakes.
  lathe([[-186,42],[-182,47,steel],[-168,47],[-164,52,iron],[-60,52],[-54,47,steel],[36,47],[42,42,steel],[42,0]],0,shell,38);
  for(const z of [-158,-70,-10])ring(z,z+9,0,z<-60?54:49.5,dark,1.4,38);
  for(let i=0;i<14;i++){
    const t=i*PI/7;
    a.lathe([[-140,0],[-140,4.4,iron],[-82,4.4],[-82,0]],sin(t)*51,dark,8,2,cos(t)*51);
  }
  body(-150,34,44,20,17,8,dark,4);
  lathe([[-142,0],[-142,17,iron],[-138,20,steel],[-64,20],[-60,17,steel],[-34,17],[-30,13,brass],[-22,13],[-22,0]],66,coral,26);
  for(let i=0;i<7;i++)ring(-130+i*9,-125+i*9,66,21.4,dark,.7,26);
  // A cross handle above the balance point.
  slab([[-6,58],[14,58],[26,100],[10,104]],8,iron,2);
  slab([[96,34],[116,34],[108,102],[92,102]],8,iron,2);
  slab([[10,94],[106,94],[110,108],[100,114],[18,114],[8,106]],12,rubber,4);
  for(let i=0;i<5;i++)pad(26+i*16,104,8,20,13,poly,1.2,4);
  // Spade housing and the ammunition drum behind it.
  body(36,126,2,30,38,12,dark,4);
  lathe([[66,64],[70,70,steel],[84,72],[88,68,iron],[196,68],[200,72],[214,70,steel],[218,64,steel],[218,0]],-22,shell,42);
  for(let i=0;i<12;i++){
    const t=i*PI/6;
    a.lathe([[96,0],[96,6],[190,6],[190,0]],-22+sin(t)*66,tint(shell,.78),10,2,cos(t)*66);
  }
  ring(134,150,-22,72.6,honey,1.2,42);
  lathe([[217,40],[222,38,steel],[222,18,dark],[226,16,steel],[230,14],[230,0,dark]],-22,iron,30);
  for(let i=0;i<8;i++){const t=i*PI/4;a.lathe([[217,5],[221,4,steel],[221,0,shadow]],-22+sin(t)*52,steel,8,2,cos(t)*52);}
  // Segmented feed chute.
  for(let i=0;i<11;i++){
    const t=i/10,z=92-t*178,y=-16+30*sin(PI*t)-10*t,x=-58-13*sin(PI*t)+t*4;
    a.slab([[z-7,y-21],[z+7,y-21],[z+7,y+21],[z-7,y+21]],6,i%2?iron:brass,1.4,x);
  }
  guard(a,-48,18,-46,34,7);
  body(-60,60,-46,20,9,5,dark,2.4);
  grip(a,22,-104,42,94,20,-.32);
  // Forward support handle, hung from a fixed collar.
  lathe([[-262,41],[-259,45,steel],[-226,45],[-223,41,steel]],0,dark,34);
  for(const x of [-34,34])a.lathe([[-226,0],[-226,6],[-182,6],[-182,0]],-20,steel,12,2,x);
  slab([[-262,-40],[-222,-40],[-226,-66],[-218,-128],[-246,-136],[-262,-126],[-258,-70]],17,rubber,5);
  for(let i=0;i<5;i++)pad(-242+i*.8,-70-i*12.5,34,6,18.4,poly,1.4,3,-.05);
  screw(-6,24,47,6,steel);
  stamp(-108,-10,52.6);
  // Rotor.
  for(let i=0;i<6;i++){
    const t=i*PI/3,x=cos(t)*27,y=sin(t)*27;
    b.lathe([[-642,0],[-642,6.4,shadow],[-644,6.4],[-644,9.4],[-642,11,steel],[-606,11],[-602,9.4,steel],[-190,9.8],[-190,0]],y,iron,16,2,x);
    b.lathe([[-634,11.4],[-626,11.4]],y,coral,16,2,x);
  }
  for(const [z,r,m] of [[-588,41,gunblue],[-432,40,gunblue],[-286,41,gunblue]]){
    b.lathe([[z,10],[z,r-3,dark],[z+3,r,steel],[z+17,r],[z+20,r-3,steel],[z+20,10,dark]],0,m,36);
    for(let i=0;i<6;i++){const t=i*PI/3+PI/6;b.lathe([[z-2,0],[z-2,3.4,brass],[z+22,3.4],[z+22,0]],sin(t)*32,brass,8,2,cos(t)*32);}
  }
  b.lathe([[-590,0],[-590,9],[-586,11,steel],[-190,11],[-190,0]],0,dark,18);
}

function eagle(a,b){
  const {slab,pad,body,screw,top,lathe}=a;
  // Frame, trigger bow and a wrap-around grip with a bee medallion.
  body(-252,42,-10,19,15,4,oldGold,2);
  pad(-190,-28,122,20,18,oldGold,2,5);
  for(let i=0;i<5;i++)top(0,-37,-240+i*18,28,5,9,dark,1);
  slab([[-60,-20],[46,-20],[52,-8],[40,2],[-60,2]],20,oldGold,2);
  guard(a,-88,-18,-22,42,7,oldGold);
  slab([[-22,-20],[40,-18],[48,-40],[54,-150],[2,-162],[-12,-90]],18,oldGold,3);
  slab([[-16,-32],[38,-30],[44,-46],[48,-138],[6,-150],[-7,-88]],22,dark,4);
  for(let i=0;i<13;i++)pad(13+i*1.4,-48-i*7.2,40-i*.5,3.4,23,rubber,1,1.2,-.14);
  for(const s of [-1,1]){
    lathe(s>0?[[22,12],[24.6,11.4,gold],[24.8,9,gold],[24.2,8.6,shadow],[24.4,0,oldGold]]
      :[[-24.4,0,oldGold],[-24.2,8.6,oldGold],[-24.8,9,shadow],[-24.6,11.4,gold],[-22,12,gold]],-86,gold,22,0,18);
  }
  for(const [z,y] of [[2,-44],[34,-136]])screw(z,y,22.4,4,gold);
  pad(28,-158,60,14,20,dark,2.4,5,-.12);
  pad(-44,-9,34,6,21.6,steel,1,2);
  screw(-46,-9,20,5,steel);
  slab([[36,10],[54,16],[62,32],[54,36],[40,26]],5,dark,1.6);
  // Heavy slide over a fixed, ribbed barrel.
  tube(a,-306,-130,26,17,gold,0,26);
  bore(a,-307,26,14);
  b.slab([[-296,-1],[42,-1],[44,34],[34,44],[-292,44],[-300,34]],20,gold,3.4);
  b.body(-296,34,46,14,8,6,gold,2.4);
  b.lathe([[-301,20.6],[-298,22,steel],[-290,22]],24,gold,26);
  b.lathe([[-301.2,20],[-301.6,17.5,steel],[-298,14,shadow],[-298,0,shadow]],24,shadow,26);
  // Dark claw-mark stripes on both flats.
  for(let i=0;i<8;i++){
    const z=-266+i*23,l=14+7*sin(i*2.1);
    b.slab([[z,38],[z+6,40],[z+11,22-l*.3],[z+7,18-l],[z+4,22-l*.2]],20.7,dark,0);
  }
  for(let i=0;i<8;i++)b.pad(-20+i*7,20,3.8,38,20.9,dark,.7,1,.2);
  port(b,-92,28,21,76);
  b.top(0,55,-140,10,3,270,dark,.7);
  for(let i=0;i<19;i++)b.top(0,57,-264+i*13.4,9,1.6,5,oldGold,.3);
  b.slab([[-284,54],[-262,54],[-268,68],[-280,68]],4,dark,1);
  b.top(0,68,-273,4,3.4,6,red,.4);
  b.body(10,34,58,15,6,3,dark,1.6);
  for(const x of [-9,9]){b.top(x,66,20,7,9,14,dark,1.2);b.top(x,66,27.6,3.6,3.6,1.4,ivory,.3);}
  b.body(40,46,20,18,20,6,dark,2);
}

function sheriff(a,b){
  const {slab,pad,body,screw,top,lathe,ring}=a;
  const metal=nickel;
  // Long barrel with a full lug, ejector rod and a ventilated rib.
  lathe([[-392,0],[-392,8,shadow],[-394,8],[-394,14],[-391,16.5,steel],[-374,16.5],[-370,15,steel],[-84,16],[-84,0]],30,metal,28);
  slab([[-388,22],[-92,22],[-92,-6],[-360,-4],[-384,6]],10,metal,3.4);
  tube(a,-330,-96,4,6.4,steel,0,16);
  slab([[-386,44],[-84,44],[-84,54],[-378,53]],6.6,metal,1.4);
  for(let i=0;i<7;i++)pad(-352+i*38,45,22,4.6,7.4,shadow,.3,2);
  slab([[-384,52],[-346,53],[-360,68],[-374,69]],3.2,dark,1);
  slab([[-377,63],[-362,63],[-366,68],[-374,69]],3.6,coral,.6);
  ring(-104,-84,30,18.4,gold,1,28);
  // Frame with an open window for the cylinder.
  slab([[-90,50],[12,50],[36,42],[44,20],[34,10],[14,40],[-86,42]],15,metal,2.4);
  slab([[-90,-18],[-12,-18],[2,-30],[-8,-38],[-70,-38],[-92,-30]],15,metal,2.6);
  slab([[-6,44],[26,40],[40,20],[34,-10],[42,-30],[14,-44],[-10,-34]],16,metal,2.6);
  body(-94,-82,18,16,34,6,metal,2.4);
  slab([[2,18],[24,16],[28,-18],[4,-22]],17,tint(metal,.8),1.4);
  screw(14,-26,16,4,gold);screw(-84,-26,15.4,3.6,gold);screw(-2,34,16,3.2,gold);
  for(const z of [-6,10])top(0,53,z,z<0?14:18,6,z<0?10:8,dark,1);
  for(const x of [-6,6])top(x,58,10,5,6,9,dark,.9);
  // Spurred hammer, trigger and round brass bow.
  slab([[22,34],[38,36],[52,58],[68,64],[66,70],[46,68],[32,54],[20,46]],5,steel,1.6);
  guard(a,-72,-4,-36,40,6,gold);
  // Flared, checkered walnut grip with a brass cap.
  slab([[6,-34],[44,-22],[56,-48],[72,-112],[88,-156],[42,-168],[26,-120],[14,-74]],17,walnut,5.4);
  slab([[16,-50],[46,-44],[54,-68],[70,-128],[42,-136],[28,-96]],18.6,tint(walnut,.66),2);
  for(let i=0;i<8;i++)slab([[18+i*3.4,-54-i*10],[44+i*3.6,-50-i*10],[45+i*3.6,-52-i*10],[19+i*3.4,-56-i*10]],19.1,tint(walnut,1.4),0);
  slab([[40,-160],[88,-150],[92,-160],[42,-172]],18.4,gold,2);
  screw(48,-92,18.6,5.4,gold);
  // Cylinder about its own axis at y=12.
  b.lathe([[-78,0],[-78,24,shadow],[-76,27,steel],[-26,27],[-24,28.4,steel],[-14,28.4],[-12,26,steel],[-12,0]],12,metal,36);
  for(let i=0;i<6;i++){
    const t=i*PI/3+PI/2,x=cos(t)*17.4,y=12+sin(t)*17.4,u=t+PI/6;
    b.lathe([[-12.4,8.4],[-10.4,8.4,brass],[-10.2,3.4,brass],[-10.4,3,shadow],[-10.2,0,bronze]],y,brass,14,2,x);
    b.lathe([[-78.6,7],[-78.8,6,steel],[-78.6,0,shadow]],y,shadow,12,2,x);
    // Fluting is a dark scallop set into the front of the rim.
    b.lathe([[-77,0],[-77,6.2,dark],[-42,6.2],[-34,0]],12+sin(u)*24.6,tint(metal,.52),10,2,cos(u)*24.6);
  }
  b.lathe([[-12,7],[-8,7,steel],[-7,5],[-7,0]],12,dark,12);
}

const models=[lynx,mesa,hive,drumline,anvil,duet,whale,falcon,storm,cyclone,eagle,sheriff];
export const arsenalSize=models.length;
export function arsenalGear(index){
  const parts=[0,1].map(()=>({vertices:[],indices:[],pivot:[0,0,0],pile:[]}));
  models[index](artist(parts[0]),artist(parts[1]));
  return tidy(parts);
}
