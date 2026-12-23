import * as T from 'three';
import { bramble } from '../src/bramble.js';

const sides = [-1, 1], ink = 0x20182f, pearl = 0xfff2d9;
const lantern = new T.MeshStandardMaterial({
  color: 0x8cfff5, emissive: 0x20ece7, emissiveIntensity: .42, roughness: .32,
});

// Reuse the orchard guardian's diver harness, painted portrait and leaf
// markings. The raised eyes can blink independently of the face embroidery.
export function orchard(rig, kit) {
  const {group, head, body, ball, disc, cord, loft, band} = kit;
  const dyes = new Map();
  bramble(rig, m => {
    dyes.set(m.color.getHex(), m);
    if (m.userData.radiance) {
      m.emissive.copy(m.color);
      m.emissiveIntensity = .36 * m.userData.radiance;
    }
    return m;
  });
  const copper = dyes.get(0xe79244), pine = dyes.get(0x417847);
  const leaf = dyes.get(0x89b749), lime = dyes.get(0xb8d666);
  const goggles = head.children.filter(c => c.isGroup && c.position.z > .35);
  rig.eyes = group(head);
  for (const eye of goggles) {
    rig.eyes.add(eye);
    const s = Math.sign(eye.position.x);
    ball(eye, ink, -.009*s, 0, .056, .029, .061, .014, s*.17);
    ball(eye, pearl, -.024, .027, .069, .014, .015, .005);
    ball(eye, pearl, .014, -.034, .066, .007, .007, .004);
  }
  // Two hooked buds, with a glowing band on the reverse for chase views.
  for (const s of sides) {
    const bud = group(head, s*.306, .219, -.077, -s*.63);
    bud.rotation.x = -.28;
    loft(bud, pine, [[0,.135,.12],[.091,.136,.115],[.174,.102,.081,-.005*s,-.013],
      [.242,.056,.045,-.045*s,-.025],[.295,.004,.004,-.081*s,-.03]], 12);
    band(bud, ink, .033, .147, .127, .077);
    band(bud, copper, .065, .15, .129, .024);
    band(bud, lantern, .129, .128, .11, .028, -.008);
    ball(bud, lime, -.037*s, .205, .04, .051,.09,.03, s*.54);
    ball(head, leaf, s*.236, .204, .258, .111,.066,.048, s*.34);
    cord(head, pine, [[.077*s,.11,.397],[.164*s,.154,.364],[.244*s,.175,.321],[.297*s,.17,.289]], .029, 9, 7);
    for (let j=0;j<3;j++) {
      const x = .285 + .042*j;
      ball(head, lantern, x*s, -.074 + .021*j, .328 - .036*j, .012,.01,.013);
    }
    cord(body, lantern, [[s*.149,.739,.49],[s*.247,.76,.463],[s*.324,.798,.395]], .009, 6);
  }
  const badge = group(head, 0, .224, .344);
  badge.rotation.x = -.56;
  disc(badge, pine, 0,0,0,.09,.03,1.11,4);
  disc(badge, copper, 0,0,.017,.068,.02,1.16,4);
  disc(badge, lantern, 0,0,.034,.045,.023,1.19,4);
  disc(body, ink, 0,.716,.559,.084,.022,1.02,8);
  disc(body, lantern, 0,.716,.573,.056,.017,1.18,4);
}

