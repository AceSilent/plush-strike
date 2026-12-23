import { canvasMap } from './atelier.js';
import { BufferGeometry, Float32BufferAttribute } from 'three';

// Emboss the iris over the two centre bands of the head. Keep the same
// portrait UV at the rim so the painted upper lid runs across the insert.
export function iris(side) {
  const xyz = [], uv = [], indices = [];
  const segments = 24, rings = 7;
  function point(dx, dy, radius) {
    const a = dx * Math.PI / (512 * .8);
    const y = -dy * .7 / 256, t = Math.abs(y) / .084;
    const x = (.424 - .008 * t) * side * Math.abs(Math.sin(a)) ** .96;
    const z = (.374 - .012 * t) * Math.cos(a) ** .96;
    xyz.push(x, y, z + .005 + .014 * (1 - radius * radius));
    uv.push(.5 + dx / 512, .5 - dy / 256);
  }
  point(side * 53, 2, 0);
  for (let ring = 1; ring <= rings; ring++) {
    const r = ring / rings, start = 1 + (ring - 1) * segments;
    for (let i = 0; i < segments; i++) {
      const a = i * Math.PI * 2 / segments;
      point(side * 53 + 21.5 * r * Math.cos(a), 2 + 22 * r * Math.sin(a), r);
      const curr = start + i, next = start + (i + 1) % segments;
      if (ring === 1) indices.push(0, next, curr);
      else indices.push(curr - segments, next - segments, next, curr - segments, next, curr);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function portrait(giant) {
  const scale = giant ? 1 : 1.75;
  return canvasMap(512 * scale, 256 * scale, (c) => {
    c.scale(scale, scale);
    const oval = (x, y, w, h, fill, angle = 0) => {
      c.fillStyle = fill;
      c.beginPath();
      c.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
      c.fill();
    };
    const fade = (x, y, r, colour) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, colour);
      g.addColorStop(1, colour.slice(0, 7) + '00');
      return g;
    };
    const ramp = (from, to, ...cols) => {
      const g = c.createLinearGradient(0, from, 0, to);
      cols.forEach((v, i) => g.addColorStop(i / (cols.length - 1), v));
      return g;
    };
    function path(d, fill, stroke, w = 1) {
      const p = new Path2D(d);
      if (fill) {
        c.fillStyle = fill;
        c.fill(p);
      }
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = w;
        c.stroke(p);
      }
    }
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = giant
      ? ramp(15, 255, '#456b37', '#87b937', '#b2d958', '#82ad39')
      : ramp(30, 246, '#d3805a', '#ffe4c5', '#ffe9d3', '#f6bb98');
    c.fillRect(0, 0, 512, 256);
    c.translate(256, 128);
    // Slightly darker centre seam where the two darted panels meet.
    c.setLineDash([2, 3]);
    path('M0 55L0 120', null, giant ? '#54813592' : '#ce86666b', 1.4);
    c.setLineDash([]);
    for (const s of [1, -1]) {
      c.save();
      c.scale(s, 1);
      if (!giant) {
        oval(74, 31, 42, 35, fade(74, 31, 41, '#fa796bae'));
        oval(56, 3, 47, 46, fade(56, 3, 46, '#b2536085'));
        path('M25 12 Q30 -16 57 -18 Q80 -20 85 -4 Q88 23 64 26 Q39 29 25 12Z', '#fffcf1');
        c.save();
        c.clip(new Path2D('M25 12 Q30 -19 57 -20 Q80 -20 85 -4 Q88 23 64 26 Q39 29 25 12Z'));
        oval(53, 1, 22, 27, '#261d32');
        oval(53, 2, 19, 24, ramp(-14, 25, '#201d36', '#1c5464', '#36c6bb', '#d4ffe0'));
        for (let i = 0; i < 14; i++) {
          const t = i * 0.18 + 0.42;
          path(
            'M' +
              (53 + 13 * Math.cos(t)) +
              ' ' +
              (1 + 15 * Math.sin(t)) +
              'l' +
              4 * Math.cos(t) +
              ' ' +
              6 * Math.sin(t),
            null,
            '#eeffcd88',
            1,
          );
        }
        oval(53, -1, 10, 15, '#19192b');
        oval(44, -7, 4.2, 4.5, '#fff');
        oval(62, 10, 2.4, 2.4, '#eaffff');
        oval(65, 5, 1.5, 1.5, '#fff');
        c.restore();
        path(
          'M24 12 Q26 -13 47 -21 Q64 -28 81 -17 Q89 -12 98 -20 Q96 -10 87 -7 Q95 -4 100 -9 Q95 0 88 0 Q88 9 80 16 C88 -21 40 -26 24 12',
          '#402130',
        );
        path('M72 -19 Q83 -18 87 -29 Q89 -20 84 -16', '#402130');
        path('M30 -37 Q61 -55 84 -34 Q63 -45 34 -31Z', '#a06444');
        path('M35 -24 Q48 -33 61 -30', null, '#c18468', 1.7);
        for (let i = 0; i < 3; i++) path('M' + (63 + 7 * i) + ' 31l-3 4', null, '#e9897c', 1.7);
        oval(84, 24, 1.7, 1.4, '#ce8666');
      } else {
        oval(62, 4, 40, 38, fade(62, 4, 39, '#254427bc'));
        for (const [x, y, r] of [
          [98, 18, 5],
          [83, 27, 3],
          [108, 33, 3],
          [127, -19, 9],
          [143, 3, 5],
          [102, -66, 5],
          [119, -53, 7],
        ]) {
          oval(x, y, r, r * 0.8, '#568137');
          oval(x, y + 2, r * 0.68, r * 0.5, '#679538');
        }
        path('M110 -90 Q74 -64 120 -4 Q144 17 149 79', null, '#415d2a9e', 2);
        c.setLineDash([3, 5]);
        path('M115 -90 Q79 -64 125 -4 Q149 17 154 79', null, '#d2e688', 1.8);
        c.setLineDash([]);
      }
      c.restore();
    }
    if (!giant) {
      oval(0, 22, 6, 6, fade(0, 22, 6, '#d29775af'));
      oval(-1, 19, 2, 1, '#fff5de');
      path('M-18 41 Q-1 49 18 38 Q11 51 0 51 Q-11 51 -18 41', '#8e4850');
      path('M-9 48 Q0 44 10 46 Q1 52 -9 48', '#f89992');
      path('M-15 42 Q0 47 17 39', null, '#652e35', 1.6);
    } else {
      path('M-58 34 Q-5 43 51 25 Q64 23 57 38 Q38 79 3 77 Q-39 79 -58 34', '#263325', '#658e27', 5);
      path('M-27 62 Q-10 51 4 59 Q25 49 36 58 Q5 87 -27 62', '#b44a55');
      for (let i = -3; i <= 3; i++) {
        const x = i * 14,
          y = 37 - i * i * 0.42 - i * 1.3;
        path('M' + (x - 6) + ' ' + y + 'l12 -1q-5 ' + (Math.abs(i) === 3 ? 37 : 22) + ' -12 1', '#fff1bd');
      }
      oval(-10, 20, 3.5, 2.5, '#476724', 0.5);
      oval(10, 20, 3.5, 2.5, '#476724', -0.5);
    }
    c.resetTransform();
    const image = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
    let seed = 537;
    for (let i = 0; i < image.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const grain = (seed / 4294967296 - 0.5) * (giant ? 33 : 17);
      for (let j = 0; j < 3; j++) image.data[i + j] += grain;
    }
    c.putImageData(image, 0, 0);
  });
}
