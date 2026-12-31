// Enumerate seat assignments, including dead seats. Only the observer and governor are known.
import { roles } from '../data.js';
const B = '执政官',
  G = '护卫',
  R = '反派',
  S = '潜客';
const clamp = (v, l, h) => Math.max(l, Math.min(h, v));

function assignments(observer, role, boss) {
  const bag = [...roles];
  const row = Array(bag.length);
  row[boss] = B;
  bag.splice(bag.indexOf(B), 1);
  if (observer !== boss) {
    row[observer] = role;
    bag.splice(bag.indexOf(role), 1);
  }
  const all = [];
  function fill(left) {
    if (!left.length) {
      all.push(row.slice());
      return;
    }
    const i = row.findIndex(r => !r);
    for (const r of new Set(left)) {
      row[i] = r;
      const rest = left.slice();
      rest.splice(rest.indexOf(r), 1);
      fill(rest);
      row[i] = undefined;
    }
  }
  fill(bag);
  return all;
}
const won = (r, w) => w === r || r === G && w === B;

export function beliefs(self, role, boss, dead, lean, result) {
  const models = assignments(self, role, boss).map(row => {
    const states = row.map((role, i) => ({
      role,
      dead: dead[i]
    }));
    const end = result(states);
    const weight = Math.exp(row.reduce((s, r, i) => s + clamp(lean[i], -6, 6) * (r === G ? -0.78 : r === R ? 0.66 : r === S ? -0.12 : 0), 0));
    return {
      row,
      states,
      weight,
      end
    };
  });
  // Remaining in play rules out already-terminal assignments. No death role is revealed.
  const possible = models.filter(x => !x.end);
  const pool = possible.length ? possible : models;
  const sum = pool.reduce((s, x) => s + x.weight, 0);
  const odds = dead.map(() => ({
    [B]: 0,
    [G]: 0,
    [R]: 0,
    [S]: 0,
    win: 0,
    loss: 0
  }));
  for (const {
    row,
    states,
    weight
  } of pool) {
    const mass = weight / sum;
    for (let i = 0; i < row.length; i++) {
      const q = odds[i];
      q[row[i]] += mass;
      if (dead[i]) continue;
      states[i].dead = true;
      const w = result(states);
      if (w) q[won(role, w) ? 'win' : 'loss'] += mass;
      states[i].dead = false;
    }
  }
  return odds;
}

export function relation(role, isBoss, alive, governorHP, prob, lean, personal, pressure) {
  if (isBoss) {
    if (role === R) return 15;
    if (role === S) return alive === 2 ? 26 : -18;
    return -24;
  }
  if (alive === 2) return 19;
  if (role === S) {
    // Cut down the greatest pressure on the governor before the final duel.
    return 2 + pressure * 0.5 + Math.max(0, lean) * (governorHP <= 2 ? 2.3 : 0.75) + personal + prob[R] * (governorHP <= 2 ? 6 : 2);
  }
  const friend = role === R ? prob[R] : prob[G];
  if (friend > 0.64) return -4 - 7 * friend;
  if (role === R && lean > 0.65 && friend > 0.42) return -3;
  if (role !== R && lean < -0.85 && friend > 0.42) return -4;
  return 2.6 + Math.min(2, pressure * 0.35) + clamp((role === R ? -1 : 1) * lean, -3, 4) + personal * 0.55 - 4 * friend + 3 * prob.win;
}

export function rescue({
  role,
  self,
  governor,
  unresolved,
  ally,
  threat,
  cost,
  cash,
  potion,
  health,
  followUp,
  exhausted,
  sourceIsSelf,
  loss,
  win
}) {
  if (self) return 35;
  if (governor) {
    if (role === G) return 50;
    if (role === S && unresolved > 2) return 42;
    return -60;
  }
  if (sourceIsSelf || win > 0.65) return -40;
  if (loss > 0.72) return 36;
  if (!ally || role === S) return -22;
  const danger = health <= 2 && cash <= cost && !potion;
  if (followUp && exhausted && danger) return -6;
  return 5 + Math.min(6, -threat) + loss * 20 - (danger ? 6 : 0) - (followUp && exhausted ? 5 : 0);
}