// A lantern moth. The long ear fans, short ruff and eye spots repeat the
// same shape at different scales, front and back. All the details below
// are batched with their parent joint before the actor reaches the scene.
export function lanternMoth(rig, kit) {
  const { body, head, ball, loft, band, disc, cord, group, fabric, metal } = kit;
  const berry = fabric(0xbd345f,.011), rose = fabric(0xf56899,.015);
  const petal = fabric(0xffb0c5,.015), plum = fabric(0x562859,.012);
  const night = fabric(0x302242,.009), lace = fabric(0xffe0d0,.016);
  const gold = metal(0xffb755);
  function jewel(parent, x, y, z, r) {
    disc(parent, gold,x,y,z,r,.028,1.18,4);
    disc(parent, lantern,x,y,z+.018,r*.65,.019,1.22,4);
  }
  head.position.set(0, 1.128, .054);
  ball(head, rose, 0,0,0, .44,.382,.352, 0,30,16);
  ball(head, plum, 0,-.022,.146, .408,.299,.235, 0,28,16);
  ball(head, night, 0,-.035,.176, .394,.262,.221, 0,28,16);
  ball(head, petal, 0,-.176,.256, .265,.12,.126, 0,22,12);
  rig.eyes = group(head,0,0,.011);
  rig.hairSwing = group(head,0,.219,-.024);
  for (const s of sides) {
    const eye = group(rig.eyes, s*.178, .004, .344, s*.19);
    eye.rotation.y = s*.39;
    ball(eye, ink, 0,.004,0, .134,.122,.033, 0,22,12);
    ball(eye, lantern, -.005*s,0,.021, .112,.101,.029, 0,22,12);
    ball(eye, 0x226586, -.021*s,.011,.041, .075,.085,.015, 0,16,9);
    ball(eye, ink, -.025*s,.017,.048, .059,.077,.016, 0,18,9);
    ball(eye, pearl, -.041,.039,.064, .026,.026,.007);
    ball(eye, pearl, .018,-.029,.063, .011,.012,.005);
    cord(eye, ink, [[-.098*s,.05,.023],[-.053*s,.091,.035],[.038*s,.104,.027],
       [.103*s,.073,.014],[.145*s,.104,.004]], .017,12,7);
    ball(eye, ink, .122*s,.054,.002, .043,.012,.015, s*.33);
    ball(head, berry, s*.16,.124,.328, .115,.027,.029, s*.34);
    ball(head, rose, s*.278,-.088,.298, .073,.04,.023, s*.21).rotation.y=s*.59;
    for (let j=0;j<3;++j)
      ball(head, lantern, s*(.249+.029*j),-.088+j*.007,.338-.016*j, .009,.009,.009);
    // A stitched, swept wing with a brass-edged eye at the tip.
    const fan = group(rig.hairSwing, s*.243, .009, -.012, -s*.741);
    fan.rotation.x = -.14;
    loft(fan, night, [[-.046,.046,.05],[.074,.137,.107],[.214,.147,.095,-.022*s,-.02],
      [.327,.111,.074,-.022*s,-.039],[.423,.054,.041,-.003*s,-.059],[.456,.007,.005,.021*s,-.081]], 16);
    ball(fan, berry, -.009*s,.189,.056, .125,.197,.053,-.046*s,16,9);
    ball(fan, rose, -.011*s,.167,.078, .098,.166,.046,-.083*s,14,9);
    ball(fan, plum, -.014*s,.237,.109, .074,.095,.021,.035*s);
    jewel(fan,-.014*s,.244,.126,.054);
    ball(fan, rose, -.024*s,.212,-.092, .115,.15,.037,.02*s);
    ball(fan, night, -.03*s,.226,-.124, .082,.095,.025);
    ball(fan, lantern, -.03*s,.229,-.146, .048,.063,.009);
    for (let j=0;j<2;++j) {
      const lobe=group(fan,.09*s, .069-j*.096, -.08, -s*(.54+j*.39));
      ball(lobe, plum, 0,.076,0, .074,.164,.069);
      ball(lobe, petal, 0,.12,.041, .051,.089,.035);
    }
    cord(rig.hairSwing, night, [[.061*s,.101,.013],[.084*s,.228,.016],[.144*s,.314,.004],[.202*s,.309,-.024]], .018,11,7);
    ball(rig.hairSwing,gold,.192*s,.307,-.019,.046,.046,.046);
    ball(rig.hairSwing,lantern,.217*s,.327,-.015,.045,.05,.045);
    // Side locks curl behind the collar, clearing the arm swing.
    ball(head, berry, s*.399,-.074,.067, .093,.178,.091,-s*.25);
    ball(head, petal, s*.388,-.016,.125, .081,.129,.064,s*.28);
    disc(head, gold, s*.43,-.108,.153, .034,.018,1.16,6);
    ball(head, rose, s*.324,.155,.192, .096,.146,.081,s*.52);
    ball(head, petal, s*.196,.231,.234, .106,.19,.068, s*.74,14,9);
  }
  ball(head, rose,-.02,.272,.246,.109,.169,.084,-.54,16,9);
  const crown = group(head,0,.195,.331);
  crown.rotation.x = -.54;
  jewel(crown,0,0,0,.066);
  ball(head, ink,0,-.11,.389,.044,.025,.017);
  ball(head, ink,0,-.175,.375,.127,.051,.016,.084,18,9);
  ball(head, 0xf44977,.018,-.196,.389,.067,.024,.007,.049);
  for (const s of sides) ball(head,pearl,.081*s,-.167+s*.008,.391,.018,.033,.011,s*.17);

  loft(body, plum, [[.281,.218,.192],[.392,.281,.213],[.51,.238,.216],
    [.643,.267,.241],[.769,.312,.246],[.836,.231,.176],[.864,.11,.103]], 20);
  const scallops = (p,a) => { p.y+=.026*Math.cos(8*a); };
  band(body, night,.322,.362,.304,.115,0,0,48,scallops);
  band(body, lace,.332,.368,.309,.036,0,0,48,scallops);
  loft(body, berry, [[.346,.372,.321],[.387,.365,.311],[.475,.284,.269],[.509,.241,.223]],
    48, (p,a,j)=>{ p.y+=.009*(3-j)*Math.cos(8*a); });
  band(body, night,.507,.273,.25,.094);
  band(body, gold,.494,.277,.257,.018);
  jewel(body,0,.509,.258,.048);
  for (const s of sides) {
    ball(body, lace,.172*s,.757,.15,.094,.161,.085,-s*.95,12,8);
    ball(body, petal,.103*s,.694,.212,.065,.118,.069,-s*.842);
    cord(body, gold, [[s*.193,.695,.173],[s*.141,.617,.204],[s*.098,.545,.239]],.012,7);
    for (let j=0;j<3;++j) disc(body,lantern,s*(.063+.065*j),.416-j*.011,.307-.029*j,.012);
    const wing=group(body,s*.164,.59,-.203,-s*.91);
    wing.rotation.y = .31*s;
    for (const lobe of [0,1]) {
      const fold = group(wing,0,0,-.021*lobe,-s*lobe*.93);
      fold.scale.setScalar(lobe ? .81 : 1);
      ball(fold,night,0,.233,0,.181,.321,.089,0,18,9);
      for (const f of sides) {
        ball(fold,berry,0,.262,.041*f,.151,.258,.069,0,16,9);
        ball(fold,rose,0,.301,.067*f,.114,.197,.055,0,14,8);
        ball(fold,plum,0,.333,.114*f,.078,.099,.017);
        ball(fold,lantern,0,.333,.129*f,.041,.055,.012);
        cord(fold,petal,[[0,.043,.07*f],[.006*s,.127,.101*f],[0,.259,.12*f]],.012,7);
      }
    }
    const arm = s<0 ? rig.leftArm : rig.rightArm, leg = s<0 ? rig.leftLeg : rig.rightLeg;
    arm.position.set(.338*s,.703,.024);
    ball(arm,berry,0,-.088,.032,.117,.203,.127,s*.13,14,9);
    ball(arm,rose,.006*s,.025,0,.156,.131,.144,s*.16,14,9);
    band(arm,night,-.178,.134,.13,.103,.058);
    band(arm,gold,-.154,.141,.136,.019,.056);
    band(arm,lantern,-.19,.138,.135,.02,.062);
    band(arm,lace,-.231,.152,.145,.057,.073);
    ball(arm,plum,0,-.299,.107,.133,.142,.149,0,14,9);
    for (let j=-1;j<=1;++j) {
      ball(arm,berry,j*.069,-.322,.219-.012*j*j,.047,.061,.052);
      ball(arm,pearl,j*.069,-.338,.256-.015*j*j,.026,.039,.026);
    }
    leg.position.set(s*.151,.342,0);
    band(leg,plum,-.091,.103,.114,.241);
    band(leg,rose,-.156,.122,.123,.082);
    band(leg,gold,-.135,.125,.127,.017);
    ball(leg, night,0,-.253,.043,.132,.103,.17,0,16,9);
    band(leg, berry,-.301,.137,.177,.061,.042);
    for (let j=-1;j<=1;++j) ball(leg,petal,j*.064,-.247,.185-j*j*.016,.036,.034,.044);
  }
  band(body, lace,.784,.303,.257,.114);
  disc(body, ink,0,.698,.277,.086,.034,1.03,8);
  jewel(body,0,.698,.306,.072);
}

