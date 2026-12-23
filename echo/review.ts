// Isolated UE photo call sheet. Nothing here is imported by the playable entry.
import { game as play, type View } from './game.ts';
import type { Put } from './presentation.ts';

export function sitting(tick: number, put: Put) {
  // Keep the turntable away from the active game and its particle effects.
  const stage = 21;
  let id = 37000;
  function panel(color: number, x: number, y: number, z: number, w: number, h: number, d: number, glow = 0) {
    put({ id: id++, mesh: 'cube', material: 'tint', color, glow }, [x + stage, y, z, 0, 0, 0, 1, w, h, d]);
  }
  panel(0xb6a695, 0, -0.056, 0, 26, 0.11, 20);
  panel(0x426066, 0, 3, -3.3, 28, 8, 0.34);
  panel(0x213641, 0, 0.38, -3.09, 28, 0.76, 0.19);
  panel(0xb79562, 0, 0.76, -2.99, 28, 0.016, 0.04);
  panel(0x142c37, 0, 0.11, -2.98, 28, 0.22, 0.08);
  for (const x of [-3.4, -3.32, 3.32, 3.4]) panel(0xe3bd79, x, 3, -3.1, 0.018, 6, 0.09, 0.4);

  const figures: number[][] = [];
  const pose = (skin: number, x: number, z: number, yaw: number, scale = 1, step = 0, lean = 0) => {
    figures.push([100 + figures.length, skin, x + stage, 0, z, yaw, scale, 0, step, lean, 0]);
  };
  const shot = (height: number, distance: number, fov: number, up = 0.16) => ({
    figures,
    portraitFocus: Math.hypot(distance, up) - .31,
    camera: [stage, height + up, distance, stage, height, 0, fov],
  });
  if (tick < 69 || (tick >= 342 && tick < 392)) {
    const back = tick > 300;
    const turn = back ? Math.PI : 0;
    pose(7, -1.48, 0.03, turn + 0.17);
    pose(10, -0.28, 0.04, turn + 0.02);
    pose(5, 1.215, -0.103, turn - 0.18, 1.075);
    return shot(0.93, 6.05, 26.2, 0.46);
  }
  if (tick < 122) {
    pose(7, -0.62, 0, 0.24);
    pose(10, 0.62, 0, -0.24);
    return shot(1.139, 4.04, 23.7, 0.17);
  }
  if (tick < 193) {
    pose(7, -0.78, 0.045, 0.47, 1, 0.34, 0.01);
    pose(5, 0.56, -0.16, -0.51, 1.084, -0.32, 0.066);
    return shot(0.93, 5.51, 23.4, 0.35);
  }
  if (tick < 232) {
    // Solo fabric study. Practical bulbs sit behind the focal plane.
    panel(0x142630, 0, 1.65, -2.88, 8, 3.4, .12);
    for (const x of [-1.63, 1.63]) {
      panel(0x864326, x, 1.56, -2.76, 1.03, 2.06, .09);
      for (const dx of [-.225, .225]) {
        for (const y of [.92, 1.56, 2.2]) {
          panel(y > 1 ? 0x32667b : 0x508e91, x+dx, y, -2.69, .416, .6, .05, .48);
        }
      }
      panel(0xb46c35, x, .51, -2.63, 1.15, .095, .28);
    }
    for (let j = -8; j <= 8; j++) {
      const x = j * .247, y = 1.52 + .29 * Math.cos(x * 2.8) - x * .12;
      const size = j % 3 ? .045 : .07;
      put({ id: id++, mesh: 'sphere', material: 'tint', color: 0xffaf55, glow: 12 },
        [stage+x, y, -2.25, 0, 0, 0, 1, size, size, size]);
    }
    pose(10, -.11, 0, .36, 1, .18, .015);
    return shot(1.192, 4.23, 17.8, .09);
  }
  if (tick < 264) {
    pose(7, -1.37, 0, 1.56);
    pose(10, -0.2, 0, 1.56);
    pose(5, 1.26, 0, 1.56, 1.075);
    return shot(0.93, 6, 25, 0.21);
  }
  if (tick < 297) {
    pose(5, -0.024, 0, -0.23);
    return shot(1.146, 3.83, 25, 0.29);
  }
  pose(7, -0.62, 0, Math.PI + 0.29);
  pose(10, 0.62, 0, Math.PI - 0.29);
  return shot(0.84, 4.94, 23, 0.39);
}

export const game = {
  ...play,
  desktop(view: View, put: Put) {
    const base = play.desktop(view, put);
    if (!base || view.tick >= 392) return base;
    return { ...base, ...sitting(view.tick, put), hidePlayer: true, gear: undefined };
  },
};
