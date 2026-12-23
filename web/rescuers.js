// Shared browser/native tailoring. All dimensions are local metres, +Z faces
// the camera. The portrait and its eye joint belong to wardrobe.js.
const {sin,cos,PI} = Math;
const both = [-1,1], tau = 2*PI;

export function rescuers(look,rig,kit){
  const snow = look==='tundra';
  const {fabric,leather,metal,fibre} = kit;
  const dye = {
    shell:fabric(snow?0x207f7c:0x193653,.006),
    light:fabric(snow?0x38a699:0x335674,.005),
    shade:fabric(snow?0x113f47:0x142139,.004),
    trim:fabric(snow?0xd18338:0xff761b,.006),
    thread:snow?0xffd999:0xffdfae,
    straps:leather(snow?0x914d2a:0x25334a),
    dark:leather(snow?0x4a2b27:0x121a2d),
    warm:fabric(0xffefcd,.014),
    ivory:fabric(0xfff5dc,.004),
    rim:metal(snow?0xf1ae50:0xa2c3d4),
    hair:(snow?[0x44232a,0x77412f,0x9c5030,0xbc763e]:[0x171e2e,0x222f48,0x334462,0x526580])
      .map(c=>fibre(c,.007)),
  };
  shortHair(snow,rig,kit,dye);
  if(snow) trapper(rig,kit,dye);
  else helmet(kit,dye);
  jacket(snow,kit,dye);
  limbs(snow,rig,kit,dye);
  pack(snow,kit,dye);
}

// A small crest of alternating tufts over one brow. Keep the corners high
// enough to clear a blink. Back locks grow out from beneath the cap band.
function shortHair(snow,rig,{head,group,ball,loft,cord},d){
  const hair=d.hair;
  ball(head,hair[0],0,.042,-.089,.438,.348,.337,0,32,15);
  rig.hairSwing=group(head,0,.119,.186);
  for(let j=-5;j<=5;j++){
    const lock=group(head);
    lock.rotation.y=PI+j*.297;
    const end=-.173+.031*sin(j*1.7);
    loft(lock,hair[1+Math.abs(j%2)],[
      [end-.042,.003,.004,.074,.36],[end+.006,.067,.048,.027,.391],
      [end+.038,.081,.059,-.003,.402],[-.073,.097,.067,-.021,.407],
      [-.022,.099,.071,-.038,.411],[.019,.101,.071,-.047,.411],
      [.122,.102,.068,-.013,.395],[.215,.055,.039,.023,.328],
    ],12);
    cord(lock,hair[3],[[.04,end+.016,.445],[-.009,end+.075,.47],[-.043,.007,.484],
      [-.032,.079,.479],[-.009,.143,.444]],.003,9,4);
    if(j%2) {
      const tip=-.108+.021*cos(2*j);
      loft(lock,hair[2],[[tip,.005,.004,-.021,.483],[tip+.046,.054,.023,-.053,.472],
        [.004,.063,.025,-.069,.476],[.096,.067,.021,-.04,.463],
        [.168,.061,.019,-.016,.421]],10);
    }
  }
  const direction=snow?-1:1;
  for(let j=-3;j<=3;j++){
    const x=j*.094, side=Math.sign(j)||direction;
    const fall=(snow?-.046:-.052)+.016*cos(3.5*j)+.014*Math.abs(j);
    const z=.202-.014*j*j;
    const flick=direction*.079+side*.031;
    const lock=group(rig.hairSwing,x,0,z);
    lock.rotation.y=.202*j;
    loft(lock,hair[(j+3)%3===0?1:2],[
      [fall,.002,.002,flick,.008],[fall+.029,.049,.029,flick*.47,.014],
      [.038,.079,.05,0,.001],[.105,.096,.063,-flick*.26,-.029],
      [.186,.071,.04,-flick*.46,-.113],
    ],12,(p,a)=>{p.z+=.003*cos(a*5);});
    cord(lock,hair[3],[[flick*.59,fall+.032,.042],[.01,.045,.051],[-flick*.25,.102,.035]],.0028,7,4);
  }
  for(const s of both){
    ball(head,0xedac87,.398*s,-.079,.038,.066,.087,.079,-s*.14,14,9);
    ball(head,0xd68065,.42*s,-.077,.096,.031,.047,.022,-s*.17);
    loft(head,hair[1],[[-.112,.003,.003,s*.386,.178],[-.067,.029,.052,s*.388,.178],
      [-.014,.054,.086,s*.388,.171],[.037,.065,.103,s*.384,.17],[.161,.079,.133,s*.348,.165],
      [.229,.041,.091,s*.326,.104]],14);
    cord(head,hair[3],[[s*.378,-.068,.228],[s*.389,.031,.277],[s*.37,.119,.29]],.003,9,4);
    loft(head,hair[2],[[-.014,.003,.004,s*.324,.255],[.046,.055,.037,s*.335,.258],
      [.124,.068,.076,s*.323,.231],[.221,.057,.087,s*.301,.18]],12);
  }
}

