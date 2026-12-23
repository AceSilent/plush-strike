import * as THREE from 'three';

const cache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

function addPlushFibers(ctx, w, h, alpha = 0.08, count = 2600) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const len = 2 + Math.random() * 6;
    const ang = Math.random() * Math.PI * 2;
    const bright = Math.random() > 0.45;
    ctx.strokeStyle = bright
      ? `rgba(255,250,240,${alpha * (0.5 + Math.random() * 0.7)})`
      : `rgba(40,25,15,${alpha * (0.4 + Math.random() * 0.6)})`;
    ctx.lineWidth = 0.7 + Math.random() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

export function getPlushBumpMap() {
  if (cache.has('plushBump')) return cache.get('plushBump');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Soft cloudy cotton lumps
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 3 + Math.random() * 10;
    const v = 100 + Math.floor(Math.random() * 60);
    ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine plush micro-fibers
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 2 + Math.random() * 5;
    const ang = Math.random() * Math.PI * 2;
    const v = Math.random() > 0.5 ? 215 : 55;
    ctx.strokeStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  cache.set('plushBump', tex);
  return tex;
}

export function createPlushMaterial(opts = {}) {
  const baseColor = new THREE.Color(opts.color ?? 0xf3d7bc);
  const sheenColor = opts.sheenColor
    ? new THREE.Color(opts.sheenColor)
    : baseColor.clone().lerp(new THREE.Color(0xfff4e0), 0.55);

  return new THREE.MeshPhysicalMaterial({
    color: opts.map ? 0xffffff : baseColor,
    map: opts.map || null,
    bumpMap: opts.noBump ? null : getPlushBumpMap(),
    bumpScale: opts.bumpScale ?? 0.016,
    roughness: opts.roughness ?? 0.93,
    metalness: opts.metalness ?? 0.0,
    sheen: opts.sheen ?? 0.92,
    sheenRoughness: opts.sheenRoughness ?? 0.68,
    sheenColor,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

export function getCamoTexture(palette = 'feihu') {
  const key = `camo_${palette}`;
  if (cache.has(key)) return cache.get(key);
  const { canvas, ctx } = makeCanvas(256, 256);

  const palettes = {
    feihu: ['#8d7b56', '#5e5637', '#423826', '#b39e74', '#6b5539'],
    beard: ['#554632', '#3a3023', '#7a6342', '#2b241b', '#665239'],
    olive: ['#556041', '#404a30', '#6d7752', '#333b27'],
  };
  const cols = palettes[palette] || palettes.feihu;
  ctx.fillStyle = cols[0];
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = cols[1 + (i % (cols.length - 1))];
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const rx = 8 + Math.random() * 26;
    const ry = 6 + Math.random() * 18;
    const rot = Math.random() * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle stitched seam lines
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.16)';
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(8, 8, 240, 240);
  ctx.setLineDash([]);

  addPlushFibers(ctx, 256, 256, 0.1, 2200);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cache.set(key, tex);
  return tex;
}

export function getKnitTexture(baseHex = '#6c4428', darkHex = '#4b2d18') {
  const key = `knit_${baseHex}_${darkHex}`;
  if (cache.has(key)) return cache.get(key);
  const { canvas, ctx } = makeCanvas(256, 128);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);

  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = darkHex;
    ctx.fillRect(x, 0, 4, 128);
    ctx.strokeStyle = 'rgba(255,235,210,0.16)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 128; y += 8) {
      ctx.beginPath();
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 8, y + 4);
      ctx.lineTo(x + 12, y);
      ctx.stroke();
    }
  }
  addPlushFibers(ctx, 256, 128, 0.11, 1400);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cache.set(key, tex);
  return tex;
}

