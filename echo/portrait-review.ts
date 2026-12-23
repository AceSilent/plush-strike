// Offline look development on the same wgpu renderer and rigid rigs as a match.
// Fixed inputs advance the laboratory. Only its painter is replaced for these stills.
import {instantiateModel,SceneGraph,math,type Scene,type Painter} from '../.echo/sdk.ts';
import {game as base,type View} from './game.ts';
import {skyMap} from './native-light.ts';
import {portraitCast,portraits} from './portrait-cast.ts';

import {groups} from './portrait-groups.ts';
function studio(scene:Scene):Painter<View>{
  const graph=new SceneGraph(),cast=portraitCast(scene,graph);
  scene.setEnvironment(0xb99789,8,31);
  scene.setHdr(skyMap(false));
  scene.setSky({mode:'hdr',iblIntensity:.96,shadows:false,shadowMaxDistance:12,shadowNormalBias:.86});
  scene.setPostProcess({exposure:1.18,tonemap:'agx',bloom:true,bloomIntensity:.065,bloomThreshold:1.12,
    ssao:true,ssaoRadius:.32,ssaoIntensity:1.19,ssaoBias:.017,antiAliasing:'fxaa'});
  const key=graph.create();
  graph.setTransform(key,{x:0,y:0,z:0},math.qnormalize({x:-.84,y:-.8,z:0,w:.94}));
  graph.Light.set(key,{kind:'directional',color:0xffe4cc,intensity:2.38});
  const fill=graph.create();
  graph.setTransform(fill,{x:.9,y:1.72,z:2.92});
  graph.Light.set(fill,{kind:'point',color:0xfff6f4,intensity:9.3,range:6});
  const rim=graph.create();
  graph.setTransform(rim,{x:-1.2,y:2.54,z:-1.09});
  graph.Light.set(rim,{kind:'point',color:0xffbe88,intensity:16,range:4.7});
  const edges=Array.from({length:Math.max(...groups.map(group=>group.length))},()=>graph.create());
  let ready=false;
  return {paint(view){
    if(!ready){
      const stage=scene.model('studio.glb');
      if(!stage)throw Error('Review studio is missing');
      instantiateModel(graph,'studio.glb',stage);
      ready=true;
    }
    const index=Math.max(0,Math.min(groups.length-1,view.tick-1));
    const group=groups[index]!;
    edges.forEach((lamp,i)=>{
      const model=group[i];
      if(!model){graph.Light.remove(lamp);return}
      graph.setTransform(lamp,{x:model[2]-.37,y:1.55,z:-.41});
      graph.Light.set(lamp,{kind:'point',color:0xffb46c,intensity:9.5,range:1.25});
    });
    for(const [seat,skin,x,angle] of group){
      const size=skin===4?1:skin>=5?.89:seat===0?1:.98;
      cast.draw(view,seat?seat+40:0,skin,x,0,0,angle,size,0,0,0,0,false);
    }
    cast.end();
    scene.graph(graph);
    const close=index>=5&&index<=7;
    scene.setCamera({projection:'perspective',position:{x:0,y:close?1.19:1.06,
      z:[4.36,5.14,5.99,4.56,4.45,2.41,2.38,2.49,4.03,3.92,3.90,3.90][index]!},
      target:{x:0,y:close?1.05:.75,z:0},near:.04,far:46,fovY:24});
  }};
}
export const game={...base,models:[...portraits,'studio.glb'],painter:studio};
