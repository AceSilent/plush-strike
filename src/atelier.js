import * as T from 'three';

// A pattern is drawn in horizontal cross sections, from sole to crown.
// Vertices on the UV seam share a normal, even on tapered or pleated pieces.
const tau = 2 * Math.PI;
const pow = (n, k) => Math.sign(n) * Math.pow(Math.abs(n), k);
export function canvasMap(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function mill(kind) {
  return canvasMap(256, 256, (ctx) => {
    const im = ctx.createImageData(256, 256);
    let seed = 121;
    const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const fibres = Array.from({ length: 256 }, () => noise() * 24);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const u = x / 256,
          v = y / 256;
        const thread = fibres[(x + Math.round(3 * Math.sin(v * tau))) & 255];
        const twill = Math.sin(((x + 2 * y) * tau) / 8) * Math.cos((x * tau) / 4);
        const n =
          kind === 'nap'
            ? 224 + noise() * 29 + 11 * twill + 6 * Math.cos((u * 19 + v * 6) * tau)
            : kind === 'silk'
              ? 207 + thread + noise() * 21 + 14 * Math.cos((7 * u + 0.2 * Math.sin(tau * v)) * tau) - 30 * v * v
              : 143 +
                100 * Math.pow(Math.cos(2 * tau * (u - 0.035 * v)), 8) +
                56 * Math.sin(v * Math.PI) +
                noise() * 10;
        const i = (256 * y + x) * 4;
        im.data[i] = im.data[i + 1] = im.data[i + 2] = n;
        im.data[i + 3] = 255;
      }
    ctx.putImageData(im, 0, 0);
  });
}

export function studio(rig, track) {
  const cloth = mill('nap'),
    hair = mill('silk'),
    alloy = mill('alloy');
  const cache = new Map();
  // The two extra UV sets in the UE host carry these four surface responses.
  // Keep finish in the cache key: a brass pin and ochre thread can share dye.
  function fabric(col, length = 0, map = length ? cloth : null, finish = {}) {
    const { metallic = 0, roughness = length ? .86 : .46, sheen = length ? .65 : 0, radiance = 0 } = finish;
    const key = [col, length, map?.uuid, metallic, roughness, sheen, radiance].join('/');
    if (!cache.has(key)) {
      const material = track(new T.MeshStandardMaterial({ color: col, map, roughness, metalness: metallic }));
      material.userData.sheen = sheen;
      material.userData.radiance = radiance;
      material.userData.nap = length;
      cache.set(key, material);
    }
    return cache.get(key);
  }
  function group(parent, x = 0, y = 0, z = 0, roll = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.z = roll;
    parent.add(g);
    return g;
  }
  function join(parent, mat, geo, x = 0, y = 0, z = 0, roll = 0) {
    const material = typeof mat === 'number' ? fabric(mat) : mat;
    const m = new T.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.z = roll;
    parent.add(m);
    const nap = material.userData.nap;
    if (nap) m.userData.pileLength = nap;
    else m.userData.noFur = true;
    return m;
  }
  function ball(p, m, x, y, z, a, b, c, r = 0, n = 10, h = 7) {
    const geo = new T.SphereGeometry(1, n, h, -Math.PI / 2);
    geo.scale(a, b, c);
    return join(p, m, geo, x, y, z, r);
  }
  // Rows: elevation, half width, half depth, centre X/Z. Optional warp
  // controls hems, gathers, seams and asymmetric caps in local space.
  function loft(p, m, rows, n = 16, warp = null, exponent = 1, portrait = false) {
    const positions = [],
      uvs = [],
      idx = [],
      stride = n + 1;
    for (let j = 0; j < rows.length; j++) {
      const [height, w, d, cx = 0, cz = 0] = rows[j];
      for (let i = 0; i <= n; i++) {
        const a = tau * (i / n - 0.5),
          u = Math.sin(a),
          v = Math.cos(a);
        const q = { x: cx + w * pow(u, exponent), y: height, z: cz + d * pow(v, exponent) };
        if (warp) warp(q, a, j, u, v);
        positions.push(q.x, q.y, q.z);
        // Allocate the central 80% of the portrait to the front hemisphere.
        const s = Math.abs(a) / Math.PI;
        uvs.push(
          portrait ? 0.5 + Math.sign(a) * (s <= 0.5 ? 0.8 * s : 0.3 + 0.2 * s) : i / n,
          portrait ? 0.5 + height / (portrait * 2) : j / (rows.length - 1),
        );
        const k = j * stride + i;
        if (j && i) idx.push(k - stride - 1, k - stride, k, k - stride - 1, k, k - 1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const norm = geo.attributes.normal;
    for (let i = 0; i < norm.count; i += stride) {
      const v = new T.Vector3()
        .fromBufferAttribute(norm, i)
        .add(new T.Vector3().fromBufferAttribute(norm, i + n))
        .normalize();
      for (const k of [i, i + n]) norm.setXYZ(k, v.x, v.y, v.z);
    }
    const piece = join(p, m, geo);
    if (portrait) piece.userData.isFaceMesh = true;
    return piece;
  }
  function cord(p, m, points, r, steps = 10, sides = 5) {
    const curve = new T.CatmullRomCurve3(points.map((a) => new T.Vector3(...a)));
    return join(p, m, new T.TubeGeometry(curve, steps, r, sides, false));
  }
  function band(p, m, y, w, d, h, z = 0, x = 0, n = 18, warp = null, k = 1) {
    return loft(
      p,
      m,
      [
        [y - h / 2, w * 0.92, d * 0.92, x, z],
        [y - h * 0.36, w, d, x, z],
        [y + h * 0.36, w, d, x, z],
        [y + h / 2, w * 0.92, d * 0.92, x, z],
      ],
      n,
      warp,
      k,
    );
  }
  function disc(p, m, x, y, z, r, d = 0.018, s = 1, n = 14) {
    const geo = new T.CylinderGeometry(r, r, d, n);
    geo.rotateX(Math.PI / 2);
    geo.scale(1, s, 1);
    return join(p, m, geo, x, y, z);
  }
  const body = rig.bodyGroup,
    head = rig.headGroup;
  body.add(head, rig.leftArm, rig.rightArm, rig.leftLeg, rig.rightLeg);
  return {
    fabric,
    metal: (c) => fabric(c, 0, alloy, { metallic: .73, roughness: .28 }),
    glass: (c, radiance=0) => fabric(c, 0, null, { metallic: .22, roughness: .16, radiance }),
    leather: c => fabric(c, 0, cloth, { roughness: .41, sheen: .1 }),
    fibre: (c, l = 0.013) => fabric(c, l, hair, { roughness: .56, sheen: .83 }),
    group,
    join,
    ball,
    loft,
    cord,
    band,
    disc,
    body,
    head,
  };
}
