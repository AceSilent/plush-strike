import { canvasMap } from '../src/atelier.js';

export function constellation(look,rig,kit) {
  const dye=palettes[look];
  const {fabric,metal,leather}=kit;
  const m={
    wool:fabric(dye.wool,.006),lining:fabric(dye.lining,.006),
    pale:fabric(dye.pale,.007),accent:fabric(dye.accent,.006),
    skirt:fabric(0xffffff,.004,embroidery(look,dye)),
    fur:fabric(dye.pale,.014), trim:fabric(dye.trim,.007),
    shoe:leather(dye.boot),blush:fabric(0xff8976,.006),
    leaves:fabric(0x2e6957,.005),gold:metal(0xffbf49),
    starlight:metal(0xfff1b8),
  };
  const ornament=accessories(kit,m);
  styleHair(look,rig,kit,m,ornament);
  tailor(look,rig,kit,m,ornament);
}

const {PI, sin, cos} = Math;
const sides=[-1,1];
const palettes={
  apricot:{
    hair:[0x783326,0xa54a2a,0xc66931,0xe89853,0xffc078],
    wool:0xef4b20, lining:0x99242a, accent:0xffaf32, pale:0xffedc6,
    boot:0x562935, trim:0x16515b, hem:'#b92b1a', thread:'#ffce6e',
  },
  camellia:{
    hair:[0x201629,0x29203a,0x362644,0x583752,0x906076],
    wool:0x9d1538, lining:0x411635, accent:0xeb3156, pale:0xffdbd4,
    boot:0x331c35, trim:0x287064, hem:'#561138', thread:'#ffad8d',
  },
  comet:{
    hair:[0x5a548e,0x9b93db,0xd0c8ff,0xeee9ff,0xffffff],
    wool:0x3a6be4, lining:0x242765, accent:0x65e1ff, pale:0xf5faff,
    boot:0x2f315c, trim:0xa372fa, hem:'#293f9a', thread:'#9feaff',
  },
};

// Embroider on the unrolled skirt so the thread follows each real fold.
function embroidery(look,dye) {
  return canvasMap(768,128,c=>{
    c.fillStyle=dye.hem;
    c.fillRect(0,0,768,128);
    for(let i=0;i<12;i++) {
      c.save();
      c.translate(32+i*64,65);
      c.fillStyle=dye.thread;
      c.strokeStyle=dye.thread;
      c.lineWidth=1.9;
      function stitch(x,y,w,h,a=0) {
        c.beginPath();
        c.ellipse(x,y,w,h,a,0,2*PI);
        c.fill();
      }
      c.beginPath();
      c.moveTo(-32,19);c.quadraticCurveTo(0,36,32,19);
      c.stroke();
      stitch(-32,21,3.4,3.4);
      if(look==='apricot') {
        c.rotate(i%2?.3:-.3);
        stitch(0,2,9,6);
        for(const s of sides) {
          stitch(s*4,-10,3.2,4.9,s*.19);
          stitch(s*12,-5,2.9,4.1,s*.55);
        }
      } else if(look==='camellia') {
        for(let j=0;j<5;j++) {
          stitch(0,9,4.6,7.8,.18);
          c.rotate(2*PI/5);
        }
        c.fillStyle='#ffd76d';stitch(0,0,4,4);
      } else {
        c.beginPath();
        c.moveTo(0,-20);c.quadraticCurveTo(2,-3,13,0);
        c.quadraticCurveTo(2,2,0,16);c.quadraticCurveTo(-2,2,-13,0);
        c.quadraticCurveTo(-2,-3,0,-20);c.fill();
        stitch(-21,7,2,2);stitch(21,-11,2.5,2.5);
      }
      c.restore();
    }
    for(const y of [47,100]){
      c.beginPath();c.setLineDash([4,4]);c.moveTo(0,y);c.lineTo(768,y);
      c.lineWidth=1.4;c.stroke();
    }
  });
}

