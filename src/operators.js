import * as THREE from 'three';
import { createPlushMaterial, getBadgeTexture } from './textures.js';

export const operators = {
  kestrel: { hair: 0xe1b472, jacket: 0x27394d, trim: 0x829db6 },
  rook: { hair: 0x392733, jacket: 0x172833, trim: 0x607984 },
  sable: { hair: 0x853e30, jacket: 0x324756, trim: 0x8b9da9 },
};
export const operatorId = (id) => id.replace(/_b$/, '');

export function uniform(id, track) {
  const def = operators[operatorId(id)];
  const sand = id.endsWith('_b');
  const mat = (color) => track(createPlushMaterial({ color }));
  return [
    mat(sand ? 0x725739 : def.jacket),
    mat(sand ? 0xbd9761 : def.trim),
    mat(sand ? 0x584937 : 0x28313e),
    mat(0x191a20),
    mat(0x212327),
  ];
}

function tailor(track) {
  const mat = (color) => track(createPlushMaterial({ color }));
  function stitch(group, material, geo, x, y, z, tilt = 0) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.rotation.z = tilt;
    group.add(mesh);
    return mesh;
  }
  function oval(group, material, x, y, z, w, h, d, tilt = 0) {
    const mesh = stitch(group, material, new THREE.SphereGeometry(1, 16, 12), x, y, z, tilt);
    mesh.scale.set(w, h, d);
    return mesh;
  }
  const patch = (group, material, x, y, z, w, h, d, tilt = 0) =>
    stitch(group, material, new THREE.BoxGeometry(w, h, d), x, y, z, tilt);
  return { mat, oval, patch };
}

export function outfit({ headGroup: head, bodyGroup: body, leftArm, rightArm }, id, track) {
  const { mat, oval, patch } = tailor(track);
  const who = operatorId(id),
    def = operators[who],
    sand = id.endsWith('_b');
  const hair = mat(def.hair),
    ink = mat(0x161c22),
    gold = mat(0xe2b362);
  const main = mat(sand ? 0x725437 : def.jacket),
    light = mat(sand ? 0xd4af7a : def.trim);
  const accent = mat(sand ? 0x922e24 : 0x2f648b);
  const cap = mat(sand ? 0xa57e51 : 0x192938);
  // Keep face, fringe and silhouette consistent across team variants.
  oval(head, hair, 0, 0.047, -0.108, 0.424, 0.38, 0.345);
  for (const s of [-1, 1]) {
    oval(head, hair, s * 0.328, -0.041, 0.133, 0.087, who === 'kestrel' ? 0.219 : 0.276, 0.15, s * -0.13);
    oval(head, hair, s * 0.263, 0.108, 0.257, 0.069, 0.162, 0.081, s * 0.38);
    if (who === 'sable') {
      for (let j = 0; j < 5; j++)
        oval(head, hair, s * (0.373 + 0.017 * (j % 2)), -0.127 - j * 0.075, 0.06, 0.056, 0.071, 0.07, s * 0.29);
      oval(head, accent, s * 0.377, -0.39, 0.062, 0.062, 0.023, 0.077);
    }
  }
  for (let j = -2; j <= 2; j++)
    oval(head, hair, 0.081 * j, 0.195 + 0.013 * j, 0.289 - 0.016 * j * j, 0.068, 0.12, 0.061, -0.57);
  if (who === 'rook') {
    oval(head, hair, 0.073, 0.21, -0.375, 0.146, 0.197, 0.184);
    oval(head, hair, 0.185, 0.01, -0.442, 0.115, 0.294, 0.124, 0.41);
  }
  if (!sand && who === 'kestrel') {
    oval(head, cap, 0.018, 0.294, -0.015, 0.438, 0.166, 0.393, 0.13);
    oval(head, ink, 0, 0.225, 0.004, 0.396, 0.054, 0.379);
    oval(head, gold, -0.14, 0.27, 0.35, 0.049, 0.05, 0.013);
    patch(head, main, -0.14, 0.27, 0.366, 0.045, 0.013, 0.009);
  } else if ((sand && who === 'rook') || (!sand && who === 'sable')) {
    oval(head, cap, 0, 0.265, -0.026, 0.404, 0.164, 0.384);
    oval(head, ink, 0, 0.198, 0.235, 0.364, 0.025, 0.25).rotation.x = 0.13;
    oval(head, main, 0, 0.216, 0.232, 0.37, 0.028, 0.249).rotation.x = 0.13;
    patch(head, gold, 0, 0.291, 0.355, 0.097, 0.019, 0.014);
  } else if (sand && who === 'sable') {
    oval(head, accent, 0, 0.239, -0.017, 0.413, 0.138, 0.4);
    oval(head, main, 0, 0.327, -0.046, 0.325, 0.101, 0.317);
    oval(head, accent, 0.4, 0.137, -0.159, 0.094, 0.081, 0.095);
    oval(head, accent, 0.434, -0.008, -0.139, 0.049, 0.189, 0.055, 0.19);
  } else {
    oval(head, cap, 0, 0.226, -0.033, 0.429, 0.251, 0.417);
    oval(head, ink, 0, 0.192, -0.003, 0.451, 0.061, 0.429);
    for (const s of [-1, 1]) {
      oval(head, ink, s * 0.139, 0.261, 0.338, 0.164, 0.085, 0.058, s * 0.091);
      const lens = oval(head, mat(0x344857), s * 0.139, 0.261, 0.369, 0.131, 0.061, 0.043, s * 0.091);
      lens.userData.noFur = true;
      oval(head, light, s * 0.141 - 0.026, 0.279, 0.411, 0.061, 0.007, 0.008, 0.28);
    }
  }
  for (const s of [-1, 1]) {
    if (who !== 'sable') {
      oval(head, ink, s * 0.403, -0.012, 0.028, 0.063, 0.126, 0.107);
      oval(head, main, s * 0.443, -0.008, 0.022, 0.04, 0.091, 0.079);
    }
    oval(body, ink, s * 0.176, 0.618, 0.203, 0.086, 0.18, 0.08, -s * 0.28);
    oval(body, main, s * 0.162, 0.465, 0.283, 0.114, 0.096, 0.065);
    patch(body, light, s * 0.162, 0.485, 0.346, 0.141, 0.02, 0.008);
    oval(s < 0 ? leftArm : rightArm, main, s * 0.018, -0.022, 0.009, 0.122, 0.087, 0.131);
  }
  oval(body, ink, 0, 0.36, 0.007, 0.34, 0.061, 0.308);
  patch(body, light, 0, 0.36, 0.322, 0.099, 0.057, 0.02);
  if (sand) {
    oval(body, accent, 0, 0.77, 0.015, 0.364, 0.095, 0.342);
    oval(body, accent, -0.148, 0.659, 0.295, 0.052, 0.14, 0.039, -0.33);
    patch(body, ink, 0.02, 0.574, 0.329, 0.048, 0.548, 0.025, -0.92);
  } else {
    patch(body, main, 0, 0.59, 0.303, 0.364, 0.19, 0.059);
    for (let i = 0; i < 3; i++) patch(body, ink, 0, 0.525 + i * 0.043, 0.341, 0.276, 0.018, 0.016);
  }
  const badge = new THREE.MeshBasicMaterial({
    map: getBadgeTexture(sand ? 'DUNE' : 'NIGHT', sand ? '#60281e' : '#1b2534', '#fbf3d8', '#b19a69'),
  });
  patch(body, badge, 0.044, 0.659, 0.355, 0.19, 0.068, 0.017);
}