// A separate, much finer cutting pattern for the two close-up mittens.
// All dimensions are in hand space, with the wrist on -Y and pads on +Z.
export function sewPaws(look,rig,kit) {
  const {ball,band,loft,cord,disc,fabric,metal} = kit;
  const moth=look==='phantom', thorn=look==='ghoul';
  const [fur,palm,tip,trim,lining,pads] = {
    phantom: [0xc73868,0x793369,0xffe9d4,0xf66691,0xffcfce,0xff85a3],
    ghoul: [0x80ae38,0x52853b,0xffe8b2,0xadd053,0x283644,0xffc75e],
    mother: [0x5345a2,0x352a6c,0xc3e9ff,0x8d6bdf,0x2d245a,0x92cbff],
  }[look];
  const wool=fabric(fur,.0034), velvet=fabric(palm,.0024), fleece=fabric(lining,.003);
  const accent=fabric(trim,.003), gold=metal(0xf6af49), pad=fabric(pads,.0014);
  for (const s of sides) {
    const hand=s<0 ? rig.leftArm : rig.rightArm;
    // A flared forearm with a bound, rolled cuff and the same compass
    // emblem as the corresponding full-body costume.
    loft(hand,wool,[[-.66,.116,.109],[-.31,.101,.094],[-.188,.089,.082],[-.133,.084,.076],
      [-.1,.072,.066],[-.041,.06,.049]],24);
    band(hand,fleece,-.095,.092,.082,.071,0,0,30);
    band(hand,velvet,-.096,.095,.085,.045,0,0,30);
    for (const k of sides) {
      band(hand,gold,-.096+k*.021,.097,.087,.006,0,0,30);
      band(hand,lantern,-.096+k*.012,.096,.086,.003,0,0,30);
    }
    if (moth) {
      for (let j=0;j<14;j++) {
        const a=j*Math.PI/7;
        ball(hand,fleece,.076*Math.sin(a),-.064,.069*Math.cos(a),.024,.022,.019);
      }
    } else {
      band(hand,accent,-.059,.085,.077,.019,0,0,26);
      for (const j of [-1,1]) {
        const x=s*.084;
        ball(hand,velvet,x,-.093,.029*j,.019,.024,.02,-s*.62);
        ball(hand,thorn?accent:tip,x*1.17,-.076,.029*j,.012,.028,.014,-s*.72);
      }
    }
    disc(hand,gold,0,-.096,.086,.026,.009,1,thorn?12:8);
    disc(hand,ink,0,-.096,.092,.021,.008,1,thorn?12:8);
    disc(hand,lantern,0,-.096,.098,.013,.006,1.2,4);
    ball(hand,wool,0,-.007,0,.083,.073,.06,0,26,14);
    ball(hand,velvet,0,-.012,.027,.074,.059,.043,0,22,12);
    ball(hand,accent,s*.071,-.011,.022,.031,.049,.032,-s*.67,16,10);
    ball(hand,pad,s*.075,-.005,.049,.017,.024,.01,-s*.67,14,8);
    for (let j=-1;j<=1;j++) {
      const x=j*.05, y=.058-j*j*.011;
      ball(hand,wool,x,y,-.002,.036,.056,.039,-j*.27,18,10);
      ball(hand,accent,x,y,.012,.033,.049,.033,-j*.27,18,10);
      ball(hand,pad,x+.003*j,y+.006,.041,.021,.025,.01,-j*.24,16,9);
      ball(hand,tip,x+.013*j,y+.043,.014,.017,.032,.018,-j*.29,16,9)
        .rotation.x=.42;
    }
    // Soft raised pads with an embroidered return stitch.
    ball(hand,pad,0,-.015,.066,.041,.025,.009,0,18,9);
    ball(hand,pad,0,.001,.066,.024,.023,.009);
    for (const k of sides) {
      ball(hand,pad,k*.026,-.019,.064,.021,.022,.009);
      for (const j of [0,1,2,3]) {
        const a=.15+.35*j,b=a+.18;
        cord(hand,tip,[[k*.053*Math.sin(a),-.01-.043*Math.cos(a),.0595],
          [k*.053*Math.sin(b),-.01-.043*Math.cos(b),.059]],.0012,2,4);
      }
    }
  }
}
