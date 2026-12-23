// Separate survey camera. Reuses the actual village light rig, GLB and
// outstanding primitives, with no players, foreground arms or interface.
import {SceneGraph,linear,BOX,CYLINDER,SPHERE,type Scene,type Painter} from '../.echo/sdk.ts';
import {game as base,type View} from './game.ts';
import {silentVillage} from './silent-village.ts';
import {lightArena} from './native-light.ts';
import {nativeArena} from './native-arena.ts';
import manifest from '../.echo/native/assets/manifest.json';
function survey(scene:Scene):Painter<View>{
 const graph=new SceneGraph();
 const shapes={cube:BOX,cylinder:CYLINDER,sphere:SPHERE};
 let ready=false;
 lightArena(scene,graph,3);
 return {paint(view){
   if(!ready){
     const baked=nativeArena(scene,graph,3);
     if(!baked)throw Error('Rebuild the village asset first');
     for(const s of Object.values(shapes))scene.still(s).clear();
     silentVillage.draw(({mesh,color,id,glow},p)=>{
       if(id<30005||baked(id))return;
       const rgb=linear(color);
       scene.still(shapes[mesh]).add({x:p[0]!,y:p[1]!,z:p[2]!},{x:p[3]!,y:p[4]!,z:p[5]!,w:p[6]!},
         p[7]!,p[8]!,p[9]!,rgb,glow?[rgb[0]*glow,rgb[1]*glow,rgb[2]*glow]:undefined);
     });
     // Mask the underside of the sky panorama beyond the playable boundary.
     scene.still(BOX).add({x:0,y:-.74,z:0},{x:0,y:0,z:0,w:1},240,.17,240,linear(0x070e20));
     for(const s of Object.values(shapes))scene.sendStill(s);
     ready=true;
   }
   scene.graph(graph);
   const top=view.tick===2;
   const s=(silentVillage.halfExtent??18)/18;
   scene.setCamera({projection:'perspective',position:top?{x:0,y:68*s,z:.015}:{x:23.238*s,y:21.944*s,z:21.242*s},
     target:top?{x:0,y:0,z:0}:{x:3.25*s,y:0,z:0},fovY:top?32:40.445,near:.15,far:166});
 }};
}
export const game={...base,models:[manifest.arena.village],painter:survey};