export function infectedOutfit({ headGroup: head, bodyGroup: body }, type, track) {
  const { mat, oval, patch } = tailor(track);
  const ink = mat(0x271c32),
    ivory = mat(0xe6dce1),
    wine = mat(0x8e2249);
  if (type === 'phantom') {
    oval(head, ink, 0, 0.092, -0.132, 0.433, 0.351, 0.325);
    for (const s of [-1, 1]) {
      oval(head, ink, s * 0.359, -0.041, 0.108, 0.086, 0.234, 0.141, s * 0.156);
      oval(head, ink, s * 0.293, 0.147, 0.226, 0.072, 0.174, 0.099, s * 0.344);
      oval(head, wine, s * 0.348, 0.127, -0.194, 0.107, 0.104, 0.098);
    }
    oval(head, ivory, 0.01, 0.337, -0.036, 0.285, 0.108, 0.286, -0.19);
    patch(head, wine, 0.027, 0.358, 0.236, 0.093, 0.09, 0.021, 0.785);
    oval(body, ivory, 0, 0.568, 0.026, 0.324, 0.247, 0.317);
    for (const s of [-1, 1]) oval(body, wine, s * 0.063, 0.69, 0.331, 0.099, 0.043, 0.032, s * 0.4);
    oval(body, ink, 0, 0.439, 0.041, 0.329, 0.045, 0.307);
  } else {
    for (const s of [-1, 1]) {
      oval(body, mat(0x467a37), s * 0.36, 0.702, 0.003, 0.177, 0.179, 0.196);
      patch(body, ink, s * 0.199, 0.606, 0.295, 0.087, 0.391, 0.048, s * -0.299);
      patch(body, mat(0x85966b), s * 0.194, 0.596, 0.329, 0.104, 0.041, 0.02, s * -0.299);
    }
    oval(body, ink, 0, 0.346, 0.014, 0.392, 0.078, 0.322);
    patch(body, mat(0x96664a), 0, 0.35, 0.344, 0.149, 0.087, 0.032);
  }
}
