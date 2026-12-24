import {
  BOX, CYLINDER, SPHERE, SceneGraph, linear, buildLab, placePlatform, PLUSH_BIO_FEATURES_OFF,
  orbitSpringArmTransform, type Scene, type WindowScene, type Painter,
} from '../.echo/sdk.ts';
import { game as base, type View } from './game.ts';
import { openArena } from './bio.ts';
import type { Input, World } from './kit.ts';
import { desktop, type Put } from './presentation.ts';
import { stages,selectedStage,matchArena } from './classic.ts';
import { finishView, portraitPose } from './finish-view.ts';
import { moonGarden } from './moon-garden.ts';
import { sunHorizon } from './sun-horizon.ts';
import { streetDistrict } from './street-district.ts';
import { firstId, harborLife } from './harbor-scene.ts';
import { arenaModels, nativeArena } from './native-arena.ts';
import { lightArena } from './native-light.ts';
import { cast, models } from './native-dolls.ts';
import { infectedArms } from './native-paws.ts';
import { drawHud } from './native-hud.ts';
import { equipmentAssets, nearEquipment } from './native-props.ts';
import { renderStereo, soundQueue } from './sound-mix.ts';
import { wave } from './sound-bank.ts';
import { botWeapon, weaponId } from './equipment.ts';

// A fresh session opens on the largest map.
const arena = openArena('harbor');
const shapes = { cube: BOX, cylinder: CYLINDER, sphere: SPHERE };
type Layout = 'sun' | 'moon' | 'street' | 'village' | 'harbor' | 'lab' | 'court';
const layout = (v: View): Layout => v.match ? v.match.stage === 0 ? 'sun' : v.match.stage === 4 ? 'harbor' : v.match.stage === 3 ? 'village' : v.match.stage === 2 ? 'street' : 'moon' : v.kit?.desert ? 'court' : 'lab';

function stage(scene: Scene, v: View) {
  const name = layout(v);
  const graph = new SceneGraph();
  const moon = name === 'moon' || name === 'street' || name === 'village', inside = name === 'lab';
  if (v.match) lightArena(scene,graph,v.match.stage,matchArena(v.match));
  else {
    scene.setEnvironment(inside ? 0x141d29 : 0xa8d5ef, 32,92);
    scene.setSky({mode:inside ? 'solid' : 'atmosphere', sunDirection:{x:-.57,y:.78,z:.44}, turbidity:2.6,
      iblIntensity:inside ? .68 : .72, shadows:true, shadowMaxDistance:55});
    scene.setPostProcess({exposure:1.08, tonemap:'agx', bloom:true, bloomIntensity:.045,
      ssao:true, ssaoRadius:.45, ssaoIntensity:.95, antiAliasing:'fxaa'});
  }
  const lab = inside ? buildLab(graph, PLUSH_BIO_FEATURES_OFF) : null;
  const villageWidth=v.match?.villageWidth??36;
  const baked = v.match ? nativeArena(scene,graph,v.match.stage,villageWidth) : undefined;
  const actors = cast(scene,graph);
  const arms = infectedArms(scene,graph);
  const equipment = nearEquipment(scene,graph);
  let first = true;
  for (const shape of Object.values(shapes)) scene.still(shape).clear();
  const put: Put = ({id,mesh,color,glow},pose) => {
    // The five distant box panels would block CSM. Echo renders its own sky.
    if (id >= 30000 && id < 30005) return;
    if (moon && (glow===26 || (pose[0]===29 && pose[1]===25 && pose[2]===-58))) return;
    if (baked?.(id)) return;
    const fixed = (id >= 29999 && id < 36800) || (id >= 26500 && id < 29500) || id >= firstId;
    if (fixed && !first) return;
    const table = fixed ? scene.still(shapes[mesh]) : scene.moving(shapes[mesh]);
    const rgb = linear(color);
    table.add({x:pose[0]!,y:pose[1]!,z:pose[2]!},{x:pose[3]!,y:pose[4]!,z:pose[5]!,w:pose[6]!},
      pose[7]!,pose[8]!,pose[9]!,rgb,glow ? [rgb[0]*glow,rgb[1]*glow,rgb[2]*glow] : undefined);
  };
  return {name, villageWidth, render(view: View) {
    const match=view.match;
    const finish=match?.phase==='result' && view.lens ?
      finishView(match,{watch:match.watch,first:view.lens.first},matchArena(match).blocks,matchArena(match).halfExtent) : undefined;
    if(finish&&match){
      const members=match.members.map(p=>portraitPose(p,finish));
      view={...view,lens:finish,match:{...match,members}};
    }
    const show = desktop(view, put, true);
    arms(view);
    const grips=actors(view, show && 'figures' in show ? show.figures : undefined);
    equipment(view,show,put,grips);
    if (name === 'harbor') harborLife(put,view.tick);
    if (first) {
      if (name === 'street') streetDistrict(put);
      else if (name === 'sun') sunHorizon(put);
      else if (name === 'moon') moonGarden(put);
      for (const shape of Object.values(shapes)) scene.sendStill(shape);
      first = false;
    }
    if (lab) {
      placePlatform(graph, lab, view.platform);
      view.spores.forEach((s,i) => {
        const e = lab.sporePods[i];
        if (e !== undefined) graph.setTransform(e,{x:s.x,y:s.y+.08*Math.sin(view.tick*.06+s.phase),z:s.z},undefined,{x:.95,y:.82,z:.95});
      });
      if (view.doorOpen) graph.MeshRenderer.remove(lab.door);
    }
    scene.graph(graph);
    const lens = show?.camera;
    const {position,target} = lens ? {
      position:{x:lens[0]!,y:lens[1]!,z:lens[2]!}, target:{x:lens[3]!,y:lens[4]!,z:lens[5]!},
    } : orbitSpringArmTransform(view.orbit);
    if (moon) scene.moving(SPHERE).add(
      {x:position.x+25,y:position.y+15.5,z:position.z-59}, {x:0,y:0,z:0,w:1},
      7.35,7.35,7.35,[.04,.057,.078],[4.6,5.1,6.3]);
    scene.setCamera({projection:'perspective',position,target,fovY:finish?.fov ?? lens?.[6] ?? 52,near:.035,far:name==='harbor'?320:175});
    drawHud(scene,view,show);
    return {position, target};
  }};
}

