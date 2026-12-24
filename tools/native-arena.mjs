// Offline surface pass. The level factories are the sole source of transforms,
// colours, collision solids and IDs. No layout data lives in the mesh builder.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import sharp from 'sharp';
import { Color, Quaternion, Vector3 } from 'three';
import { grit, lightVolume } from '../web/courtyard-light.js';

const sat = n => Math.min(1,Math.max(0,n));
const smooth = (a,b,n) => {
  const t = sat((n-a)/(b-a));
  return t*t*(3-2*t);
};
const fract = n => n-Math.floor(n);
const dye = n => Math.round(sat(n)*255);
const angle = 2*Math.PI;

// Use the browser's seeded, periodic noise fields. Carve the same pores and
// shallow bedding planes into all three PBR maps so they move together in light.
async function stoneMaps(night, courses) {
  const {data, width:n} = grit().image;
  const rgb = Buffer.alloc(n*n*3), surface = Buffer.alloc(n*n*3), normal = Buffer.alloc(n*n*3);
  const height = new Float32Array(n*n);
  const at = (x,y) => (x+n)%n + (y+n)%n*n;
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const i = at(x,y), k = 4*i;
    const haze = data[k]/255-.5, grain = data[k+1]/255-.5, dust = data[k+2]/255-.5;
    const fleck = data[4*at(x*3,y*3)+1]/255-.5;
    const pit = smooth(.21,.39,grain + dust*.23);
    const u = x/n, v = y/n;
    const bedding = Math.sin(angle*(u+(night ? 5 : 12)*v) + 2.6*haze + .33*grain);
    const flaw = Math.abs(.7*haze + .2*grain + .027*bedding);
    const seam = (1-smooth(.005, night ? .03 : .021,flaw))*smooth(-.1,.23,fleck);
    let joint = 0, lip = 0;
    if (courses) {
      // Uneven bonded stone courses for tall walls. Slabs, voussoirs and
      // coloured reliefs get the uncut version so their authored edges read.
      const row = v*4+.032*grain+.013*fleck+.036*haze;
      const col = u*2+.5*(Math.floor(row)&1)+.017*grain+.015*haze;
      const d = Math.min(Math.abs(row-Math.round(row)),2*Math.abs(col-Math.round(col)));
      joint = 1-smooth(.004,.035,d);
      lip = (1-smooth(.029,.08,d))*(1-joint);
    }
    const streak = bedding*(night ? .017 : .024);
    const tone = .866 + .41*haze + .34*grain + .12*dust + .14*fleck + streak
      - .13*pit - .12*seam - .24*joint + .072*lip;
    rgb[3*i] = dye(tone+(night ? .061 : -.018)*haze);
    rgb[3*i+1] = dye(tone-(night ? 0 : .012));
    rgb[3*i+2] = dye(tone+(night ? -.023 : .115)*haze-(night ? 0 : .042));
    surface[3*i] = 255;
    surface[3*i+1] = dye(.86 + .23*grain + .25*haze - .16*lip + .17*joint + .12*pit);
    surface[3*i+2] = 255;
    height[i] = .71*grain + .53*haze + .14*dust + .32*fleck + streak
      - .25*pit - .23*seam - joint*1.7 - lip*.29;
  }
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const j = 3*at(x,y);
    const dx = (height[at(x-1,y)]-height[at(x+1,y)])*.94;
    const dy = (height[at(x,y-1)]-height[at(x,y+1)])*.94;
    const inv = .5 / Math.hypot(dx,dy,1);
    normal[j] = dye(.5+dx*inv);
    normal[j+1] = dye(.5+dy*inv);
    normal[j+2] = dye(.5+inv);
  }
  return Promise.all([rgb,normal,surface].map(async bytes => ({
    png: await sharp(bytes,{raw:{width:n,height:n,channels:3}}).png().toBuffer(),
    wrapS:10497, wrapT:10497,
  })));
}

// Sample in front of a surface, not in the solid itself. Keep the muted
// bounce local to footings, stair cheeks, underpasses and lamp recesses.
function ambient(volume, p, normal) {
  const {width:w, height:h, depth:d, data} = volume;
  const x = (p.x + .24*normal.x + w/8)*4 - .5;
  const z = (p.z + .24*normal.z + h/8)*4 - .5;
  const y = (p.y + .19*normal.y + .16)*3 - .5;
  const i = Math.floor(x), j = Math.floor(z), k = Math.max(0,Math.floor(y));
  if (i<0 || j<0 || i+1>=w || j+1>=h || k+1>=d) return [0,0];
  let warm = 0, shade = 0;
  for (let a=0; a<2; a++) for (let b=0; b<2; b++) for (let c=0; c<2; c++) {
    const t = (1-Math.abs(x-i-a))*(1-Math.abs(z-j-b))*(1-Math.abs(Math.max(0,y)-k-c));
    const offset = 4*(i+a + (j+b+(k+c)*h)*w);
    warm += t*data[offset];
    shade += t*data[offset+1];
  }
  return [warm/255,shade/255];
}

