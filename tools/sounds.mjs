import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Short synthetic squeaks, pops and clicks, generated only for the project copy.
export function buildSounds(data) {
  const file = join(data, 'projects.json');
  const catalog = JSON.parse(readFileSync(file, 'utf8'));
  const sounds = catalog.projects.find((p) => p.id === 'plush-biohazard').sounds;
  function clip(id, start, end, duration, noise) {
    const n = Math.floor(24000 * duration);
    const pcm = Buffer.alloc(2 * n);
    let seed = 545,
      phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      phase += (2 * Math.PI * (end + (start - end) * (1 - t) ** 3)) / 24000;
      const shape = (1 - noise) * Math.sin(phase) + noise * (seed / 2147483648 - 1);
      const gain = Math.min(i / 27, 1) * (1 - t) ** 2;
      pcm.writeInt16LE(Math.round(22000 * gain * shape), i * 2);
    }
    writeFileSync(join(data, id + '.pcm'), pcm);
    sounds[id] = { clip: id, options: { gain: 0.85, pitch: 1 } };
  }
  clip('equip', 285, 920, 0.15, 0.28);
  clip('empty', 318, 212, 0.067, 0.29);
  clip('reload-start', 600, 92, 0.18, 0.62);
  clip('reload-click', 1250, 425, 0.095, 0.48);
  clip('reload-end', 660, 1290, 0.115, 0.16);
  [678, 1110, 288, 490, 870, 540].forEach((pitch, i) =>
    clip(
      'pop-' + i,
      pitch,
      pitch * 0.21,
      [0.13, 0.095, 0.28, 0.36, 0.12, 0.17][i],
      [0.25, 0.12, 0.52, 0.11, 0.19, 0.24][i],
    ),
  );
  writeFileSync(file, JSON.stringify(catalog) + '\n');
}
