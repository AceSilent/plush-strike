// Executed only in a temporary, offline headless Canvas page. No game loop or GPU.
import { Matrix3, Vector2, Vector3, RepeatWrapping, ClampToEdgeWrapping, DoubleSide } from 'three';
import { createPlushCharacter, ZOMBIE_ARCHETYPES } from '../src/characters.js';
import { costume } from '../web/wardrobe.js';

const wrap = mode => {
  if (mode === RepeatWrapping) return 10497;
  if (mode === ClampToEdgeWrapping) return 33071;
  throw new Error('Unsupported canvas wrap mode');
};

export function capture(name) {
  const look = name.startsWith('web_') ? name.slice(4) : undefined;
  const rig = look ? costume(look) : createPlushCharacter(Object.hasOwn(ZOMBIE_ARCHETYPES, name)
    ? { isZombie: true, zombieType: name }
    : { archetype: name });
  if (rig.isCustomGLB) throw new Error('Unexpected external model');
  // Overall size belongs to the actor. Bake the authored rest rotation of each limb
  // into the points, so the joint rotations can all start at identity.
  rig.bodyGroup.scale.setScalar(1);
  rig.root.updateMatrixWorld(true);
  const nodes = new Map(Object.entries({
    body: rig.bodyGroup, head: rig.headGroup, leftArm: rig.leftArm, rightArm: rig.rightArm,
    leftLeg: rig.leftLeg, rightLeg: rig.rightLeg,
    ...(look ? { eyes: rig.eyes } : {}),
    ...(look && rig.smile ? { smile: rig.smile } : {}),
    ...(look && rig.hairSwing ? { hairSwing: rig.hairSwing } : {}),
  }).map(([joint, group]) => [group, {
    joint, pivot: group.getWorldPosition(new Vector3()).toArray(), batches: [],
  }]));
  if (look) {
    for (const [group, part] of nodes) {
      // Only the wardrobe uses nested pivots. Preserve legacy six-node files.
      if (group === rig.bodyGroup) continue;
      const parent = nodes.get(group.parent);
      if (!parent) throw new Error('Missing wardrobe parent: ' + part.joint);
      part.parent = parent.joint;
    }
  }
  const textures = new Map();
  function texture(map) {
    if (!map) return undefined;
    if (!map.isCanvasTexture) throw new Error('Expected a local canvas');
    if (!textures.has(map)) {
      map.updateMatrix();
      textures.set(map, {
        index: textures.size, wrapS: wrap(map.wrapS), wrapT: wrap(map.wrapT),
        png: map.image.toDataURL('image/png').split(',')[1],
      });
    }
    return textures.get(map).index;
  }

  let floor = Infinity, faces = 0;
  const point = new Vector3(), normal = new Vector3(), tex = new Vector2();
  const round = n => Math.round(n * 1e6) / 1e6;
  rig.bodyGroup.traverseVisible(mesh => {
    if (!mesh.isMesh || mesh.userData.isFurShell || mesh.geometry.type === 'RingGeometry') return;
    let parent = mesh.parent;
    while (!nodes.has(parent)) parent = parent.parent;
    const part = nodes.get(parent);
    const { geometry, matrixWorld, material: m } = mesh;
    const { position, normal: n, uv } = geometry.attributes;
    if (!m.color || m.vertexColors || mesh.isInstancedMesh || matrixWorld.determinant() <= 0 ||
        !position || !n || !uv) throw new Error('Unhandled art in ' + name);
    const face = !!mesh.userData.isFaceMesh;
    if (face && (!m.map || part.joint !== 'head')) throw new Error('Missing portrait');
    if (face) faces++;
    const shell = look ? mesh.userData.pileLength > 0 : mesh.children.some(child => child.userData.isFurShell);
    const sheen = m.userData.sheen ?? m.sheen ?? (shell ? .55 : 0);
    // Echo adds microfibre fuzz to the fabric BRDF. The full Three.js sheen
    // on top of it washes out the dyes under moonlight, especially dark cloth.
    const fabricSheen = shell ? sheen * .12 : sheen;
    const glow = look && m.emissive?.getHex() ? 0 : m.userData.radiance ?? 0;
    const finish = {
      texture: texture(m.map), metallic: m.metalness ?? 0, roughness: m.roughness ?? .8,
      sheen: (m.sheenColor?.toArray() ?? [1, 1, 1]).map(x => round(x * fabricSheen)),
      sheenRoughness: m.sheenRoughness ?? .7, fuzz: shell ? (face ? .22 :
        look ? round(Math.min(.55,.15 + 18 * mesh.userData.pileLength)) : .53) : 0,
      emissive: m.color.toArray().map((c,i) => round(Math.min(1, c * glow +
        (m.emissive?.toArray()[i] ?? 0) * (m.emissiveIntensity ?? 1)))),
      doubleSided: m.side === DoubleSide, face,
    };
    const vertices = [], indices = [];
    const nm = new Matrix3().getNormalMatrix(matrixWorld);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(matrixWorld);
      normal.fromBufferAttribute(n, i).applyNormalMatrix(nm);
      floor = Math.min(floor, point.y);
      tex.fromBufferAttribute(uv, i);
      if (m.map) tex.applyMatrix3(m.map.matrix);
      vertices.push(round(point.x - part.pivot[0]), round(point.y - part.pivot[1]), round(point.z - part.pivot[2]),
        round(normal.x), round(normal.y), round(normal.z), round(tex.x), round(m.map?.flipY ? 1 - tex.y : tex.y),
        ...m.color.toArray().map(round));
    }
    for (let i = 0; i < (geometry.index?.count ?? position.count); i++) indices.push(geometry.index?.getX(i) ?? i);
    part.batches.push({ finish, vertices, indices });
  });
  // The tide and moth faces are entirely modeled, including the embroidery.
  const portraits = look === 'mother' || look === 'phantom' ? 0 : 1;
  if (faces !== portraits) throw new Error('Unexpected portrait count for ' + name);
  const parts = [...nodes.values()];
  for (const part of parts) {
    part.pivot[1] -= floor;
    part.pivot = part.pivot.map(round);
    if (!part.batches.length) throw new Error('Empty joint ' + part.joint);
  }
  return { name, parts, textures: [...textures.values()] };
}