function helmet({head,group,ball,loft,band,cord,disc,glass},d){
  const orange=0xf6771e, sun=0xffac2e, rubber=0x192639, aqua=glass(0x3ea2a7);
  const crown=group(head,0,.195,-.018);
  // A reinforced crown, split at the central rib, and a folded sunlip.
  loft(crown,orange,[[-.038,.455,.432],[.014,.471,.451],[.098,.453,.437],
    [.15,.429,.406],[.2,.375,.358],[.243,.289,.276],[.277,.155,.165],[.29,.006,.006]],
    44,(p,a,j)=>{p.y+=.012*cos(a)*Math.max(0,1-j/4);},.91);
  band(crown,rubber,-.021,.483,.464,.072,0,0,44,null,.92);
  band(crown,sun,.001,.489,.468,.019,0,0,44,null,.92);
  ball(crown,rubber,0,-.038,.319,.395,.031,.201,0,30,10);
  ball(crown,orange,0,-.025,.32,.391,.03,.203,0,30,10);
  for(const s of both){
    cord(crown,sun,[[.155*s,.051,.422],[.127*s,.209,.318],[.093*s,.281,.073],
      [.096*s,.261,-.156],[.136*s,.16,-.361],[.163*s,.055,-.423]],.026,24,7);
    // Reflective side flashes follow the actual shell curvature.
    for(let j=0;j<3;j++){
      const strip=group(crown);
      strip.rotation.y=s*(.663+j*.314);
      band(strip,d.ivory,.068,.061,.012,.053,.461,0,10,null,.35);
    }
    const ear=group(head,.437*s,.002,-.028);
    ear.rotation.y=s*PI/2;
    band(ear,d.dark,.081,.056,.039,.177,0,0,10,null,.38);
    disc(ear,rubber,0,-.028,.009,.12,.102,1.13,22);
    disc(ear,d.rim,0,-.028,.061,.103,.019,1.13,22);
    disc(ear,orange,0,-.028,.077,.094,.022,1.12,22);
    disc(ear,d.shade,0,-.028,.091,.061,.016,1.03,16);
    for(let i=-1;i<=1;i++)ball(ear,aqua,0,-.027+.022*i,.101,.043-.01*Math.abs(i),.006,.004);
    const vent=group(crown);
    vent.rotation.y=s*1.529;
    for(let i=-1;i<=1;i++){
      const slot=group(vent,i*.086,.143,.431-.008*Math.abs(i));
      slot.rotation.x=-.46;
      ball(slot,rubber,0,0,0,.024,.038,.012,-.17);
    }
  }
  // A three-stage lantern bezel with a soft aqua reflector.
  const lamp=group(crown,0,.079,.442);
  band(lamp,d.dark,0,.147,.038,.151,0,0,20,null,.36);
  for(const s of both){
    disc(lamp,d.rim,.111*s,0,.039,.018,.012,1,8);
    disc(lamp,d.dark,.111*s,0,.046,.008,.009,1,6);
  }
  disc(lamp,rubber,0,0,.041,.108,.041,1,26);
  disc(lamp,d.rim,0,0,.065,.093,.019,1,26);
  disc(lamp,0x246875,0,0,.078,.081,.019,1,26);
  ball(lamp,glass(0x88f5f2,.08),0,0,.089,.071,.071,.026,0,24,12);
  ball(lamp,0xf5ffff,-.014,.014,.111,.045,.023,.008,.43);
  ball(lamp,0xb9ffec,.032,-.023,.11,.012,.011,.006);
  const back=group(crown,0,.08,-.441);
  back.rotation.y=PI;
  band(back,d.dark,0,.138,.023,.11,0,0,16,null,.28);
  for(let k=-1;k<=1;k++)ball(back,k?sun:d.ivory,k*.072,0,.025,.022,.036,.009,-.46);
}

