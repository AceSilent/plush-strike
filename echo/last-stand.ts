type Side = {id: number; hp: number; infected: boolean};
type Situation = {phase: string; members: readonly Side[]; watch?: number};

// Read the local seat, never the camera target. A defeated infected actor
// can still have a visible model while the rest of the round is playing.
export function lastStand(frame: Situation, seat: number): string {
  if (frame.phase !== 'fight' || (frame.watch !== undefined && frame.watch !== seat)) return '';
  const self = frame.members.find(p => p.id === seat);
  if (!self || self.hp <= 0) return '';
  let opponent = false;
  for (const p of frame.members) {
    if (p.id === seat || p.hp <= 0) continue;
    if (p.infected === self.infected) return '';
    opponent = true;
  }
  if (!opponent) return '';
  return self.infected ? '你是最后一名感染者' : '你是最后一名人类';
}