function accessories(kit,m) {
  const {group,ball,loft,cord}=kit;
  function star(owner,x,y,z,size,angle=0) {
    const pin=group(owner,x,y,z,angle);
    pin.rotation.x=PI/2;
    pin.scale.setScalar(size);
    // A stuffed five-point star with a gold rolled edge and enamel centre.
    const warp=(p,a)=>{
      const f=1+.306*cos(5*a+PI)+.073*cos(10*a);
      p.x*=f;p.z*=f;
    };
    loft(pin,m.gold,[[-.14,.07,.07],[-.075,.69,.69],[.09,.74,.74],
      [.19,.67,.67],[.22,.018,.018]],30,warp);
    loft(pin,m.starlight,[[.2,.46,.46],[.253,.49,.49],[.361,.03,.03]],20,warp);
    return pin;
  }
  function flower(owner,x,y,z,size,angle=0) {
    const pin=group(owner,x,y,z,angle);
    pin.scale.setScalar(size);
    for(const s of sides) {
      const leaf=group(pin,.71*s,-.11,.01,-s*1.05);
      ball(leaf,m.leaves,0,.26,0,.251,.548,.122,.04,11,7);
      cord(leaf,m.gold,[[0,0,.102],[.016,.28,.132],[0,.705,.062]],.021,5,4);
    }
    for(let i=0;i<7;i++){
      const petal=group(pin,0,0,.098,i*PI*2/7);
      ball(petal,m.wool,0,.507,0,.424,.522,.229,-.37,11,7);
      ball(petal,m.accent,0,.286,.219,.299,.453,.192,.27,10,6);
    }
    for(let i=0;i<6;i++){
      const a=i*PI/3;
      ball(pin,m.gold,.17*cos(a),.17*sin(a),.43,.099,.105,.095,0,8,5);
    }
    ball(pin,m.starlight,0,0,.457,.127,.131,.094);
    return pin;
  }
  function bow(owner,x,y,z,size,dye) {
    const pin=group(owner,x,y,z);
    pin.scale.setScalar(size);
    for(const s of sides) {
      ball(pin,dye,s*.081,.011,.004,.109,.069,.048,s*.37,14,8);
      ball(pin,dye,s*.059,-.069,0,.037,.108,.026,s*.44);
      cord(pin,m.gold,[[s*.037,-.001,.041],[s*.088,.014,.052],[s*.143,.037,.041]],.004,6,4);
    }
    ball(pin,dye,0,0,.037,.053,.057,.042);
    return pin;
  }
  return {star,flower,bow};
}