export function getBadgeTexture(text, bgHex = '#b91c1c', fgHex = '#fffbeb', borderHex = '#fde68a') {
  const key = `badge_${text}_${bgHex}_${fgHex}`;
  if (cache.has(key)) return cache.get(key);
  const { canvas, ctx } = makeCanvas(256, 108);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 108);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 6;
  ctx.setLineDash([10, 6]);
  ctx.strokeRect(8, 8, 240, 92);
  ctx.setLineDash([]);

  ctx.fillStyle = fgHex;
  ctx.font = '900 54px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 56);

  addPlushFibers(ctx, 256, 108, 0.08, 500);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getFaceTexture(type = 'feihu') {
  const key = `face_${type}`;
  if (cache.has(key)) return cache.get(key);

  const W = 512;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  const cx = W * 0.5;
  const cy = H * 0.52;

  const drawBlush = (yOff = 18, spread = 50, color = 'rgba(244, 114, 114, 0.38)') => {
    [-spread, spread].forEach((dx) => {
      const grad = ctx.createRadialGradient(cx + dx, cy + yOff, 2, cx + dx, cy + yOff, 22);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(244, 114, 114, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + yOff, 22, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  if (type === 'feihu') {
    ctx.fillStyle = '#f6d1ad';
    ctx.fillRect(0, 0, W, H);
    drawBlush(20, 50);

    // Cute bean eyes
    [-34, 34].forEach((dx) => {
      ctx.fillStyle = '#2d1c14';
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + 2, 10, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9f0';
      ctx.beginPath();
      ctx.arc(cx + dx - 3, cy - 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Determined stitched brows
    ctx.strokeStyle = '#3a2216';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 50, cy - 22);
    ctx.lineTo(cx - 22, cy - 16);
    ctx.moveTo(cx + 50, cy - 22);
    ctx.lineTo(cx + 22, cy - 16);
    ctx.stroke();

    // Cute little 'o' plush mouth
    ctx.fillStyle = '#472518';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 22, 6, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'swat') {
    // Black balaclava hood
    ctx.fillStyle = '#21242b';
    ctx.fillRect(0, 0, W, H);

    // Oval peach face cutout
    ctx.fillStyle = '#f4cca6';
    ctx.beginPath();
    ctx.roundRect(cx - 64, cy - 32, 128, 56, 28);
    ctx.fill();

    // Stitched rim around balaclava cutout
    ctx.strokeStyle = '#3d4452';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.roundRect(cx - 66, cy - 34, 132, 60, 30);
    ctx.stroke();
    ctx.setLineDash([]);

    drawBlush(8, 42, 'rgba(239, 108, 108, 0.28)');

    // Fierce cute eyes
    [-30, 30].forEach((dx) => {
      ctx.fillStyle = '#231814';
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy - 2, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + dx - 3, cy - 6, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Angry cute brows
    ctx.strokeStyle = '#2a1a12';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 48, cy - 22);
    ctx.lineTo(cx - 16, cy - 12);
    ctx.moveTo(cx + 48, cy - 22);
    ctx.lineTo(cx + 16, cy - 12);
    ctx.stroke();
  } else if (['officer','kestrel','rook','sable'].includes(type)) {
    ctx.fillStyle = type === 'sable' ? '#eab589' : type === 'rook' ? '#f1c6ae' : '#fde2cb';
    ctx.fillRect(0, 0, W, H);
    drawBlush(22, 48, 'rgba(248, 125, 146, 0.44)');

    // Big anime embroidered doll eyes
    [-33, 33].forEach((dx) => {
      ctx.fillStyle = '#3f2c4a';
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + 4, 15, 19, 0, 0, Math.PI * 2);
      ctx.fill();

      // Golden lower iris crescent
      ctx.fillStyle = ({kestrel:'#6091a6',rook:'#927295',sable:'#78a288'})[type] || '#e8b366';
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + 12, 10, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Upper dark lash arch
      ctx.strokeStyle = '#2b1b2e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx + dx, cy + 2, 16, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();

      // Sparkle highlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + dx - 5, cy - 4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + dx + 5, cy + 9, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Soft blonde brows
    ctx.strokeStyle = type === 'rook' ? '#41243c' : type === 'sable' ? '#873923' : '#b48a5a';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 46, cy - 20);
    ctx.quadraticCurveTo(cx - 32, cy - 26, cx - 20, cy - 20);
    ctx.moveTo(cx + 20, cy - 20);
    ctx.quadraticCurveTo(cx + 32, cy - 26, cx + 46, cy - 20);
    ctx.stroke();

    // Cute tiny cat smile
    ctx.strokeStyle = '#8b4a4a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy + 22, 7, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (type === 'beard') {
    ctx.fillStyle = '#f3ccaa';
    ctx.fillRect(0, 0, W, H);

    // Stitched full brown beard wrapping lower jaw
    ctx.fillStyle = '#5c3c24';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 44, 78, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cheek peach cutback so beard looks shaped
    ctx.fillStyle = '#f3ccaa';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, 52, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mustache
    ctx.strokeStyle = '#5c3c24';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy + 22);
    ctx.quadraticCurveTo(cx, cy + 13, cx + 24, cy + 22);
    ctx.stroke();

    // Stern little mouth
    ctx.strokeStyle = '#331d10';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 27);
    ctx.lineTo(cx + 10, cy + 27);
    ctx.stroke();

    // Bean eyes
    [-33, 33].forEach((dx) => {
      ctx.fillStyle = '#291a12';
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy - 2, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(cx + dx - 3, cy - 6, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Thick brown brows
    ctx.strokeStyle = '#4e301b';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx - 50, cy - 23);
    ctx.lineTo(cx - 19, cy - 15);
    ctx.moveTo(cx + 50, cy - 23);
    ctx.lineTo(cx + 19, cy - 15);
    ctx.stroke();
  } else if (type.startsWith('zombie')) {
    const isMother = type === 'zombie_mother';
    const isPhantom = type === 'zombie_phantom';

    ctx.fillStyle = isMother ? '#38223d' : isPhantom ? '#7e5a8c' : '#587846';
    ctx.fillRect(0, 0, W, H);

    // Patchwork felt squares
    ctx.fillStyle = isMother ? '#5a1e38' : isPhantom ? '#a26aa8' : '#3d5a34';
    ctx.fillRect(cx - 88, cy - 55, 70, 58);
    ctx.fillRect(cx + 22, cy + 4, 65, 52);

    // Glowing stitched patch seams
    ctx.strokeStyle = isMother ? '#38bdf8' : isPhantom ? '#f472b6' : '#bef264';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(cx - 88, cy - 55, 70, 58);
    ctx.strokeRect(cx + 22, cy + 4, 65, 52);
    ctx.setLineDash([]);

    // Left eye: glowing stitched button
    ctx.fillStyle = isMother ? '#ef4444' : isPhantom ? '#22d3ee' : '#facc15';
    ctx.beginPath();
    ctx.arc(cx - 32, cy - 4, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#181018';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Button cross thread
    ctx.beginPath();
    ctx.moveTo(cx - 38, cy - 10);
    ctx.lineTo(cx - 26, cy + 2);
    ctx.moveTo(cx - 26, cy - 10);
    ctx.lineTo(cx - 38, cy + 2);
    ctx.stroke();

    // Right eye: glowing stitched X or larger button
    ctx.strokeStyle = isMother ? '#38bdf8' : isPhantom ? '#f472b6' : '#bef264';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 20, cy - 16);
    ctx.lineTo(cx + 44, cy + 8);
    ctx.moveTo(cx + 44, cy - 16);
    ctx.lineTo(cx + 20, cy + 8);
    ctx.stroke();

    // Jagged stitched zombie plush mouth
    ctx.strokeStyle = '#180d14';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 38, cy + 24);
    ctx.quadraticCurveTo(cx, cy + 36, cx + 38, cy + 22);
    ctx.stroke();
    // Vertical cross stitches along mouth
    for (let sx = -30; sx <= 30; sx += 12) {
      ctx.beginPath();
      ctx.moveTo(cx + sx, cy + 18);
      ctx.lineTo(cx + sx, cy + 34);
      ctx.stroke();
    }
  }

  addPlushFibers(ctx, W, H, 0.075, 2200);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getZombieBodyTexture(variant = 'ghoul') {
  const key = `zbody_${variant}`;
  if (cache.has(key)) return cache.get(key);
  const { canvas, ctx } = makeCanvas(256, 256);

  const colors = {
    mother: ['#2b1b33', '#4c1d3d', '#1e293b', '#38bdf8'],
    ghoul: ['#4c6d3b', '#38522d', '#6b7d42', '#bef264'],
    phantom: ['#744f87', '#9d629c', '#543566', '#f472b6'],
  };
  const [c0, c1, c2, glow] = colors[variant] || colors.ghoul;
  ctx.fillStyle = c0;
  ctx.fillRect(0, 0, 256, 256);

  // Patchwork cloth blocks
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = c2;
  ctx.fillRect(128, 128, 128, 128);

  // Glowing cracked plush seams
  ctx.strokeStyle = glow;
  ctx.lineWidth = 5;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();
  ctx.setLineDash([]);

  // Cross stitches
  ctx.strokeStyle = '#18101c';
  ctx.lineWidth = 3;
  for (let i = 16; i < 256; i += 28) {
    ctx.beginPath();
    ctx.moveTo(120, i);
    ctx.lineTo(136, i);
    ctx.moveTo(i, 120);
    ctx.lineTo(i, 136);
    ctx.stroke();
  }

  addPlushFibers(ctx, 256, 256, 0.1, 1800);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cache.set(key, tex);
  return tex;
}

// Resort environment textures
export function getSandstoneTileTexture() {
  if (cache.has('sandstone')) return cache.get('sandstone');
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#eadac0';
  ctx.fillRect(0, 0, 512, 512);

  const tiles = 4;
  const sz = 512 / tiles;
  for (let gx = 0; gx < tiles; gx++) {
    for (let gy = 0; gy < tiles; gy++) {
      const shade = (gx + gy) % 2 === 0 ? '#efe1c9' : '#e5d2b3';
      ctx.fillStyle = shade;
      ctx.fillRect(gx * sz + 3, gy * sz + 3, sz - 6, sz - 6);
      ctx.strokeStyle = '#cbb494';
      ctx.lineWidth = 4;
      ctx.strokeRect(gx * sz + 2, gy * sz + 2, sz - 4, sz - 4);
    }
  }
  addPlushFibers(ctx, 512, 512, 0.045, 2500);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  cache.set('sandstone', tex);
  return tex;
}

export function getCrateTexture(style = 'wood') {
  const key = `crate_${style}`;
  if (cache.has(key)) return cache.get(key);
  const { canvas, ctx } = makeCanvas(256, 256);

  if (style === 'supply') {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, 232, 232);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(108, 48, 40, 160);
    ctx.fillRect(48, 108, 160, 40);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(26, 26, 204, 204);
    ctx.setLineDash([]);
  } else {
    ctx.fillStyle = style === 'plush' ? '#d49a62' : '#c69358';
    ctx.fillRect(0, 0, 256, 256);

    // Wooden planks
    ctx.strokeStyle = '#8b5e34';
    ctx.lineWidth = 5;
    for (let y = 32; y < 256; y += 36) {
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(240, y);
      ctx.stroke();
    }
    // Diagonal brace
    ctx.strokeStyle = '#9e6b3b';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(22, 22);
    ctx.lineTo(234, 234);
    ctx.stroke();

    // Outer frame
    ctx.strokeStyle = '#7c4f27';
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, 234, 234);

    // Cute stitched plush corner badges
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(24, 24, 208, 208);
    ctx.setLineDash([]);
  }

  addPlushFibers(ctx, 256, 256, 0.06, 1200);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getPoolWaterTexture() {
  if (cache.has('poolWater')) return cache.get('poolWater');
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#22b8cf';
  ctx.fillRect(0, 0, 256, 256);

  // Sparkling pool caustics
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 10 + Math.random() * 24;
    ctx.strokeStyle = 'rgba(224, 252, 255, 0.34)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  cache.set('poolWater', tex);
  return tex;
}

export function getUmbrellaTexture(colorA = '#ef4444', colorB = '#fff7ed') {
  const key = `umb_${colorA}_${colorB}`;
  if (cache.has(key)) return cache.get(key);
  const { canvas, ctx } = makeCanvas(256, 256);
  const stripes = 8;
  const sw = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * sw, 0, sw + 1, 256);
  }
  addPlushFibers(ctx, 256, 256, 0.08, 1000);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}
