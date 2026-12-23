import {descending,type Flight} from './stair-view.ts';
// An original sandstone observatory with a high sun dial, a narrow eastern
// aqueduct, a terraced palm court and a western moon shrine. Only the axis-
// aligned stonework below participates in navigation, physics and replay.
import type { Arena, Block } from './arena.ts';
import type { Put } from './presentation.ts';

const lapis = 0x164369, lagoon = 0x13726e, madder = 0xa1392a, fig = 0x75496b;
const cream = 0xf2d29c, gold = 0xe7a73b, bronze = 0x85422a, basalt = 0x373341;
const ink=0x172937, enamel=0x1a8793, reed=0xffcf66, umber=0x764126;
const blocks: Block[] = [];
type Kind = 'terrace' | 'step' | 'pier' | 'needle' | 'court' | 'well' | 'lintel';
type Stone = Block & { kind: Kind; band: number };
const masonry: Stone[] = [];
function stone(kind: Kind, band: number, x: number, z: number, w: number, d: number, h: number, bottom = 0) {
  const block = { x, z, w, d, h, bottom };
  blocks.push(block);
  masonry.push({ ...block, kind, band });
}

// Each riser is 25 cm with a half-metre tread. The high landing covers
// the last riser. The coordinates specify the midpoint of its open edge.
const flights:Flight[]=[];
function stairs(color: number, x: number, z: number, dx: number, dz: number, width: number, h: number) {
  flights.push(descending(x,z,dx,dz,width,h));
  for (let i = 1; i < h * 4; i++) {
    const run = i * .5 - .25;
    stone('step', color, x + dx * run, z + dz * run, dx ? .5 : width, dz ? .5 : width, h - i * .25);
  }
}

stone('terrace', lapis, 0, -4.5, 6, 6, 3);
stairs(lapis, 0, -1.5, 0, 1, 3.5, 3);
stairs(lapis, .5, -7.5, 0, -1, 2.5, 3);
stone('terrace', lagoon, -12.5, -2, 5, 6, 2.5);
stairs(lagoon, -12.75, 1, 0, 1, 2.5, 2.5);
stone('terrace', fig, -10, -13.5, 6, 4, 2);
stairs(fig, -7, -13.5, 1, 0, 2.5, 2);
stone('terrace', madder, 11.5, -5.5, 5, 4, 3.75);
stairs(madder, 11.5, -3.5, 0, 1, 2.5, 3.75);
stone('terrace', madder, 12, -14.5, 4, 3, 3.75);
stairs(madder, 10, -14.5, -1, 0, 2, 3.75);
stone('lintel', madder, 11.5, -10.25, 2.5, 5.5, 3.75, 3.15);

// Stepping stones give the smaller runners an alternative to retracing
// their steps. The eastern shortcut is a high-to-high crossing.
stone('pier', fig, -12, -8.25, 2, 2.5, 1.75);
stone('pier', lagoon, -7.5, -3, 2, 2.5, 2.5);
stone('pier', lapis, -4.75, -3, 1.5, 2, 2.75);
stone('pier', madder, 6, -5.5, 2.5, 2.5, 3.5);
stone('court', lagoon, -7.5, -.25, 2, 1.5, 1.5);
stone('court', lagoon, -5, .25, 1.5, 1.5, .75);
stone('court', madder, 6, -2.5, 2, 1.5, 2.5);
stone('court', madder, 6, 0, 2, 1.5, 1.5);
stone('court', madder, 3.75, 1.25, 1.5, 1.5, .75);
for (const sign of [-1, 1]) {
  const hue = sign < 0 ? lagoon : madder;
  stone('needle', hue, sign * 6.5, 4.25, 1.8, 1.8, sign < 0 ? 6.25 : 5.5);
  stone('court', hue, sign * 7.5, 10, 3, 1.5, 1);
  stone('court', hue, sign * 10.5, 11, 1.5, 1.5, .75);
  stone('well', hue, sign * 14, 8.25, 3, 3, 1);
  blocks.push({x: sign*14, z: 8.25, w: .57, d: .57, h: 6.2});
  stone('court', hue, sign * 13.5, 13.5, 2.5, 1.5, 1.25);
}
stone('needle', fig, -5.25, -9, 1.5, 1.5, 4.5);
stone('needle', madder, 5.75, -10.25, 1.5, 1.5, 4.5);
stone('court', lapis, -3.75, 7.25, 2, 1.5, .75);
stone('court', fig, -14.75, -12, 1.5, 2, 1);