// Cross sections are specified from tip to root. Keep the glint thread
// on the ridge itself, including where a lock sweeps sideways over a brow.
function styleHair(look,rig,kit,m,ornament) {
  const {head,loft,ball,cord,group,fibre}=kit;
  const fox=look==='apricot', rose=look==='camellia';
  const hues=palettes[look].hair.map(colour=>fibre(colour,.006));
  const swing=rig.hairSwing=group(head,0,0,0);
  function lock(owner,tone,rows,turn=0,shine=true) {
    const bundle=group(owner);
    bundle.rotation.y=turn;
    const sections=[];
    for(let i=0;i<rows.length;i++){
      const row=rows[i];
      if(!i||i===rows.length-1)sections.push(row);
      else for(const s of sides) {
        const next=rows[i+s];
        sections.push(row.map((v,k)=>v*.82+next[k]*.18));
      }
    }
    loft(bundle,hues[tone],sections,13,(p,a,j,u,v)=>{
      const twist=.047*cos(a*5+.227*j)+.036*sin(a*4-.14*j);
      p.x+=u*sections[j][1]*twist;
      p.z+=v*sections[j][2]*twist;
    });
    if(shine)cord(bundle,hues[Math.min(4,tone+1)],sections.slice(1,-1).map(([y,w,d,x,z],j)=>{
      const k=.31+.26*sin(.355*j);
      return [x+w*sin(k),y,z+d*cos(k)*.964];
    }),.0034,11,4);
  }
  const cap=[[-.235,.268,.258],[-.186,.389,.339],[-.087,.444,.398],
    [.041,.467,.422],[.135,.464,.417],[.218,.426,.388],[.305,.359,.322],
    [.374,.244,.225],[.412,.134,.134],[.426,.005,.004]];
  loft(head,hues[1],cap,56,(p,a,j,u,v)=>{
    const front=Math.max(0,Math.min(1,(v-.16)*3.3));
    const fold=.017*sin(15*a+.18*j);
    p.x*=1+fold;p.z*=1+fold;
    p.y+=Math.max(0,.385-j*.091)*front;
    p.z-=.024+.046*front*Math.max(0,1-j*.22);
  });
  // Radiating seams meet at the parting instead of a flat crown.
  for(let i=-6;i<=6;i++) {
    const a=PI+i*.256;
    const bottom=(rose?-.414:fox?-.275:-.233)+.041*cos(i*1.89);
    const sweep=(rose?.017:.089)*sin(i*2.39);
    lock(swing,Math.abs(i)%3===1?1:2,[
      [bottom,.003,.005,sweep,rose?.345:.424],
      [bottom+.041,.067,.043,sweep*.84,rose?.378:.448],
      [bottom+.111,.099,.071,sweep*.32,.436],
      [.063,.117,.073,-.028,.452],
      [.207,.099,.063,-.019,.403],
      [.316,.088,.053,.013,.306],
      [.391,.062,.039,.026,.186],
      [.424,.031,.014,.008,.064],
      [.431,.004,.005,0,.013],
    ],a,i%2===0);
  }
  // The three partings have different weights and lengths. Keep space
  // above each eyelash when the head tilts down.
  for(let j=-3;j<=3;j++) {
    const q=j/3, side=j<0?-1:1;
    const x=.334*q;
    const root=fox?.075:rose?-.012:.102;
    const tip=fox?.126-.041*q*q+.036*sin(2.3*j):
      rose?.107-.049*q*q+.009*cos(j*4.3):.061+.063*Math.abs(q)+.014*cos(2*j);
    const centre=x*.84+root*.16;
    const z=.409-.121*q*q;
    lock(head,j%3===0?1:2,[
      [tip,rose?.023:.004,.004,x+(rose?0:side*.032),z-.036],
      [tip+.021,.046,.037,x+.013*side,z-.003],
      [tip+.061,.077,.051,centre,z+.007],
      [.232,.087,.066,x*.75+root*.23,z-.017],
      [.311,.084,.061,x*.61+root*.47,.303-.056*q*q],
      [.375,.074,.041,x*.359+root*.664,.219-.036*q*q],
      [.414,.059,.029,x*.252+root*.63,.128-.035*q*q],
      [.432,.025,.014,x*.119+root*.38,.035],
      [.433,.003,.003,x*.031+root*.26,-.006],
    ]);
  }
  for(const s of sides){
    const bottom=rose?-.312:fox?-.26:-.182+.061*s;
    const end=rose?.376:fox?.321:.436;
    lock(head,2,[
      [bottom,.006,.006,s*end,.184],[bottom+.033,.052,.048,s*(end+.032),.211],
      [-.093,.074,.084,s*.421,.196],[.038,.072,.093,s*.392,.236],
      [.129,.092,.099,s*.366,.259],[.231,.078,.099,s*.333,.234],
      [.333,.057,.067,s*.252,.191],[.403,.039,.043,s*.156,.098],
      [.426,.005,.004,s*.061,.021],
    ]);
    lock(head,1,[
      [bottom-.023,.003,.003,s*.422,.146],[bottom+.056,.079,.052,s*.47,.124],
      [-.03,.094,.106,s*.46,.131],[.133,.089,.114,s*.428,.134],
      [.259,.067,.101,s*.361,.157],[.361,.049,.048,s*.253,.123],
      [.411,.011,.017,s*.114,.047],
    ]);
  }
  if(fox) {
    for(const s of sides) {
      const ear=group(head,.305*s,.259,-.015,-s*.27);
      loft(ear,hues[0],[[-.053,.16,.108],[.084,.174,.113],[.212,.111,.071],
        [.297,.067,.049],[.349,.038,.034],[.372,.009,.009]],22);
      loft(ear,m.fur,[[.009,.123,.041,0,.082],[.065,.151,.057,0,.079],
        [.151,.124,.043,0,.08],[.231,.076,.031,0,.062],[.299,.018,.014,0,.048]],18);
      loft(ear,m.blush,[[.063,.079,.018,0,.145],[.119,.086,.022,0,.136],
        [.173,.059,.016,0,.12],[.23,.009,.005,0,.098]],16);
      for(let j=-1;j<=1;j++)ball(ear,m.fur,.061*j,.048,.148,.048,.074,.046,-.31*j);
      // Low pigtails gathering into a brush at the tips.
      const tie=group(swing,.435*s,-.011,-.103,s*.07);
      for(let j=-1;j<=1;j++){
        lock(tie,2-Math.abs(j),[
          [-.429+.041*j,.003,.005,s*(.137+.057*j),.046*j],
          [-.365+.043*j,.066,.061,s*(.087+.033*j),.062*j],
          [-.282,.093,.082,s*(.128+.029*j),.074*j],
          [-.169,.095,.087,s*(.129+.041*j),.061*j],
          [-.082,.073,.058,s*(.083+.023*j),.044*j],
          [.002,.038,.021,s*.031,.011*j],
        ]);
      }
      ornament.bow(tie,.06*s,-.057,.136,.69,m.wool).rotation.z=-s*.32;
      ball(tie,m.gold,.064*s,-.091,.2,.047,.054,.046);
    }
    const pin=group(head,-.364,.144,.319,.34);
    pin.rotation.y=-.59;
    for(let j=0;j<2;j++)ball(pin,j?m.gold:m.accent,.027*j,.045*j,.021,.087,.015,.019);
  } else if(rose) {
    // A pair of layered chignons, a blooming pin and two pendant strings.
    for(const s of sides){
      const bun=group(head,s*.313,.282,-.176,-s*.39);
      ball(bun,hues[1],0,0,0,.201,.178,.189,0,18,12);
      for(let j=-1;j<=1;j++)ball(bun,hues[j?1:2],j*.088,.034,0,.109,.161,.193,.09*j,14,10);
      cord(bun,m.gold,[[-.17,-.07,.069],[-.071,-.116,.145],[.082,-.103,.137],[.173,-.076,.065]],.012,10,6);
      const back=group(bun,0,-.071,-.157);
      back.rotation.y=PI;
      ornament.bow(back,0,0,0,.7,m.wool);
    }
    const comb=group(head,-.398,.177,.246,.13);
    comb.rotation.y=-.5;
    ornament.flower(comb,0,0,.037,.164);
    ornament.flower(comb,.128,.092,.043,.072,.39);
    for(let j=0;j<2;j++){
      const x=-.108-.064*j;
      const y=-.395+.083*j;
      cord(comb,m.gold,[[x*.56,-.04,.061],[x,-.147,.11],[x,y+.042,.114]],.006);
      for(let k=0;k<4;k++)ball(comb,k%2?m.gold:m.starlight,x,y+.046+.049*k,.115,.018,.022,.018,0,8,5);
      ball(comb,m.accent,x,y-.018,.116,.028,.071,.026);
    }
    ornament.flower(head,.392,.058,.312,.064,-.2).rotation.y=.54;
  } else {
    // A swept sugar-white cowlick and offset, layered shooting stars.
    lock(head,3,[[.387,.057,.046,-.064,.04],[.447,.051,.038,-.049,.044],
      [.502,.047,.033,-.094,.046],[.529,.031,.026,-.18,.031],
      [.534,.003,.004,-.231,.029]]);
    for(const s of sides) {
      const ring=group(head,.508*s,.008,.035);
      ring.rotation.y=s*1.28;
      ball(ring,m.lining,0,0,0,.152,.161,.065,0,16,10);
      ball(ring,m.pale,0,0,.031,.137,.146,.063,0,16,10);
      ornament.star(ring,0,.004,.096,.106,s*.24);
      for(let j=0;j<2;j++)
        ball(ring,j?m.accent:m.wool,.142*s,.131-.066*j,.058,.116,.028,.03,s*.63);
    }
    const clip=group(head,.348,.167,.354,-.22);
    clip.rotation.y=.516;
    ornament.star(clip,.046,.001,.01,.119);
    ornament.star(clip,-.079,.069,.02,.051,.13);
    ornament.star(clip,.119,-.094,.031,.053,.43);
    for(let j=0;j<2;j++) {
      const k=group(head,-.366,.072+.047*j,.33,.39-.42*j);
      k.rotation.y=-.62;
      ball(k,j?m.accent:m.wool,0,0,.014,.084,.014,.015);
    }
  }
}

