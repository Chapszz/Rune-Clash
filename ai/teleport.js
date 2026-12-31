// The action phase is previewed after the engine resets counters and disables shopping.
// A speculative purchase, resource draw, discard or slot swap alone cannot justify the spell.

export function worthTeleport(v, d) {
  if (!v.extra || v.self.vessel || v.self.canBuy || !d.path.length || d.path.some(x => x.kind === 'buy')) return false;
  const p = v.self;
  const activity = d.path.some(m => ['slash', 'virtual', 'asKill', 'clear', 'cast', 'echoGear'].includes(m.kind));
  if (v.attr && !activity && !d.kill && !d.certain && !d.path.some(m=>m.kind==='skill')) return false;
  // A high-scoring setup must not carry an attack into a guaranteed dodge.
  const direct = d.path.some((m, i) => d.margins[i] > 1.2 && (['slash', 'virtual', 'asKill'].includes(m.kind) || m.kind === 'cast' && [10, 16, 32, 36, 40, 53, 55, 62, 72].includes(m.id) && m.targets.some(id => id !== p.id) || m.kind === 'skill' && ['light', 'crash', 'blade', 'wall', 'requiem', 'takeover'].includes(p.h.skill)));
  const protect = d.path.some(m => m.kind === 'cast' && [8, 18, 25, 38, 121].includes(m.id) && p.hp + p.shield <= 2 || m.kind === 'skill' && ['stasis', 'guard', 'orange','shadow','valor'].includes(p.h.skill) && p.hp <= 2);
  if (d.kill || d.certain) return direct && d.gain > 3;
  if (protect && d.gain >= 1.9) return true;
  if (!direct) return false;
  const lastChance = v.living === 2 || v.attr;
  return d.gain >= (lastChance ? 3.2 : 5.2);
}
