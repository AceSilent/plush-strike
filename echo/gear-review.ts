// Offline camera only. Use exactly the native character rig, equipment, HUD,
// environment and input stream. No change to the simulation or the live game.
import { game as native } from './native-village.ts';
import type { Scene } from '../.echo/sdk.ts';
import type { View } from './game.ts';

export const game={...native,painter(scene:Scene){
 const renderer=native.painter(scene);
 return {...renderer,paint(view:View){
   const me=view.match?.members[0];
   if(!me||!view.lens||view.lens.first)return renderer.paint(view);
   if(view.kit?.slot===1){
     const eye={x:me.x+1.22*me.fx-.33*me.fz,y:me.y+1.35,z:me.z+1.22*me.fz+.33*me.fx};
     const dir={x:me.x-eye.x,y:.045,z:me.z-eye.z};
     return renderer.paint({...view,lens:{...view.lens,eye,dir,first:false}});
   }
   const side=view.kit?.slot===5?-1:1;
   const eye={x:me.x+1.76*side,y:me.y+1.16,z:me.z-.63};
   const dir={x:-1.76*side,y:-.155,z:.345};
   renderer.paint({...view,lens:{...view.lens,eye,dir,first:false}});
 }};
}};