function trapper(rig,{head,group,band,loft,ball,cord,disc,fabric},d){
  const white=fabric(0xfff9ed,.016), shadow=fabric(0xeacfa4,.009);
  const cap=group(head,0,.192,-.02,-.044);
  const fleece=(p,a,j)=>{
    const r=.006*cos(a*23+.47*j)+.003*sin(a*11+.31*j);
    p.x*=1+r;p.z*=1+r;p.y+=.005*cos(a*11+j*.33);
  };
  loft(cap,d.warm,[[-.029,.468,.431],[.056,.482,.452],[.126,.461,.436],
    [.184,.404,.387],[.233,.304,.302],[.259,.147,.139],[.262,.006,.006]],
    60,fleece);
  band(cap,d.shade,.092,.481,.456,.077,0,0,48);
  band(cap,d.light,.104,.482,.457,.034,0,0,48);
  for(let i=0;i<26;i++){
    const a=i*tau/26;
    const rib=group(cap);
    rib.rotation.y=a;
    cord(rib,shadow,[[0,.09,.453],[0,.159,.407],[0,.217,.331],[0,.25,.213],[0,.267,.049]],.0052,8,4);
  }
  // Thick shearling brim, ear flaps and loose tie cords with wooden toggles.
  band(cap,white,.009,.506,.472,.154,0,0,72,fleece);
  // Cream-on-cream loop stitches turn all the way round the wool band.
  const yarn=fabric(0xf2dab2,.005);
  for(let i=0;i<38;i++){
    const a=i*tau/38;
    if(a>.11&&a<.55)continue;
    const braid=group(cap,.504*sin(a),.011+.004*cos(11*a),.471*cos(a));
    braid.rotation.y=a;
    for(const s of both)ball(braid,yarn,s*.014,0,0,.009,.037,.006,-.51*s,8,5);
  }
  for(const s of both){
    const flap=group(head,s*.449,-.002,-.017,-s*.147);
    flap.rotation.y=s*1.2;
    loft(flap,d.shade,[[-.232,.02,.019],[-.209,.095,.054],[-.172,.139,.069],
      [-.081,.173,.075],[.053,.178,.072],[.15,.148,.043]],20);
    ball(flap,white,-.006*s,-.028,.037,.168,.189,.065,0,18,12);
    disc(flap,d.straps,0,-.041,.096,.074,.018,1,12);
    disc(flap,d.trim,0,-.041,.109,.061,.018,1,12);
    for(let i=0;i<3;i++)ball(flap,d.ivory,0,-.041,.124,.009,.046,.006,i*PI/3);
    const tie=group(rig.hairSwing,s*.47,-.325,-.115);
    cord(tie,d.straps,[[0,0,0],[-.011*s,-.082,.016],[.008*s,-.146,.059]],.011,9);
    ball(tie,d.warm,.008*s,-.153,.06,.042,.044,.044);
    band(tie,d.trim,-.115,.021,.021,.033,.039);
  }
  // A compact two-tone pom and the mountain seal on the turned brim.
  const pom=group(cap,-.121,.284,.015);
  ball(pom,white,0,0,0,.104,.086,.1,0,20,12);
  for(let i=0;i<9;i++){
    const a=i*tau/9;
    ball(pom,i%2?d.warm:white,.069*cos(a),.013*sin(a*4),.065*sin(a),.041,.055,.048);
  }
  const badge=group(cap,.156,.007,.456,-.09);
  badge.rotation.y=.3;
  disc(badge,d.straps,0,0,0,.089,.019,1,8);
  disc(badge,d.thread,0,0,.013,.077,.012,1,8);
  disc(badge,d.shell,0,0,.022,.067,.012,1,8);
  cord(badge,d.ivory,[[-.05,-.025,.031],[-.018,.03,.031],[.008,-.007,.031],
    [.023,.015,.031],[.049,-.025,.031]],.008,12,6);
  disc(badge,d.thread,.022,.034,.032,.01,.009,1,8);
}

