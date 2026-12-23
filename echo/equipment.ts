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
