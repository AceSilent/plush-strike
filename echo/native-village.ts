import {game as native} from './native.ts';
import {selectedStage} from './classic.ts';
import type {Input,World} from './kit.ts';

// The optional launcher just supplies H on the first empty map selection.
// It shares the game's ordinary input path, save files and later map changes.
export const game={...native,
  step(w:World,input:Input){
    native.step(w,!w.tick&&!w.kit&&selectedStage(input)===undefined&&!input.desert?
      {...input,silentVillage:true}:input);
  }
};
