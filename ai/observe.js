// Explicit, one-way projection. Never pass a seat, request.val, deck, seed or RNG through.
import {policyFor} from "./weights.js";
import { profile } from './heroes.js';
const equipment = c => c && {
  id: c.id,
  forge: c.forge,
  faded: !!c.faded,
};

export function observe(g, p, options, r) {
  const odds = r.team(p);
  const seats = g.ps.map(q => {
    const shown = p === q || r.sees(p, q);
    const face = shown ? q.hand.slice() : null;
    const secrets = shown ? q.m.map(c => ({
      id: c.id,
      color: c.color
    })) : null;
    return {
      id: q.id,
      hero: q.hero,
      h: profile(q.hero),
      governor: !g.duo && g.boss === q.id,
      dead: q.dead, vessel:!!q.vessel,
      scouted:q.scout===p.id,stunned:q.skipActionBy!=null,light:q.shield===p.id?(q.layersShield??1):0, valor:!!q.valor, fury:!!q.fury,
      targeted:q.contracts?.filter(c=>c.by===p.id).reduce((n,c)=>n+c.qty,0)||0,
      exposedToSpin:p.spin?.includes(q.id),
      hp: q.hp,
      limit: r.healLimit(q),
      shield: r.shields(q), luxLayers:q.shield==null?0:(q.layersShield??1),
      rune: q.r,
      armor: q.armor?.id || 0,
      weapon: equipment(q.weapon),
      attack: r.dmg(q),
      range: r.reach(q),
      spell: q.spell ? -1 : q.s,
      ult: q.ult,
      marked: q.marks,
      pendingHits: [...p.delays,...p.repeat].filter(id=>id===q.id).length,
      ignited: q.burn != null,
      wounded: q.wounded, emptyHandUsed:r.empty?.has(q.id+":hand"),emptySecretUsed:r.empty?.has(q.id+":secret"),
      untargetable: q.stasis || q.untouch || q.inside!=null,
      stasisPending: q.stasisPending,
      cost: r.rescueCost(q),
      paid: !!q.goldRevived,
      discount: r.rune(q, 4),
      cards: q.hand.length,
      known: {...r.known[q.id]},cycle:q.cycle,stack:q.stack,bind:q.bardStacks||0,
      inside:q.inside!=null,
      missed: Object.fromEntries(Object.entries(r.shortages[q.id]).filter(([,turn])=>g.turn-turn<=4)),
      secret: q.m.length,
      face,
      secrets,
      wild: q.wild,
      wall: p.wall === -2 || q.wall === -2 || p.wall === q.id || q.wall === p.id,
      distance: r.dist(p, q),
      legal: r.visible(p, q),
      attackable: r.canKill(p, q, true),
      delaySources:g.ps.filter(x=>!x.dead&&x.delays.includes(q.id)).map(x=>({id:x.id,n:x.delays.filter(id=>id===q.id).length})),
      guarded:!!q.guarded,hidden:!!q.hide,
      delay: g.ps.filter(x => !x.dead).reduce((n, x) => n + x.delays.filter(id => id === q.id).length, 0),
      attitude: r.score(p, q),
      odds: {
        ...odds[q.id]
      }
    };
  });
  const self = {
    ...seats[p.id],
    role: p.role,
    returnedValor:!!p.returnedValor,blindSpent:r.blindSpent,loan:!!p.onLoan && (p.loanStartKills==null || p.kills===p.loanStartKills), hunt:!!p.hunt,viBonus:!!r.viBonus,viSpent:!!r.viSpent,
    missing:p.hero===135?4+Number(r.rune(p,0))-p.hp:0,
    overload:p.overload||0, mobilize:p.mobilize||0,
    lastCard:p.last?.c && {id:p.last.c.id,color:p.last.c.color},
    unlimited:!!p.unlimited,
    kills:p.kills,
    trait: p.trait,
    dodges: p.hand.filter(x=>x!=='杀').length,
    ammo: p.hand.filter(x => x !== '闪').length,
    stock: r.stock(p),
    handLimit: r.handLimit(p),
    ionia:r.ionia||[],baseBounty:r.rune(p,4)?2:0,
    capacity: r.capacity(p),
    secretLimit: r.mystLimit(p),
    energy: r.useLimit(p) - p.spent,
    remaining: r.attacks(p),
    shots: p.shots,rageShots:p.rageShots||0,chase:p.chase,
    played: p.played,
    first: !p.firstSlashUsed,
    power: p.power,
    twin: p.twin,
    cycle: p.cycle,
    encore: p.encore,
    stack: p.stack,
    bonus: p.boost,
    lit: p.shield != null,
    freeRange: p.fireNext,rallyRange:p.rallyRange,domination:Number(r.rune(p,1)),
    sickle:!!p.sickle,acted: p.acted,
    used: p.usedCard,
    spirit: p.spirit,
    vessel: p.vessel,
    owned: p.m.map(c => ({
      id: c.id, color:c.color, copy:!!c.copy, forge:c.forge, faded:!!c.faded,
      keep: r.keepValue(p, c),
      recast: r.canRecast(g, p, c)
    })),
    purchases: Math.max(0,r.buyLimit(p)-p.buys),
    canBuy: !!(g.pile.length && p.buys < r.buyLimit(p) && (!g.extra || g.rescueTurn || p.vessel)),
    bought: p.buys,
    canSingle: r.rune(p, 3),
    virtual: p.virtual,
    shieldCount: r.luxPoints(g, p)
  };
  const moves = options.map((o, index) => ({
    index,
    kind: o.action,
    skill: o.skill,
    id: o.c?.id,
    color: o.c?.color,
    slot: o.c ? p.m.indexOf(o.c) : -1,
    hand: o.hand,
    n: o.n,
    targets: o.targets?.map(t => ({
      id: t.target,
      other: t.victims?.slice()
    })),
    multi: !!o.multi,
    limit: o.limit,
    base: Number.isFinite(o.score) ? o.score : 0
  }));
  const next = seats.slice(g.normalSeat + 1).concat(seats.slice(0, g.normalSeat + 1)).find(x => !x.dead);
  const nextEnemy = next?.attitude > 0 && next.range >= next.distance ? next : null;
  return {
    policy: g.training?.[p.id] || policyFor(p.hero,p.role,g.ranked || g.level===2),
    seats,
    self,
    moves,
    nextEnemy,nextSeat:next?.id,
    extra: g.extra,rescueTurn:!!g.rescueTurn,
    attr: g.attr,
    deck: g.pile.length,
    round: g.round,
    ranked: g.ranked,
    hard: g.level === 2,
    living: seats.filter(x => !x.dead).length,
    duo:g.duo,boss: g.boss,
    distances: g.ps.map(a => g.ps.map(b => r.dist(a, b)))
  };
}