type Draw = Parameters<Put>;
const { sin, cos, PI } = Math;
const tau = 2 * PI;
const turn = (a: number) => [0, sin(a / 2), 0, cos(a / 2)] as const;
const tilt = (a: number) => [0, 0, sin(a / 2), cos(a / 2)] as const;
const pitch = (a: number) => [sin(a / 2), 0, 0, cos(a / 2)] as const;
type Rotation = readonly [number, number, number, number];
function compose([x, y, z, w]: Rotation, [a, b, c, d]: Rotation): Rotation {
  return [w*a+x*d+y*c-z*b, w*b-x*c+y*d+z*a, w*c+x*b-y*a+z*d, w*d-x*a-y*b-z*c];
}
const identity: Rotation = [0, 0, 0, 1];
const sand = [0xca8857, 0xc08a5c, 0xb77748, 0xce965f, 0xb5784b, 0xd69c64];
const paving = [0xc69b70, 0xd2a073, 0xd5ac82, 0xd2a878, 0xd6a474, 0xe0b580, 0xc69764];
const foliage = [0x546f40, 0x32644f, 0x365b39, 0x718c42, 0x8e983f];
function build() {
  const parts: Draw[] = [];
  let seed = 77183;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const pick = (colors: number[]) => colors[Math.floor(rand() * colors.length)]!;
  function draw(color: number, x: number, y: number, z: number, w: number, h: number, d: number,
    rotation: Rotation = identity, mesh: Draw[0]['mesh'] = 'cube', glow = 0) {
    parts.push([{id: 30000 + parts.length, mesh, material: 'tint', color, glow}, [x, y, z, ...rotation, w, h, d]]);
  }
  const round = (color: number, x: number, y: number, z: number, w: number, h: number, d: number,
    rotation: Rotation = identity) => draw(color, x, y, z, w, h, d, rotation, 'sphere');
  const drum = (color: number, x: number, y: number, z: number, diameter: number, h: number,
    rotation: Rotation = identity) => draw(color, x, y, z, diameter, h, diameter, rotation, 'cylinder');

  // IDs 30000–30004 are non-shadow-casting sky panels in the desktop adapter.
  draw(0x183751, 0, 76, 0, 198, 1, 198, identity, 'cube', 24);
  for (const s of [-1, 1]) {
    draw(0x183751, 0, 15, s * 85, 172, 128, 1, identity, 'cube', 24);
    draw(0x183751, s * 85, 15, 1, 1, 128, 174, identity, 'cube', 24);
  }
  // The valley continues beyond the court. A pale second ridge leaves
  // atmospheric separation behind the dark, stepped pyramid profiles.
  for (let j = 0; j < 19; j++) {
    const a = tau * j / 19;
    round(j%2 ? 0xbe9482 : 0xad8b80, 62 * sin(a), -2.3, 62 * cos(a),
      42, 16 + rand() * 15, 19, compose(turn(a),tilt(rand()*.34-.17)));
    round(j%2 ? 0xe7af73 : 0xd59b68, 38 * sin(a), -2.3, 38 * cos(a),
      28, 12 + rand() * 7, 12, compose(turn(a),tilt(.16)));
  }
  function pyramid(x: number, z: number, n: number, a: number) {
    for (let j = 0; j < n; j++) {
      const w = (n-j) * 1.36;
      const color = j >= n-3 ? gold : j === n-4 ? ink : pick(sand);
      draw(color, x, j * .716, z, w, .723, w, turn(a));
    }
  }
  // A terraced sun temple beyond the north gate shares the processional
  // stair's centre line. The stacked eaves leave a strong zigzag skyline.
  for(let j=0;j<10;j++){
    const w=50-j*4.61,y=2.22*j,z=-45.5;
    draw(j%2?0xbe7b46:0xcf9150,0,y+1.056,z,w,2.116,w);
    draw(j%3===0?lapis:0x85462e,0,y+1.824,z,w+.364,.462,w+.364);
    draw(j===9?gold:cream,0,y+2.135,z,w+.899,.184,w+.899);
    if(j<3)continue;
    for(let k=0;k<3;k++){
      const front=z+w*.5+2.302-k*.769;
      draw(k===0?0x995433:0xdca76f,0,y+.368+k*.74,front,5.16,.743,.775);
    }
  }
  for(const side of [-1,1]){
    draw(lapis,side*2.64,14.553,-35.03,.921,.83,22.46,pitch(.766));
    draw(gold,side*2.64,14.914,-34.643,.956,.273,22.46,pitch(.766));
  }
  draw(lapis,0,22.636,-45.5,7.411,.872,7.411);
  for(let i=0;i<5;i++)draw(i<2?0xf4b543:reed,0,23.511+i*.862,-45.5,7.73-1.51*i,.87,7.73-1.51*i);
  pyramid(24, -37, 24, -.31);
  pyramid(-27, -35, 18, .56);
  pyramid(-41, -12, 22, -.37);
  pyramid(39, 14, 20, .26);
  pyramid(11, 45, 24, .54);
  pyramid(-28, 39, 13, -.26);

  // Vary the offsets, sizes and washes of the terrace flagstones.
  draw(0x926a4a, 0, -.127, 0, 118, .21, 118);
  for (let j = 0; j < 16; j++) {
    const z = j * 2.25 - 16.875;
    for (let i = 0; i <= 13; i++) {
      const x = i * 2.8 - 18 + (j%2 ? -.47 : .68);
      draw(pick(paving), x, -.041 - rand() * .002, z, 2.786, .082, 2.236);
    }
  }

  // Local wall coordinates let each approach have a different profile.
  // The east gallery has a red pennant, the moon gate has a violet mosaic.
  function wall(a: number, hue: number, gate: boolean) {
    const facing = turn(a), along = cos(a), across = sin(a);
    function panel(c: number, x: number, y: number, z: number, w: number, h: number, d: number,
                   rotation: Rotation = identity, mesh: Draw[0]['mesh'] = 'cube') {
      draw(c, x*along+z*across, y, z*along-x*across, w, h, d, compose(facing,rotation), mesh);
    }
    const height = gate ? 3.36 : 2.6;
    panel(0xbe834f, 0, height/2-.03, -18.42, 36.81, height+.06, .84);
    panel(0x955333, 0, .328, -18.02, 36, .656, .156);
    panel(0xecd097, 0, .684, -17.99, 35.98, .088, .2);
    panel(hue, 0, height-.33, -18, 36, .436, .121);
    panel(gold, 0, height-.596, -17.98, 36, .078, .141);
    for(let j=-4;j<=4;j++){
      const x=j*4;
      panel(pick(paving),x,height-.028,-18.42,3.968,.229,1.169);
      panel(pick(sand),x,1.347,-17.98,3.817,1.126,.113);
      for(const offset of [-1,1]){
        panel(pick(sand),x+offset*.972,.335,-17.945,1.902,.565,.11);
        if(offset===1)panel(0xeed7a5,x+offset*1.76,1.335,-17.904,.143,1.172,.098);
      }
      panel(hue,x,1.329,-17.917,.536,.536,.086,tilt(PI/4));
      panel(gold,x,1.329,-17.852,.308,.308,.086,tilt(PI/4));
      if (gate && Math.abs(x)<6) continue;
      if ((j+4)%2===0) {
        panel(0xb8794b,x,1.946,-18.302,.99,3.892,1.053);
        panel(cream,x,3.746,-18.3,1.249,.308,1.245);
        panel(hue,x,3.427,-18.3,1.025,.272,1.095);
        panel(gold,x,3.209,-18.3,1.053,.105,1.124);
        panel(0xd09b65,x,4.102,-18.3,.815,.45,.813);
      }
    }
    if(!gate)return;
    // The paired shrines sit beyond the north walk. Their stepped shoulders
    // reveal the pyramid above a dark recessed pair of folding doors.
    panel(umber,0,2.886,-18.82,7.04,5.782,1.686);
    panel(0x3e2a2d,0,2.358,-17.966,5.64,4.701,.23);
    for(const s of [-1,1]){
      panel(0x153344,s*1.224,2.388,-17.876,2.407,4.708,.235);
      for(let k=0;k<6;k++){
        const x=s*(.225+k*.397);
        panel(k%2?0x205362:0x264b55,x,2.361,-17.736,.371,4.538,.093);
        for(const y of [.544,3.621])panel(gold,x,y,-17.59,.075,.075,.09,tilt(PI/4));
      }
      for(const y of [.544,3.621])panel(bronze,s*1.225,y,-17.654,2.399,.186,.128);
      panel(gold,s*.251,1.649,-17.608,.31,.31,.127,tilt(PI/4));
      panel(cream,s*2.808,2.473,-17.928,.608,4.974,.614);
      panel(hue,s*2.821,2.509,-17.63,.31,4.744,.142);
      const x=s*5.204;
      for(let k=0;k<13;k++){
        const w=4.766-k*.096;
        panel(pick(sand),x,k*.735+.355,-19.607,w,.721,3.477);
        panel(0x865432,x+(k%2?.756:-.698),k*.735+.355,-17.858,.038,.71,.033);
      }
      panel(0x784832,x,.294,-19.574,4.917,.585,3.685);
      panel(cream,x,.669,-19.55,4.877,.167,3.684);
      for(const k of [-1,0,1]){
        panel(umber,x+k*1.157,2.263,-17.807,.878,2.81,.208);
        panel(k===0?madder:hue,x+k*1.157,2.263,-17.687,.716,2.656,.14);
        panel(gold,x+k*1.157,2.312,-17.578,.366,.366,.113,tilt(PI/4));
      }
      panel(0x8c562c,x,3.979,-18.504,4.405,.416,2.04);
      panel(cream,x,4.245,-18.457,4.631,.215,2.334);
      panel(0x553337,x,6.83,-17.953,3.43,4.986,.338);
      panel(0xac6135,x,6.831,-17.753,3.048,4.715,.186);
      panel(ink,x,9.366,-19.096,4.207,.332,4.313);
      panel(gold,x,9.625,-19.129,4.34,.195,4.449);
      panel(0xe2af79,x,9.942,-19.134,4.844,.468,4.853);
      panel(cream,x,10.24,-19.125,5.014,.135,4.985);
      panel(0xc99160,x,10.502,-19.11,3.815,.403,4.053);

      // Two blue-black temple cats carved in high relief. The feet start
      // above the jump envelope. Gold and faience outline the silhouettes.
      const relief=(c:number,u:number,y:number,z:number,w:number,h:number,d:number,r=0)=>
        panel(c,x+u,y,z,w,h,d,tilt(r),'sphere');
      relief(0x223745,0,5.491,-17.505,2.346,2.237,1.123);
      relief(ink,0,6.045,-17.304,1.644,2.759,1.236);
      for(const t of [-1,1]){
        relief(0x263945,t*.447,5.151,-16.963,.504,1.442,.67,-t*.116);
        relief(gold,t*.504,4.666,-16.921,.532,.141,.715);
        relief(ink,t*.532,4.489,-16.799,.759,.381,.863);
        relief(ink,t*.735,8.215,-17.384,.692,1.557,.789,-t*.306);
        relief(0x9d5827,t*.786,8.338,-17.113,.326,1.056,.386,-t*.306);
      }
      for(const [y,w,c] of [[6.009,1.667,gold],[6.201,1.793,enamel],[6.393,1.889,reed]] as const)
        relief(c,0,y,-17.186,w,.327,1.552);
      panel(gold,x,6.01,-16.392,.413,.413,.096,tilt(PI/4));
      panel(madder,x,6.01,-16.33,.271,.271,.096,tilt(PI/4));
      relief(0x223746,0,7.363,-17.058,2.328,1.996,1.48);
      for(const t of [-1,1]){
        relief(ink,t*.513,7.491,-16.451,.825,.377,.232,t*.237);
        relief(reed,t*.513,7.491,-16.384,.602,.203,.212,t*.237);
        relief(ink,t*.513,7.491,-16.293,.106,.192,.122);
        relief(0x304952,t*.191,7.021,-16.41,.538,.45,.394);
      }
      relief(gold,0,7.149,-16.234,.259,.166,.17);
      relief(gold,0,7.989,-16.487,.412,.412,.246);
      relief(madder,0,7.989,-16.344,.267,.267,.124);
    }
    panel(umber,0,6.292,-18.777,7.03,3.094,2.628);
    panel(ink,0,6.402,-17.487,6.735,2.431,.299);
    panel(hue,0,6.509,-17.326,6.453,2.143,.089);
    panel(cream,0,7.797,-18.648,6.731,.366,3.278);
    panel(gold,0,5.091,-17.313,6.741,.153,.333);
    panel(0xb9743f,0,4.866,-17.52,6.732,.292,.704);
    for(const s of [-1,1])for(let i=0;i<8;i++){
      const t=i/7,u=s*(.911+2.095*t),y=6.101+t*t*.749;
      const q=tilt(-s*(.379+.339*t));
      panel(gold,u,y,-17.144,.25,1.305-.307*t,.226,q);
      panel(i%2?enamel:0x194961,u,y+.095,-17.007,.183,.723-.167*t,.157,q);
      panel(reed,u+s*.238,y+.514,-16.893,.372,.158,.146,tilt(s*t*.601));
    }
    for(const [z,d,c] of [[-17.004,2.971,bronze],[-16.847,2.682,reed],[-16.708,2.471,ink],[-16.564,2.206,enamel],[-16.407,1.938,madder]] as const)
      panel(c,0,6.466,z,d,.251,d,pitch(PI/2),'cylinder');
    panel(0xffbd42,0,6.466,-16.242,1.658,1.658,.679,identity,'sphere');
  }
  wall(0,lapis,true);
  wall(PI/2,lagoon,false);
  wall(-PI/2,madder,false);
  wall(PI,fig,false);

  // Stylised date palms, with knotted trunks and curved, two-part fronds.
  function palm(x: number,z: number,h: number,base=0) {
    drum(0x915735,x,(h+base)/2,z,.495,h-base);
    for(let j=0;j<6;j++)drum(0xa96a43,x,base+(h-base)*(j+.4)/6,z,.556,.125);
    round(0x66482b,x,h-.062,z,.95,.711,.897);
    for(let i=0;i<15;i++){
      const a=i*2.398+h, slope = i%3===0 ? .908 : i%3===1 ? .375 : -.044;
      const crown = h+.06+(i%3===0 ? .493 : i%3===1 ? .089 : -.184);
      const reach=.738+.56*rand();
      const c=pick(foliage);
      round(c,x+cos(a)*.798,crown,z-sin(a)*.798,2.432,.295,.842,compose(turn(a),tilt(slope)));
      round(c,x+cos(a)*(reach+1.101),crown+sin(slope)*1.05-.464,z-sin(a)*(reach+1.101),
        1.868,.242,.714,compose(turn(a),tilt(-.637)));
    }
    for(let i=0;i<4;i++)round(i%2 ? bronze : 0xb6552a,x+.41*cos(1.59*i),h-.36,z+.41*sin(1.59*i),.292,.523,.244);
  }
  for(const s of [-1,1]){
    palm(14*s,8.25,6.2,1);
    palm(11.773*s,-20.614,s<0?8.971:7.822);
    palm(19.71*s,-6.255,s<0?6.489:8.229);
    // Glimpses of an oasis and abandoned colonnades in the valley.
    for(let i=0;i<3;i++){
      const h=5.996+rand()*4.78,x=s*(11.374+rand()*8.886),z=-27.673+rand()*5.391;
      drum(0x8d6140,x,h/2,z,.397,h);
      for(let j=0;j<9;j++){
        const a=j*2.36+i;
        round(pick(foliage),x+1.073*cos(a),h-.163,z-1.073*sin(a),
          3.166,.486,1.216,compose(turn(a),tilt(j%3*.463-.417)));
      }
    }
    for(let j=0;j<6;j++){
      const x=s*(21.855+rand()*1.143),z=j*5.614-15.605,h=j===1||j===4?3.931:6.412;
      drum(0xbc7c4e,x,h*.5,z,2.017,h);
      drum(0xd79d63,x,h-.188,z,2.481,.439);
      if(h<5)continue;
      drum(s>0?madder:lagoon,x,h-.563,z,2.167,.342);
      draw(cream,x,h+.269,z,2.669,.58,2.697);
    }
  }
  // A distant flock crosses the gap between the summits.
  for(let j=0;j<8;j++){
    const x=12.492+j*1.764,y=17.638+sin(j*.757)*1.354+rand()*1.626,z=-24.842-rand()*6.583;
    for(const s of [-1,1])
      round(0x4e4044,x+s*.285,y,z,.844,.094,.187,tilt(.429*s+.44*cos(j*2.749)));
  }

  for(const b of masonry){
    const {x,z,w,d,h,bottom=0,kind,band}=b;
    const height=h-bottom;
    const slab=(color:number,y:number,thickness:number,lip:number)=>{
      draw(color,x,y,z,w+lip,thickness,d+lip);
    };
    if(kind==='step'){
      slab(pick(paving),(h-.082)/2,h-.082,0);
      slab(h===.25 || h%1===0 ? band : cream,h-.042,.084,.033);
      if(x===0&&w===3.5){
        // A continuous indigo runner folds over the noses of the stairs.
        // Reserve the pale stone margins for reading the actual risers.
        draw(0x8d573a,0,h-.211,z+.254,3.415,.044,.033);
        const runner=2.307-.423*h;
        draw(gold,0,h+.003,z,runner+.202,.016,.51);
        draw(h===1.5?enamel:lapis,0,h+.014,z,runner,.014,.508);
        draw(0xc38a40,0,h-.122,z+.27,runner+.206,.249,.042);
        draw(h===1.5?0x156977:0x174265,0,h-.119,z+.291,runner-.006,.265,.017);
        for(const s of [-1,1]){
          const lip=1.728-.054*h;
          draw(h%1===0?enamel:0xc08651,s*lip,h/2,z,.478,h,.488);
          draw(h%1===0?reed:cream,s*lip,h-.04,z,.512,.106,.552);
          draw(h%1===0?gold:0xf1b96f,s*lip,h-.154,z+.256,.495,.098,.069);
          draw(cream,s*(runner*.5-.171),h-.123,z+.309,.115,.115,.022,tilt(PI/4));
        }
        if(h%1===.5)draw(reed,0,h+.024,z,.303,.014,.303,turn(PI/4));
      }
      continue;
    }
    if(kind==='needle'){
      // Three tapering drums and stepped gilt cap. Solid square plinths
      // keep the ground silhouette consistent with the collision footprint.
      slab(0xad7040,.298,.596,0);
      slab(cream,.624,.166,.043);
      slab(band,.818,.235,0);
      const shaft=h-1.842;
      for(let j=0;j<3;j++){
        const base=.935+shaft*j/3;
        slab(pick(sand),base+shaft/6,shaft/3,-.102-.08*j);
        slab(j===0?bronze:0x99623e,base+.016,.052,-.079-.08*j);
      }
      slab(band,h-.826,.191,-.129);
      slab(gold,h-.683,.103,-.042);
      for(let j=0;j<5;j++)slab(j===0?cream:gold,h-.63+.126*(j+.5),.126,-.065-j*(w-.296)/5);
      for(const side of [-1,1]){
        const f=z+side*(d/2-.03);
        draw(band,x,.924+shaft*.5,f,.653,shaft-.31,.096);
        draw(gold,x,1.694,f+side*.065,.061,.782,.049);
        draw(gold,x,2.264,f+side*.065,.342,.342,.054,tilt(PI/4));
        if(h>5){
          const center=f+side*.067;
          for(const t of [-1,1]){
            draw(umber,x+t*.389,.925+shaft*.5,f-.108*side,.129,shaft-.255,.221);
            draw(gold,x+t*.343,.925+shaft*.5,f+.033*side,.051,shaft-.267,.064);
            for(let j=0;j<4;j++){
              const offset=t*(.283+j*.104);
              draw(j%2?enamel:gold,x+offset,3.478+j*.054,center,.107,.327,.065,tilt(t*.446));
            }
            for(let j=0;j<3;j++){
              draw(j===1?gold:cream,x+t*(.103+.149*j),1.366,center,.119,.572,.076,tilt(-t*(.336+j*.361)));
            }
          }
          drum(ink,x,3.516,center+.025*side,.691,.107,pitch(PI/2));
          drum(gold,x,3.516,center+.094*side,.571,.111,pitch(PI/2));
          drum(madder,x,3.516,center+.151*side,.433,.101,pitch(PI/2));
          round(reed,x,3.516,center+.204*side,.309,.309,.149);
          draw(ink,x,h-1.282,f+.019*side,.659,.119,.125);
          draw(cream,x,h-1.282,f+.078*side,.479,.049,.089);
        }
      }
      continue;
    }
    // The cap owns the walking surface. Terminate the core inside the
    // cornice to keep its top face off the depth plane of the cap.
    if(kind!=='terrace')slab(kind==='court'?0xbe8049:0xbc7e4d,bottom+(height-.161)/2,height-.161,0);
    if(kind==='lintel')draw(cream,x,h-.074,z,w+.086,.124,d-.088);
    else slab(cream,h-.068,.136,.086);
    if(kind==='lintel'){
      draw(band,x,h-.247,z,w+.036,.222,d-.044);
      draw(gold,x,h-.379,z,w+.044,.047,d-.052);
    }else{
      slab(band,h-.247,.222,.036);
      slab(gold,h-.379,.047,.044);
    }

    if(kind==='lintel'){
      slab(basalt,bottom+.046,.092,.051);
      for(let j=0;j<6;j++)
        draw(pick(paving),x,h-.032,z+(j-2.5)*(d-.086)/6,w-.032,.064,(d-.086)/6-.027);
      continue;
    }
    if(kind==='well'){
      drum(0x4f4732,x,h+.016,z,2.602,.056);
      for(let j=0;j<16;j++){
        const a=j*tau/16;
        draw(0xd1a46b,x+1.281*sin(a),h+.071,z+1.281*cos(a),.494,.141,.21,turn(a));
        round(pick(foliage),x+.785*sin(a),h+.138,z+.785*cos(a),.248,.22,1.047,compose(turn(a),pitch(-.45)));
      }
      continue;
    }
    if(kind==='court'){
      const front=z+d*.5;
      slab(0x965638,.076,.149,.049);
      if(h>1.25){
        slab(0xab663d,.24,.465,.298);
        slab(0xe6b97d,.47,.118,.357);
        slab(band,.586,.106,.166);
      }
      for(const s of [-1,1]){
        draw(0xe1b77b,x+s*(w*.5-.152),(h-.379)*.5,front,.191,h-.396,.091);
        draw(0x9a5d3d,x+(w*.5+.007)*s,(h-.397)*.5,z,.02,h-.409,.033);
      }
      if(h>.92){
        const y=(h-.258)/2;
        draw(0x894a31,x,y,front,.383,.383,.096,tilt(PI/4));
        draw(gold,x,y,front+.064,.295,.295,.09,tilt(PI/4));
        draw(band,x,y,front+.105,.205,.205,.062,tilt(PI/4));
      }
      continue;
    }
    if(kind==='pier'){
      slab(0x905735,.165,.33,.155);
      slab(cream,.363,.099,.207);
      const courses=Math.max(1,Math.floor((h-.81)/.593)),rowHeight=(h-.81)/courses;
      for(let j=0;j<courses;j++){
        const y=.41+(j+.5)*rowHeight;
        slab(pick(sand),y,rowHeight-.018,.135-.123*j/courses);
      }
      drum(band,x,h+.002,z,Math.min(w,d)*.69,.011);
      drum(gold,x,h+.009,z,Math.min(w,d)*.543,.009);
      drum(pick(paving),x,h+.014,z,Math.min(w,d)*.472,.007);
      // Paired inlays point from the west stairs to the upper east gallery.
      if(z===-3 || x===6){
        for(const side of [-1,1])for(const shift of [-.093,.093])
          draw(band,x+shift,h+.021,z+side*.086,.068,.01,.24,turn(-side*.72));
      }
    }else{
      // Recessed courses and square corner towers. Keep the slight relief
      // within a runner's radius, with the original cap as the landing.
      const levels=Math.round((h-.4)/.66),rise=(h-.394)/levels;
      for(let j=0;j<levels;j++){
        const t=j/(levels-1),y=rise*j,lip=.424-.74*t;
        slab(j%2?0xc28652:0xd59758,y+rise*.445,rise*.90,lip);
        slab(j%2?0x80422c:0x9c5633,y+rise-.151,.152,lip+.063);
        slab(j===levels-1?gold:cream,y+rise-.054,.113,lip+.132);
        for(const side of [-1,1])for(const edge of [-1,1]){
          const a=x+side*(w/2-.43),k=z+edge*(d/2-.43);
          const width=1.439-.686*t;
          draw(j===0?0x99502d:j===levels-1?band:0xe9ad64,a,y+rise*.499,k,width,rise-.009,width);
        }
      }
      // Thin mosaic borders on top are visible from the stair landing.
      for(const s of [-1,1]){
        draw(band,x+s*(w/2-.25),h+.003,z,.111,.009,d-.336);
        draw(band,x,h+.003,z+s*(d/2-.25),w-.611,.009,.111);
      }
      drum(band,x,h+.005,z,2.088,.018);
      drum(gold,x,h+.018,z,1.92,.011);
      drum(pick(paving),x,h+.024,z,1.772,.009);
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        draw(j%2 ? band : gold,x+.468*sin(a),h+.034,z+.468*cos(a),.19,.015,.58,turn(a));
      }
    }
  }

  // A worn processional mosaic leads from the southern entrance to the
  // sun dial. Keep the centre of the playable surface quiet between bands.
  for (const s of [-1, 1]) {
    const x = s*2.151;
    draw(0x98724d,x,.001,9.625,.417,.012,11.25);
    draw(0x396773,x,.008,9.625,.342,.011,11.234);
    for (let j=0; j<19; j++) {
      const z = 4.23+j*.596;
      draw(j%2 ? 0xd5a458 : cream,x,.014,z,.205,.011,.205,turn(PI/4));
    }
    const pillar = s*6.5;
    for(const flip of [-1,1]){
      const face=pillar+flip*.862, y=s<0?3.09:2.742;
      draw(bronze,face,y,4.25,.087,2*y-2.38,.571);
      draw(s<0?lagoon:madder,face+flip*.052,y,4.25,.053,2*y-2.587,.424);
      for(const delta of [-1,0,1]){
        draw(gold,face+flip*.093,y+delta*.624,4.25,.04,.207,.207,pitch(PI/4));
      }
    }
    for(const sign of [-1,1]){
      const base=pillar+sign*.774;
      for(let j=0;j<8;j++) {
        const a=j*2.4, length=.42+rand()*.32;
        const angle=.409+rand()*.99;
        round(pick(foliage),base+cos(a)*.155,length*sin(angle)*.375,5.133-sin(a)*.143,
          length,.079,.139,compose(turn(a),tilt(angle)));
      }
      for(let j=0;j<4;j++)
        round(pick(sand),base+sign*rand()*.373,.037,5.233+rand()*.179,.198,.152,.153,turn(j));
    }
  }
  for (const [width,c] of [[2.563,0x98694d],[2.392,0xe3c084],[2.197,0x387480],[1.958,cream]] as const)
    drum(c,0,.005+(2.563-width)*.023,10.273,width,.01);
  for (let j=0;j<12;j++) {
    const a=tau*j/12;
    draw(j%2 ? 0xa96335 : gold,.612*sin(a),.027,10.273+.612*cos(a),.186,.008,.503,turn(a));
  }
  drum(0x3c717a,0,.031,10.273,.784,.011);
  drum(gold,0,.036,10.273,.561,.012);
  for(let j=0;j<12;j++){
    const a=tau*(j+.5)/12;
    draw(j%2?lagoon:lapis,.813*sin(a),.029,10.273+.813*cos(a),.124,.009,.124,turn(a+PI/4));
    draw(bronze,1.157*sin(a),.021,10.273+1.157*cos(a),.189,.009,.059,turn(a));
  }

  // Small glazed jars stay against solid edges. Shards and dry grasses
  // pool in the lee of the pillars, outside the clear central approach.
  function vessel(x:number,z:number,h:number,c:number){
    drum(umber,x,h*.073,z,h*.523,h*.146);
    round(c,x,h*.468,z,h*.843,h*.891,h*.843);
    drum(0xd89d52,x,h*.464,z,h*.857,h*.114);
    drum(c,x,h*.851,z,h*.382,h*.302);
    drum(cream,x,h*.965,z,h*.529,h*.102);
    drum(ink,x,h*1.018,z,h*.4,h*.037);
    for(let j=0;j<7;j++){
      const a=j*2.399+z,angle=.377+rand()*.971;
      round(pick(foliage),x+h*.406*cos(a)*cos(angle),h*(1+.405*sin(angle)),z-h*.406*sin(a)*cos(angle),
        h*.993,h*.086,h*.241,compose(turn(a),tilt(angle)));
    }
  }
  for(const s of [-1,1]){
    vessel(s*6.198,5.226,s<0?.654:.509,s<0?0x9f4527:0x28666e);
    vessel(s*2.203,3.728,.332,0xb85433);
    vessel(s*2.501,-1.064,.574,0x227276);
    // Return the stepped masonry along the two cheeks of the stair.
    // Each shoulder ends just under an existing half-metre landing.
    for(let i=0;i<5;i++){
      const x=s*(1.894-.043*i),depth=4.973-i,top=.5*(i+1),z=-1.5+depth*.5;
      draw(i%2?0xc67a3d:0xb76837,x,top-.267,z,.24,.465,depth);
      draw(i===2?enamel:cream,x,top-.096,z,.265,.082,depth+.04);
      draw(gold,x,top-.029,z,.272,.05,depth+.05);
    }
    for(let i=0;i<15;i++){
      const x=s*(i<7?5.635+rand()*1.735:1.793+rand()*.872);
      const z=i<7?5.248+rand()*.525:2.378+rand()*1.486;
      const w=.072+.217*rand();
      draw(pick(sand),x,.017,z,w,.027+w*.19,w*.618,compose(turn(i*1.771),tilt(.085)));
    }
    // Gold stems and blue papyrus blossoms flank the processional stair.
    const x=2.301*s;
    draw(umber,x,1.388,-1.444,.623,1.921,.106);
    draw(lapis,x,1.388,-1.378,.51,1.808,.078);
    draw(gold,x,1.324,-1.312,.072,1.237,.07);
    for(let i=-2;i<=2;i++){
      const q=tilt(-i*.502);
      draw(i%2?gold:enamel,x+.179*i,1.872-.076*Math.abs(i),-1.307,.158,.538,.107,q);
    }
    drum(reed,x,1.579,-1.234,.269,.09,pitch(PI/2));
    for(let i=0;i<7;i++){
      const x=s*(1.76+.794*rand());
      const angle=.194+1.176*rand();
      round(i%3===0?0xab8139:0xcda147,x,.096,2.117+.139*sin(i),
        .474,.065,.093,compose(turn(i*2.39),tilt(angle)));
    }
  }
  // Hanging woven streamers outline the sides of the approach. Their
  // lower edges stay above the play volume and leave the middle clear.
  for(const s of [-1,1]){
    // Woven strips gather in four shallow scallops along a long stay.
    // The rear mast is outside the wall. The central sightline stays open.
    const mast=s*10.343;
    drum(umber,mast,5.563,-18.667,.211,11.126);
    drum(gold,mast,10.877,-18.667,.267,.506);
    round(reed,mast,11.254,-18.667,.379,.521,.379);
    // Clear the crest of a jump plus the camera boom. A long pole seats
    // each raised rope in the existing stone plinth without moving the pier.
    const base=s<0?6.25:5.5, start=s<0?7.28:8.34;
    drum(bronze,s*6.44,(start+base)/2-.08,4.118,.132,start-base+.22);
    drum(gold,s*6.44,start-.114,4.118,.192,.113);
    round(reed,s*6.44,start+.141,4.118,.273,.278,.273);
    const cloth=s<0?[0x175355,0x247878,0x33928c]:[0x8e2929,0xac362c,0xca583a];
    const rise=(t:number)=>start+(11.028-start)*t-.56*sin(t*PI);
    for(let j=0;j<16;j++){
      const t=(j+.5)/16,x=s*(6.44+3.903*t),z=4.118-22.785*t;
      const top=rise(t),slope=(rise((j+1)/16)-rise(j/16))/1.445;
      const q=compose(turn(PI/2-s*.1696),tilt(Math.atan(slope)));
      const lower=(k:number)=>rise(k/16)-.426-.504*Math.abs(sin(k*PI/4));
      const low=(lower(j)+lower(j+1))*.5;
      const hem=top-low,delta=(lower(j+1)-lower(j))/1.445;
      const border=compose(turn(PI/2-s*.1696),tilt(Math.atan(delta)));
      const length=1.465*Math.sqrt(1+delta*delta);
      const span=1.463*Math.sqrt(1+slope*slope);
      draw(umber,x,top,z,span,.069,.103,q);
      draw(cloth[(j%4===1||j%4===2)?1:j%4===0?0:2]!,x,top-.455*hem,z,span,hem-.06,.089,q);
      draw(gold,x,low+.123,z,length,.2,.119,border);
      draw(cream,x,low+.021,z,length,.078,.127,border);
      if(j%4===1){
        const u=(j+1)/16;
        drum(umber,s*(6.44+3.903*u),lower(j+1)-.112,4.118-22.785*u,.073,.302);
        round(reed,s*(6.44+3.903*u),lower(j+1)-.308,4.118-22.785*u,.161,.226,.161);
      }
    }
    for(let j=0;j<11;j++){
      const f=j/10,x=s*(6.58+6.7*f),z=4.85+3.35*f,y=5.24-.54*sin(f*PI);
      draw(0x513632,x,y,z,.8,.035,.035,compose(turn(-s*.463),tilt(-s*.25*cos(f*PI))));
      if(j===0||j===10)continue;
      const q=compose(turn(-s*.48),tilt(s*.068));
      draw(j%2?cream:s<0?lagoon:madder,x,y-.32,z,.5,.59,.058,q);
      draw(gold,x,y-.54,z+.026,.5,.075,.079,q);
      draw(cream,x,y-.632,z,.29,.085,.036,q);
    }
    for(const z of [5.17,s<0?-8.24:-9.49]){
      const x=z>0?s*6.5:s<0?-5.25:5.75;
      draw(basalt,x,2.7,z,.38,.52,.21);
      draw(0xffad54,x,2.84,z+.136,.24,.29,.21,identity,'sphere',3.5);
      for(const y of [2.65,3.03])draw(bronze,x,y,z+.116,.36,.071,.27);
    }
  }
  return parts;
}

