import { attention, type Attention } from './attention.ts';
import { matchArena } from './classic.ts';
import { math, SPHERE, type Entity, type Scene, type SceneGraph } from '../.echo/sdk.ts';
import manifest from '../.echo/native/assets/manifest.json';
import type { View } from './game.ts';
import { violetCast } from './native-violet.ts';
import { standIn } from './stand-in.ts';
import { portraitCast, portraits } from './portrait-cast.ts';

// Keep the first Tripo model for the independent lab and study views.
export const models = [manifest.dolls.violet,...portraits];
const pitch = (angle: number) => ({x: Math.sin(angle / 2), y: 0, z: 0, w: Math.cos(angle / 2)});
const yaw = (angle: number) => ({x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2)});
const roll = (angle: number) => ({x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2)});
const smooth = (x: number, lo: number, hi: number) => {
  const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
  return t*t*(3-2*t);
};

type Part = typeof standIn['body' | 'head' | 'arm' | 'leg'];

function bind(graph: SceneGraph) {
  const root = graph.create();
  const nodes: Entity[] = [root];
  const meshes: Entity[] = [];
  function joint(parent: Entity, part: Part, side = 1) {
    const bone = graph.create(parent), mesh = graph.create(bone);
    nodes.push(bone, mesh);
    meshes.push(mesh);
    const [x,y,z] = part.center, [a,b,c] = part.radius;
    graph.setTransform(mesh, {x,y,z}, math.IDENTITY, {x:2*a,y:2*b,z:2*c});
    const [dx,dy,dz] = part.pivot;
    const pivot = {x:side*dx,y:dy,z:dz};
    return {bone,turn:(q: math.Quat, scale?: math.Vec3) => graph.setTransform(bone,pivot,q,scale)};
  }
  const {bone:torso,turn:body} = joint(root,standIn.body);
  const head = joint(torso,standIn.head).turn;
  const limbs = [-1,1].map(side => ({
    side, leg:joint(torso,standIn.leg,side).turn, arm:joint(torso,standIn.arm,side).turn,
  }));
  let tint = -1, glow = -1;
  function shade(color: number, emissive: number) {
    if (color === tint && emissive === glow) return;
    tint = color;
    glow = emissive;
    for (const entity of meshes) graph.MeshRenderer.set(entity,{shape:SPHERE,color,emissive});
  }
  function dispose() {
    // SceneGraph.destroy detaches children rather than freeing them.
    for (let i=nodes.length-1;i>=0;i--) graph.destroy(nodes[i]!);
  }
  return {root,body,head,limbs,shade,dispose};
}

type Doll = ReturnType<typeof bind>;

function pose(doll: Doll, v: View, id: number, skin: number,
              stride: number, lean: number, flash: number, reaching: boolean, look?: Attention) {
  const index = id === 0 ? 0 : id - 40;
  const member = v.match?.members[index];
  const time = v.tick / 60, wave = Math.sin(time * 1.9 + index * 1.37);
  const hit = member ? member.flash / 6 : flash;
  const infected = skin >= 4 && skin <= 6;
  const remaining = infected ? member?.change ?? 0 : 0;
  const age = 1 - Math.min(1, remaining / (skin === 4 ? 39 : 47));
  const fold = smooth(age,0,.19) - smooth(age,.24,.52);
  const flare = smooth(age,.22,.47) - smooth(age,.58,1);
  const stretch = .087*flare - .14*fold;
  const swing = Math.sin(Math.PI * (member?.swing ?? 0) / 21);
  doll.shade(infected ? standIn.green : standIn.blue,hit > .25 ? 0x6e291d : flare > .12 ? 0x125665 : 0);
  doll.body(math.qmul(pitch(lean + .105*fold - .066*flare - (look?.lean??0)),
    math.qmul(yaw(look?.twist??0),roll(.068*stride))),
    {x:1-.48*stretch,y:1+stretch,z:1});
  doll.head(math.qmul(yaw(.035*wave+(look?.yaw??0)), math.qmul(
    pitch(.165*fold-.091*flare-.6*lean-.06*hit+(look?.pitch??0)+.52*(look?.lean??0)),roll(-.038*stride))));
  for (const {leg,arm,side} of doll.limbs) {
    leg(pitch(-.5*stride*side - .5*lean));
    const angle = infected ? (swing > 0 ? -.35 - (side > 0 ? 1.45 : 1.3)*swing : -.25 - .22*stride*side)
      : reaching ? (side > 0 ? -1.18 : -.78) : .34*stride*side;
    arm(math.qmul(pitch(angle - .66*fold - .49*flare), roll(side*.36*flare)));
  }
}

export function cast(scene: Scene, graph: SceneGraph) {
  let detailed: ReturnType<typeof violetCast> | undefined;
  const dolls = new Map<number,Doll>();
  const seen = new Set<number>();
  const notice = attention();
  const actors=portraitCast(scene,graph);
  function draw(v: View, id: number, skin: number, x: number, y: number, z: number, facing: number, size: number,
                lift: number, stride: number, lean: number, flash: number, reaching: boolean) {
    const m=v.match,p=m?.members[id===0?0:id-40];
    const look=m&&p?notice(p,m.members,matchArena(m).blocks,v.tick/60,m.stage,m.round):undefined;
    if(m){
      actors.draw(v,id,skin,x,y,z,facing,size,lift,stride,lean,flash,reaching,look);
      return;
    }
    if(id===0 && skin===0){
      detailed ??= violetCast(scene,manifest.dolls.violet);
      detailed.draw({id,x,y,z,facing,size,lift,stride,lean,flash,reaching,look});
      return;
    }
    let doll = dolls.get(id);
    if (!doll) {
      doll = bind(graph);
      dolls.set(id,doll);
    }
    seen.add(id);
    graph.setTransform(doll.root, {x,y:y+lift,z}, yaw(facing),
      {x:skin===4 ? size*standIn.motherWidth : size,y:size,z:size});
    pose(doll,v,id,skin,stride,lean,flash,reaching,look);
  }
  return (v: View, figures?: readonly (readonly (number | boolean)[])[]) => {
    seen.clear();
    if (figures) {
      for (const row of figures) {
        draw(v,Number(row[0]),Number(row[1]),Number(row[2]),Number(row[3]),Number(row[4]),Number(row[5]),
          Number(row[6]),Number(row[7]),Number(row[8]),Number(row[9]),Number(row[10]),row[11] === true);
      }
    } else {
      if (!v.lens?.first) {
        const step = Math.sin(v.tick * .21) * Math.min(1,v.speed / 4);
        draw(v,0,0,v.px,v.feetY,v.pz,Math.atan2(v.facing.x,v.facing.z),1.09,.038*step*step,step,v.dashing?.22:.05,0,true);
      }
      for (const m of v.mutants) {
        const step = Math.sin(v.tick * .2 + m.id) * Math.min(1,m.speed / 3);
        draw(v,40+m.id,4+m.id%3,m.x,m.y,m.z,Math.atan2(m.forward.x,m.forward.z),
          [1.27,1.21,1.14][m.id%3]! * Math.max(.01,1-m.dissolve),.025*step*step,step,.085,m.flash,false);
      }
    }
    actors.end();
    const grips=detailed?.submit(v);
    for (const [id,doll] of dolls) if (!seen.has(id)) {
      doll.dispose();
      dolls.delete(id);
    }
    return grips;
  };
}