function tailor(look,rig,kit,m,{flower,bow,star}) {
  const {body,group,loft,band,ball,disc,cord}=kit;
  const fox=look==='apricot', rose=look==='camellia', blue=look==='comet';
  const thread=blue?0xc5eeff:rose?0xffc0b3:0xffdda0;
  const trim=blue?m.accent:m.gold;
  const coat=blue?m.pale:m.wool;
  // Shape the skirt and piping together so the hem follows the gathered waist.
  const fold=(p,a)=>{
    const t=Math.min(1,Math.max(0,(.547-p.y)/.201));
    const pleat=t*(.054*cos(a*(rose?8:12)+.29*t)+.019*cos(5*a));
    p.y+=.011*t*cos(5*a)+.195*pleat;
    p.x*=1+pleat;p.z*=1+1.26*pleat;
    if(rose)p.y-=t*.034*(1-cos(a));
    if(blue)p.y+=t*.021*sin(a);
  };
  loft(body,m.skirt,[[.302,.165,.149],[.304,.318,.24],[.335,.336,.253],
    [.391,.302,.233],[.434,.282,.224],[.487,.238,.205],[.552,.184,.163]],72,fold);
  band(body,m.lining,.307,.334,.254,.033,0,0,72,fold);
  band(body,trim,.328,.342,.259,.011,0,0,72,fold);
  loft(body,coat,[[.441,.188,.152],[.481,.244,.199],[.512,.241,.202],
    [.539,.257,.215],[.566,.269,.218],[.577,.257,.209],[.599,.275,.226],
    [.644,.278,.231],[.714,.271,.211],[.759,.237,.182],[.806,.191,.163],
    [.844,.095,.084]],32,(p,a,j)=>{p.y+=.011*sin(a*4+.54*j);});
  band(body,rose?m.lining:fox?m.trim:m.wool,.807,.218,.189,.152);
  band(body,rose?m.accent:m.shoe,.501,.267,.223,rose?.119:.085);
  for(const y of rose?[.449,.554]:[.468,.534])band(body,m.gold,y,.268,.224,.009);

  for(const s of sides) {
    const arm=s<0?rig.leftArm:rig.rightArm, leg=s<0?rig.leftLeg:rig.rightLeg;
    arm.position.set(.339*s,.718,.015);
    leg.position.set(.145*s,.343,0);
    const puff=(p,a,j)=>{p.y+=.009*cos(3*a+j*.61);p.x+=s*.021*Math.max(0,-p.y/.21);};
    loft(arm,coat,[[-.226,.095,.094],[-.201,.133,.125],[-.171,.127,.119],
      [-.15,.128,.127],[-.133,.112,.109],[-.113,.129,.126],[-.091,.123,.119],
      [-.056,.142,.136],[.002,.142,.143],[.048,.13,.125],[.087,.087,.09],
      [.098,.009,.009]],20,puff);
    if(rose){
      // A wide flared sleeve with a pale silk facing and embroidered edge.
      const bell=(p,a)=>{p.y+=.022*s*sin(a)-.019*cos(2*a);};
      loft(arm,m.wool,[[-.248,.107,.106,.029*s],[-.234,.176,.16,.024*s],
        [-.182,.167,.158,.016*s],[-.125,.147,.145],[.007,.117,.114]],26,bell);
      band(arm,m.lining,-.21,.177,.164,.059,0,s*.023,24,bell);
      band(arm,m.gold,-.183,.173,.165,.011,0,s*.021,24,bell);
      band(arm,m.pale,-.238,.173,.16,.018,0,s*.024,24,bell);
      for(let k=0;k<3;k++)
        ball(arm,m.accent,s*(.036+.032*k),-.125+.02*k,.145-.012*k,.014,.027,.009,-s*.68);
    } else {
      band(arm,m.wool,-.045,.154,.15,.095);
      for(const y of [-.08,-.012])band(arm,trim,y,.155,.152,.009);
      const patch=group(arm,.089*s,-.041,.117,-s*.19);
      patch.rotation.y=s*.673;
      disc(patch,m.lining,0,0,0,.055,.019,1,8);
      if(blue)star(patch,0,0,.012,.046);
      else {
        ball(patch,m.pale,0,-.014,.012,.026,.018,.008);
        for(let i=-1;i<=1;i++)
          ball(patch,m.pale,.022*i,.016-.005*i*i,.012,.009,.014,.009,-i*.26);
      }
      band(arm,fox?m.fur:m.lining,-.199,.132,.132,.083,0,s*.023);
      band(arm,trim,-.176,.134,.134,.014,0,s*.023);
      if(blue)band(arm,m.wool,-.223,.134,.134,.012,0,s*.023);
    }
    const glove=blue?m.lining:m.shoe;
    ball(arm,glove,s*.031,-.267,.018,.097,.109,.104,0,16,9);
    ball(arm,glove,-s*.039,-.254,.083,.047,.062,.048,s*.41);
    for(let j=-1;j<=1;j++)
      ball(arm,glove,.038*s+.038*j,-.304,.089,.029,.044,.032,-.26*s);
    cord(arm,thread,[[s*.106,-.277,.083],[s*.064,-.259,.116],[s*.006,-.261,.119]],.004,7);
    // Soft toy boots. The sole sits at the same height for every outfit.
    const boot=blue?m.pale:m.shoe;
    band(leg,m.lining,-.071,.099,.101,.217);
    band(leg,fox?m.fur:m.pale,-.105,.113,.116,.057);
    loft(leg,boot,[[-.247,.114,.112],[-.204,.114,.116],[-.192,.126,.122],
      [-.177,.121,.116],[-.164,.129,.127],[-.133,.129,.125],[-.119,.11,.104]],20);
    band(leg,m.wool,-.152,.134,.132,.048);
    band(leg,m.gold,-.133,.137,.135,.01);
    disc(leg,m.gold,s*.049,-.153,.124,.023,.014,1,8);
    loft(leg,boot,[[-.322,.111,.121,0,.031],[-.292,.127,.157,0,.04],
      [-.252,.127,.158,0,.039],[-.221,.117,.138,0,.019],[-.197,.104,.114]],20,null,.85);
    band(leg,m.shoe,-.32,.132,.168,.038,.037);
    band(leg,trim,-.303,.134,.169,.009,.037);
    ball(leg,fox?m.lining:blue?m.wool:m.shoe,0,-.273,.137,.111,.041,.069,0,16,8);
    cord(leg,thread,[[-.097,-.277,.167],[-.051,-.245,.19],[0,-.236,.2],
      [.051,-.245,.19],[.097,-.277,.167]],.0033,11,4);
    for(const k of sides)cord(leg,m.wool,[[-.054*k,-.191,.123],[0,-.213,.167],[.05*k,-.232,.185]],.008,7);
  }
  const back=group(body,0,0,0);
  back.rotation.y=PI;
  if(fox){
    // High ivory collar, quilted pockets, a knotted green neckerchief and
    // the large curved white-tipped brush that distinguishes the back view.
    for(const s of sides){
      ball(body,m.fur,s*.161,.744,.147,.123,.161,.091,-s*1.08,16,9);
      const pouch=group(body,.201*s,.478,.173,.08*s);
      pouch.rotation.y=s*.659;
      loft(pouch,m.lining,[[-.069,.031,.019],[-.048,.072,.033],[.042,.076,.037],
        [.064,.06,.022]],14,null,.54);
      band(pouch,m.accent,.027,.078,.046,.057,0,0,14,null,.51);
      disc(pouch,m.gold,0,0,.049,.014,.01,1,8);
      cord(body,m.shoe,[[.194*s,.588,.176],[.214*s,.716,.143],[.168*s,.769,-.024],[.143*s,.678,-.203]],.023);
    }
    band(body,m.trim,.794,.273,.262,.104);
    bow(body,0,.745,.249,.923,m.trim);
    ball(body,m.gold,0,.713,.319,.048,.054,.044);
    disc(body,m.shoe,0,.696,.359,.011,.006,1.27,8);
    for(const y of [.577,.637]){
      cord(body,m.lining,[[-.081,y,.218],[0,y,.238],[.081,y,.218]],.009);
      ball(body,m.accent,0,y,.241,.052,.017,.016);
    }
    disc(body,m.gold,0,.5,.225,.046,.019,.91,8);
    disc(body,m.lining,0,.5,.238,.033,.012,.87,8);
    disc(body,m.pale,0,.5,.247,.018,.009,1,4);
    ball(back,m.fur,0,.671,.213,.264,.146,.139,0,20,11);
    loft(back,m.wool,[[.325,.031,.029,0,.235],[.368,.112,.089,.023,.328],
      [.432,.144,.122,.095,.396],[.534,.161,.145,.207,.409],
      [.607,.149,.12,.279,.387],[.671,.111,.09,.327,.343]],22);
    loft(back,m.fur,[[.546,.073,.063,.229,.388],[.595,.149,.125,.272,.392],
      [.674,.132,.11,.324,.357],[.735,.089,.082,.373,.325],
      [.82,.033,.051,.409,.313],[.85,.006,.007,.398,.307]],20,
      (p,a,j)=>{p.y+=(j<3?.042:.008)*sin(a*6);});
  } else if(rose){
    // A crossing embroidered collar. The obi has an inset brocade panel
    // and a large matching blossom on the back of the knot.
    ball(body,m.pale,0,.738,.152,.163,.103,.068,0,18,9);
    for(const s of sides){
      const lapel=[[s*.188,.816,.067],[s*.177,.793,.131],[s*.139,.759,.185],[s*.09,.715,.214],
        [0,.643,.234]];
      if(s===1)lapel.push([-.074,.597,.217],[-.136,.562,.169],[-.158,.548,.107]);
      cord(body,m.lining,lapel,.042,14,9);
      cord(body,m.pale,lapel.map(([x,y,z])=>[x-s*.009,y+.021,z+.024]),.018,13,7);
      cord(body,m.gold,lapel.map(([x,y,z])=>[x+s*.008,y-.012,z+.043]),.005,13,5);
    }
    cord(body,m.accent,[[-.089,.766,.21],[0,.747,.224],[.089,.766,.21]],.009,9);
    disc(body,m.gold,0,.739,.232,.023,.014,1.16,8);
    disc(body,m.trim,0,.739,.242,.015,.009,1.19,8);
    band(body,m.lining,.497,.278,.234,.078);
    band(body,m.gold,.497,.282,.242,.019);
    flower(body,.029,.499,.251,.058);
    flower(body,.129,.658,.218,.066,-.14).rotation.y=.459;
    bow(back,0,.567,.268,1.51,m.accent);
    flower(back,0,.574,.356,.095);
    for(const s of sides)
      cord(back,m.gold,[[0,.558,.353],[s*.049,.481,.336],[s*.087,.384,.326]],.005);
  } else {
    // A sailor cape that drops down the back to a curved star map.
    const cape=(p,a)=>{
      const drape=.149*(1-cos(a));
      p.y-=drape*Math.min(1,(.872-p.y)/.16)+.009*cos(a*8);
      p.z*=1+.055*cos(a*7);
    };
    loft(body,m.wool,[[.683,.297,.196],[.692,.409,.298],[.709,.415,.293],
      [.757,.392,.309],[.799,.326,.294],[.841,.274,.269],[.872,.127,.145]],52,cape);
    band(body,m.pale,.71,.419,.299,.019,0,0,52,cape);
    band(body,m.accent,.735,.416,.294,.009,0,0,52,cape);
    band(body,m.pale,.803,.248,.224,.072);
    bow(body,0,.718,.311,.923,m.lining);
    star(body,0,.714,.383,.067);
    for(const s of sides){
      for(let j=0;j<2;j++)disc(body,m.gold,.093*s,.566+.057*j,.217,.019,.012,1,8);
    }
    band(body,m.wool,.504,.27,.226,.054);
    star(body,0,.504,.236,.053);
    star(back,0,.544,.284,.116);
    for(const s of sides) {
      cord(back,m.accent,[[s*.031,.541,.309],[s*.118,.458,.306],[s*.206,.437,.274],
        [s*.276,.492,.223]],.008,11,5);
      ball(back,m.gold,s*.19,.441,.283,.022,.023,.024);
      star(back,s*.264,.491,.24,.047,.32*s);
    }
  }
}