function nativePainter(scene: WindowScene): Painter<View> {
  let current: ReturnType<typeof stage> | undefined;
  let lastSeq = 0, previous = -1;
  const audio = scene.audio;
  const mix = soundQueue();
  return {paint(v) {
    if (!v.tick && !v.kit) {
      // The host paints before receiving the first live packet. Avoid a flash
      // of the laboratory and committing its resources before map selection.
      const [width,height] = scene.uiViewport?.() ?? [1280,720];
      scene.setEnvironment(0x142035,0,1);
      scene.ui.text('毛绒反击',width/2,height/2,{align:'center',baseline:'middle',size:28});
      return;
    }
    if (!current || current.name !== layout(v) || current.villageWidth!==(v.match?.villageWidth??36) || v.tick < previous) {
      current = stage(scene,v);
      lastSeq = 0;
    }
    const {position,target} = current.render(v);
    const forward = {x:target.x-position.x,y:target.y-position.y,z:target.z-position.z};
    const n = Math.hypot(forward.x,forward.y,forward.z) || 1;
    audio.setListener({position,forward:{x:forward.x/n,y:forward.y/n,z:forward.z/n},up:{x:0,y:1,z:0}});
    const cues:string[]=[];
    for (const cue of v.cues) {
      if (cue.seq <= lastSeq) continue;
      lastSeq = cue.seq;
      if (cue.tick >= v.tick-5) cues.push(cue.kind);
    }
    if(previous!==v.tick&&v.kit?.sound)cues.push(v.kit.sound);
    if(v.match||cues.length){
      const m=v.match;
      const frame={tick:v.tick,stage:m?.stage??-1,round:m?.round??0,phase:m?.phase,left:m?.left,
        sounds:m?.pursuit?m.sounds?.map(s=>s.kind==='shot'&&s.from?{...s,slot:botWeapon(s.from,m.round)}:s):undefined};
      const listener={eye:position,dir:forward,watch:m?.watch??0,slot:v.kit?weaponId(v.kit):0,cues};
      for(const p of mix(frame,listener,0,m?matchArena(m).blocks:[])){
        if(!audio.hasClip(p.key))audio.registerWav(p.key,wave(...renderStereo(p)));
        audio.playSfx(p.key,{position:p.position,gain:p.gain,priority:p.priority,
          attenuation:'none',airAbsorption:false,reverbSend:.12});
      }
    }
    previous = v.tick;
  }};
}

export const game = {
  ...base,
  models: [...models, ...arenaModels, ...equipmentAssets],
  controls: {
    ...base.controls,
    heldActions: ['fire'],
    pointer: {...base.controls.pointer,lock:true},
    keys: {...base.controls.keys,actions:{...base.controls.keys.actions,MouseRight:'focus'}},
    help:'WASD 移动 · 空格 跳 · Shift 冲刺 · V 视角 · 1-6 换枪 · G 换型号 · Y 生化外观 · B 日轮古庭 · N 月岭庄园 · M 雾铃街 · H 寂静村 · L 风车港',
  },
  step(world: World, input: Input) {
    // Only a fresh live session needs the initial map choice. Keep loaded lab worlds intact.
    if (world.tick === 0 && !world.kit && !input.desert) arena.step(world,{...input,live:true});
    else if (!world.kit && world.tick > 0 && !input.live && selectedStage(input)===undefined) base.step(world,input);
    else base.step(world,{...input,live:true});
  },
  painter:nativePainter,
  status(v: View) {
    return v.match ? stages[v.match.stage].name + ' · 第 ' + v.match.round + ' 局 · ' + v.hp + ' HP' : base.status(v);
  },
  report(v: View) {
    if (!v.match) return base.report(v);
    const m = v.match;
    return {tick:v.tick, stage:m.stage,map:stages[m.stage].name,round:m.round,phase:m.phase,remaining:m.left,
      blue:m.blue,red:m.red,players:m.members.length,infected:m.members.filter(p=>p.infected).length,
      x:v.px,y:v.feetY,z:v.pz,hp:v.hp,first:v.lens?.first,slot:v.kit?.slot,model:v.kit?weaponId(v.kit):undefined,focus:m.focus,watch:m.watch};
  },
  entities(v: View) {
    return v.match ? v.match.members.filter(p=>p.hp>0).map(p=>({
      id:'doll-'+p.id,kind:p.infected?'hazard':'actor',x:p.x,y:p.y,z:p.z,
    })) : base.entities(v);
  },
};