function pouch(owner,kit,d,width,height,colour){
  const {loft,band,disc,cord}=kit;
  loft(owner,d.straps,[[-height*.51,width*.7,.034],[-height*.41,width,.052],
    [height*.35,width,.055],[height*.46,width*.88,.048]],16,null,.42);
  band(owner,colour,height*.217,width+.004,.063,height*.57,0,0,16,null,.39);
  cord(owner,d.thread,[[-width*.82,0,.061],[0,-.008,.067],[width*.82,0,.061]],.0023,7,4);
  band(owner,d.dark,.008,.018,.009,.076,.067,0,8,null,.38);
  disc(owner,d.rim,0,-.01,.078,.012,.01,1,8);
}

function jacket(snow,kit,d){
  const {group,body,loft,band,cord,ball,disc}=kit;
  band(body,d.shade,.397,.263,.206,.16,0,0,24,null,.76);
  const squash=(p,a,j)=>{
    p.z*=1+.018*cos(a*6+j*.41);
    p.y+=.008*sin(3*a-j*.33)-.009*cos(a);
  };
  loft(body,d.shell,[[.376,.259,.195],[.394,.293,.222],[.42,.298,.227],
    [.44,.288,.217],[.475,.296,.224],[.505,.276,.209],[.54,.279,.208],
    [.563,.294,.223],[.61,.297,.225],[.65,.287,.211],[.708,.297,.221],
    [.75,.282,.216],[.786,.237,.185],[.851,.156,.159]],32,squash,.84);
  band(body,d.shade,.393,.303,.231,.044,0,0,32,squash,.84);
  band(body,d.trim,.407,.304,.233,.011,0,0,32,squash,.84);
  band(body,d.shade,.819,.221,.207,.15);
  if(snow){
    // Staggered baffles and the deep, rolled hood.
    for(let i=0;i<3;i++){
      const y=.49+.096*i;
      loft(body,i===2?d.light:d.shell,[[y-.043,.277,.207],[y-.028,.299,.221],
        [y+.006,.307,.235],[y+.036,.296,.227],[y+.049,.278,.214]],34,squash,.8);
    }
    ball(body,d.light,0,.761,-.147,.348,.128,.197,0,24,11);
    loft(body,d.warm,[[.709,.209,.187],[.728,.309,.246],[.76,.329,.258],
      [.802,.329,.247],[.825,.314,.218],[.853,.188,.178]],58,
      (p,a)=>{p.y+=.009*sin(8*a)-.045*cos(a);p.z*=1+.025*cos(11*a);});
    band(body,d.light,.822,.226,.216,.058);
    band(body,d.trim,.836,.227,.219,.012);
    const zip=group(body,0,.551,.232);
    band(zip,d.shade,.001,.029,.02,.312,0,0,10,null,.48);
    for(let i=0;i<3;i++){
      const bar=group(zip,0,-.086+.087*i,.021);
      for(const s of both)ball(bar,d.dark,.057*s,0,0,.041,.017,.012);
      ball(bar,d.thread,0,0,.012,.049,.012,.011,.085,14,6);
      for(const s of both)ball(bar,d.straps,.021*s,.002,.021,.005,.015,.006);
    }
    for(const s of both){
      cord(body,d.straps,[[.213*s,.748,-.146],[.243*s,.754,.037],[.226*s,.698,.166],
        [.188*s,.59,.217],[.179*s,.491,.211]],.024,12,7);
      const strap=group(body,.209*s,.65,.192,-s*.28);
      band(strap,d.rim,0,.037,.033,.055,0,0,10,null,.36);
      band(strap,d.dark,0,.038,.034,.022,0,0,10,null,.36);
    }
    const bag=group(body,-.183,.463,.211,-.14);
    bag.rotation.y=-.4;
    pouch(bag,kit,d,.102,.127,d.straps);
    // Tiny compass on a leather lanyard.
    const compass=group(body,.12,.566,.24,-.08);
    cord(compass,d.dark,[[.071,.089,-.027],[.02,.044,.006],[0,0,.009]],.009,7,5);
    disc(compass,d.rim,0,0,.016,.057,.021,1,18);
    disc(compass,d.ivory,0,0,.032,.047,.015,1,18);
    for(const s of both)ball(compass,s>0?0xcb412c:d.shade,.007*s,.015*s,.041,.008,.024,.006,-.45);
    disc(compass,d.rim,0,0,.048,.009,.008,1,8);
  }else{
    // Two inflated panels with reflective patches and webbing across the
    // front. A narrow dark channel separates the folded facing at centre.
    band(body,d.trim,.812,.244,.228,.079);
    band(body,d.dark,.616,.046,.021,.326,.221,0,10,null,.51);
    for(const s of both){
      const float=group(body,.159*s,.618,.196,-s*.065);
      float.rotation.y=.337*s;
      loft(float,d.trim,[[-.16,.095,.054],[-.13,.13,.082],[-.034,.135,.083],
        [.002,.126,.078],[.021,.138,.088],[.122,.136,.091],[.162,.125,.077],
        [.183,.114,.052,0,-.021],[.201,.083,.029,0,-.052]],20,null,.54);
      band(float,d.ivory,.104,.137,.094,.052,0,0,20,null,.55);
      for(const t of both){
        cord(float,0xac451e,[[t*.095,-.119,.075],[t*.1,-.011,.077],[t*.1,.073,.082]],.004,9);
        for(let i=0;i<4;i++)ball(float,d.thread,t*.094,-.107+i*.046,.084,.003,.013,.003);
      }
      band(float,d.straps,-.028,.138,.087,.052,0,0,18,null,.48);
      band(float,d.dark,-.099,.136,.086,.032,0,0,18,null,.48);
      cord(body,d.trim,[[s*.169,.795,.15],[s*.196,.788,-.012],[s*.204,.703,-.199]],.057,8,8);
    }
    for(const y of [.52,.59]){
      band(body,d.dark,y,.086,.023,.044,.287,0,12,null,.47);
      band(body,d.rim,y,.034,.026,.039,.29,0,10,null,.32);
      band(body,0x206675,y,.018,.028,.022,.29,0,10,null,.37);
    }
    const loop=group(body,-.13,.465,.225,-.32);
    cord(loop,d.rim,[[-.028,.023,0],[-.029,-.046,0],[0,-.06,0],[.034,-.037,0],
      [.02,.038,0],[-.007,.051,0],[-.028,.023,0]],.007,18,6);
    band(loop,0xffb937,-.011,.012,.011,.041,0,-.028,9);
    const bag=group(body,.199,.424,.166,.05);
    bag.rotation.y=.47;
    pouch(bag,kit,d,.081,.101,d.light);
  }
}