const local = new Vector3(), face = new Vector3(), normal = new Vector3();
const xAxis = new Vector3(), yAxis = new Vector3();

// The face grid contains both tangent lines of each bevel. Neighbouring
// faces meet at the same rounded edge; no overlapping decal or z offset.
function samples(size, r, step, worn) {
  const half = size*.5;
  if (!r) return [-half,half];
  const inner = half - r;
  const edge = worn && size > 8*r ? Math.min(.11,size*.24) : r;
  const extent = half-edge, count = Math.max(1,Math.ceil(2*extent/step));
  const result = [-half];
  if (edge>r) result.push(-inner);
  for (let j=0; j<=count; j++) result.push(extent*(2*j/count-1));
  if (edge>r) result.push(inner);
  result.push(half);
  return result;
}

function buildBox(materials, spec, pose, volume, night, village) {
  const {color,id} = spec;
  const [x,y,z,qx,qy,qz,qw,...size] = pose;
  const rot = new Quaternion(qx,qy,qz,qw).normalize(), center = new Vector3(x,y,z);
  const [max,mid,min] = [...size].sort((a,b)=>b-a);
  const paving = village ? village.isDeck(color) : y<0 && size[1]<.12 && size[0]>1 && size[2]>1;
  const brass = color===0xe7a73b || color===0xd29a57;
  // Keep fine brass fillets and very thin reliefs on simple quads. Thick
  // coping, stair treads and paving carry the silhouette and bevel budget.
  const r = !paving && (min < .105 || mid < .185 || max*mid < .51) ? 0 :
    Math.min(paving ? .019 : .032, min*.18, max*.043);
  const base = new Color(color);
  const shade = fract(id*.38196601);
  const drift = .972+.056*shade;
  const u0 = fract(id*.754877666), v0 = fract(id*.56984029);
  for (let axis=0;axis<3;axis++) for (const sign of [-1,1]) {
    face.set(0,0,0).setComponent(axis,sign).applyQuaternion(rot);
    // Only skip buried undersides. The village footbridges have a live path below.
    if (paving && y<0 && face.y<-.9) continue;
    const i = (axis+1)%3, j = (axis+2)%3;
    const u = size[i], v = size[j];
    const courses = !brass && min>.15 && Math.abs(face.y)<.05 && size[1]>1.1 &&
      Math.min(u,v)>.94 && Math.max(u,v)>1.57 && Math.abs(qx)+Math.abs(qz)<.01;
    const layer = village?.layer(color,size,face);
    const batch = materials[layer?.batch ?? (courses ? 1 : brass ? 2 : 0)];
    const { vertices, indices } = batch;
    const worn = Math.min(u,v)>.51 && Math.max(u,v)>1;
    const step = !worn ? Infinity : layer?.spacing ?? (paving ? .68 : face.y>.8 ? 1.26 : 1.98);
    const xs = samples(u,r,step,worn), ys = samples(v,r,step,worn);
    const start = vertices.length/11;
    // Orient courses vertically on every compass wall and project them in
    // metres. Floor stones use individual rotations of the same continuous tile.
    xAxis.set(0,0,0).setComponent(i,1).applyQuaternion(rot);
    yAxis.set(0,0,0).setComponent(j,1).applyQuaternion(rot);
    const vertical = Math.abs(xAxis.y)>Math.abs(yAxis.y);
    const period = courses ? 2.88 : paving ? 2.53+.28*shade : 2.47;
    for (const [b,t] of ys.entries()) for (const [a,s] of xs.entries()) {
      local.set(0,0,0).setComponent(axis,sign*size[axis]*.5).setComponent(i,s).setComponent(j,t);
      normal.set(0,0,0).setComponent(axis,sign);
      const edgeU = a===0 || a===xs.length-1, edgeV = b===0 || b===ys.length-1;
      const rim = Number(edgeU)+Number(edgeV);
      if (rim && r) {
        const delta = r*(1-1/Math.sqrt(1+rim));
        local.setComponent(axis,local.getComponent(axis)-sign*delta);
        if (edgeU) local.setComponent(i,s-Math.sign(s)*delta);
        if (edgeV) local.setComponent(j,t-Math.sign(t)*delta);
        if (edgeU) normal.setComponent(i,Math.sign(s)*.83);
        if (edgeV) normal.setComponent(j,Math.sign(t)*.83);
        normal.normalize();
      }
      local.applyQuaternion(rot).add(center);
      normal.applyQuaternion(rot);
      const [warm,occlusion] = ambient(volume,local,face);
      const sizeGate = smooth(.08,.49,Math.min(u,v));
      const joint = rim && r ? sizeGate : 0;
      const polished = !rim && worn && r && (a===1||b===1||a===xs.length-2||b===ys.length-2);
      const wet = (1-Math.abs(face.y))*Math.exp(-Math.max(0,local.y)*4);
      const intensity = drift*(brass ? 1.19 : 1.29) * (1-.86*occlusion) *
        (1-.39*joint + (polished ? .136 : 0)) * (1-wet*.28);
      const abrasion = polished ? .019 : 0;
      if (layer) {
        village.vertex(vertices,layer,local,face,normal,base,intensity,abrasion,occlusion,y);
      } else {
        const su = (vertical ? t : s)/period+u0;
        const sv = courses ? local.y/period : (vertical ? s : t)/period+v0;
        vertices.push(local.x,local.y,local.z,normal.x,normal.y,normal.z,su,sv,
          sat(base.r*intensity*(1+.11*warm)+abrasion),
          sat(base.g*intensity*(1+.04*warm)+abrasion*.78),
          sat(base.b*intensity*(1-.08*warm)+abrasion*(night ? .97 : .55)));
      }
      if (a && b) {
        const k = start+b*xs.length+a, l = k-xs.length;
        if (sign>0) indices.push(l-1,l,k,l-1,k,k-1);
        else indices.push(l-1,k,l,l-1,k-1,k);
      }
    }
  }
}

