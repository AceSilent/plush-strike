// EchoTake numbers each post-step image from 1. The UE desktop adapter
// creates the seed-7 world. Replay the full opening even when filming only
// its last moments so the bots, outbreak roll and camera have the same history.
const first = 1168;
const last = 1526;
const stills = new Map([
  [1194, 'moon-countdown'],
  [1200, 'moon-outbreak'],
  [1238, 'moon-mothers'],
  [1258, 'moon-retreat'],
  [1330, 'moon-chase'],
  [1424, 'moon-conversion'],
  [last, 'moon-infected'],
]);

function command(t) {
  const input = { live: true, moveX: 0, moveZ: 0, lookX: 0, lookY: 0, zoom: 0 };
  // Walk up the cellar steps and turn towards the three teammates.
  if (t === 1) input.moonHouse = true;
  if (t <= 27 || (t >= 130 && t <= 155)) input.moveZ = -1;
  if (t >= 28 && t <= 129) input.moveX = -1;
  if (t >= 160 && t < 220) input.lookX = -13;
  if (t >= 220 && t < 228) input.lookY = 1;

  // The two portraits straddling tick 1200 share an identical viewpoint.
  if (t >= 1135 && t <= 1162) input.moveZ = -1;
  if (t >= 1163 && t <= 1176) input.moveX = 1;
  if (t >= 1177 && t <= 1193) input.lookX = 2;

  // Back down the stairs. Pull out to the chase camera as the group follows.
  if (t >= 1201 && t <= 1272) input.lookX = 2;
  if (t >= 1207 && t <= 1290) input.moveZ = 1;
  if (t >= 1207 && t <= 1252) input.moveX = -1;
  if (t >= 1240 && t <= 1270) input.fire = true;
  if (t >= 1242 && t < 1272) input.lookY = -2;
  if (t >= 1272 && t < 1300) input.lookY = 2;
  if (t === 1272) input.camera = true;
  if (t >= 1276 && t < 1325) input.lookX = -8;
  if (t >= 1310 && t < 1350) input.lookY = 1;

  // Follow the conversion, then return to first person facing the manor.
  if (t >= 1380 && t < 1450) input.lookX = 11;
  if (t >= 1380 && t < 1412) input.lookY = -1;
  if (t >= 1438) input.moveZ = -1;
  if (t === 1444) input.camera = true;
  if (t >= 1444 && t < 1474) input.lookY = -2;
  if (t >= 1450 && t < 1488) input.lookX = 6;
  if (t === 1466) input.dash = true;
  if (t === 1504) input.jump = true;
  return input;
}

export function round(film) {
  const inputs = Array.from({ length: last }, (_, i) => command(i + 1));
  const stops = new Map();
  // 60 simulation ticks/s -> 30 fps. Only named frames are also copied
  // into classic-shots as standalone PNGs by capture-bio.mjs.
  for (let tick = first; tick <= last; tick += 2) {
    if (film || stills.has(tick)) stops.set(tick, stills.get(tick));
  }
  return { inputs, stops };
}
