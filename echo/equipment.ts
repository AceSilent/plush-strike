// All timings are in fixed 60 Hz steps. Indices match the imported models.
export const loadout = [
  { name: '突击步枪', size: 24, interval: 6, reload: 68, power: 1, mode: 'auto' },
  { name: '冲锋枪', size: 36, interval: 4, reload: 53, power: 1, mode: 'auto' },
  { name: '霰弹枪', size: 6, interval: 32, reload: 28, power: 3, mode: 'pump' },
  { name: '狙击步枪', size: 5, interval: 48, reload: 88, power: 3, mode: 'single' },
  { name: '三连发步枪', size: 18, interval: 4, reload: 62, power: 1, mode: 'burst' },
  { name: '手枪', size: 10, interval: 10, reload: 42, power: 2, mode: 'single' },
] as const;
export const slots = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6'] as const;
export const swapTicks = 18;

export type Mode = 'auto' | 'pump' | 'single' | 'burst';
export type Weapon = {
  name: string; slot: number; size: number; interval: number; reload: number; power: number; mode: Mode;
  /** Match damage before the room's own modifiers, and the extra hit radius of a shot pattern. */
  impact: number; spread: number;
};
// IDs 0 to 5 are the six original tools, with their original numbers. The
// rest are appended, so a recording that never changes a model is unaffected.
const original = [116, 77, 392, 610, 158, 183];
export const weapons: readonly Weapon[] = [
  ...loadout.map((t, slot) => ({ ...t, slot, impact: original[slot]!, spread: slot === 2 ? .17 : .018 })),
  { name: '山猫 · 弯匣步枪', slot: 0, size: 30, interval: 7, reload: 72, power: 1, mode: 'auto', impact: 138, spread: .018 },
  { name: '沙丘 · 重型步枪', slot: 0, size: 20, interval: 9, reload: 78, power: 2, mode: 'auto', impact: 186, spread: .018 },
  { name: '蜂巢 · 顶匣冲锋枪', slot: 1, size: 50, interval: 4, reload: 74, power: 1, mode: 'auto', impact: 72, spread: .018 },
  { name: '圆鼓 · 弹鼓冲锋枪', slot: 1, size: 45, interval: 5, reload: 82, power: 1, mode: 'auto', impact: 92, spread: .018 },
  { name: '铁砧 · 连发霰弹枪', slot: 2, size: 12, interval: 18, reload: 90, power: 2, mode: 'auto', impact: 228, spread: .17 },
  { name: '双响 · 双管霰弹枪', slot: 2, size: 2, interval: 13, reload: 66, power: 4, mode: 'single', impact: 560, spread: .21 },
  { name: '长鲸 · 反器材狙击', slot: 3, size: 3, interval: 74, reload: 120, power: 6, mode: 'single', impact: 1080, spread: .03 },
  { name: '游隼 · 精确步枪', slot: 3, size: 10, interval: 20, reload: 82, power: 2, mode: 'single', impact: 318, spread: .018 },
  { name: '风暴 · 轻机枪', slot: 4, size: 80, interval: 5, reload: 142, power: 1, mode: 'auto', impact: 108, spread: .018 },
  { name: '旋风 · 转管机枪', slot: 4, size: 120, interval: 3, reload: 168, power: 1, mode: 'auto', impact: 70, spread: .03 },
  { name: '金鹰 · 大口径手枪', slot: 5, size: 7, interval: 17, reload: 48, power: 3, mode: 'single', impact: 326, spread: .018 },
  { name: '左轮 · 长管左轮', slot: 5, size: 6, interval: 23, reload: 78, power: 4, mode: 'single', impact: 402, spread: .018 },
];
export const racks = slots.map((_, slot) => weapons.flatMap((t, id) => t.slot === slot ? [id] : []));

/** Magazines of the models that are not in a slot right now. Absent until a model is changed. */
export type Rack = { pick: number[]; from: number; ammo: number[]; reserve: number[] };
type Carried = { slot: number; rack?: Pick<Rack, 'pick'> };
export const weaponId = (k: Carried, slot = k.slot) => racks[slot]![k.rack?.pick[slot] ?? 0]!;
export const weaponIn = (k: Carried, slot = k.slot) => weapons[weaponId(k, slot)]!;
export const createRack = (): Rack => ({
  pick: slots.map(() => 0), from: -1, ammo: weapons.map(t => t.size), reserve: weapons.map(t => t.size * 4),
});
/** Models carried by the computer players. Shown only, so it never enters the state. */
export const botWeapon = (seat: number, round = 1) => (seat * 7 + round * 5) % weapons.length;
export const copyRack = (r: Rack): Rack => ({ pick: [...r.pick], from: r.from, ammo: [...r.ammo], reserve: [...r.reserve] });