async function bake(arena, night, name = night ? 'manor' : 'courtyard', village) {
  const textures = village?.textures ?? (await Promise.all([stoneMaps(night,false),stoneMaps(night,true)])).flat();
  const batches = village?.batches ?? [0,3,0].map((texture,i) => ({
    finish:{texture, normal:texture+1, surface:texture+2, metallic:i===2 ? .33 : .008,
      roughness:i===2 ? .61 : night ? .79 : .94, sheen:[0,0,0], sheenRoughness:.65,
      fuzz:0, emissive:[0,0,0], doubleSided:false},
    vertices:[],indices:[],
  }));
  const field = lightVolume(arena,night), ids = [];
  arena.draw((spec,pose) => {
    const masonry=(spec.id>=26500&&spec.id<29500)||(spec.id>=30005&&spec.id<36800);
    if (!masonry || spec.mesh!=='cube' || spec.glow) return;
    const [x,y,z] = pose;
    const extent=(arena.halfExtent??18)+3;
    if (Math.abs(x)>extent || Math.abs(z)>extent || (y<-.1 && !village?.isDeck(spec.color))) return;
    const [long,short] = pose.slice(7).sort((a,b)=>b-a);
    if (village ? long*short<.025 || short<.02 : long*short<.125 || short<.05) return;
    ids.push(spec.id);
    buildBox(batches,spec,pose,field.image,night,village);
  });
  field.dispose();
  assert(ids.length>500 && new Set(ids).size===ids.length);
  if (village) {
    // Detect palette drift even when many small window and railing parts remain.
    for (const batch of batches) assert(batch.indices.length, 'Missing village layer '+batch.finish.texture);
  }
  return {name,ids,textures,parts:[{joint:name,pivot:[0,0,0],batches:batches.filter(b=>b.indices.length)}]};
}

export async function* nativeArenas(project) {
  // The archival asset test exercises a clean copy of the first three factories.
  // Keep it independent of both village files.
  const village = existsSync(join(project,'echo/silent-village.ts'));
  const town = existsSync(join(project,'echo/harbor.ts'));
  const bundled = await build({
    absWorkingDir:project, bundle:true, write:false, platform:'node',format:'esm',
    stdin:{resolveDir:project,contents:
      "export {bellStreet} from './echo/bell-street.ts'; export {sunCourt} from './echo/sun-court.ts'; export {moonHouse} from './echo/moon-house.ts';" +
      (village ? "export {silentVillage} from './echo/silent-village.ts';" : '') +
      (town ? "export {harbor} from './echo/harbor.ts';" : '')},
  });
  const {sunCourt,moonHouse,bellStreet,silentVillage,harbor} = await import('data:text/javascript;base64,' +
    Buffer.from(bundled.outputFiles[0].contents).toString('base64'));
  yield await bake(sunCourt,false);
  yield await bake(moonHouse,true);
  yield await bake(bellStreet,true,'street');
  if (village) {
    const { villageSurfaces } = await import('./village-material.mjs');
    yield await bake(silentVillage,true,'village',await villageSurfaces(silentVillage));
  }
  if (town) {
    const { harborMesh } = await import('./harbor-mesh.mjs');
    yield await harborMesh(harbor);
  }
}
