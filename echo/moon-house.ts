import {descending,type Flight} from './stair-view.ts';
import { math } from '../.echo/sdk.ts';
import type { Arena, Block, Spot } from './arena.ts';
import type { Put } from './presentation.ts';

// North is -Z. All collision dimensions are multiples of the navigation
// grid, including the stairs. The art below uses the same rectangles.
const blocks: Block[] = [];
function solid(x: number, z: number, w: number, d: number, h: number, bottom = 0) {
  const b: Block = bottom ? { x, z, w, d, h, bottom } : { x, z, w, d, h };
  blocks.push(b);
  return b;
}
const manor = solid(-3, -14, 16, 8, 8);
const lodge = solid(16, 4, 4, 12, 7);
const chapel = solid(-16.5, 3.5, 3, 5, 6.5);
const gallery = solid(-3, -8, 11, 4, 3, 2.7);
const supports = [solid(-7, -8, 3, 4, 2.7), solid(1.75, -6.5, 1.5, 1, 2.7)];
const observatory = solid(-13.5, -1.5, 5, 5, 2.25);
const veranda = solid(12, 2.5, 4, 7, 2.5);
const cellar = solid(-11.5, 11.5, 7, 5, 1.75);

// Start with the highest tread. A half-metre run leaves room for the
// standing capsule to clear each riser before taking the next step.
const steps: Block[] = [];
const flights:Flight[]=[];
function stairs(top: Block, x: number, z: number, dx: number, dz: number) {
  flights.push(descending(x,z,dx,dz,2.5,top.h));
  for (let i = 1; i < top.h * 4; i++) {
    const run = (i - .5) * .5;
    steps.push(solid(x + dx * run, z + dz * run, dx ? .5 : 2.5, dz ? .5 : 2.5, top.h - i * .25));
  }
}
stairs(gallery, -6.75, -6, 0, 1);
stairs(observatory, -13.75, -4, 0, -1);
stairs(veranda, 12.25, 6, 0, 1);
stairs(cellar, -8, 11.75, 1, 0);

// Jump chains follow the stone caps. In the west, one buttress connects
// the observatory to the gallery. The east route crosses two garden beds.
const piers = [
  solid(-9.75, -4.5, 1.5, 2, 2.75),
  solid(7, 2, 2, 2.5, 2),
  solid(4, 2, 2, 2.5, 1),
  solid(-9, 6, 2, 2, 1),
  solid(-10, .5, 2, 2, 1.25),
];
const freight = [
  solid(-2, 5.75, 2, 2.5, 1),
  solid(6.25, -5.5, 2.5, 3, 1.5),
  solid(11.25, -11, 3.5, 2, 1),
  solid(6.5, 12, 3, 2, 1.25),
  solid(-1.5, -2, 2, 2, .75),
];
const spot = (x: number, z: number, y = 0): Spot => ({ x, z, y });
const holds = [
  spot(-.25, -8.25, gallery.h), spot(-14.75, -.25, observatory.h),
  spot(12.75, .25, veranda.h), spot(-13.75, 12.75, cellar.h),
];
const spawns = [
  spot(0, 14), spot(10, 14.5), spot(-5, 8), spot(7.5, 8),
  spot(-13.5, 6.5), spot(1.5, 3), spot(-5, 2.5), spot(12.5, -4.5),
  spot(-14.25, -12), spot(4, -8.5), spot(8.5, -14), spot(-3, -4.5),
];
const drops = [spot(-3, -8), spot(8.5, -8), spot(-12, 4), spot(2.5, 10)];

type Draw = Parameters<Put>;
type Shape = Draw[0]['mesh'];
const pitch = (a: number) => ({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) });
const yaw = (a: number) => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });
const roll = (a: number) => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) });
const pi = Math.PI, quarter = pi / 2, sides = [-1, 1];
const blue = 0x365d7f, slate = 0x303954, zinc = 0x7797ad, limestone = 0xcacade;
const iron = 0x211e36, brass = 0xd29a57, oak = 0x673744, glass = 0xffac4b;
const masonry = 0x626789, wine = 0x99294a, mint = 0x3aabab;
const gilt = 0xffd082, jade = 0x185162, fern = 0x2f907a, rose = 0xed7a93;

// Position in Echo metres, sRGB, candelas, range and apparent source radius.
// Keep the lamp pools shorter than the spacing between landings. The wider
// cool sources are for blue bounce over the open paths, not the masonry.
const sconces = [
  -4.65,4.44,-9.26, 0xffad54, 21,3.8,.45,
  -1.35,4.44,-9.26, 0xffb766, 21,3.8,.45,
  -5.97,2.08,-5.19, 0xffa453, 24,4.2,.49,
   1.73,2.08,-5.18, 0xffa453, 24,4.2,.49,
  -2.67,2.21,-8.18, 0xffb965, 19,4.1,.51,
  -8.19,5.02,-9.19, 0xff9b4d, 22,3.5,.81,
   3.37,5.02,-9.17, 0xffa35a, 21,3.5,.69,
  13.25,4.75,  .44, 0xffb467, 24,3.8,.78,
  13.19,4.71, 8.15, 0xffaf57, 26,4.1,.79,
 -14.03,4.19, 3.49, 0xffad60, 27,4.3,.73,
  -1.98,2.61,17.65, 0xffb169, 35,4.8,.59,
   6.02,2.61,17.65, 0xffb169, 36,4.8,.59,
 -11.52,1.38, 8.48, 0xffad52, 14,3.4,.43,
   4.03, .77, 3.85, 0xffae61, 10,3.2,.51,
  -4.24,5.63, 7.48, 0x8ac3ff, 31,8.1,1.6,
   5.27,6.32, -.82, 0x7fbfff, 36,9.2,1.8,
  10.22,5.26,-8.83, 0x839fff, 29,8.2,1.5,
 -13.44,5.91,-6.12, 0x75caff, 33,8.7,1.6,
];
let cached: Draw[] | undefined;