function limbs(snow,rig,{loft,group,band,ball,cord,disc,fabric},d){
  const mitten=fabric(snow?0x55312a:0x1c2944,.004);
  for(const s of both){
    const arm=s<0?rig.leftArm:rig.rightArm;
    const leg=s<0?rig.leftLeg:rig.rightLeg;
    arm.position.set(.342*s,.718,.015);
    loft(arm,d.shell,[[-.241,.079,.074,.036*s],[-.184,.125,.124,.031*s],
      [-.166,.132,.131,.026*s],[-.145,.122,.116,.021*s],[-.124,.139,.134,.02*s],
      [-.084,.146,.133,.014*s],[-.065,.139,.13,.008*s],[-.021,.152,.144],
      [.034,.146,.138],[.066,.124,.101],[.096,.078,.074],[.108,.006,.006]],
      24,(p,a,j)=>{p.y+=.007*sin(2*a-.46*j);});
    band(arm,snow?d.light:d.trim,-.023,.155,.146,.088,0,0,22);
    band(arm,d.ivory,-.054,.157,.147,.014,0,0,22);
    const badge=group(arm,.071*s,-.018,.136,-.12*s);
    badge.rotation.y=.48*s;
    disc(badge,d.shade,0,0,0,.052,.015,1,8);
    disc(badge,d.thread,0,0,.009,.044,.011,1,8);
    disc(badge,d.shell,0,0,.017,.034,.009,1,8);
    for(const t of both)ball(badge,d.ivory,.011*t,0,.024,.006,.022,.004,t*.62);
    band(arm,snow?d.warm:d.light,-.207,.14,.14,.075,0,.032*s,22);
    band(arm,snow?d.straps:d.trim,-.181,.146,.144,.023,0,.031*s,22);
    ball(arm,mitten,.035*s,-.274,.026,.11,.112,.118,0,18,11);
    ball(arm,d.straps,-.04*s,-.251,.098,.048,.069,.041,s*.26);
    for(let j=-1;j<=1;j++)ball(arm,d.straps,.047*s+j*.036,-.293,.121,.025,.039,.022,-s*.14);
    leg.position.set(.146*s,.343,0);
    loft(leg,d.shade,[[-.174,.091,.097],[-.111,.114,.112],[-.097,.105,.103],
      [-.079,.125,.126],[-.048,.131,.134],[-.034,.128,.126],
      [.015,.145,.14],[.071,.146,.136],[.112,.129,.113]],18);
    band(leg,d.shell,-.057,.139,.139,.067,0,0,18,null,.79);
    band(leg,snow?d.warm:d.trim,-.122,.137,.134,.057);
    loft(leg,snow?d.straps:d.dark,[[-.324,.135,.157,0,.034],[-.279,.143,.178,0,.045],
      [-.229,.141,.166,0,.039],[-.18,.127,.124],[-.142,.133,.126]],20,null,.76);
    band(leg,d.dark,-.316,.144,.18,.045,.043,0,18,null,.78);
    band(leg,d.trim,-.297,.145,.181,.012,.043,0,18,null,.78);
    ball(leg,snow?d.dark:d.light,0,-.262,.164,.132,.053,.071,0,16,8);
    for(const t of both){
      cord(leg,d.thread,[[-.074*t,-.165,.111],[0,-.187,.144],[.074*t,-.212,.179]],.006,6,5);
      disc(leg,d.rim,.073*t,-.17,.117,.012,.01,1,7);
    }
    const ankle=group(leg,s*.138,-.214,.008);
    ankle.rotation.y=s*PI/2;
    band(ankle,d.dark,0,.043,.013,.079,0,0,12,null,.35);
    disc(ankle,d.rim,0,.003,.014,.026,.01,1,8);
    disc(ankle,d.trim,0,.003,.021,.014,.008,1,8);
  }
}

