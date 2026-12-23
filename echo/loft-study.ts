// The short pile belongs to the model. Longer fibres are a separate static
// mesh in this private review, sharing the exact transform of the doll.
import { game as daylight } from './day-study.ts';
import type { View } from './game.ts';
import type { Put } from './presentation.ts';

export const game = {
  ...daylight,
  desktop(view: View, put: Put) {
    const frame = daylight.desktop(view, put);
    if (!frame || view.tick >= 450 || !('daylight' in frame)) return frame;
    const figure = frame.figures[0]!;
    return {...frame, figures: [...frame.figures, [102, 11, ...figure.slice(2)]]};
  },
};