function build() {
  const parts: Draw[] = [];
  function draw(color: number, x: number, y: number, z: number, w: number, h: number, d: number,
    q = math.IDENTITY, glow = 0, mesh: Shape = 'cube') {
    const id = parts.length < 5 ? 30000 + parts.length : 33000 + parts.length - 5;
    parts.push([{ id, color, glow, mesh, material: 'tint' }, [x, y, z, q.x, q.y, q.z, q.w, w, h, d]]);
  }
  const ball = (color: number, x: number, y: number, z: number, w: number, h: number, d: number, glow = 0) =>
    draw(color, x, y, z, w, h, d, math.IDENTITY, glow, 'sphere');
  const drum = (color: number, x: number, y: number, z: number, w: number, h: number, glow = 0) =>
    draw(color, x, y, z, w, h, w, math.IDENTITY, glow, 'cylinder');
  function body(b: Block, color: number) {
    const lo = b.bottom ?? 0;
    draw(color, b.x, (lo + b.h) / 2, b.z, b.w, b.h - lo, b.d);
  }
  // A facade uses local +Z towards the courtyard. The same architectural
  // pieces fit the north mansion, the east lodge and the western chapel.
  function facade(cx: number, cz: number, angle: number) {
    const c = Math.cos(angle), s = Math.sin(angle), turn = yaw(angle);
    return (color: number, x: number, y: number, z: number, w: number, h: number, d: number,
      q = math.IDENTITY, glow = 0, mesh: Shape = 'cube') =>
      draw(color, cx + c*x + s*z, y, cz - s*x + c*z, w, h, d, math.qmul(turn, q), glow, mesh);
  }
  type Face = ReturnType<typeof facade>;

  // The shared cloth shader responds to sunlight even on the sky. Let
  // emission dominate so facing a different direction does not leave
  // a hard edge in the sky. The longest panels span the main approach.
  const sky = 0x030815, radiance = 26;
  draw(sky, 0, 75, 0, 276, 1, 160, math.IDENTITY, radiance);
  for (const s of sides) {
    draw(sky, 0, 20, s * 74, 270, 120, 1, math.IDENTITY, radiance);
    draw(sky, s * 134, 20, 0, 1, 120, 150, math.IDENTITY, radiance);
  }
  // A narrow veil around the moon, with the disc lifted above the cable.
  // Layer the veil perpendicular to the sightline from the south gate.
  const moonTilt = math.qmul(yaw(-.398),pitch(1.86));
  for (let i = 1; i <= 12; i++) {
    const t = i / 12, size = 29 - 19*t;
    const color = sky + (Math.round(t*t*4) << 16) + (Math.round(t*t*6) << 8) + Math.round(t*t*7);
    draw(color, 29.47-.35*t, 25.36-.27*t, -59.11+.84*t, size, .028, size, moonTilt, radiance, 'cylinder');
  }
  ball(0xcce5ff, 29, 25, -58, 10, 10, 10, 2.15);
  for (let j = 0; j < 48; j++) {
    const a = j * 2.39996, size = j % 4 ? .102 : .197;
    ball(j%3 ? 0xc5ddff : 0xffe5ba, 65 * Math.cos(a), 9 + (j*29) % 35, 65 * Math.sin(a), size, size, size, 3);
  }
  // Distant ridges, broken tree line, then the dark silhouette of the fence.
  for (let i = 0; i < 20; i++) {
    const a = 2*pi*i/20;
    draw(i % 2 ? 0x243761 : 0x1c3256, 50*Math.cos(a), -6, 50*Math.sin(a),
      35, 24 + (i*17)%15, 22, math.qmul(yaw(quarter-a),roll(i%2 ? -.34 : .31)), .86, 'sphere');
    draw(i % 2 ? 0x1a2b47 : 0x162943, 37*Math.cos(a), -5, 37*Math.sin(a),
      24, 19 + (i*7)%9, 16, math.qmul(yaw(quarter-a),roll(i%2 ? .27 : -.38)), .64, 'sphere');
  }
  // Glimpses of other roofs behind the windbreak. Local +Z faces the
  // courtyard, so the little dormers catch the eye through gaps in the trees.
  for (const [x,z,top] of [[14,-31,8.3],[18,-35,6.1],[-21,-29,10],[-27,-24,6.8],
    [-35,8,8.3],[-31,14,5.6],[21,31,9],[15,32,6.8],[32,-18,7.8],[35,8,8.9]] as const) {
    const f = facade(x,z,Math.atan2(-x,-z));
    f(0x283458,0,top/2-1,0,4.7,top+2,4,math.IDENTITY,.45);
    for (const s of sides) {
      f(0x192445,s*1.29,top+.8,0,3.92,.39,5,roll(-s*.84),.39);
      f(0xffba6b,s*.97,top-1.31,2.01,.58,1.1,.09,math.IDENTITY,1.24);
    }
    f(0x263255,0,top-.21,0,3.28,3.28,3.95,roll(pi/4),.31);
    f(0x213354,1.2,top+1.57,-.74,.64,2.8,.69,math.IDENTITY,.36);
    f(0x1c2849,0,top-.39,.05,4.94,.19,4.09);
    f(0xff9d5d,0,top+.47,2,.49,.56,.12,math.IDENTITY,1.06);
  }

  // Layer overlapping boughs on a crooked trunk. Cypress, fir and round
  // flowering crowns alternate, breaking up both the outline and spacing.
  for (let i = 0; i < 24; i++) {
    const a = 2*pi*i/24 + .042*Math.sin(i*31), r = 24 + (i*17)%7;
    const x = r*Math.cos(a), z = r*Math.sin(a), f = facade(x,z,Math.atan2(-x,-z));
    const h = 5.2 + (i*11)%7, lean = i%2 ? .086 : -.094;
    const tone = i%3 ? 0x163c50 : 0x253752;
    f(0x37283e,0,h*.33,0,h*.065,h*.71,h*.062,roll(lean));
    if (i%4 === 0) {
      for (const s of sides) {
        f(0x462840,s*h*.094,h*.48,0,h*.054,h*.41,h*.06,roll(-s*.82));
        f(0x2a4b60,s*h*.159,h*(.57+s*.053),0,h*.41,h*.39,h*.42,roll(.24*s),.27,'sphere');
        f(0x48617b,s*h*.131,h*(.74+s*.04),.12,h*.36,h*.33,h*.36,roll(-.37*s),.32,'sphere');
      }
      ball(0x6a7191,x,h*.844,z,h*.36,h*.29,h*.32,.32);
    } else if (i%3 === 1) {
      for (const s of sides)
        f(s<0 ? jade : tone,s*h*.076,h*(.49+s*.057),0,h*.243,h*.59,h*.28,roll(lean-s*.164),.21,'sphere');
      f(0x296779,-lean*h*.26,h*.654,0,h*.168,h*.635,h*.241,roll(lean),.22,'sphere');
    } else {
      for (let tier = 0; tier < 4; tier++) {
        const w = h*(.39-.067*tier);
        const color = [tone,0x1b5060,0x216573,0x327f85][tier]!;
        for (const s of sides) {
          const y = .28+tier*.16+s*.021;
          f(color,h*lean*(.55-y)+s*w*.292,h*y,0,w*1.09,h*.15,w*.84,
            roll(-s*(.51+tier*.106)+lean),.21,'sphere');
        }
      }
      f(0x388387,-lean*h*.43,h*.871,0,h*.123,h*.275,h*.149,roll(lean),.21,'sphere');
      f(0x1c4856,-lean*h*.053,h*.488,-.11,h*.311,h*.805,h*.26,roll(lean),.21,'sphere');
      f(0x276170,-lean*h*.163,h*.663,.187,h*.153,h*.425,h*.152,roll(lean),.24,'sphere');
    }
  }

  // Paving joints alternate by half a flagstone. A brass compass rose
  // marks the open, level crossing between the four stairways.
  // Continue below the fence and the distant ridge, beyond the playable flags.
  draw(0x394058, 0, -.3, 0, 108, .55, 108);
  const flags = [0x617190, 0x677893, 0x687995, 0x576988, 0x647495];
  for (let row = 0; row < 15; row++) {
    for (let i = 0; i < 12 + row%2; i++) {
      const x = -16.5 + i*3 - row%2*1.5;
      const width = Math.abs(x) === 18 ? 1.5 : 3;
      draw(flags[(i*31+row*7+i*row)%5]!, x === -18 ? -17.25 : x === 18 ? 17.25 : x, -.038, row*2.4-16.8,
        width-.026, .076, 2.374);
    }
  }
  for (const [i, color] of [iron, brass, slate, zinc, blue].entries())
    drum(color, .75, .001+i*.002, 7.5, [3.32,3.22,3.09,2.59,2.5][i]!, .004);
  for (let i = 0; i < 8; i++) {
    const a = i*pi/4, len = i%2 ? .76 : 1.17;
    draw(i%2 ? zinc : 0xe6b77b, .75+len*.58*Math.cos(a), .015, 7.5-len*.58*Math.sin(a),
      len, .006, .18, yaw(a));
  }
  drum(0xffd595, .75, .021, 7.5, .54, .008, .3);
  drum(blue, .75, .026, 7.5, .39, .009);
  for(let i=0;i<24;i++) {
    const a=i*pi/12;
    draw(i%3?zinc:gilt,.75+1.427*Math.cos(a),.013,7.5-1.427*Math.sin(a),
      i%3?.066:.159,.008,.045,yaw(a),.26);
  }
  // A double row of inlaid tiles picks out the approach through the arcade.
  for(const s of sides) {
    for(let i=0;i<16;i++) {
      const z=16.9-i*1.42;
      draw(slate,s*2.91,.004,z,.526,.009,1.375);
      draw(i%2 ? zinc : blue,s*2.91,.01,z,.417,.007,1.275);
      if(i%2===0) draw(i%4?brass:limestone,s*2.91,.016,z,.211,.007,.211,yaw(pi/4),.23);
    }
  }

  function lamp(x: number, y: number, z: number) {
    draw(iron, x, y+.055, z, .43, .11, .43);
    draw(0xffb657, x, y+.32, z, .285, .43, .285, math.IDENTITY, 4.5);
    draw(iron, x, y+.58, z, .48, .11, .48);
    ball(brass, x, y+.665, z, .22, .21, .22);
  }
  function festoon(a: Spot, b: Spot) {
    const dx = b.x-a.x, dz = b.z-a.z;
    const angle = yaw(-Math.atan2(dz,dx));
    const run = Math.hypot(dx,dz)/12;
    let last = a.y;
    for (let i = 1; i <= 12; i++) {
      const t = i/12;
      const y = a.y + (b.y-a.y)*t - 4.1*t*(1-t);
      const slope = roll(Math.atan2(y-last,run));
      draw(iron,a.x+dx*(t-1/24),(y+last)/2,a.z+dz*(t-1/24),
        Math.hypot(y-last,run)+.01,.029,.029,math.qmul(angle,slope));
      last = y;
      if (i === 12) continue;
      draw(iron,a.x+dx*t,y-.084,a.z+dz*t,.061,.18,.061);
      ball(i%3 ? 0xffbb5e : 0xffe7aa,a.x+dx*t,y-.205,a.z+dz*t,.133,.179,.133,6.4);
    }
  }
  function fence(angle: number, start: number, end: number) {
    const f = facade(18*Math.sin(-angle), -18*Math.cos(angle), angle);
    const n = Math.ceil((end-start)/4);
    f(slate, (start+end)/2, .25, -.22, end-start, .5, .44);
    f(zinc, (start+end)/2, .54, -.22, end-start, .1, .47);
    for (const h of [.86, 1.68]) f(iron, (start+end)/2, h, -.2, end-start, .075, .09);
    for (let j = 0; j <= n; j++) {
      const x = start + (end-start)*j/n;
      f(masonry, x, 1, -.33, .59, 2, .61);
      f(limestone, x, 2.06, -.33, .74, .18, .71);
      if (j%2 === 1) lamp(Math.cos(angle)*x - 18.33*Math.sin(angle), 2.15, -18.33*Math.cos(angle)-Math.sin(angle)*x);
      if (j < n) for (let k = 1; k < 6; k++)
        f(iron, x + k*(end-start)/(n*6), 1.28, -.22, .067, 1.47-.055*Math.abs(3-k), .067);
    }
  }
  fence(0, -18, -11);
  fence(0, 5, 18);
  fence(quarter, -18, -6);
  fence(quarter, -1, 18);
  fence(-quarter, -18, -2);
  fence(-quarter, 10, 18);
  fence(pi, -18, 18);

  // Arched fanlights and wide sills. Keep some panes dark, others amber.
  function windowBay(f: Face, x: number, y: number, z: number, lit: boolean, w = 1.18) {
    const pane = lit ? glass : 0x317094, light = lit ? 2.11 : .28;
    // Echo cylinders have local Y as the axis, even after a quarter turn.
    f(limestone, x, y+.79, z, w+.3, .18, w+.3, pitch(quarter), 0, 'cylinder');
    f(iron, x, y, z+.042, w+.16, 1.69, .084);
    f(lit ? 0xff7742 : 0x37648d, x, y+.79, z+.094, w, .04, w, pitch(quarter), light, 'cylinder');
    f(pane, x, y, z+.128, w, 1.58, .038, math.IDENTITY, light);
    f(lit ? 0xffcd79 : 0x264566,x,y-.45,z+.151,w,.68,.008,math.IDENTITY,light);
    f(iron, x, y+.264, z+.16, .072, 2.196, .052);
    for (const s of sides) {
      f(iron, x+s*.208, y+1.003, z+.139, .057, .59, .048, roll(-s*pi/4));
      f(iron, x+s*.606, y, z+.114, .089, 1.67, .11);
    }
    for (const dy of [-.05,.79]) f(iron, x, y+dy, z+.161, w+.07, .082, .065);
    f(zinc, x, y-.9, z+.06, w+.49, .17, .43);
    f(brass,x,y+1.48,z+.048,.24,.31,.2,roll(pi/4),.38);
    f(slate,x,y-1.031,z+.058,w+.22,.11,.34);
  }
  // Window boxes and scalloped shutters. Keep the projecting work above
  // head height or tucked into an existing wall.
  function casement(f: Face,x: number,y: number,green: boolean) {
    for (const s of sides) {
      f(blue,x+s*.812,y-.04,.089,.29,1.71,.13,yaw(s*.21));
      f(jade,x+s*.82,y-.027,.17,.20,1.48,.044);
      f(brass,x+s*.82,y+.42,.202,.24,.059,.036);
    }
    if (!green) return;
    f(oak,x,y-.94,.23,1.49,.29,.42);
    f(brass,x,y-.802,.26,1.57,.065,.45);
    for (let j=-2;j<=2;j++) {
      f(j%2 ? fern : jade,x+.29*j,y-.685,.36,.53,.367,.48,roll(j*.27),.22,'sphere');
      if(j%2)f(rose,x+.29*j,y-.524,.494,.185,.19,.168,math.IDENTITY,.62,'sphere');
    }
    for(const s of sides)f(0x246657,x+s*.52,y-.94,.46,.249,.64,.318,roll(s*.328),.17,'sphere');
  }
  function door(f: Face, x: number, base: number, z: number, width: number, height: number) {
    f(iron, x, base+height/2, z, width+.24, height, .137);
    for (const s of sides) {
      f(oak, x+s*width*.25, base+height*.492, z+.08, width*.48, height*.973, .075);
      f(0x482d3d, x+s*width*.25, base+height*.28, z+.125, width*.37, height*.38, .035);
      f(0xf99e48, x+s*width*.25, base+height*.73, z+.122, width*.35, height*.31, .034, math.IDENTITY, .89);
      f(iron, x+s*width*.25, base+height*.73, z+.147, .06, height*.33, .05);
      f(brass, x+s*.145, base+height*.51, z+.155, .13, .13, .13, math.IDENTITY, .38, 'sphere');
    }
    f(limestone, x, base+height+.086, z, width+.68, .18, .47);
  }
  function mansard(f: Face, w: number, d: number, y: number, rise: number) {
    const inset = Math.min(rise*.4, d*.26), angle = Math.atan2(inset,rise);
    f(iron, 0, y, -d/2, w+.98, .26, d+.98);
    f(zinc, 0, y+.14, -d/2, w+.91, .12, d+.91);
    f(slate, 0, y+rise*.51, -d/2, w+.6-inset*2, rise, d+.6-inset*2);
    for (const s of sides) {
      const len = Math.hypot(inset,rise), z = -d/2+s*(d/2+.32-inset/2);
      f(blue, 0, y+rise*.5, z, w+.44, len, .15, pitch(-s*angle));
      f(slate, s*(w/2+.27-inset/2), y+rise*.5, -d/2, .17, len, d+.6, roll(s*angle));
      for (let i = 1; i < w; i+=2)
        f(zinc, -w/2+i, y+rise*.5, z+s*.075, .041, len, .046, pitch(-s*angle));
    }
    f(iron, 0, y+rise+.027, -d/2, w+1-inset*2, .22, d+1-inset*2);
    f(zinc, 0, y+rise+.15, -d/2, w+.86-inset*2, .085, d+.86-inset*2);
  }
  function dormer(f: Face, x: number, y: number) {
    f(iron, x, y+.64, -.14, 1.36, 1.37, 1.02);
    f(0xffc973, x, y+.67, .38, .93, .94, .045, math.IDENTITY, 1.4);
    f(oak, x, y+.67, .41, .091, 1, .05);
    f(iron, x, y+1.28, .14, .9, .9, .46, roll(pi*.25));
    for (const s of sides) f(zinc, x+s*.45, y+1.62, .04, 1.19, .12, 1.02, roll(-s*.64));
  }
  function banner(f: Face, x: number, y: number, color: number) {
    f(color, x, y, .14, 1.05, 2.19, .09);
    f(color, x, y-.98, .141, .74, .74, .085, roll(pi/4));
    f(brass, x, y+1.09, .17, 1.38, .102, .14);
    f(0xffca7a, x, y, .196, .56, .56, .055, roll(pi/4), .4);
    f(color, x, y, .235, .35, .35, .035, roll(pi/4));
  }
  function hall(b: Block, angle: number, color: number) {
    const w = angle ? b.d : b.w, d = angle ? b.w : b.d;
    const f = facade(b.x + Math.sin(angle)*d/2, b.z + Math.cos(angle)*d/2, angle);
    body(b, color);
    f(slate, 0, .35, -d/2, w+.18, .7, d+.18);
    for (const y of [2.9, b.h-.31]) {
      f(zinc, 0, y, -d/2, w+.27, .29, d+.27);
      f(limestone, 0, y+.146, -d/2, w+.47, .08, d+.47);
    }
    for (const s of sides) {
      f(blue, s*(w/2-.22), b.h/2, 0, .58, b.h, .23);
      for (let i = 0; i < b.h; i++) f(zinc, s*(w/2-.22), i+.4, .081, .71, .45, .144);
      const end = facade(b.x+Math.cos(angle)*s*w/2, b.z-Math.sin(angle)*s*w/2, angle+s*quarter);
      for (let i = 0; i < (d >= 6 ? 3 : 1); i++)
        windowBay(end, d >= 6 ? (i-1)*2.35 : 0, b.h-2.55, 0, i%2 === 0);
    }
    const rise = b === manor ? 2.75 : 2.22;
    mansard(f,w,d,b.h,rise);
    const x = w*.31;
    f(oak, x, b.h+rise+.5, -d*.55, .82, 2.08, .85);
    f(iron, x, b.h+rise+1.48, -d*.55, 1.02, .28, 1.02);
    f(brass, x, b.h+rise+1.35, -d*.55, .89, .09, .9);
    return f;
  }

  const north = hall(manor, 0, 0x986c7e);
  const east = hall(lodge, -quarter, 0x776084);
  const west = hall(chapel, quarter, 0x547d88);
  for (const s of sides) {
    windowBay(north, s*6.37, 5.27, 0, true);
    windowBay(north, s*4.04, 5.27, 0, s < 0);
    casement(north,s*6.37,5.27,true);
    casement(north,s*4.04,5.27,false);
    dormer(north, s*5.12, 8.16);
    banner(north, s*2.23, 5.01, wine);
    windowBay(east, s*4.25, 4.7, 0, true);
    windowBay(east, s*2.22, 4.7, 0, s > 0);
    casement(east,s*4.25,4.7,true);
    dormer(east, s*3.18, 7.15);
    banner(west, s*1.5, 4.38, mint);
  }
  door(north,0,3,0,2.34,3.02);
  door(north,0,0,0,2.04,2.21);
  door(east,0,2.5,0,1.7,2.75);
  door(west,0,0,0,1.57,2.54);
  windowBay(west,0,4.5,0,true);
  windowBay(north,6.37,1.24,0,false);
  windowBay(north,-6.37,1.24,0,true);
  windowBay(east,4.25,1.24,0,false);
  windowBay(facade(16,10,0),0,1.31,0,true);
  east(blue,0,5.545,.452,2.684,.178,1.082,pitch(.271));
  east(gilt,0,5.423,.957,2.766,.083,.125,math.IDENTITY,.29);
  for (const s of sides) {
    east(zinc,s*1.112,3.925,.088,.194,2.87,.238);
    east(oak,s*1.112,5.035,.436,.119,1.044,.132,pitch(.757));
    east(iron,s*1.112,4.214,.254,.34,.532,.227);
    east(glass,s*1.112,4.214,.356,.227,.41,.126,math.IDENTITY,2.49);
  }
  festoon(spot(4.61,-9.96,7.45),spot(14.07,-1.84,6.55));
  festoon(spot(-10.66,-9.96,7.38),spot(-15.06,1.26,6.09));

  // Clock tower above the portico. Hands, hour marks and circular bezel
  // stand proud of the wall so the dial can be read from the south gate.
  north(slate, 0, 9.72, -1.67, 4.26, 6.44, 4);
  for (const s of sides) {
    north(zinc, s*1.98, 9.7, .35, .33, 6.29, .28);
    north(brass, s*1.98, 9.7, .542, .063, 5.82, .079);
  }
  for (const y of [6.84,7.12,12.48]) north(limestone, 0, y, .16, 4.6, .16, .77);
  const dial = 10.12;
  for (const [i,color] of [iron,brass,iron,0xffd893].entries())
    north(color, 0, dial, .39+i*.063, 3.35-.19*i, .14, 3.35-.19*i, pitch(quarter), i === 3 ? 1.64 : 0, 'cylinder');
  for (let i = 0; i < 12; i++) {
    const a = i*pi/6;
    north(iron, 1.204*Math.sin(a), dial+1.204*Math.cos(a), .671, .102, i%3 ? .197 : .32, .049, roll(-a));
  }
  for (const [a,r] of [[-1.08,.72],[.76,1.08]] as const)
    north(iron, r*.5*Math.sin(a), dial+r*.5*Math.cos(a), .708, .118, r+.13, .05, roll(-a));
  north(brass,0,dial,.756,.24,.14,.24,pitch(quarter),.2,'cylinder');
  mansard(facade(-3,-9.65,0),4.35,4.1,12.9,3.65);
  drum(iron,-3,17.02,-11.7,.108,1.04);
  ball(brass,-3,17.63,-11.7,.41,.41,.41,.64);

  // Folded brass eaves, fluted gables and a crown of four copper spires.
  for(const [f,w,y] of [[north,16,8],[east,12,7],[west,5,6.5]] as const) {
    f(iron,0,y-.517,.068,w,.123,.254);
    f(brass,0,y-.443,.143,w,.043,.177,math.IDENTITY,.47);
    f(blue,0,y-.73,.05,w-.83,.32,.125);
    for(let j=1;j<w;j++){
      f(0x4d6889,j-w/2,y-.69,.16,.32,.406,.18);
      f(brass,j-w/2,y-.958,.155,.142,.142,.173,roll(pi/4),.42);
    }
    for(const s of sides) {
      const x=s*(w/2-.18);
      f(iron,x,y+.3,.092,.67,.34,.66);
      f(brass,x,y+.552,.092,.36,.41,.36,math.IDENTITY,.39,'cylinder');
      f(jade,x,y+.92,.092,.79,.89,.79,math.IDENTITY,.27,'sphere');
      f(iron,x,y+1.42,.092,.117,1.28,.117);
      f(gilt,x,y+2.066,.092,.227,.227,.227,math.IDENTITY,.59,'sphere');
    }
  }
  for(const [f,x,y] of [[north,5.12,8.16],[east,3.18,7.15]] as const) {
    for(const s of sides) {
      f(brass,s*x,y+.18,.46,1.44,.115,.23,math.IDENTITY,.44);
      f(oak,s*x,y+.73,.412,.938,.068,.057);
      f(brass,s*x,y+1.46,.391,.27,.27,.097,roll(pi/4),.62);
    }
  }
  // A canopy supported only at the rear. The coloured runner lies flat
  // on the gallery floor, between the two open escape routes.
  north(iron,0,6.03,.52,3.92,.216,1.08);
  north(wine,0,6.24,.57,3.76,.232,1.35,pitch(.29));
  north(gilt,0,6.036,1.16,3.97,.09,.118,math.IDENTITY,.34);
  for (let j=-4;j<=4;j++) {
    north(j%2 ? 0x792844 : wine,j*.425,5.939,1.121,.433,.418,.15,
      math.IDENTITY,0,'sphere');
    north(gilt,j*.425,5.705,1.142,.11,.135,.11,math.IDENTITY,.46,'sphere');
  }
  for (const s of sides) {
    const x=s*1.314;
    north(slate,x,4.5,.092,.246,2.96,.29);
    north(brass,x,4.5,.239,.087,2.93,.062,math.IDENTITY,.28);
    for (const y of [3.18,5.74]) north(limestone,x,y,.124,.37,.34,.364);
    north(oak,s*1.378,5.61,.57,.144,.97,.123,pitch(.86));
    for(const k of [0,1]) {
      const y=3.57+k*1.64;
      north(brass,s*.61,y,.176,.63,.051,.032,math.IDENTITY,.2);
      north(iron,s*1.122,y,.164,.21,.093,.045);
    }
  }
  draw(wine,-3,3.013,-8.27,2.36,.012,3.38);
  for(const s of sides)draw(brass,-3+s*1.067,3.021,-8.27,.042,.009,3.38,math.IDENTITY,.34);
  draw(brass,-3,3.022,-7.84,.638,.01,.638,yaw(pi/4),.26);
  draw(wine,-3,3.029,-7.84,.46,.01,.46,yaw(pi/4));

  // The little night porter sits immediately below the dial. Brass rings
  // around the glass eyes repeat the arch and dial shapes from a distance.
  north(0x292d4b,0,6.97,.92,1.62,1.51,.58,math.IDENTITY,0,'sphere');
  for(const s of sides){
    for (let k=0;k<3;k++)
      north(k ? brass : gilt,s*(1.286-k*.17),7.11-k*.235,.90,1.43-k*.21,.293,.254,roll(s*(.26+k*.12)),.27,'sphere');
    north(0x292d4b,s*.526,7.524,.91,.442,.592,.347,roll(-s*.56),0,'sphere');
    north(brass,s*.311,7.056,1.191,.73,.115,.73,pitch(quarter),.41,'cylinder');
    north(0xffc469,s*.311,7.056,1.268,.567,.128,.567,pitch(quarter),1.86,'cylinder');
    north(iron,s*.311,7.056,1.358,.275,.094,.275,pitch(quarter),0,'cylinder');
    north(0xffedcd,s*.311-.04,7.13,1.429,.094,.094,.067,math.IDENTITY,1.66,'sphere');
  }
  north(gilt,0,6.715,1.327,.238,.238,.13,roll(pi/4),.29);
  for(const s of sides) {
    north(brass,s*1.633,9.944,.557,.068,3.41,.078);
    for(const k of [-1,1]) {
      north(0x814958,s*1.547,dial+k*1.70,.412,.449,.449,.154,roll(pi/4));
      north(gilt,s*1.547,dial+k*1.70,.501,.218,.218,.097,roll(pi/4),.32);
    }
  }
  // Pale coping identifies reachable edges. The colour below each ledge
  // continues down its flight so it reads from the opposite end of the yard.
  function ledge(b: Block, color: number) {
    body(b, b === gallery ? slate : masonry);
    draw(color, b.x, b.h-.178, b.z, b.w+.035, .21, b.d+.035);
    draw(brass, b.x, b.h-.263, b.z, b.w+.05, .037, b.d+.05, math.IDENTITY, .29);
    draw(limestone, b.x, b.h-.057, b.z, b.w+.076, .113, b.d+.076);
    draw(zinc, b.x, b.h+.002, b.z, b.w-.28, .005, b.d-.28);
  }
  ledge(gallery,wine);
  ledge(observatory,mint);
  ledge(veranda,0x365499);
  ledge(cellar,0x954d28);
  for (const b of piers) {
    ledge(b, b.x < 0 ? mint : 0x365499);
    // Match the paired inlays in the day court. The rising marks on the
    // approach side are visible before the top of the second block is.
    if (b.x > 0) {
      draw(slate,b.x,b.h+.004,b.z,1.04,.013,1.04,math.IDENTITY,0,'cylinder');
      draw(brass,b.x,b.h+.012,b.z,.893,.008,.893,math.IDENTITY,.26,'cylinder');
      draw(iron,b.x,b.h+.017,b.z,.812,.006,.812,math.IDENTITY,0,'cylinder');
      for (const s of sides) for (const shift of [-.115,.115]) {
        draw(0xffcb79,b.x+shift,b.h+.026,b.z+s*.109,.077,.014,.318,yaw(-s*.72),.69);
        draw(0xffcb79,b.x-b.w*.5-.039,b.h-.455+shift*.83,b.z+s*.109,.036,.065,.301,pitch(s*.68),.84);
      }
    }
    draw(slate,b.x,.12,b.z,b.w+.05,.24,b.d+.05);
    for (const s of sides) {
      const x = b.x+s*(b.w/2-.18);
      draw(zinc,x,b.h/2-.045,b.z,.18,b.h-.36,b.d+.02);
    }
  }
  for (const b of steps) {
    const accent = b.h === .25;
    body(b, slate);
    draw(accent ? 0xecc78a : limestone,b.x,b.h-.046,b.z,b.w+.027,.09,b.d+.022);
    const color = b.w === .5 ? 0x954d28 : b.x < -10 ? mint : b.x < 0 ? wine : 0x365499;
    draw(color,b.x,b.h-.103,b.z,b.w+.03,.066,b.d+.025);
    if (Math.round(b.h*4)%3 === 1) {
      const dir = b.x < -10 ? -1 : 1;
      for(const s of sides) {
        if(b.w===.5) draw(gilt,b.x+.26,b.h-.177,b.z+s*.863,.027,.047,.219,math.IDENTITY,1.17);
        else draw(gilt,b.x+s*(b.w/2-.37),b.h-.177,b.z+dir*(b.d/2+.009),
          .219,.047,.028,math.IDENTITY,1.17);
      }
    }
  }
  for (const b of supports) {
    body(b,blue);
    for (const y of [.19,2.53]) draw(zinc,b.x,y,b.z,b.w+.09,.32,b.d+.09);
    for (const s of sides) draw(limestone,b.x+s*(b.w/2-.16),1.37,b.z,.19,2.37,b.d+.071);
  }
  // The marble court gives way to walnut and a woven runner. The star at
  // the centre of the carpet marks the supply point, even between drops.
  const walnut = 0x562735, claret = 0x77213b;
  for (let i=0;i<11;i++)
    draw(i%2 ? 0x985744 : 0x84433b,-1.5,.001,-9.818+i*.363,8,.01,.356);
  for (const [i,color] of [claret,brass,walnut,0xaa324d].entries())
    draw(color,-3,.009+i*.004,-7.81,3.32-i*.184,.007,4.27-i*.184,math.IDENTITY,i===1 ? .31 : 0);
  for (const s of sides) {
    for (const k of sides) {
      draw(gilt,-3+s*1.128,.026,-7.81+k*1.51,.234,.006,.234,yaw(pi/4),.34);
      draw(claret,-3+s*1.128,.031,-7.81+k*1.51,.135,.006,.135,yaw(pi/4));
    }
    draw(brass,-3+s*1.13,.026,-7.81,.041,.007,2.84,math.IDENTITY,.4);
  }
  for(const [i,angle] of [0,pi/4].entries()) {
    draw(brass,-3,.026+.004*i,-8,1.36,.006,1.36,yaw(angle),.41);
    draw(claret,-3,.034+.004*i,-8,1.19,.006,1.19,yaw(angle));
  }
  drum(gilt,-3,.043,-8,.82,.006,.39);
  drum(jade,-3,.048,-8,.74,.006);
  draw(gilt,-3,.053,-8,.37,.006,.37,yaw(pi/4),.37);

  // Recessed panelling below the balcony. The old ceiling light now sits
  // in a stepped, ribbed brass rosette surrounding a shallow glass bowl.
  draw(walnut,-1.5,2.686,-8,8,.04,4);
  for (const z of [-9.65,-8.14,-6.35]) draw(oak,-1.5,2.627,z,8,.145,.22);
  for (const x of [-5.13,-2.67,-.21,2.25]) {
    draw(0x81413a,x,2.62,-8,.227,.14,4);
    draw(brass,x,2.54,-8,.047,.023,3.93,math.IDENTITY,.21);
  }
  drum(iron,-2.67,2.54,-8.14,1.12,.098);
  drum(brass,-2.67,2.475,-8.14,1,.07,.44);
  ball(0xffc470,-2.67,2.452,-8.14,.923,.285,.923,4.7);
  for (let i=0;i<4;i++) draw(brass,-2.67,2.46,-8.14,.94,.313,.04,yaw(i*pi/4),.54,'sphere');
  drum(brass,-2.67,2.304,-8.14,.211,.052,.43);
  for (const x of [1.73,-5.97]) {
    draw(iron,x,1.59,-5.924,.5,.1,.44);
    lamp(x,1.63,-5.86);
  }
  for (const x of [-4.65,-1.35]) {
    draw(iron,x,4,-9.858,.5,.1,.52);
    lamp(x,4.04,-9.78);
  }
  // Tall stained-glass sidelights repeat down the east corridor. Keep
  // the jambs flush with the existing doors and the passage clear.
  for (const [x,w] of [[-1.79,.89],[1.79,.89],[3.23,.97],[4.67,.97]] as const) {
    north(walnut,x,1.21,.049,w+.211,1.19,.097);
    north(oak,x,1.77,.057,w+.21,.145,w+.21,pitch(quarter),0,'cylinder');
    north(0xe96238,x,1.77,.133,w,.066,w,pitch(quarter),1.56,'cylinder');
    north(0xffac59,x,1.251,.132,w,1.039,.081,math.IDENTITY,x>3 ? .93 : 1.54);
    north(0xba4d38,x,.835,.179,w,.196,.021,math.IDENTITY,1.26);
    for(const s of sides) {
      north(iron,x+s*w*.18,1.77+w*.177,.18,.045,w*.513,.047,roll(-s*pi/4));
      north(oak,x+s*w*.5,1.246,.164,.082,1.163,.091);
    }
    north(iron,x,1.503,.194,.057,1.57,.038);
    for (const y of [.945,1.771]) north(iron,x,y,.201,w,.064,.041);
    north(gilt,x,1.771,.229,.112,.112,.028,roll(pi/4),.6);
    north(brass,x,.674,.115,w+.28,.085,.27,math.IDENTITY,.28);
    north(oak,x,.338,.089,w+.087,.604,.12);
    north(walnut,x,.343,.152,w-.065,.424,.025);
  }
  for (const s of sides) {
    north(brass,s*.51,.621,.147,.274,.274,.031,roll(pi/4),.33);
    north(walnut,s*.51,.621,.171,.186,.186,.022,roll(pi/4));
    north(oak,s*.51,1.61,.163,.784,.048,.04);
    north(brass,s*1.062,1.119,.107,.049,2.205,.081,math.IDENTITY,.36);
  }

  // A shallow bookcase fills the former blank west wall. Its pilasters
  // and shelf fronts project less than the radius of a standing player.
  const library = facade(-5.5,-8,quarter);
  library(0x28182a,0,1.397,.067,3.392,1.984,.082);
  for (const x of [-1.7,0,1.7]) {
    library(oak,x,1.363,.119,.135,1.998,.234);
    library(brass,x,1.38,.243,.038,1.892,.021,math.IDENTITY,.27);
  }
  const bindings = [0x467474,0x903649,0xce8050,0x465270,0x38877f,0xbb4148,0x955446];
  for(let row=0;row<3;row++){
    const y=.505+.592*row;
    library(0x945441,0,y-.053,.133,3.504,.093,.198);
    for(const s of sides) for(let j=0;j<7;j++) {
      const k=3*row+j+(s>0 ? 4 : 0), height=.33+.043*(k*3%5);
      const x=s*(.194+j*.204);
      library(bindings[k%bindings.length]!,x,y+height*.5,.149,.192,height,.14,
        roll(j===6 ? s*.245 : 0),.13);
      if(j%3===0 && j<6)library(brass,x,y+height-.085,.223,.191,.034,.017,math.IDENTITY,.36);
    }
  }
  library(brass,0,2.246,.137,3.6,.072,.225,math.IDENTITY,.26);
  for (const b of supports) {
    for (const y of [.382,2.295]) {
      draw(slate,b.x,y,b.z,b.w+.102,.166,b.d+.086);
      draw(brass,b.x,y+.061,b.z,b.w+.124,.047,b.d+.119,math.IDENTITY,.26);
    }
  }
  // Curved spandrels at either end of a long opening frame the view
  // through the gallery. The porter's wings echo the owl above the clock.
  draw(walnut,-2.25,2.645,-5.932,6.53,.165,.189);
  draw(brass,-2.25,2.568,-5.844,4.202,.038,.062,math.IDENTITY,.69);
  for(const s of sides) {
    const x=-2.25+s*3.321;
    draw(oak,x,1.326,-5.97,.228,2.454,.191);
    draw(walnut,x-s*.234,2.532,-6.094,.701,.319,.312);
    draw(brass,x,1.362,-5.861,.071,2.266,.039,math.IDENTITY,.42);
    for(const y of [.266,2.102])draw(brass,x,y,-5.961,.302,.138,.269,math.IDENTITY,.35);
    for(let j=0;j<4;j++) {
      const a=j*pi/8,b=a+pi/8;
      const dx=1.284*(Math.cos(a)-Math.cos(b)), dy=.576*(Math.sin(b)-Math.sin(a));
      const cx=-2.25+s*(1.975+.642*(Math.cos(a)+Math.cos(b)));
      const y=2.069+.288*(Math.sin(a)+Math.sin(b));
      const turn=roll(-s*Math.atan2(dy,dx)), len=Math.hypot(dx,dy);
      draw(oak,cx,y,-6.034+j*.002,len+.052,.144,.354,turn);
      draw(brass,cx,y-.072,-6.017+j*.002,len+.056,.039,.379,turn,.47);
    }
    for(let k=0;k<3;k++)
      draw(k ? brass : gilt,-2.25+s*(.582-k*.095),2.725-k*.084,-5.79,
        .844-.166*k,.094,.138,roll(s*.189),.57,'sphere');
  }
  draw(iron,-2.25,2.688,-5.832,.461,.461,.16,roll(pi/4));
  draw(brass,-2.25,2.688,-5.73,.353,.353,.077,roll(pi/4),.52);
  draw(jade,-2.25,2.688,-5.674,.197,.197,.065,roll(pi/4),.28);
  for(const [x,y,z] of [[-4.65,4.36,-9.78],[-1.35,4.36,-9.78],[1.73,1.95,-5.86]] as const) {
    for (const s of sides) {
      draw(iron,x+s*.161,y,z+.15,.041,.454,.041);
      draw(brass,x+s*.103,y+.393,z,.32,.059,.337,roll(-s*.561));
    }
    draw(brass,x,y-.198,z,.392,.067,.393);
  }

  function ivy(f: Face,x:number,y:number,z:number,n:number) {
    for(let j=0;j<n;j++) {
      const s=j%2 ? -1 : 1;
      f(j%3 ? jade : fern,x+s*.083,y-.141*j,z,.263,.351,.161,roll(s*.663),.18,'sphere');
      if(j%4===1) f(rose,x+s*.133,y-.141*j+.093,z+.086,.143,.143,.124,math.IDENTITY,.54,'sphere');
    }
  }
  const lip = facade(-3,-6,0);
  ivy(lip,4.711,2.797,.206,4);
  ivy(lip,5.25,2.835,.202,9);
  ivy(east,5.563,4.219,.258,7);
  ivy(west,-2.172,3.057,.249,8);
  // Companion owls on the taller jump blocks. Their clockwork eyes and
  // ivy sit on the front faces, keeping the flat stone tops easy to read.
  for (const b of piers) {
    const f=facade(b.x,b.z+b.d*.5,0);
    if(b.h>=2) {
      const y=b.h*.48;
      f(slate,0,y,.019,1.18,1.18,.047,roll(pi/4));
      f(brass,0,y,.044,.914,.914,.025,roll(pi/4),.32);
      f(jade,0,y,.057,.815,.815,.028,roll(pi/4));
      f(0x2b273e,0,y,.077,.76,.752,.086,math.IDENTITY,0,'sphere');
      for(const s of sides) {
        f(iron,s*.267,y+.251,.089,.193,.273,.056,roll(-s*.57));
        f(gilt,s*.154,y+.067,.12,.304,.036,.304,pitch(quarter),1.32,'cylinder');
        f(iron,s*.154,y+.067,.143,.143,.026,.143,pitch(quarter),0,'cylinder');
        f(brass,s*.349,y-.071,.109,.128,.363,.055,roll(s*.48),.32,'sphere');
      }
      f(0xffad4c,0,y-.097,.125,.127,.127,.036,roll(pi/4),.52);
      ivy(f,-.82,b.h-.342,.123,6);
      ivy(f,.844,b.h-.35,.128,3);
    } else {
      for(const s of sides) {
        f(brass,s*.498,b.h*.5,.034,.123,.123,.062,roll(pi/4),.28);
        ivy(f,s*.804,b.h-.305,.116,s<0?3:2);
      }
    }
  }
  ivy(facade(10.461,6,0),0,2.215,.119,9);
  ivy(facade(10.775,6,0),0,2.215,.119,4);

  // Fixed pieces are set into the retaining walls, leaving all escape
  // routes on the terraces open. A brass star marks the observatory.
  for (const [i, color] of [blue,brass,blue].entries())
    drum(color, observatory.x, observatory.h+.009+i*.003, observatory.z, [3.41,3.18,3.08][i]!, .005);
  for (const s of sides) draw(0xf1d5a8,-13.5,2.27,-1.5,1.52,.006,1.52,yaw(s*pi/8));
  drum(blue,-13.5,2.278,-1.5,1,.009);
  drum(0xfbd58c,-13.5,2.286,-1.5,.58,.008,.31);
  function plinth(f: Face, x: number, h: number, color: number) {
    f(iron,x,h*.44,0,.8,h*.66,.09);
    f(color,x,h*.44,.053,.67,h*.59,.043);
    f(brass,x,h*.44,.08,.31,.31,.04,roll(pi/4),.18);
    for (const s of sides) f(zinc,x+s*.63,h*.43,0,.19,h*.84,.11);
  }
  for (const i of [-1,0,1]) {
    plinth(facade(-13.5,1,0),i*1.56,2.25,blue);
    plinth(facade(-11,-1.5,quarter),i*1.56,2.25,blue);
    plinth(facade(10,2.5,-quarter),i*2.2,2.5,0x375994);
    plinth(facade(-11.5,14,0),i*2.2,1.75,oak);
  }
  // Recessed cask ends and a timber lintel in the wine cellar facade.
  const vault = facade(-11.5,9,pi);
  vault(oak,0,1.3,0,6.96,.19,.106);
  for (let i = -2; i <= 2; i++) {
    const x = i*1.3;
    vault(iron,x,.68,0,1.106,.119,1.106,pitch(quarter),0,'cylinder');
    vault(0x9c6044,x,.68,.067,.915,.055,.915,pitch(quarter),0,'cylinder');
    vault(brass,x,.68,.113,.17,.065,.17,pitch(quarter),0,'cylinder');
    for (const s of sides) vault(oak,x+s*.241,.68,.107,.023,.754,.029);
  }
  // Recessed amber grille lights in the garden bed and cellar fascia.
  for (const [x,y,z,side] of [[4,.56,3.253,1],[-11.5,1.328,8.94,-1]] as const) {
    draw(iron,x,y,z,.64,.285,.09);
    draw(0xffaf4c,x,y,z+side*.045,.529,.185,.038,math.IDENTITY,2.25);
    for (let j = -2; j <= 2; j++) draw(iron,x+j*.087,y,z+side*.07,.023,.209,.021);
  }

  // Visitors' trunks. Buckles, brass feet and the postage stamps sit flush
  // with the collision boxes, so the lids double as usable low platforms.
  for (const [i,b] of freight.entries()) {
    const cloth=[0x935040,0x54395b,0x28646d,0x8e493d,0x75344a][i]!;
    body(b,cloth);
    const seam=b.h*.715;
    draw(iron,b.x,seam,b.z,b.w+.04,.082,b.d+.04);
    draw(0x4b2939,b.x,b.h-.089,b.z,b.w+.058,.17,b.d+.058);
    draw(cloth,b.x,b.h+.001,b.z,b.w-.18,.005,b.d-.18);
    draw(iron,b.x,.077,b.z,b.w+.036,.154,b.d+.036);
    for (const s of sides) {
      const x=b.x+s*(b.w*.5-.263);
      draw(0x582d3a,x,b.h*.5,b.z,.192,b.h+.024,b.d+.09);
      draw(0xc78754,x,b.h*.5,b.z,.116,b.h+.032,b.d+.101);
      for(const side of sides) {
        draw(brass,x,seam,b.z+side*(b.d/2+.052),.224,.242,.081,math.IDENTITY,.35);
        draw(iron,x,seam,b.z+side*(b.d/2+.096),.123,.135,.034);
      }
      const sideX=b.x+s*(b.w/2+.045);
      for(const k of sides)draw(brass,sideX,b.h*.518,b.z+k*.292,.076,.204,.135,math.IDENTITY,.38);
      draw(0x422534,sideX+s*.073,b.h*.517,b.z,.116,.122,.617);
      for (const y of [.131,b.h-.131])
        draw(0xbe8153,b.x+s*(b.w/2-.078),y,b.z+b.d/2-.078,.238,.214,.243);
    }
    const f = facade(b.x,b.z+b.d/2,0);
    f(brass,0,seam,.047,.41,.228,.072,math.IDENTITY,.32);
    f(gilt,0,seam-.104,.099,.204,.165,.049,math.IDENTITY,.31);
    f(iron,0,seam-.104,.13,.072,.102,.029);
    if (i!==0 && i!==3) continue;
    // A stitched paw patch and a cream luggage label on the nearest pair.
    f(0xf5d798,-.345,.38,.034,.477,.312,.041,roll(.218),.19);
    f(0x7e3e45,-.329,.432,.063,.303,.052,.027,roll(.218));
    f(oak,-.34,.351,.063,.273,.027,.027,roll(.218));
    f(0x315456,.343,.372,.037,.437,.092,.437,pitch(quarter),.15,'cylinder');
    f(gilt,.343,.336,.094,.207,.148,.04,roll(-.23),.32,'sphere');
    for(let j=-1;j<=1;j++)f(gilt,.359+j*.107,.464-j*.025,.095,.081,.095,.039,roll(-.27),.4,'sphere');
    for (const s of sides) {
      for (const y of [.253,.882])f(gilt,s*(b.w/2-.263),y,.072,.063,.069,.04,math.IDENTITY,.23,'sphere');
      draw(brass,b.x+s*(b.w/2+.013),seam,b.z,.073,.034,b.d,math.IDENTITY,.22);
    }
  }
  // Layers of low shrubs on the far side of the wrought iron railing.
  for (const s of sides) for (let j = 0; j < 8; j++) {
    const x = -16.8 + 4.72*j, height = 1.6 + (j*7%4)*.33;
    ball(j%2 ? 0x214a56 : 0x225061,x,height*.31,s*19.4,4.6,height,2.48);
    ball(j%2 ? 0x295560 : 0x233f59,s*19.48,height*.34,x,2.46,height,4.94);
    if (j%2===0) {
      ball(j%4 ? 0x37677e : jade,x+1.02,height*.612,s*19.204,1.515,height*.904,1.229,.18);
      ball(j%4 ? 0x326676 : 0x495a7b,s*19.23,height*.627,x-.83,1.39,height*.947,1.72,.18);
    }
  }
  // Little foxglove clusters and fireflies always sit beyond the railings.
  for(const [x,z] of [[3,19],[13.9,19],[8,-19],[-19,10],
    [-19,-7],[19,-6],[19,12.8]] as const){
    const f=facade(x,z,Math.atan2(-x,-z));
    for(let k=-1;k<=1;k++){
      const y=1.94+.32*Math.cos(k*2+x);
      f(jade,k*.294,y-.202,0,.345,1.26,.376,roll(-k*.302),.18,'sphere');
      f(k ? 0xc8759e : 0x9373c7,k*.365,y+.251,.068,.424,.569,.377,roll(-k*.274),.28,'sphere');
      f(gilt,k*.881,y+.864+k*.271,.419,.059,.059,.059,math.IDENTITY,3.6,'sphere');
    }
  }
  return parts;
}

export const moonHouse: Arena = {
  flights,
  name: '月岭庄园', blocks, holds, spawns, drops,
  daylight: [-.81, 3.49, 4.05, 0, 0, 0, 5.6, 125, 43, 1.15],
  sconces,
  draw(put: Put) {
    cached ??= build();
    for (const [spec, pose] of cached) put(spec, pose);
  },
};