function pack(snow,{body,group,loft,band,disc,cord,ball},d){
  const back=group(body,0,.609,-.204);
  back.rotation.y=PI;
  loft(back,snow?d.straps:d.light,[[-.162,.163,.071],[-.127,.217,.107],
    [.097,.221,.108],[.144,.202,.097],[.162,.146,.064]],22,null,.49);
  for(const s of both)cord(back,d.dark,[[s*.167,.095,-.051],[s*.234,.041,.016],
    [s*.254,-.064,.006],[s*.199,-.102,-.029]],.022,8);
  if(snow){
    const roll=group(back,0,.124,.133,PI/2);
    band(roll,d.light,0,.072,.074,.481,0,0,18);
    for(const s of both){
      band(roll,d.dark,s*.135,.076,.078,.039);
      ball(roll,d.shell,0,s*.231,0,.064,.022,.063);
      band(back,d.dark,-.004,.023,.028,.278,.119,s*.135,10,null,.38);
      band(back,d.rim,-.007,.032,.019,.046,.14,s*.135,8,null,.41);
    }
    band(back,d.trim,-.072,.118,.049,.123,.111,0,16,null,.48);
    disc(back,d.warm,0,-.066,.166,.028,.011,1,4);
  }else{
    // Alternating reflective quarters on a miniature life ring.
    for(let j=0;j<8;j++){
      const arc=[];
      for(let k=0;k<=5;k++){
        const a=(j+k*.2)*PI/4-.4;
        arc.push([.15*sin(a),.15*cos(a),.131]);
      }
      cord(back,j%2?d.trim:d.ivory,arc,.049,8,10);
    }
    disc(back,d.shade,0,0,.111,.091,.014,1,20);
    disc(back,d.trim,0,0,.127,.041,.012,1,8);
  }
}
