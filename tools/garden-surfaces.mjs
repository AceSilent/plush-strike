// Offline sRGB multipliers for the courtyard. Keep the hue in the vertex
// palette so differently fired tiles and neighbouring stones can share a chart.
import sharp from 'sharp';

const cell = 512, pad = 4, width = cell - 2 * pad, size = 4 * cell;
const clamp = x => Math.min(1, Math.max(0, x));
const fade = x => x * x * (3 - 2 * x);
const bell = t => Math.exp(-t * t);
const ridge = (phase, scale) => bell(Math.sin(phase) / scale);

// Seed once per module. All texels are random-access samples, including the
// speckles, so changing one chart never shifts the pattern in a different one.
const grid = new Float32Array(512 * 512);
let seed = 0x41dcf79a;
for (let i = 0; i < grid.length; i++) {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  grid[i] = seed / 0x80000000;
}
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const a = i & 511, b = (i + 1) & 511;
  const c = (j & 511) * 512, d = ((j + 1) & 511) * 512;
  const u = fade(x - i), v = fade(y - j);
  return (1 - v) * ((1 - u) * grid[c+a] + u * grid[c+b]) +
    v * ((1 - u) * grid[d+a] + u * grid[d+b]);
}

// Three oblique scales keep weathering from following a regular grid.
function body(u, v) {
  return noise(5*u + 3*v, 5*v - 3*u) +
    .65 * noise(13*u - 7*v, 13*v + 7*u) + .45 * noise(37*u, 37*v);
}
function pores(u, v) {
  const grain = noise(231*u, 214*v);
  return 10 * grain - 39 * fade(clamp((-grain - .53) * 3));
}
function grit(u, v) {
  return 11 * body(u, v) + 8 * noise(101*u, 102*v) + pores(u, v);
}
const materials = {
  stone(u, v) {
    const bed = 31*v + 1.7*body(u*.6, v*.3);
    return 233 + grit(u, v) + 7*noise(5*u, bed) - 8*ridge(bed, .25);
  },
  stucco(u, v) {
    const plaster = body(u, v) + .26*noise(81*u, 92*v);
    return 236 + 9*plaster + 1.2*pores(u, v) - 14*fade(clamp(-plaster-.45));
  },
  wood(u, v) {
    const knot = Math.hypot((u-.34)*2.8, (v-.61)*7.5);
    const bend = v + .027*noise(2.3*u, 7*v) + .073*bell(knot*1.8);
    const ring = 89*bend + 1.4*noise(2*u, 25*bend);
    return 235 + 13*noise(u*4, bend*68) + 11*noise(13*u, 310*bend) +
      6*Math.cos(ring) - 21*ridge(ring, .23) - 38*bell(knot*5);
  },
  clay(u, v) {
    const course = v + .007*noise(3*u, 5*v);
    return 233 + 7*body(u, v) + 7*noise(8*u, 124*course) + .63*pores(u, v);
  },
  leaf(u, v) {
    const r = Math.abs(u - .5 + .016*Math.sin(v*5));
    const vein = ridge(22*(v - .46*r - .51*r*r) + .17*noise(8*u, 8*v), .22);
    return 207 + 35*v + 18*bell(r*4) + 25*bell(r*93) +
      13*vein*(1-r) + 4*body(u, v) - 11*fade(clamp((r-.42)*13));
  },
  petal(u, v) {
    const rib = (u-.5) / (.43+v) + .017*noise(5*u, 3*v);
    return 192 + 54*fade(clamp(v*1.4)) + 5*body(u, v) +
      14*noise(44*rib, 4*v) - 12*ridge(42*rib, .19)*(1-v);
  },
  iron(u, v) {
    return 226 + 11*body(u, v) + 9*noise(4*u, 291*v) + .5*pores(u, v);
  },
  canvas(u, v) {
    const warp = Math.cos(2*Math.PI*94*u + .35*noise(28*u, 5*v));
    const weft = Math.cos(2*Math.PI*83*v + .4*noise(7*u, 25*v));
    return 230 + 8*body(u, v) + 9*(warp+weft) - 7*warp*weft;
  },
  glaze(u, v) {
    const edge = Math.min(u, v, 1-u, 1-v);
    return 234 + 12*body(u, v) + 7*noise(68*u, 58*v) +
      13*bell((edge-.024)*70) - 31*bell(edge*66);
  },
  glass(u, v) {
    const band = u + .64*v + .005*noise(5*u, 4*v);
    return 203 + 28*v + 6*noise(5*u, 3*v) +
      34*bell((band-.66)*6) + 22*bell((band-.93)*29);
  },
  roof(u, v) {
    return 232 + .8*grit(u, v) + 10*noise(37*u, 3*v) - 13*bell(10*v);
  },
  chalk(u, v) {
    return 237 + .6*grit(u, v) + 6*noise(11*u+21*v, 6*v);
  },
  paver(u, v) {
    const edge = Math.min(u, v, 1-u, 1-v);
    const wear = edge + .014*noise(21*u, 21*v) + .009*noise(131*u, 131*v);
    const dust = fade(clamp((.092 - wear)*10));
    return 236 + .86*grit(u, v) + 7*noise(25*u+12*v, 6*v) -
      16*dust - 25*bell(wear*63) + 7*bell((wear-.028)*75);
  },
  bark(u, v) {
    const groove = 83*u + 2*noise(11*u, 5*v) + .65*noise(35*u, 19*v);
    return 232 + 22*noise(groove, 5*v) + 8*body(u, v) +
      pores(u, v) - 34*ridge(groove, .26);
  },
  brass(u, v) {
    return 235 + 8*body(u, v) + 7*noise(5*u, 340*v) + .42*pores(u, v);
  },
  plain: () => 255,
};

export async function atlas() {
  const pixels = Buffer.alloc(size * size * 3);
  // Generate each interior once, then dilate its outer texels into the gutter.
  Object.values(materials).forEach((sample, index) => {
    const left = index % 4 * cell, top = Math.floor(index / 4) * cell;
    for (let y = pad; y < cell-pad; y++) {
      const row = ((top+y)*size + left)*3;
      const v = (y-pad)/(width-1);
      for (let x = pad; x < cell-pad; x++) {
        const u = (x-pad)/(width-1);
        const grain = sample === materials.plain ? 0 : grid[y*cell+x]*2;
        const s = Math.min(255, Math.max(0, Math.round(sample(u, v) + grain)));
        const i = row + x*3;
        pixels[i] = pixels[i+1] = pixels[i+2] = s;
      }
      pixels.fill(pixels[row + pad*3], row, row + pad*3);
      pixels.fill(pixels[row + (cell-pad-1)*3], row + (cell-pad)*3, row + cell*3);
    }
    for (let i = 0; i < pad; i++) {
      for (const [src, dst] of [[pad,i], [cell-pad-1,cell-i-1]]) {
        const from = ((top+src)*size + left)*3;
        pixels.copyWithin(((top+dst)*size + left)*3, from, from + cell*3);
      }
    }
  });
  return sharp(pixels, {raw:{width:size, height:size, channels:3}}).png().toBuffer();
}
