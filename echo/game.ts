import { defineGame, lab, labRecords, rotateAngles, math, type PlushBioView } from '../.echo/sdk.ts';
import { createKit, lens, readKit, updateKit, slots, type Input, type World, type Kit } from './kit.ts';
import { copyRack } from './equipment.ts';
import { courtyard } from './courtyard.ts';
import { desktop } from './presentation.ts';
import { readMatch, stepMatch, matchView, selectedStage, type Match } from './classic.ts';

export type View = PlushBioView & { kit?: Kit; lens?: ReturnType<typeof lens>; match?: Match & {sounds?:import('./contact.ts').Contact[]} };
const controls = {
  ...lab.controls,
  actions: [...lab.controls.actions, 'live', 'desert', 'reload', 'last', 'camera', ...slots, 'sunCourt','moonHouse','focus','bellStreet','silentVillage','cycleBio','nextModel','harbor'],
  keys: {
    axes: lab.controls.keys.axes,
    actions: {
      ...lab.controls.keys.actions,
      KeyR: 'reload',
      KeyQ: 'last',
      KeyV: 'camera',
      KeyB: 'sunCourt',
      KeyN: 'moonHouse',
      KeyM: 'bellStreet',
      KeyH: 'silentVillage',
      KeyL: 'harbor',
      KeyE: 'focus',
      KeyY: 'cycleBio',
      KeyG: 'nextModel',
      ...Object.fromEntries(slots.map((name, i) => ['Digit' + String(i + 1), name])),
    },
  },
};

const rules = defineGame<World, Input, View, never>({
  ...lab,
  seats: undefined,
  controls,
  records: {
    ...labRecords,
    write(w) {
      const record = labRecords.write(w);
      if (w.match) return { ...record, kit:w.kit, match:w.match };
      return w.kit ? { ...record, kit: w.kit } : record;
    },
    read(data, base) {
      const w: World = labRecords.read(data, base);
      if ('kit' in data) w.kit = readKit(data.kit);
      if ('match' in data) {
        if (!w.kit) throw new Error('Match has no inventory');
        w.match=readMatch(data.match);
      } else if (w.kit?.desert) courtyard(w, true);
      return w;
    },
  },
  step(w, input) {
    if (w.match || (input.live && selectedStage(input)!==undefined)) return stepMatch(w,input);
    // Only live UE control packets opt in. Existing v1 recordings and saves
    // retain the original lab rules, down to the first byte of the hash.
    if (!w.kit && !input.live) return lab.step(w, input);
    if (!w.kit) {
      w.kit = createKit();
      w.kit.desert = !!input.desert;
      if (w.kit.desert) courtyard(w);
      w.orbit = { ...w.orbit, angles: { ...w.orbit.angles, pitchX: -0.023 } };
    }
    const k = w.kit;
    if (input.camera) k.first = !k.first;
    const angles = rotateAngles(w.orbit.angles, -input.lookX * 0.003, -input.lookY * 0.003);
    w.orbit = { ...w.orbit, angles };
    const forward = math.rotate({ x: 0, y: angles.yawY, z: 0, w: angles.yawW }, { x: 0, y: 0, z: -1 });
    if (!w.player.dashTicks) w.player.facing = forward;
    lab.step(w, { ...input, fire: undefined, lookX: 0, lookY: 0, zoom: 0 });
    if (!w.player.dashTicks) w.player.facing = forward;
    updateKit(w, k, input);
  },
  describe(w) {
    const view = lab.describe(w);
    if (w.match && w.kit) return matchView(view,w.match,w.kit);
    if (!w.kit) return view;
    return {
      ...view,
      kit: { ...w.kit, cooldown: [...w.kit.cooldown], ammo: [...w.kit.ammo], reserve: [...w.kit.reserve],
        ...(w.kit.rack ? { rack: copyRack(w.kit.rack) } : {}) },
      lens: lens(w, w.kit),
    };
  },
});
export const game = { ...rules, desktop, desktopSnapshot:(w:World)=>!!w.match };
