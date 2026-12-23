import {game as base} from './game.ts';
import type {ArenaAction,Input,World} from './kit.ts';
import {selectedStage} from './classic.ts';

// Live-only default. Recorded lab inputs never enter a match. Once play
// begins, explicit map actions take priority and saves work in each launcher.
export const openArena=(map:ArenaAction)=>({
  ...base,
  step(w:World,input:Input){
    if(input.live&&!w.kit&&selectedStage(input)===undefined)
      return base.step(w,{...input,[map]:true});
    base.step(w,input);
  },
});
export const game=openArena('sunCourt');

