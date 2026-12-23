import * as T from 'three';
import { canvasMap, studio } from '../src/atelier.js';
import { lanternMoth, orchard, sewPaws } from './creatures.js';
import { rescuers } from './rescuers.js';
import { constellation } from './constellation.js';
import { eyes, locks } from './stitch.js';

const sides = [-1,1];
const { sin, cos, PI } = Math;
const ink = 0x302139, pearl = 0xfff3d8, brass = 0xffc75e, pine = 0x136466;

// Paint embroidery and blush onto the curved fabric. The shiny eye pieces sit
// on a separate joint, so a blink does not squash the cheek or the hairline.
function faceMap(look) {
  const scout=look==='sable'||look==='apricot', male=look==='breakwater'||look==='tundra';
  return canvasMap(768,384, c => {
    c.scale(1.5,1.5);
    const base = c.createLinearGradient(0,40,0,242);
    base.addColorStop(0,scout?'#eb906d':'#e69279');
    base.addColorStop(.5,scout?'#ffe0c4':'#ffe6d8');
    base.addColorStop(.78,scout?'#ffdbbf':'#ffe3d3');
    base.addColorStop(1,scout?'#f5b18e':'#e9ad93');
    c.fillStyle = base;
    c.fillRect(0,0,512,256);
    c.translate(256,128);
    c.lineCap = c.lineJoin = 'round';
    function thread(d,col,width=0) {
      if (!width) { c.fillStyle = col; c.fill(new Path2D(d)); return; }
      c.lineWidth = width;
      c.strokeStyle = col;
      c.stroke(new Path2D(d));
    }
    for (const s of sides) {
      c.save();
      c.scale(s,1);
      const blush = c.createRadialGradient(71,29,2,71,29,36);
      blush.addColorStop(0,'#ff705aab');
      blush.addColorStop(1,'#ff847000');
      c.fillStyle = blush;
      c.fillRect(30,-10,82,79);
      thread(male ? 'M26 -31 Q51 -40 73 -37 Q55 -30 28 -25Z' : scout ? 'M29 -29 Q50 -44 74 -33 Q48 -39 31 -25Z' : 'M26 -27 Q53 -40 77 -30 Q52 -35 27 -24Z',
        scout?'#8e4028':'#633645');
      if (scout) for (const [x,y] of [[56,31],[66,26],[73,35],[46,29],[32,25]]) {
        c.beginPath(); c.arc(x,y,1.8,0,PI*2); c.fillStyle='#ad583aa9'; c.fill();
      }
      else thread('M64 34l3 -7 M72 34l3 -7 M80 34l3 -7','#ffa49f',2);
      c.restore();
    }
    thread('M-3 23Q0 25 3 23','#bd735d',1.65);
    // Soft speckle in the dye is baked once, independent of the frame rate.
    const img = c.getImageData(0,0,768,384);
    let seed = 5937;
    for (let i=0; i<img.data.length; i+=4) {
      seed = (1664525*seed + 1013904223)>>>0;
      const n = (seed/4294967296-.5)*17;
      for(let k=0;k<3;++k) img.data[i+k]+=n;
    }
    c.putImageData(img,0,0);
  });
}