let cache: Draw[] | undefined;
const ground=(x:number,z:number)=>({x,z,y:0});
export const sunCourt: Arena = {
  flights,
  name: '日轮古庭',
  blocks,
  spawns: [
    ground(0,14), ground(-3,10.5), ground(3.5,11.25), ground(-8.25,14), ground(8.75,15),
    ground(-11.25,7.25), ground(9,6.25), ground(-9,1.5), ground(14.5,1.5),
    ground(-9,-8), ground(1,-15.25), ground(15.75,-10.75),
  ],
  holds: [
    {x:0,y:3,z:-4.5}, {x:-12.5,y:2.5,z:-2}, {x:11.5,y:3.75,z:-5.5},
    {x:-10,y:2,z:-13.5}, {x:12,y:3.75,z:-14.5},
  ],
  drops: [ground(-4,-5.75), ground(11.5,-10.25), ground(1.75,6.5), ground(-15.75,4)],
  draw(put) {
    cache ??= build();
    for(const [spec,pose] of cache)put(spec,pose);
  },
  daylight: [-.71, 9.5, 6.15, 0, 0, 0, 2.6, -30, 44, 1.08],
  sconces:[
    -6.5,2.8,5.62,0xffbe77,27,3.5,.25, 6.5,2.8,5.62,0xffbe77,27,3.5,.25,
    -5.25,2.9,-7.8,0xffbf6e,32,3,.28, 5.75,2.9,-9.1,0xffbf6e,32,3,.28,
    11.5,2.6,-10.1,0x91e7ff,25,4.8,.32, 0,3.7,-16.7,0xffc772,43,4.4,.39,
  ],
};
