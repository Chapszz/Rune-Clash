// Resource planning uses only our own stock and the public card catalogue.
import { deck, M } from '../data.js';
const setup = deck.filter(c => M[c.id].atk || [6, 10, 21, 32, 36, 45, 55, 68, 140, 143].includes(c.id)).length / deck.length;

export function paymentPriority(face, ordinal, shots, hp, hero=0, ult=false, overload=0, wounded=false) {
  if (face === '万能') return 0;
  if (face === '闪') {
    let value=ordinal ? -1 : hp<=2 ? -12 : -7;
    if(hero===134&&!ult&&overload<2&&ordinal<2)value-=12;
    if([88,109,120,130].includes(hero)&&ordinal===0)value-=2;
    if(hero===130&&!ult&&hp<=2&&ordinal===1)value-=5;
    return value;
  }
  if (face === '杀' && ordinal < shots) {
    let value=ordinal ? -4 : hp<=2 ? -7 : -11;
    if(hero===135&&wounded)value-=7;
    if(hero===93&&shots===2&&ordinal===1)value-=3.6;
    return value;
  }
  return 0;
}

export function buyValue(s, v, n) {
  const p = v.self,
    left = s.cash - n,
    room = Math.max(0, s.cash - p.handLimit);
  const overload = Math.max(0, s.secret + n - p.secretLimit),
    playable = Math.min(s.energy, n);
  const chances = 1 - (1 - setup) ** (n + Number(!!p.h.royal));
  const ready = s.ammo > 0 && s.left > 0;
  let gain = playable * 0.87 + Math.min(room, n) * 0.7 + (p.h.royal ? 0.7 : 0) + (p.h.stealth && p.secret && v.deck > 10 + n ? 0.85 : 0) - n * 0.53 - Math.max(0, overload - s.energy) * 0.75;
  if (ready && left < 2) gain -= 3;
  gain+=v.policy.market*Math.min(2,n);
  const insurance=s.weapon===25&&!s.bladeFaded || p.h.berserker&&!p.ult ||
    !p.valor && p.owned.some((c,i)=>c.id===21&&!s.slots.includes(i));
  if(!insurance && s.cash>=p.cost && left<p.cost && !p.loan && !p.fury){
    if(s.hp+s.shield<=2)gain-=4;
    else if(v.nextEnemy && v.nextEnemy.attack>=s.hp+s.shield)gain-=2;
  }
  if(s.energy===0 && s.secret>=p.secretLimit && v.deck>n)gain-=2*n;
  if(p.h.convert && s.energy && s.secret<p.secretLimit)gain+=Math.min(2,n)*.52;
  if(p.h.wind && s.energy && s.played%2===1 && !s.secret)gain+=.9;
  if(p.canSingle && s.buys===2 && n===1 && v.deck>=2 && left>=p.cost)gain+=.35;
  if (!left) gain -= 2;
  if (ready && s.energy > 0 && (!s.weapon || s.seats.some(t => t.attitude > 0 && t.cards))) gain += chances * (s.weapon ? 1.65 : 2.65);
  if (v.deck === n && s.hp <= 2) gain -= 1.5;
  if (s.power || s.twin) gain -= 1.4;
  // Drawing a trap can break an immediate low-cost finisher. Save shopping for the bounty.
  if (ready && s.seats.some(x => x.attitude > 0 && x.attackable && x.distance <= s.range && x.hp + x.shield <= s.attack + s.power && x.cards <= 1 && x.spell !== 2 && x.armor !== 8)) gain -= 3.2;
  if (p.h.refill && left === 0 && v.deck > n + 1) gain += 2.5;
  // Estimate retained attacks with the same payment preferences used by the engine.
  const shots = Math.max(s.left, p.h.ammoFromSecrets ? 1 : 0);
  const ranks = (face, count) => Array.from({length:count}, (_,i) =>
    ({face, rank:paymentPriority(face,i,shots,s.hp,p.hero,p.ult,s.overload,p.missing>0)}));
  const retained = p.wild ? [] : [...ranks('杀', s.ammo), ...ranks('闪', s.cash-s.ammo)]
    .sort((a,b)=>a.rank-b.rank).slice(0,left);
  return {
    gain,
    ammo: p.wild ? left : retained.filter(c=>c.face==='杀').length,
    left
  };
}