function portrait(rig,kit,look) {
  const {head,loft,fabric}=kit;
  head.position.set(0,1.19,.012);
  const rows=[
    [-.348,.004,.004],[-.341,.098,.084],[-.325,.166,.141],[-.302,.235,.206],
    [-.267,.294,.256],[-.222,.347,.302],[-.171,.385,.335],[-.121,.407,.356],
    [-.07,.42,.369],[-.035,.424,.375],[0,.426,.376],[.035,.424,.374],[.07,.42,.367],
    [.12,.403,.355],[.16,.38,.33],[.24,.32,.28],[.31,.195,.15],[.35,.005,.005],
  ];
  loft(head,fabric(0xffffff,.0012,faceMap(look)),rows,64,null,.96,.35);
  eyes(rig,kit,look,rows);
  // A little inset velvet smile and separate tongue. The hinge is at the
  // corners so it opens downward, without stretching the cheek texture.
  const playful=['sable','apricot','tundra'].includes(look);
  rig.smile=kit.group(head,0,-.119,.36);
  const width=playful?.064:look==='camellia'?.047:.055;
  function stitch(colour,rx,top,depth,z){
    const xy=[],uv=[],tri=[];
    for(let i=0;i<=20;i++){
      const u=i/10-1,a=1-u*u;
      for(const b of [0,1]){
        const y=top-(.009+depth*b)*a+.004*u;
        xy.push(u*rx,y,z+y*.34-.005*u*u);
        uv.push(i/20,1-b);
      }
      const k=i*2;
      if(i>1)tri.push(k-2,k-1,k);
      if(i>0&&i<20)tri.push(k,k-1,k+1);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xy,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(tri);g.computeVertexNormals();
    const normals=g.getAttribute('normal');
    normals.copyAt(0,normals,1);
    normals.copyAt(41,normals,40);
    kit.join(rig.smile,fabric(colour,0),g);
  }
  stitch(0x5b1834,width,0,.041,.012);
  stitch(0xff8791,width*.7,-.022,.014,.014);
  kit.cord(rig.smile,0x481429,[[-width,-.003,.006],[0,-.009,.011],[width,.004,.008]],.0048,14,6);
}

function hairAndHat(rig,kit,look) {
  const scout=look==='sable', sand=look==='kestrel_b';
  const {head,group,ball,loft,band,cord,disc,fabric,metal,glass}=kit;
  const thread=metal(brass),main=fabric(scout?pine:sand?0xba3044:0x554877,.009);
  const leather=sand?0x53293a:0x2f2641;
  const {colours:hair,curl}=locks(kit,look);
  ball(head,hair[0],0,.052,-.089,.449,.38,.337,0,26,16);
  // Layers along the nape alternate their parting. Leave room behind the
  // ears for the headset or the two smaller plaits.
  for(let i=-5;i<=5;++i) {
    const phi=PI+i*.302;
    const tip=(scout?-.22:sand?-.39:-.324)+.031*cos(2.4*i);
    curl(head,1+Math.abs(i%2),[
      [.057,tip,.355,.005,.005],[.014,tip+.044,.398,.075,.049],
      [-.026,-.104,.421,.115,.078],[.011,.047,.43,.113,.081],
      [.054,.204,.391,.101,.069],[.021,.296,.288,.057,.027],
    ],phi,8);
    curl(head,2,[
      [.074,-.162+.034*sin(i*2.53),.498,.004,.004],[.033,-.087,.482,.061,.036],
      [-.01,.022,.474,.088,.051],[-.048,.147,.436,.085,.049],[-.061,.241,.37,.061,.034],
      [-.045,.296,.311,.02,.008],
    ],phi+.127,8);
  }
  // A swaying fringe is built from overlapping ridged locks, coming to a
  // point over one brow and opening above the other.
  const part=scout?.028:sand?-.018:-.068;
  if(!scout&&!sand)curl(head,1,[
    [.36,.058,.31,.004,.004],[.279,.103,.339,.067,.037],[.182,.189,.358,.098,.048],
    [.15,.243,.302,.078,.036],[.169,.317,.259,.03,.021],
  ]);
  for(const s of sides)for(let j=0;j<3;++j){
    const start=part+s*(.007+.057*j);
    const end=start+s*(.128+.061*j);
    const low=(scout?.094:sand?.107:.088)-.036*j+(s<0?.012:0);
    const z=.414-.026*j-(s<0&&!scout&&!sand?.028:0);
    curl(head,j===2?1:2,[
      [end,low,z-.048,.003,.004],
      [end-.042*s,low+.019,z-.013,.045,.029],
      [start+.047*s,low+.072,z,.081,.042],
      [start+.016*s,.228,z-.044,.091,.061],
      [start+.084*s,.283,.295,.079,.048],
      [start+.098*s,.331,.223,.025,.016],
    ],s*.071*j,10);
  }
  for (const s of sides) {
    const extra=sand?.065:0;
    curl(head,1,[
      [.346*s,-.288-extra,.176,.004,.004],[.409*s,-.247-extra,.156,.068,.052],
      [.432*s,-.122,.124,.107,.103],[.388*s,.016,.139,.09,.126],
      [.369*s,.172,.162,.078,.112],[.333*s,.27,.146,.043,.04],
    ]);
    curl(head,2,[
      [.411*s,-.258-extra,.207,.003,.004],[.388*s,-.231-extra,.232,.032,.033],
      [.354*s,-.152,.248,.063,.063],[.392*s,-.055,.233,.072,.073],
      [.371*s,.042,.256,.072,.067],[.302*s,.124,.301,.074,.067],
      [.296*s,.231,.274,.069,.061],[.245*s,.295,.196,.022,.022],
    ]);
    cord(head,hair[3],[[.325*s,.141,.361],[.398*s,.044,.323],[.438*s,-.051,.273],
      [.39*s,-.151,.311],[.367*s,-.211,.281]],.0035,14,5);
    const pin=group(head,.375*s,.016,.309,-.26*s);
    pin.rotation.y=s*.52;
    for(const i of [0,1])ball(pin,i?thread:main,0,.03*i,.009,.056,.01,.012,s*.31);
    disc(pin,thread,0,0,.017,.024,.009,1,6);
    disc(pin,sand?0xd23749:scout?0xff852e:0x5febdc,0,0,.026,.014,.008,1,6);
    if (!scout && !sand) {
      const pad=group(head,.468*s,.004,-.021);
      pad.rotation.y=s*PI/2;
      disc(pad,leather,0,0,0,.125,.113,1.17);
      disc(pad,main,0,0,.061,.101,.033,1.15);
      disc(pad,thread,0,0,.08,.074,.013);
      disc(pad,0x26789a,0,0,.089,.06,.014);
      disc(pad,0x86f4ee,0,0,.098,.033,.014);
      if(s<0) {
        cord(head,leather,[[-.475,.003,-.008],[-.507,-.105,.236],[-.383,-.19,.359],[-.278,-.187,.374]],.012);
        ball(head,0x3b3450,-.265,-.19,.376,.061,.028,.023);
      }
    }
  }
  rig.hairSwing=group(head,0,-.055,-.08);
  if(scout) {
    for(const s of sides) {
      const braid=group(rig.hairSwing,.476*s,0,.123,.13*s);
      for(let i=0;i<5;++i) {
        ball(braid,hair[i%2+1],s*.025*(i%2?1:-1),-.079*i,0,.079,.092,.098,s*(i%2?.45:-.45),14,8);
        ball(braid,hair[2],s*.044*(i%2?-1:1),-.079*i,.056,.045,.073,.055,-s*.5,10,7);
      }
      band(braid,main,-.382,.079,.079,.052);
      band(braid,thread,-.37,.081,.081,.012);
      ball(braid,hair[2],0,-.44,0,.077,.085,.073);
    }
    const cap=group(head,.018,.239,-.015,.095);
    loft(cap,main,[[-.022,.417,.408],[.051,.488,.468],[.135,.506,.455],[.194,.399,.383],
      [.228,.195,.186],[.23,.004,.004]],32,(pt,a,i)=>{pt.x+=.066*i/5;pt.y+=sin(a*7)*.008;});
    band(cap,0x17494f,.007,.465,.441,.083,0,0,30);
    band(cap,thread,.034,.469,.445,.013,0,0,30);
    ball(cap,0x1d5b5e,0,-.018,.345,.36,.04,.178,0,24,9).rotation.x=.085;
    cord(cap,0xedc583,[[-.314,-.018,.438],[-.166,-.041,.502],[0,-.043,.521],[.18,-.037,.496],[.31,-.018,.436]],.009,18);
    const pin=group(cap,-.163,.108,.436,-.2);
    pin.rotation.y=-.29;
    for(let j=0;j<5;++j) {
      const a=2*PI*j/5;
      ball(pin,pearl,.051*sin(a),.051*cos(a),0,.026,.042,.026,-a);
    }
    disc(pin,thread,0,0,.035,.036);
    disc(pin,0xff751c,0,0,.048,.022);
  } else {
    if (!sand) {
      const tie=group(rig.hairSwing,.23,.37,-.27,-.6);
      ball(tie,hair[1],.032,.011,0,.16,.16,.168,0,16,12);
      for(let i=-2;i<=2;++i) {
        const lock=group(tie,i*.058,.048,-.09);
        lock.rotation.z=.25*i;
        loft(lock,hair[Math.abs(i%2)+1],[[-.31,.012,.012,.145,-.141],[-.234,.064,.064,.105,-.157],
          [-.068,.081,.077,.084,-.12],[.096,.081,.087,.052,-.055],[.16,.014,.014]],12);
      }
      band(tie,0x39cfc6,.078,.17,.162,.052);
    } else {
      for(const s of sides) {
        const tuft=group(rig.hairSwing,s*.427,-.177,.072,.32*s);
        ball(tuft,hair[1],0,0,0,.122,.131,.133,0,16,12);
        cord(tuft,hair[2],[[s*.102,.024,.042],[s*.077,-.074,.071],[s*.036,-.072,.118],[0,-.025,.133]],.028);
        ball(tuft,main,0,.092,.092,.089,.029,.042);
      }
    }
    const cap=group(head,0,.237,-.014,sand?-.166:-.06);
    if (sand) {
      loft(cap,main,[[-.02,.407,.398],[.027,.476,.443],[.087,.526,.474,.045],
        [.151,.517,.465,.079],[.205,.426,.389,.073],[.224,.198,.184,.065],[.235,.004,.004,.039]],42);
      ball(cap,main,.039,.229,0,.046,.029,.046);
    } else ball(cap,main,0,.083,0,.477,.19,.439,0,32,15);
    band(cap,leather,.042,.471,.441,.104,0,0,32);
    band(cap,thread,.092,.474,.444,.013,0,0,32);
    for (const s of sides) {
      const lens=group(cap,.17*s,.056,.399,.09*s);
      lens.rotation.y=.325*s;
      disc(lens,leather,0,0,0,.173,.064,.71,22);
      disc(lens,thread,0,0,.039,.154,.026,.68,22);
      disc(lens,0x122d49,0,0,.056,.142,.021,.68,22);
      ball(lens,glass(0x367993),0,0,.064,.132,.087,.024,0,22,10);
      ball(lens,0x78cede,-.018,.026,.084,.091,.018,.007,.21);
      ball(lens,0xcdfafd,-.065,.044,.09,.027,.009,.005,.24);
    }
    cord(cap,leather,[[-.054,.049,.49],[0,.076,.507],[.054,.049,.49]],.022);
  }
}

function uniform(rig, kit, look) {
  const scout=look==='sable', sand=look==='kestrel_b';
  const {body,group,ball,loft,band,cord,disc,fabric,metal,leather}=kit;
  const cloth=fabric(scout ? 0xf8dab0 : sand ? 0xe98c40 : 0x70669b,.006);
  const trim=fabric(scout ? pine : sand ? 0x8d4129 : 0x392f5a,.005);
  const scarf=fabric(scout ? 0xdf432b : sand ? 0x138c8a : 0x2ab2bc,.006);
  const satin=scout?0xffbe5c:sand?0xffda97:0xe1bbeb;
  const binding=scout?0x224744:sand?0x663532:0x312945;
  const flap=scout?0xca8039:sand?0xa24c2e:0x8776b2;
  const thread=scout?0xffe7aa:sand?0xffc074:0xd9b7de;
  const boot=leather(scout || sand ? 0x6e372d : 0x34283f);
  const belt=leather(scout || sand ? 0x9b532e : 0x493246);
  const fleece=fabric(scout ? 0xffe7c3 : sand?0xffebcd:0xf3dadd,.012);
  const gold=metal(brass);
  band(body,scarf,.827,.223,.221,.161);
  const folds=(p,a)=>{
    const fall=Math.max(0,Math.min(1,(.519-p.y)/.185));
    const pleat=.5+.5*cos((sand?7:12)*a+.13*fall);
    const drape=fall*(pleat**2.1-.26);
    p.x*=1+.106*drape; p.z*=1+.139*drape;
    p.y+=.016*drape+fall*(scout?.047*sin(a):sand?.021*cos(2*a):.017*cos(a));
  };
  loft(body,scout||sand?trim:cloth,[[.299,.167,.116],[.301,.307,.241],[.316,.317,.248],
    [.344,.321,.249],[.371,.313,.242],[.449,.266,.217],[.499,.226,.201],[.532,.199,.159]],84,folds);
  band(body,binding,.314,.324,.254,.024,0,0,84,folds);
  band(body,satin,.336,.325,.254,.011,0,0,84,folds);
  band(body,satin,.354,.323,.25,.006,0,0,84,folds);
  // Rounded waist, compressed folds above the belt and a soft upper seam.
  loft(body,cloth,[[.44,.196,.166],[.502,.219,.194],[.529,.233,.198],
    [.547,.266,.217],[.561,.268,.213],[.572,.254,.206],[.593,.277,.228],
    [.631,.282,.232],[.701,.278,.227],[.751,.239,.192],[.805,.177,.154],[.841,.107,.093]],36,
    (p,a,j)=>{p.y+=(j<3||j>8?.004:.013)*sin(a*3+.51*j);});
  band(body,belt,.493,.249,.212,.087);
  for(const y of [.457,.527])band(body,boot,y,.252,.215,.012);
  disc(body,gold,scout?-.062:0,.493,.218,.044,.015,.87,8);
  disc(body,binding,scout?-.062:0,.493,.228,.031,.01,.86,8);
  disc(body,scarf,scout?-.062:0,.493,.235,.021,.011,1,4);
  // Straps hug the back and continue over the shoulder seams.
  for (const s of sides) {
    const strap=group(body,.196*s,.644,.165,-.21*s);
    strap.rotation.y=.496*s;
    band(strap,belt,0,.036,.023,.236,0,0,10,null,.37);
    band(strap,gold,.033,.043,.027,.045,0,0,10,null,.42);
    band(strap,ink,.034,.044,.029,.021,0,0,10,null,.42);
    cord(body,belt,[[s*.214,.73,.143],[s*.21,.786,0],[s*.213,.707,-.161],[s*.16,.559,-.187]],.032,9);
    const arm=s<0?rig.leftArm:rig.rightArm, leg=s<0?rig.leftLeg:rig.rightLeg;
    arm.position.set(.339*s,.718,.015);
    // The arm pivots at the seam, not the middle of the sleeve.
    loft(arm,cloth,[[-.23,.077,.085,s*.029],[-.183,.114,.117,s*.027],[-.161,.128,.125,s*.026],
      [-.147,.119,.116,s*.024],[-.129,.133,.128,s*.021],[-.113,.124,.117,s*.019],
      [-.099,.129,.127,s*.015],[-.059,.129,.122,s*.01],[-.01,.145,.14],[.032,.139,.133],
      [.064,.114,.107],[.094,.071,.064],[.103,.009,.009]],26,
      (pt,a,j)=>{pt.y+=j<7?.01*cos(a*2+.57*j):.007*sin(a);});
    band(arm,trim,-.065,.145,.138,.083,0,.01*s);
    for(const y of [-.097,-.032])band(arm,gold,y,.146,.141,.009,0,.01*s);
    const patch=group(arm,.076*s,-.062,.124,-.12*s);
    patch.rotation.y=.39*s;
    disc(patch,binding,0,0,0,.047,.014,1,6);
    disc(patch,satin,0,0,.009,.041,.011,1,6);
    disc(patch,trim,0,0,.017,.032,.012,1,6);
    for(const k of sides)ball(patch,scout?scarf:thread,0,0,.025,.007,.026,.004,.78*k);
    band(arm,scout||sand?fleece:trim,-.203,.119,.117,.066,0,.03*s);
    band(arm,gold,-.181,.121,.119,.011,0,.03*s);
    band(arm,sand?0xce9049:binding,-.222,.117,.116,.009,0,.03*s);
    ball(arm,boot,s*.034,-.271,.019,.098,.104,.102,0,16,9);
    ball(arm,belt,-s*.031,-.251,.091,.043,.059,.048,.32*s);
    for(let j=-1;j<=1;++j) ball(arm,belt,.047*s+.036*j,-.29,.096,.024,.044,.023,-.19*s);
    leg.position.set(.145*s,.343,0);
    band(leg,scout?0x3b4851:0x29213d,-.095,.099,.101,.246);
    band(leg,scout||sand?fleece:0xb19aba,-.115,.107,.11,.046);
    loft(leg,boot,[[-.245,.116,.119],[-.207,.116,.121],[-.19,.121,.122],[-.174,.116,.116],
      [-.147,.128,.124],[-.134,.129,.127],[-.118,.119,.113]],22);
    band(leg,belt,-.161,.126,.127,.039);
    disc(leg,gold,s*.062,-.157,.114,.022,.016,1,6);
    disc(leg,binding,s*.062,-.157,.126,.012,.009,1,6);
    loft(leg,boot,[[-.317,.118,.14,0,.031],[-.29,.129,.159,0,.038],[-.24,.123,.156,0,.038],
      [-.19,.11,.105],[-.175,.087,.088]],18,null,.82);
    band(leg,ink,-.32,.131,.161,.038,.037);
    band(leg,scout||sand?0xce8345:0x907081,-.301,.132,.164,.012,.037);
    ball(leg,belt,0,-.267,.141,.109,.041,.065,0,18,8);
    cord(leg,thread,[[-.098,-.275,.166],[-.054,-.245,.191],[0,-.236,.202],[.054,-.245,.191],[.098,-.275,.166]],.0034,12);
    for(const k of sides)cord(leg,belt,[[-.05*k,-.189,.121],[0,-.213,.174],[.05*k,-.23,.184]],.007,7);
  }
  const bag=(owner,x,y,z,width,height,colour)=>{
    const pouch=group(owner,x,y,z);
    loft(pouch,belt,[[-height*.53,width*.65,.031],[-height*.46,width*.94,.054],
      [-height*.36,width,.059],[height*.31,width,.057],[height*.48,width*.92,.049]],18,null,.44);
    band(pouch,colour,height*.18,width+.006,.069,height*.55,0,0,18,null,.34);
    band(pouch,boot,0,.022,.013,height*.6,.066);
    for(const s of sides) {
      cord(pouch,thread,[[s*.024,0,.07],[s*width*.69,0,.069],[s*width*.89,.013,.063]],.0027,5,4);
    }
    disc(pouch,gold,0,0,.085,.016);
    return pouch;
  };
  const back=group(body,0,.622,-.226);
  back.rotation.y=PI;
  bag(back,0,0,0,scout?.182:.147,.224,flap);
  for(const s of sides) {
    cord(body,trim,[[s*.16,.736,-.054],[s*.143,.76,-.216],[s*.115,.644,-.283]],.024);
    band(back,trim,-.017,.014,.014,.157,.069,s*.107);
  }
  if (scout) {
    // A short shoulder cape, butter-coloured tunic and sloped saddle bag.
    const fall=(q,a)=>{
      q.y-=.089*(1-cos(a))+.015*sin(5*a)+.012*cos(9*a);
      q.z*=1+.046*cos(9*a);
    };
    loft(body,trim,[[.635,.374,.243],[.654,.441,.281],[.687,.442,.278],
      [.743,.412,.257],[.785,.353,.217],[.846,.142,.131]],54,fall);
    band(body,0xf8b744,.662,.447,.285,.017,0,0,54,fall);
    band(body,0xffdfa9,.684,.446,.282,.006,0,0,54,fall);
    band(body,scarf,.79,.292,.27,.086);
    for (const s of sides) ball(body,scarf,s*.064,.735,.256,.056,.104,.041,s*-.756);
    const sling=[[-.235,.754,.225],[-.137,.673,.293],[.013,.586,.247],[.145,.494,.227],[.251,.46,.15]];
    cord(body,belt,sling,.03,14,9);
    for(const s of sides)cord(body,thread,sling.map(([x,y,z])=>[x,y+.021*s,z+.022]),.0026,14,4);
    bag(body,.211,.454,.205,.113,.15,flap).rotation.y=.51;
    disc(body,gold,0,.748,.297,.044,.019,1,8);
    disc(body,trim,0,.748,.311,.031);
    disc(body,pearl,0,.748,.324,.019,.012,1.17,4);
  } else if (sand) {
    // A sheepskin flight jacket with a double row of glass buttons.
    for(const s of sides) {
      ball(body,fleece,s*.142,.751,.174,.099,.157,.073,-s*1.05,18,11);
      for(let j=0;j<3;j++) {
        const y=.561+.058*j;
        disc(body,binding,s*.089,y,.215,.023,.017,1,8);
        ball(body,gold,s*.089,y,.228,.018,.018,.011);
      }
      ball(body,scarf,s*.058,.726,.244,.076,.043,.039,s*.39);
      ball(body,scarf,s*.038,.674,.252,.023,.077,.023,s*.48);
      bag(body,s*.229,.467,.134,.073,.15,flap).rotation.y=s*.86;
    }
    band(body,scarf,.786,.234,.224,.11);
    disc(body,gold,0,.722,.284,.027,.014,1,8);
    cord(body,belt,[[0,.731,.223],[0,.621,.238],[0,.539,.211]],.006);
  } else {
    // A shearling collar over folded lapels and a tied silk scarf.
    for(const s of sides) {
      ball(body,fleece,.155*s,.751,.166,.081,.159,.074,-s*.93,18,11);
      loft(body,trim,[[.574,.006,.008,.022*s,.234],[.619,.043,.026,.074*s,.226],
        [.69,.073,.027,.124*s,.215],[.707,.051,.028,.116*s,.207],[.739,.075,.029,.151*s,.191],
        [.779,.041,.013,.174*s,.154]],16);
      cord(body,satin,[[s*.023,.581,.24],[s*.13,.648,.238],[s*.191,.691,.224],
        [s*.156,.707,.23],[s*.209,.753,.207]],.0053,11,5);
    }
    band(body,scarf,.79,.239,.223,.11);
    ball(body,scarf,.016,.733,.244,.075,.066,.045,.13);
    ball(body,scarf,.053,.656,.257,.041,.106,.033,.41);
    disc(body,gold,.014,.735,.289,.038,.014,1,8);
    disc(body,trim,.014,.735,.301,.029,.01,1,8);
    disc(body,pearl,.014,.735,.312,.016,.009,1.34,4);
    cord(body,pearl,[[0,.751,.226],[0,.62,.231],[0,.539,.22]],.009);
    bag(body,-.19,.48,.179,.083,.116,flap).rotation.y=-.53;
    bag(body,.18,.519,.185,.069,.096,flap).rotation.y=.48;
    for(const s of sides) disc(body,gold,s*.091,.606,.217,.015);
  }
}

// A nocturnal tide beast. The crown sweeps out like fins and the ridges
// repeat down its back, so the silhouette also reads while chasing it.
function tide(rig, kit) {
  const {body,head,group,loft,band,ball,disc,cord,fabric,metal} = kit;
  const navy=fabric(0x2a2455,.012), blue=fabric(0x48429a,.016), violet=fabric(0x8862d4,.013);
  const ice=fabric(0xb6ecff,.018), gold=metal(0xffad52), dark=0x201939;
  const shine=new T.MeshStandardMaterial({color:0x78fffd,emissive:0x19e9e1,emissiveIntensity:.43,roughness:.38});
  function fin(parent,x,y,z,size,angle,tilt=0) {
    const joint=group(parent,x,y,z,angle);
    joint.rotation.x=tilt;
    joint.scale.setScalar(size);
    loft(joint,violet,[[0,.116,.109],[.1,.121,.11],[.209,.082,.074,.016,-.022],
      [.3,.037,.042,.025,-.064],[.337,.003,.004,.016,-.09]],12);
    band(joint,navy,.058,.134,.127,.088);
    band(joint,gold,.09,.129,.123,.02);
    band(joint,shine,.18,.103,.091,.037,-.017,.013);
  }
  head.position.set(0,1.095,.092);
  ball(head,blue,0,0,0,.467,.376,.359,0,32,16);
  ball(head,navy,0,-.028,.19,.411,.295,.201,0,26,14);
  ball(head,ice,0,-.163,.239,.309,.151,.147,0,24,12);
  rig.eyes=group(head,0,0,.009);
  for(const s of sides) {
    const eye=group(rig.eyes,s*.19,.016,.337,s*.29);
    eye.rotation.y=s*.362;
    ball(eye,dark,0,0,0,.139,.114,.032,0,18,9);
    ball(eye,shine,-.008*s,0,.024,.114,.084,.024,0,18,9);
    ball(eye,dark,-.016*s,.002,.046,.042,.076,.012);
    ball(eye,pearl,-.035,.031,.057,.02,.02,.007);
    ball(head,violet,s*.174,.109,.327,.169,.036,.044,s*.325,14,7);
    for (let j=0;j<3;++j) {
      ball(head,shine,s*(.282+.047*j),-.086+.02*j,.32-.027*j,.017,.013,.018);
      fin(head,s*(.238+j*.069),.243-.105*j,-.064,.94-.18*j,-s*(.46+j*.35),-.23);
    }
    // Rounded ears with a contrasting inset and a brass stud.
    ball(head,blue,s*.431,-.057,.08,.131,.117,.069);
    ball(head,violet,s*.452,-.067,.127,.078,.075,.048);
    disc(head,gold,s*.465,-.121,.167,.028);
    ball(head,ice,s*.082,-.12,.351,.113,.059,.032,-.11*s);
  }
  ball(head,dark,0,-.104,.384,.053,.034,.024);
  ball(head,dark,0,-.197,.368,.164,.056,.021,.045);
  ball(head,0xed6b96,.021,-.223,.384,.087,.026,.009,.047);
  for(const s of sides) ball(head,pearl,s*.111,-.18,.391,.024,.046,.017,s*.19);
  const sigil=group(head,0,.19,.33);
  sigil.rotation.x=-.55;
  disc(sigil,gold,0,0,0,.071,.028,1.12,4);
  disc(sigil,shine,0,0,.018,.046,.024,1.21,4);
  for (const s of [-1,0,1]) fin(head,s*.118,.314,-.047,s===0?.77:.51,-.28*s,-.61);
  loft(body,navy,[[.211,.172,.16],[.252,.299,.245],[.4,.346,.285],[.597,.423,.313],
    [.719,.445,.301],[.842,.298,.261],[.89,.111,.128]],24);
  ball(body,blue,0,.51,.236,.315,.238,.099,0,22,12);
  band(body,violet,.386,.364,.329,.092);
  band(body,gold,.365,.365,.333,.016);
  for (const j of [0,1,2]) {
    const y=.355+.158*j;
    fin(body,0,y,-.245,.76+.13*j,0,-1.34+j*.12);
    for(const s of sides) fin(body,s*.221,y,-.158,.54+.13*j,-.39*s,-1.51+j*.11);
  }
  for (const s of sides) {
    cord(body,ice,[[s*.343,.753,.083],[s*.284,.671,.253],[s*.137,.636,.313],[0,.601,.332]],.067,9,8);
    cord(body,shine,[[s*.277,.555,.239],[s*.187,.493,.316],[s*.064,.473,.341]],.012,7);
    const arm=s<0?rig.leftArm:rig.rightArm, leg=s<0?rig.leftLeg:rig.rightLeg;
    arm.position.set(s*.446,.692,.018);
    ball(arm,blue,0,-.07,.06,.193,.249,.191,-s*.13,16,9);
    ball(arm,violet,s*.025,.044,0,.236,.147,.202,s*.091,18,9);
    fin(arm,s*.136,.103,-.057,.722,-s*.891,-.39);
    band(arm,navy,-.174,.193,.187,.108,.108);
    band(arm,shine,-.148,.196,.19,.022,.107);
    band(arm,gold,-.212,.197,.189,.02,.116);
    ball(arm,blue,s*.022,-.269,.176,.181,.178,.175,0,16,9);
    for(let j=-1;j<=1;++j) {
      ball(arm,navy,s*.023+.09*j,-.298,.308-.026*j*j,.059,.088,.069);
      ball(arm,ice,s*.023+.09*j,-.311,.354-.027*j*j,.033,.058,.043);
    }
    leg.position.set(s*.193,.284,.001);
    band(leg,navy,-.091,.141,.135,.236);
    band(leg,violet,-.12,.167,.151,.085);
    ball(leg,blue,0,-.192,.047,.179,.111,.208,0,18,9);
    band(leg,dark,-.253,.169,.209,.047,.046);
    for(let j=-1;j<=1;++j) ball(leg,ice,j*.083,-.197,.218-.022*j*j,.042,.044,.062);
  }
  disc(body,gold,0,.607,.39,.099,.046,1,8);
  disc(body,dark,0,.607,.421,.08);
  disc(body,shine,0,.607,.439,.053,.027,1.2,4);
}

function dressForm() {
  const rig={};
  for (const key of ['root','bodyGroup','headGroup','leftArm','rightArm','leftLeg','rightLeg']) rig[key]=new T.Group();
  rig.root.add(rig.bodyGroup);
  return rig;
}

export function paws(look) {
  const rig=dressForm();
  sewPaws(look,rig,studio(rig,m=>m));
  return [rig.leftArm,rig.rightArm];
}

export function costume(look) {
  const rig=dressForm();
  const kit=studio(rig,m=>m);
  if (look==='mother' || look==='phantom' || look==='ghoul') {
    const sculpt = look==='mother' ? tide : look==='phantom' ? lanternMoth : orchard;
    sculpt(rig,kit);
    return rig;
  }
  portrait(rig,kit,look);
  if(['breakwater','tundra'].includes(look)){
    rescuers(look,rig,kit);
    return rig;
  }
  if(['apricot','camellia','comet'].includes(look)){
    constellation(look,rig,kit);
    return rig;
  }
  hairAndHat(rig,kit,look);
  uniform(rig,kit,look);
  return rig;
}
