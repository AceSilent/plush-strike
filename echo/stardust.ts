import type { Put } from './presentation.ts';

export type Star = { owner:number; x:number; y:number; z:number; life:number };

const tau = 2 * Math.PI;
const sides = [-1, 1];
const gold = 0xffaf2e, honey = 0xffce60, teal = 0x009a8f, mint = 0x37dfb7;
const silk = 0x27445b, thread = 0x432031, coral = 0xff7481;

function ease(t:number) {
  const k = Math.max(0, Math.min(1, t));
  return k*k*(3-2*k);
}

// One seat owns one 40-ID range. The turn and bob use simulation ticks so
// observers and replays can reconstruct the same pose from the drop alone.
export function drawStars(put:Put, stars:readonly Star[], tick:number) {
  for (const star of stars) {
    if (star.life <= 0) continue;
    let id = 38000 + star.owner * 40;
    const phase = star.owner * 2.4, time = tick / 60;
    const sway = Math.sin(time*3.3 + phase);
    const yaw = time*.98 + phase, roll = .084*Math.sin(time*2.9 + phase);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const qy = Math.sin(yaw/2), qw = Math.cos(yaw/2);
    const fade = ease(star.life/25);
    const pulse = ease((90-star.life)/48) * (.5 - .5*Math.cos(star.life*tau/28));
    const size = fade * (1 - .09*pulse);
    const light = fade * (1 + .18*sway + 1.6*pulse);
    const centerY = star.y + .77 + .067*sway - .24*(1-fade);

    function tuft(color:number, x:number, y:number, z:number, w:number, h:number, d:number,
                  angle=0, glow=0, bend=0) {
      const u = (cr*x - sr*y)*size, v = (sr*x + cr*y)*size;
      // Yaw × roll × local yaw × local roll. The extra bend follows
      // the curve of the cheeks so the embroidery sits on the batting.
      const a = (angle+roll)*.5, b = (angle-roll)*.5;
      const c = Math.cos(bend/2), s = Math.sin(bend/2);
      const rx = s*Math.sin(b), ry = s*Math.cos(b);
      const rz = c*Math.sin(a), rw = c*Math.cos(a);
      put({id:id++,mesh:'sphere',material:'tint',color,glow:glow*light}, [
        star.x + cy*u + sy*z*size, centerY + v, star.z - sy*u + cy*z*size,
        qw*rx+qy*rz, qw*ry+qy*rw, qw*rz-qy*rx, qw*rw-qy*ry,
        w*size, h*size, d*size,
      ]);
    }

    // Two layers of batting meet at a teal welt around each of the five tips.
    for (let i=0; i<5; i++) {
      const a = tau*i/5, x = -Math.sin(a), y = Math.cos(a);
      tuft(teal, .221*x, .221*y, 0, .267,.604,.192, a,.52);
      tuft(gold, .206*x, .206*y, 0, .246,.581,.256, a,.58);
    }
    tuft(honey, 0,0,0, .555,.512,.375, 0,.48);
    for (const side of sides) {
      tuft(teal, side*.19,.208,0, .155,.166,.16, -.35*side,.24);
      tuft(coral, side*.19,.205,0, .098,.109,.176, -.35*side,.29);
    }

    // Embroider both faces so the same expression survives a half turn.
    for (const face of sides) {
      for (const side of sides) {
        for (const k of sides) {
          const x = side*.103 + k*.022;
          tuft(thread, x,.037,face*(.171-.006*side*k), .071,.027,.022, -k*.55,0,face*x*2.7);
        }
        tuft(coral, side*.157,-.024,face*.152, .094,.047,.017, side*.13,.32,face*side*.437);
      }
      tuft(thread, 0,-.038,face*.182, .087,.075,.024);
      tuft(coral, 0,-.055,face*.191, .055,.032,.01, 0,.23);
    }

    // The bow straddles the bottom seam. Two glints lift away in counterphase.
    for (const s of sides) {
      tuft(mint, s*.072,-.246,0, .163,.135,.323, s*(.39+.11*sway),.31);
      const spark = Math.sin(time*4.4 + phase)*s;
      const r = .036 + .016*spark;
      tuft(0xffedaf, s*.349,.303+.073*spark,s*.225, r,r*1.89,r, -s*.24,2.78);
    }
    tuft(silk, 0,-.252,0, .106,.105,.358, 0,.23);
  }
}
