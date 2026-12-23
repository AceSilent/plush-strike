import type { Actor, Match } from './classic.ts';

type Totals = Pick<Actor, 'id' | 'score' | 'frags' | 'tags'>;

// Compare across factions. Seat order stabilizes the display within a tie
// but cannot decide the rank or which players receive the MVP badge.
export function standings<T extends Totals>(members: readonly T[], phase: Match['phase']) {
  const sorted = [...members].sort((a, b) => b.score - a.score || a.id - b.id);
  let rank = 0;
  return sorted.map((member, index) => {
    if (!index || sorted[index - 1]!.score !== member.score) rank = index + 1;
    // All three counters persist across rounds and changes of faction.
    const bonus = member.score - member.frags - member.tags;
    const mvp = phase === 'end' && rank === 1 && member.score > 0;
    return { ...member, rank, bonus, mvp };
  });
}
