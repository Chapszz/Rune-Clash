import {compelled} from './ai/exchange.js';
import {synergy,dodgeGoal} from "./ai/tempo.js";
import {songRank,response} from "./ai/combat.js";
import {draftScore,buildScore} from './ai/draft.js';
import {strategicRelation,wardPriority,aidScore} from './ai/strategy.js';
import {removal,recycle} from "./ai/resources.js";
import {paymentPriority} from './ai/economy.js';
import {notebook,publicIntent} from "./tableReads.js";
import {beliefs,relation,rescue} from "./ai/team.js";
import {observe} from "./ai/observe.js";
import {plan} from "./ai/planner.js";
import {worthTeleport} from "./ai/teleport.js";
import {
  H,
  M,
  recastIds,
  roles,
  deck,
  herb,
  spells,
  runes,
  personalities,
} from "./data.js";
const A = "杀",
  D = "闪",
  W = "万能",
  B = "执政官",
  R = "反派",
  S = "潜客",
  G = "护卫";
const range = (n) => Array.from({ length: n }, (_, i) => i),
  count = (x, k) => x.filter((v) => v === k).length;
const remove = (a, v) => {
  let i = a.indexOf(v);
  if (i >= 0) a.splice(i, 1);
  return i >= 0;
};
export function canRecast(g,p,c) {
  return c.id !== 97 && (p.hero === 110 || recastIds.includes(c.id));
}
export const actionSeat = (g, id) =>
  ((id - g.boss + g.ps.length) % g.ps.length) + 1;
export const alive = (g) => g.ps.filter((p) => p.hp > 0 && !p.dead);
export const name = (p) => H[p?.hero]?.n || (p?.id || 0) + 1 + "号位";
export const rune = (p, n) => p.hero === 106 || p.r === n;
export const fixedSlot=p=>[104,120].includes(p.hero);
export const luxPoints=(g,p)=>g.ps.reduce((n,x)=>n+(!x.dead&&x.shield===p.id?bonusShield(x):0),0);
export const bonusShield=p=>p.shield==null?0:p.layersShield??1;
export const shields=p=>(p.loanShield||0)+(p.viShield||0)+(p.bowShield||0)+(p.huntShield||0)+bonusShield(p)+(fixedSlot(p)?p.fixedShield||0:0);
export const weaponSlash=(p,c)=>!!H[p.hero]?.cannotEquipWeapon && !!M[c.id]?.atk;
export const maxLife = (p) => 4 + +rune(p, 0),
  healLimit = (p) => Math.max(1,maxLife(p) - (p.fractures||0)),
  handLimit = (p) => 3 + +rune(p, 3),
  mystLimit = (p) => 4 + +rune(p, 2),
  useLimit = (p) => 4 + +rune(p, 2) + p.more,
  buyLimit = (p) => 1 + +rune(p, 3);
export const wid = (p) => (p.weapon ? p.weapon.id : 0);
export const forged=(weapon,stat)=>weapon?.forge ? weapon.forge.split(stat).length-1 : 0;
export const weaponStats=w=>[M[w.id].atk+forged(w,"攻"),M[w.id].range+forged(w,"距")];
const missing=p=>p.hero===135?Math.max(0,maxLife(p)-p.hp):0;
export const dmg = (p) => missing(p)+
  (M[wid(p)]?.atk || 1) + (wid(p) ? forged(p.weapon,"攻") : 0) + p.boost;
export const reach = (p) =>
  (p.hero === 102 ? 2 : 0) +
  (M[wid(p)]?.range || (p.hero === 102 ? 0 : 1)) +
  (wid(p) ? forged(p.weapon,"距") : 0) +
  p.boost;
export const atkLimit = (p) => missing(p)+Number(rune(p,1))+(p.mobilize||0)+
  (p.unlimited || wid(p) === 77
      ? Infinity
      : p.hero === 92
        ? p.played
        : p.hero === 93
          ? 2
          : 1 + (p.hero === 90 ? p.kills : 0));
export const attacks = (p) => Math.max(0, atkLimit(p) - (p.shots - (p.rageShots||0)))+(p.hero===134?p.overload||0:0);
export const capacity = () => 6;
export function stock(p) {
  let pool = p.wild
    ? Array(capacity(p)).fill(W)
    : [A, A, A, D, D, D];
  p.hand.forEach((v) => remove(pool, v));
  if (p.shadow) remove(pool, p.shadow);
  return pool.slice(0, Math.max(0, capacity(p) - p.hand.length));
}
export function distance(g, p, q) {
  if (p === q) return 0;
  if (p.wall===-2 || q.wall===-2 || p.wall === q.id || q.wall === p.id) return 3;
  if (p.spirit || q.spirit) return 1;
  const arr = g.ps.filter((x) => !x.dead).sort((a,b)=>seatOf(a)-seatOf(b)),
    d = Math.abs(arr.indexOf(p) - arr.indexOf(q));
  return Math.min(d, arr.length - d);
}
export function result(ps) {
  const a = ps.filter((p) => !p.dead).map((p) => p.role);
  if (!a.length) return "平局";
  if(ps[0]?.role==="蓝方"||ps[0]?.role==="红方")return a.every(r=>r===a[0])?a[0]:"";
  if (a.length === 1 && a[0] === S) return S;
  if (!a.includes(B) && a.includes(R)) return R;
  if (!a.includes(S) && !a.includes(R)) return B;
  return "";
}
const rescueCost=(p,payer=p)=>p.goldRevived && !(rune(payer,4))?3:2;
function reset(p) {
  Object.assign(p, {
    mobilize:0,rallyRange:false,shifted:false,returnedValor:false,hunt:false,spin:[],equippedThisTurn:{},firstSlashUsed:false,shots: 0,rageShots:0,chase:null,
    buys: 0,
    spent: 0,
    played: 0, windDue: 0,
    more: 0,
    recast: false,
    echo: false,
    orange: false,
    sickle: false,
    virtual: false,
    acted: false,
    usedCard: false,
    unlimited: !!p.bloodActive,
    fireNext: false,
    power: 0,
    twin: false,
    last: null,
    skipRest: false, boundEnd:false,
  });
}
export function create(
  seed = Date.now(),
  level = 0,
  duo = false,
) {
  let g = {
    seed,duo,
    level: level ? 2 : 0,
    ps: [],
    stats: Array.from({ length: duo?4:5 }, () => ({
      damage: 0,
      healing: 0,
      hand: 0,
      secret: 0,
    })),
    pile: [],
    turn: 0,
    stage: "身份",
    round: 1,
    active: -1,
    log: [],
    winner: "",
    attr: false,
    pending: null,
    extra: false,
    finished: false,
  };
  let n = seed >>> 0;
  g.rand = () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
  g.pick = (a) => a[Math.floor(g.rand() * a.length)];
  g.shuffle = (a) => {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      let j = Math.floor(g.rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  let jobs = g.shuffle(roles),
    traits = g.shuffle(personalities);
  if(duo){
    g.boss=Math.floor(g.rand()*4); // first seat only
    const first=i=>[0,3].includes((i-g.boss+4)%4);
    jobs=Array.from({length:4},(_,i)=>first(i)===first(0)?"蓝方":"红方");
  }
  g.ps = jobs.map((role, id) => {
    let p = {
      role,
      id,
      trait: traits[id],
      hp: 4,
      hand: [],
      m: [],
      hero: 0,
      r: -1,
      s: -1,
      spell: false,
      ult: false,
      dead: false,
      wild: false,
      kills: 0,
      hitBy: [],
      valor: false,
      boost: 0,
      cycle: 0, dodges: 0,
      encore: 0,
      stack: 0,
      rage: 0,
      threat: 0,
      revenge: [0, 0, 0, 0, 0],
      burn: null,
      marks: null,
      delays: [],
      first: true,
      wall: -1,
      repeat: [],
      turns: 0,
    };
    reset(p);
    return p;
  });
  if(!duo)g.boss = jobs.indexOf(B);
  g.pile = g.shuffle(
    deck.map((x) => ({ ...x })),
  );
  return g;
}
export function viewable(p) {
  return p.id === 0 || p.scout===0 || !!(p.show && p.revealedBy === 0);
}
const value = (id) =>
  ({
    121:8,122:8,123:7,140:7,141:9,142:5,143:10,
    25: 10,
    21: 9,
    38: 9,
    44: 9,
    59: 9,
    77: 8,
    18: 8,
    30: 8,
    45: 7,
    48: 7,
    24: 9,
    36: 7,
    61: 8,
    4: 4,
    97: -8,
  })[id] || 5;
const near = (p, k) => p.hand.includes(k) || p.hand.includes(W);
const victory = Symbol("victory");
const seatOf = p=>p.vesselSeat??p.id;
export function* play(g) {
  try {return yield* runMatch(g)}
  catch(e){
    if(e!==victory)throw e;
    g.finished=true;g.stage="终局";g.pending=null;g.extra=false;
    return g.winner;
  }
}
function* runMatch(g,projection=null) {
  const { ps, pick, rand } = g,
    me = ps[0],
    boss = ps[g.boss],
    route = (i = g.active) => [...ps].sort((a,b)=>(seatOf(a)-seatOf(ps[i])+ps.length)%ps.length-(seatOf(b)-seatOf(ps[i])+ps.length)%ps.length),
    living = () => ps.filter((p) => !p.dead && p.hp > 0),
    dist = (p, q) => distance(g, p, q);
  const clockwise = (p, list) =>
    [...list].sort(
          (a, b) => ((seatOf(a) - seatOf(p) + ps.length) % ps.length) - ((seatOf(b) - seatOf(p) + ps.length) % ps.length),
        );
  const sees = (p, q) => q.scout===p.id || (q.show && q.revealedBy===p.id);
  // Only a reveal skill grants access to mystery cards.
  const knowsHand = (p,q) => sees(p,q);
  const log = (s) => {
    g.log.unshift(s);
    g.log.length = Math.min(1500, g.log.length);
  };
  const reads=projection?.reads??ps.map(x=>notebook(x.id,boss.id));
  // A public pass suggests a shortage. Any subsequent draw or body swap
  // invalidates that inference. Never store the unplayed cards themselves.
  const shortages=projection?.shortages ?? ps.map(()=>({}));
  // Lower bounds from public draws only. Concealed spending invalidates the
  // matching bounds; no card faces from the UI or an opponent's hand are read.
  const known=projection?.known ?? ps.map(()=>({杀:0,闪:0}));
  function spentKnown(who,face,n=1){
    if(!who)return;
    const row=known[who.id];
    for(const k of [A,D])if(!face || face===k)row[k]=Math.max(0,row[k]-n);
  }
  const teamMemo=new Map();
  function team(p){
    if(g.duo)return ps.map(q=>{
      const same=p.role===q.role,last=!ps.some(x=>x!==q&&!x.dead&&x.role===q.role);
      return {[B]:0,[S]:0,[G]:+same,[R]:+!same,win:+(!same&&last),loss:+(same&&last)};
    });
    const lean=ps.map(q=>reads[p.id].read(q.id)), dead=ps.map(q=>q.dead);
    const key=lean.join('/')+'|'+dead.map(Number).join('');
    const prior=teamMemo.get(p.id);
    if(prior?.key===key)return prior.odds;
    const odds=beliefs(p.id,p.role,boss.id,dead,lean,result);
    teamMemo.set(p.id,{key,odds});
    return odds;
  }
  const event = (fx, s, p, q, other = {}) => {
    if(fx==="pass" && other.requested && !other.why?.includes("1/2")){
      shortages[p.id][other.requested]=g.turn;
    } else if(fx==="draw" || fx==="refill" || fx==="deal" || fx==="inspect" || other.barrel ||
      (fx==="ability" && (s.includes("佛耶戈") || s.includes("回归本体")))){
      const receiver=other.transfer ? q : p;
      if(receiver)shortages[receiver.id]={};
    }
    if(fx==="draw" && other.ordinary && other.fixedFace){
      const row=known[p.id];row[other.fixedFace]=Math.min(3,(row[other.fixedFace]||0)+other.qty);
    }else if(fx==="slash" && !other.fromSecret && !other.virtual && !other.windSlash)spentKnown(p,A);
    else if(other.hand && !other.virtual && !other.as && (fx==="block"||fx==="counter"))spentKnown(p,other.hand);
    else if(fx==="drop"){for(const x of other.cards||[])if(typeof x==="string")spentKnown(p,x);}
    if(fx==="coin" || fx==="rescueGold")spentKnown(p,null,other.qty);
    if(fx==="draw" && other.transfer && other.ordinary)spentKnown(p,null,other.qty);
    if(fx==="death")spentKnown(q,null,6);
    if(fx==="returnSlash" && other.returned && !other.original){
      known[p.id][A]=Math.min(3,known[p.id][A]+1);delete shortages[p.id][A];
    }
    if(fx==="ability" && (s.includes("附身") || s.includes("回归本体") || s.includes("故技重施")))spentKnown(p,null,6);
    // Compelled attacks are not evidence against the wielder or duelists.
    const signal = other.wasted ? 0 : frame.coerced && (fx==="slash" || fx==="hit" || other.card?.virtual)
      ? 0 : (fx === "hit") && !other.loss && !other.endDuel ? 0.65 : publicIntent(fx,other);
    if(signal && p){
      const recipients=other.recipients?.length?other.recipients:[q?.id];
      for(const id of recipients)for(const book of reads)book.observe(p.id,id,signal);
    }
    if (s) log((fx==="turn"?"第 "+g.round+" 轮 · "+(g.extra?"额外回合":"常规回合")+" · ":fx==="roll" && other.why?"【"+other.why+"】":"")+(fx==="draw" && other.why && !s.includes(other.why) ? "【"+other.why+"】" : "")+s+
      (fx==="hit" ? " · 剩余 "+q.hp+" 血 "+shields(q)+" 盾" : ""));
    return {
      kind: "fx",
      fx,
      text: s,
      who: p?.id,
      target: q?.id,
      hero: p?.hero,
      victim: q?.hero,
      ...(q && ["hit","absorb","heal","revive"].includes(fx)?{afterHP:q.hp,afterShield:shields(q)}:{}),
      ...(fx==="turn"?{turnNo:g.turn,roundNo:g.round,extraTurn:g.extra}:{}),
      zoeWitness: q?.hero===106 && ps.some(x=>x.hero===108&&!x.dead),
      ...other,
    };
  };
  const option = (label, val, score = 0, extra = {}) => ({
    label,
    val,
    score,
    ...extra,
  });
  const waiting = (p) => p === me && !g.spectate;
  const expert = p => !waiting(p);
  const ready = (p, k) => p.s === k && !p.spell && !p.dead;
  const showM = (p) => p.m.filter((c) => c.id !== 97);
  const owned = (p) => [...showM(p), p.weapon, p.armor].filter(Boolean);
  const colorImmune = (p, c) => p.hero === 105 && c.color === "黑";
  const visible = (p, q, health=q?.hp) =>
    q &&
    !q.dead &&
    health > 0 &&
    q.inside==null && (q === p ||
      (!q.stasis &&
        !q.untouch &&
        (!q.guarded || dist(p, q) <= 1)));
  const targets = (p, self = false) =>
    living().filter((q) => (self || q !== p) && visible(p, q));
  const canKill = (p, q, ignore = false, health=q?.hp, secretRange=false) =>
    p !== q &&
    visible(p, q, health) &&
    !(q.hero === 87 && health === 1) &&
    !q.hide && !q.valor &&
    (ignore || p.rallyRange || p.fireNext || p.hunt || (p.returnedValor && p.id===g.active && !p.firstSlashUsed && !secretRange) || p.spin?.includes(q.id) || dist(p, q) <= reach(p));
  function score(p, q) {
    if(g.duo)return p.role===q.role?-12:10+q.kills*.4+Math.max(0,4-q.hp-shields(q));
    if (p === q) return -10;
    if((!waiting(p))){
      const book=reads[p.id];
      const n=ps.filter(x=>!x.dead).length, odds=team(p), lean=book.read(q.id);
      const pressure=dmg(q)+q.kills+Math.max(0,q.threat)*.4;
      const base=relation(p.role,q===boss,n,boss.hp,odds[q.id],lean,book.personal(q.id),pressure);
      return expert(p)?strategicRelation(base,p.role,q===boss,n,boss.hp,odds[q.id],lean,pressure,odds[boss.id].loss):base;
    }
    let x =
      q === boss
        ? { [B]: -10, [G]: -10, [R]: 10, [S]: living().length === 2 ? 14 : -5 }[
            p.role
          ]
        : 0;
    if (q !== boss) {
      x = (p.role === R ? -1 : 1) * q.threat * 2;
      if (p.role === S)
        x = q.threat * (boss.hp < 3 ? 2 : 0.4) + (q.hp + q.kills) * 0.62;
      if (p.role === G || p.role === B) x += q.threat >= 0 ? 2 : -1;
      if (p.role === R) x += 1;
    }
    x += Math.min(p.revenge[q.id], 3) * (p.trait === "记仇" ? 1.35 : 0.45);
    if (q !== boss && p.trait === "谋略")
      x += q.kills * 0.7 + ((q.weapon ? 1 : 0));
    if (q !== boss && p.trait === "控场")
      x += q.m.length * 0.22 + q.hand.length * 0.05;
    if (q !== boss || x > 0) x += 0.55 * (3 - q.hp) + q.kills * 0.32;
    return x;
  }
  function support(p,q,shield=false){
    if(!shield && q.burn!==null)return -40;
    if(q!==p && !ally(p,q))return -25;
    const endangered=q.hp+shields(q)<=1;
    return (p===q?5:Math.min(7,-score(p,q)))+Number(endangered)*6+
      Number(q===boss && p.role===G)*3+Math.min(2,healLimit(q)-q.hp)-
      (shield?Math.min(4,shields(q)):0);
  }
  const protectedNow = (p) => p.inside!=null || p.stasis || p.untouch;
  const ally = (a, b) => a === b || score(a, b) < 0;
  const gift = (c, q) =>
    [18, 26, 28, 30, 45,140,141,143].includes(c.id) ||
    (c.id === 34 && q.hp < healLimit(q) && q.burn === null);
  function aiBest(opts) {
    return opts
      .map((o, i) => [i, o.score + rand() * 0.34])
      .sort((a, b) => b[1] - a[1])[0][0];
  }
  function* ask(p, title, opts, kind = "choose", time = 10, meta = {}) {
    if (!opts.length) return null;

    const def = aiBest(opts),
      auto = meta.auto ?? def;
    const i = yield { kind, who: p.id, title, opts, def, auto, time, ...meta };
    return (opts[i] || opts[auto] || opts[0]).val;
  }
  function* yes(p, title, v = 1, time = 10, ok = "发动", meta = {}) {
    if (p.dead) return false;
    return yield* ask(
      p,
      title,
      [option(ok, true, v), option("放弃", false, 0)],
      "respond",
      time,
      { auto: 1, ...meta },
    );
  }
  function* choose(p, title, list, fn = (q) => score(p, q), skip = false, encore = 0) {
    let arr = list.map((q) => option(name(q), q.id, fn(q), { target: q.id }));
    if (skip) arr.push(option("放弃", -1));
    if (!arr.length) return null;
    let id = yield* ask(p, title, arr, "target", encore ? 15 : 10, {
      encore,
      auto: skip ? arr.length - 1 : 0,
    });
    return ps[id];
  }
  function* select(p, title, arr, min, max, kind = "multi", more = {}) {
    if (!arr.length || !max) return [];
    min = Math.min(min, arr.length);
    max = Math.min(max, arr.length);
    const sorted = arr
      .map((o, i) => ({ i, n: o.score + rand() * 0.3 }))
      .sort((a, b) => b.n - a.n);
    const def = sorted
      .slice(
        0,
        Math.min(max, Math.max(min, sorted.filter((x) => x.n > 0).length)),
      )
      .map((x) => x.i);
    let index = yield {
      kind,
      who: p.id,
      title,
      opts: arr,
      min,
      max,
      time: 10,
      def,
      auto: min ? def : [],
      ...more,
    };
    return (Array.isArray(index) ? index : def).map((i) => arr[i].val);
  }
  function* multiple(p, title, list, min = 1, max = list.length, ranks = null) {
    let a = yield* select(
      p,
      title,
      list.map((q, i) =>
        option(name(q), q.id, ranks?.[i]?.score ?? score(p, q), {
          target: q.id,
        }),
      ),
      min,
      max,
    );
    return a.map((x) => ps[x]);
  }
  function* cards(p, n, why, values = p.hand, kind = "pay") {
    if (!n) return [];
    return yield* select(
      p,
      why,
      values.map((x,i) => {
        let rank=x===D?-1:0;
        if(expert(p) && why==="选择获得的手牌" && x===D &&
           (!attacks(p)||near(p,A)||p.hp<=2) && !near(p,D))rank=3;
        if(!waiting(p) && (why.startsWith("购买") || why.startsWith("买活") || why.startsWith("讨金少女") || why.startsWith("故技重施"))){
          const ordinal=count(values.slice(0,i),x);
          const purchase=why.startsWith("购买");
          const keepShots=purchase?Math.max(attacks(p),p.hero===92?1:0):p.id===g.active?attacks(p):1;
          rank=paymentPriority(x,ordinal,keepShots,why.startsWith("买活")?1:p.hp,
            p.hero,p.ult,p.overload,missing(p)>0);
        }
        return option(x,x,rank,{hand:x});
      }),
      n,
      n,
      kind,
    );
  }
  function* draw(p, num, why = "摸牌", initial = false, fixed = null, triggerType = null, pending = 0, plannedKills = null) {
    if (p.dead || (g.attr && why!=="悬赏令")) return;
    const bank = stock(p).filter((x) => !fixed || x === fixed || x === W);
    num = Math.min(bank.length, num);
    if (num <= 0) return;
    let a = bank.slice(0, num);
    let chosen = false;
    if (!fixed && (initial || (new Set(bank).size > 1 && num + pending < bank.length))) {
      chosen = true;
      const pressure = !initial && !waiting(p) && targets(p).some(t=>
        score(p,t)>0 && canKill(p,t) && t.hp+shields(t)<=dmg(p)+Number(p.hero===93) &&
        !t.hand.length && !ready(t,2) && !t.armor);
      const basePrefer = expert(p) && p.hero===134 && !p.ult && (p.overload||0)<2 && !p.onLoan && !pressure?3:
        expert(p) && p.hero===135 && !initial && p.id===g.active && missing(p) && attacks(p)>1 && (p.hp>1||!p.ult||p.fury)?1:
        expert(p) && !initial && p.id===g.active && (p.fury || p.onLoan || p.hunt) && attacks(p)>0?0:
        expert(p) && !initial && p.id===g.active && attacks(p)>1 && p.hp+shields(p)>2 && near(p,D)?1:
        expert(p) && (p.hero===130 || p.hero===134) && !g.attr && near(p,A) ? 2 : expert(p) && (p.hero===135 && p.hp<=2 || p.hero===134 && p.overload>0) && p.id===g.active ? 1 : expert(p)&&!initial&&p.id===g.active&&p.hand.length===0&&num===1&&attacks(p)>0&&
        targets(p).some(t=>score(p,t)>0&&canKill(p,t)&&!t.hand.length) ? 0 :
        pressure && !near(p,A) ? 0 :
        initial || p.hp<=2 || (expert(p) && (p.role===S || p.role===G || p.role===R)) || p.hero===120 || p.hero===109 || p.hero===88 || p.trait==="谨慎" ? 2 : 1;
      const prefer=expert(p)&&plannedKills!=null ? count(p.hand,D)+Math.max(0,num-plannedKills) : expert(p)&&!initial ? dodgeGoal({...situation(p),base:basePrefer,
        drawCount:num,stock:bank.includes(A),closing:pressure&&!near(p,A)}) : basePrefer;
      let s = bank.map((x, i) =>
        option(
          x,
          x,
          x === D && count(bank.slice(0, i), D) < prefer - count(p.hand, D)
            ? 4
            : x === A
              ? 2
              : 1,
          { hand: x },
        ),
      );
      a = yield* select(
        p,
        why + " · 选择 " + num + " 张",
        s,
        num,
        num,
        "draw",
        { time: initial ? 15 : 10 },
      );
    }
    p.hand.push(...a);
    if (initial) return;
    const gain = event("draw", name(p) + " 摸了 " + a.length + " 张" + (fixed?"【"+fixed+"】":"手牌"), p, null, {
        qty: a.length,
        ordinary: true,
        fixedFace:fixed || undefined,
        phaseDraw:why==="摸牌" && g.stage==="摸牌",
        triggerType,
        why,
        chosen,
        faces: viewable(p) ? [...a] : undefined,
        total: p.hand.length,
      });
    yield gain;
  }
  function empty() {
    if (!g.pile.length && !g.attr) {
      g.attr = true;
      log("神秘牌耗尽，进入消耗战！");
    }
  }
  function* revealDrop(p, cards, slot = null, cannon = null) {
    if (!cards.length) return;
    const list = cards.map((c) => (typeof c === "string" ? c : { ...c }));
    yield event(
      "drop",
      (cannon ? name(cannon)+" 使用【钢铁弩炮】摧毁"+name(p)+"的防具 " : name(p)+" 弃置 ") +
        list.map((c) => (typeof c === "string" ? c : M[c.id].n)).join("、"),
      p,
      null,
      { cards: list, qty: list.length, slot, ...(cannon?{armorBreakBy:cannon.id}:{}) },
    );
  }
  // Payment removes cards immediately. Present the cause before the last-card bonus.
  const pendingBonus = new Map();
  const nimble = p => p.hero===108 && p.hp>0 && !p.dead;
  function* replenish(p,kind,pending=0){
    if(!nimble(p))return;
    const used=frame.nimble??=new Set(),key=p.id+":"+kind;
    if(used.has(key))return;
    used.add(key);
    yield event("ability",name(p)+" · 巧手，失去最后一张"+(kind==="hand"?"手牌":"神秘牌"),p,null,{skillName:"巧手",emptyKind:kind});
    yield* draw(p,1,"巧手",false,null,null,pending);
    yield* myst(p,1,false,false,"巧手");
  }
  function* afterPayment(p,pending=0) {
    const kind = pendingBonus.get(p);
    if (!kind) return;
    pendingBonus.delete(p);
    yield* replenish(p,kind,pending);
  }
  function* loseHand(p, list, discarded = false, transfer = false) {
    if (!discarded && !transfer) g.stats[p.id].hand += list.length;
    let had = p.hand.length;
    list.forEach((v) => remove(p.hand, v));
    if (discarded) yield* revealDrop(p, list);
    if (had && !p.hand.length && nimble(p)) {
      pendingBonus.set(p, "hand");
      if (discarded) yield* afterPayment(p);
    }
  }
  function* loseM(p, c, discard = false, reveal = discard) {
    if (!remove(p.m, c)) return;
    if(c.copy)delete p.shadow;
    if (reveal) yield* revealDrop(p, [c]);
    if (!p.m.length && nimble(p)) {
      pendingBonus.set(p, "secret");
      if (reveal) yield* afterPayment(p);
    }

  }
  function takeMystery(origin){
    const c=origin==="阶段神秘牌"?g.pile.pop():g.pile.shift();
    return c;
  }
  function* receive(p, c, rec = false, origin = "从牌堆") {
    let replaced = false;
    while (c && !p.dead && !p.returning && c.id === 97 && p.hero !== 98) {
      const t = ps[c.owner];
      const reason = replaced ? "蘑菇补摸" : origin;
      yield event("trap", name(p) + " " + reason + "摸到蘑菇", t, p, {
        card: c,
        reason,
      });
      let triggered=false;
      if (
        p.mushroomTurn !== g.turn &&
        (t.dead ||
          (yield* yes(
            t,
            "蘑菇 · 对" + name(p) + "造成 1 点伤害？",
            score(t, p),
          )))
      )
        yield* hurt(t,p,1,"菇",false,"",false,false,()=>{triggered=true});
      if(!triggered && !t.dead && t.hp>0){
        t.m.push(c);g.onArrival?.(t.id,c);
        yield event("trapReturn","蘑菇未造成伤害，回到"+name(t)+"手中",t,p,{card:c});
      }
      if (p.dead || p.returning) return false;
      c = takeMystery(origin);
      empty();
      replaced = true;
      if (c)
        yield event("refill", name(p) + " 蘑菇补摸一张神秘牌", p, null, {
          qty: 1,
        });
    }
    if (!c || p.dead || p.returning) return false;
    if (rec && !replaced)
      yield event("refill", name(p) + " 重铸补牌", p, null, { qty: 1 });
    p.m.push(c);
    g.onArrival?.(p.id,c);
    return c;
  }
  function* myst(p, n, purchase = false, recast = false, why = "") {
    let k = 0, lastCard;
    while (k < n && g.pile.length && !p.dead && !p.returning) {
      const c = takeMystery(why);
      empty();
      const received = yield* receive(p, c, recast,
        purchase ? "购买" : recast ? "重铸" : why || "从牌堆");
      if (received) {
        lastCard = received;
        k++;
      }
    }
    if (k || purchase)
      yield event(
        "draw",
        name(p) +
          (purchase ? " 购买 " + n + " 张 ·" : "") +
          " 获得 " +
          k +
          " 张神秘牌",
        p,
        null,
        { qty: k, purchase: purchase ? n : 0, recast, why, secretTotal:p.m.length },
      );
    return lastCard;
  }
  function* heal(p, n = 1, healer = p, skillName = "",showFull=false) {
    if (p.dead || p.hp<=0 || p.pendingSave || p.burn !== null || (!showFull && p.hp >= healLimit(p))) return;
    n = Math.min(n+Number(n>0 && p.armor?.id===38), healLimit(p) - p.hp);
    p.hp += n;
    g.stats[healer.id].healing += n;
    yield event("heal", name(p) + " 回复 " + n + " 点生命", healer, p, {
      num: n,
      skillName,
    });
  }
  function* restoreShield(p,skillName){
    if(!fixedSlot(p)||p.fixedShield)return;
    p.fixedShield=1;
    yield event("ability",skillName+" · 回复 1 点护盾",p,p,{skillName,shieldGain:1,restored:true});
  }
  function removeLight(p,n=1){
    p.layersShield=Math.max(0,bonusShield(p)-n);
    if(!p.layersShield)delete p.shield;
  }
  function* strip(p, slot, cannon = null) {
    const c = p[slot];
    if (!c) return;
    if(slot==="weapon")p.chase=null;
    p[slot] = null;
    yield* revealDrop(p, [c], slot, cannon);

  }
  function* spend(p, c, action = true) {
    g.stats[p.id].secret++;
    yield* loseM(p, c);
    if (g.active === p.id && action) {
      p.played++;
      if(p.hero===120 && !(p.played%2))p.windDue++;
      // Conversions spend a use even when the original card would be free.
      if (action==="convert" || ![45, 48].includes(c.id)) p.spent++;
      p.usedCard = true;
      p.acted = true;
    }
  }
  function* equip(p, c, acquired=false, before=[dmg(p),reach(p)]) {
    const slot = M[c.id].atk ? "weapon" : "armor";
    yield* strip(p, slot);
    p[slot] = c;
    if(g.active===p.id)p.equippedThisTurn[slot]=true;
    if(c.id===121)p.bowShield=(p.bowShield||0)+1;
    yield event("equip", name(p) + " 装备了" + M[c.id].n, p, null, {
      gear: c.id, acquired, shieldGain:c.id===121?1:0,
      gainAtk:Math.max(0,dmg(p)-before[0]),gainRange:Math.max(0,reach(p)-before[1]),
    });
  }
  function* mirror(p){
    if(p.hero===87 && p.hp===1)yield event("ability",name(p)+" · 镜花水月，不能成为杀的目标",p,p,{skillName:"镜花水月",specialLine:"illusion87"});
  }
  function* enterCritical(p,from,forced=false){
    if(wid(p)===25 && !p.weapon.faded){
      p.weapon.faded = true;
      p.hp = 1;
      yield event("heal", name(p) + " 的守护天使生效", p, p, {
        num: 1,
        angel: true,
      });
      yield* mirror(p);
      return;
    }
    if(!forced && (from?.hero!==105 || p===from))
      yield event("dying",name(p)+" 进入临死状态",p);
  }
  function* save(p,from,forced=false,bonusDraw=0){
    if(forced){
      yield* enterCritical(p,from,true);
      if(p.hp>0)return;
    }
    if (!forced && (from?.hero !== 105 || p === from)) {

      if(p.hero===135 && !p.ult && (yield* yes(p,"无尽怒火 · 回复至 1 点生命并免疫伤害？",20))){
        p.ult=p.fury=true;p.hp=1;
        yield event("ability","无尽怒火",p,p,{skillName:"无尽怒火"});
        yield event("revive","无尽怒火 · 回复至 1 点生命",p,p,{num:1});
        return;
      }
      const chem=living().find(x=>x.hero===132 && x!==p && visible(x,p,1));
      if(chem && !chem.ult && !chem.bailUsed && !p.onLoan){
        const priority=(p===boss && [S,G].includes(chem.role)) || score(chem,p)<0;
        const canFund=p.hand.length>=rescueCost(p) || (sees(chem,p) && !p.valor && p.m.some(c=>c.id===21));
        const execution=targets(chem).some(x=>x!==p && score(chem,x)>0 && x.hp+shields(x)<=2 && x.hand.length<2);
        if(yield* yes(chem,"及时救难 · 令"+name(p)+"立即执行完整额外回合，未击杀将直接阵亡？（整局限一次）",
          priority && (!canFund || execution && (g.duo||p!==boss)) && !chem.m.some(c=>c.id===21)?9:-8)){
          yield* bailout(chem,p,from);
          return;
        }
      }
      for (const q of route(p.id).filter((x) => !x.dead && (x===p||x.hp>0))) {
        const potions = q.valor?[]:q.m.filter(c=>c.id===21), potion=potions[0],
          opts = [];
        let help =
          (p === q ? 20 : -score(q, p)) + (p === boss && q.role === S ? 9 : 0);

        if((!waiting(q))){
          const prob=team(q)[p.id], danger=score(q,p);
          const hasPotion=!!potion&&!(q.id===g.active&&q.spent>=useLimit(q));
          // Keep the actual seat object for range. Test targetability at restored health.
          const exposed=from&&from!==p&&!from.dead&&from.id===g.active&&attacks(from)>0
            &&from.hand.length>0&&canKill(from,p,false,1);
          help=rescue({role:q.role,self:p===q,governor:!g.duo&&p===boss,
            unresolved:ps.filter(x=>!x.dead).length,ally:danger<0,threat:danger,
            cost:rescueCost(p,q),cash:q.hand.length,potion:hasPotion,health:q.hp,
            followUp:exposed,exhausted:!p.hand.length&&!p.m.length&&!ready(p,2)&&p.armor?.id!==8,
            sourceIsSelf:from===q,loss:prob.loss,win:prob.win});
          if(expert(q))help=aidScore(help,{role:q.role,governor:!g.duo&&p===boss,own:p===q,
            loss:prob.loss,win:prob.win,allyChance:q.role===R?prob[R]:prob[G],health:q.hp,
            cash:q.hand.length,cost:rescueCost(p,q),potion:hasPotion,
            bossDanger:!g.duo&&!boss.dead && boss.hp+shields(boss)<=2 && boss.hand.length<rescueCost(boss)});
        }
        if(g.duo && q!==p)help=q.role===p.role?12:-100;
        if (
          potion &&
          !(q.id === g.active && q.spent >= useLimit(q))
        )
          for(const card of potions)opts.push(option("腐败药水", card, help + 0.8, {card}));
        const cost=rescueCost(p,q);
        if ((q === p || rune(q,4)) && q.hand.length >= cost) opts.push(option("支付 "+cost+" 金币", 2, help - 0.7));
        if (!opts.length) continue;
        opts.push(option("放弃救援", 0, 0));
        let r = yield* ask(q, "救援 · " + name(p), opts, "respond", 10, {
          auto: opts.length - 1,
          rescueTarget: p.id, rescueCost:cost,
          songRescue: !!from?.singing,
        });
        if (r) {
          if (r !== 2) {
            yield* spend(q, r);
            yield event("card", name(q) + " 打出腐败药水救援" + name(p), q, p, {
              card: r,
            });

          } else {
            yield* loseHand(q, yield* cards(q, cost, "买活 · 支付"+cost+"张手牌"));
            p.goldRevived=true;
          }
          if (r === 2)
            yield event(
              "rescueGold",
              name(q) + " 支付 "+cost+" 金币买活" + name(p),
              q,
              p,
              { qty: cost },
            );
            yield* afterPayment(q);
          p.hp = 1;
          if (p === boss) q.threat -= 2;
          yield event(
            "revive",
            name(q) +
              (r === 2 ? " 用 "+cost+" 金币买活了" : " 用腐败药水救回了") +
              name(p),
            q,
            p,
            {
              num: 1,
            },
          );
          yield* mirror(p);
          return;
        }
      }
    }
    p.dead = true;delete p.inside;for(const x of ps)if(x.scout===p.id || x===p)delete x.scout;
    if(exploding.has(p)&&p.marks!=null)p.pendingBlast=true;
    for (const target of ps)
      if (target.revealedBy === p.id || target === p) {
        target.show = false;
        delete target.revealedBy;
        delete target.revealUntil;
      }
    p.delays=[];
    p.hp = 0;
    let loot = structuredClone({
      huntShield:p.huntShield,viShield:p.viShield,overload:p.overload,bowShield:p.bowShield,fractures:p.fractures,fixedShield:p.fixedShield,shield:p.shield,layersShield:p.layersShield,wall:p.wall,
      revenge:p.revenge,hitBy:p.hitBy,repeat:p.repeat,delays:p.delays,
      hand: p.hand,
      m: p.m,
      weapon: p.weapon,
      armor: p.armor,
      hero: p.hero,
      r: p.r,
      s: p.s,
      spell: p.spell,
      ult: p.ult,bailUsed:p.bailUsed,
      cycle: p.cycle, dodges:p.dodges,
      encore: p.encore,
      stack: p.stack,
      boost: p.boost,
      wild: p.wild,
    });
    p.hand = [];
    p.m = [];
    p.armor = p.weapon = null;
    delete p.shadow;
    delete p.echoGear;
    const firstBlood=!g.duo&&!g.firstDeath;g.firstDeath=true;
    yield event("death", name(p) + " 阵亡", from, p, {
      firstBlood, songKill:
        from?.hero === 101 && (from.singing) && from !== p
          ? (from.songKills = (from.songKills || 0) + 1)
          : 0,
      refresh: from?.hero === 92 && from.ult,
    });
    if(stop()){
      if(from && from!==p && !from.dead)from.kills++;
      throw victory;
    }
    const claim=from && from!==p && !from.dead && (from.hero===105||from.vessel) && !g.pending;
    if(claim && (yield* yes(from,"君命 · 附身"+name(p)+"并执行额外出牌阶段？",5)))
      g.pending={by:from.id,seat:p.id,loot};
    else if(!claim) yield* revealDrop(
      p,
      [...loot.hand, ...loot.m, loot.weapon, loot.armor].filter(Boolean),
    );
    for (const x of living())
      if (x.hero === 92 && p.hitBy.includes(x.id)) x.ult = false;
    if (from && from !== p && !from.dead) {
      from.kills++;
      if (from.hero === 90) yield event("ability", "利刃冲击", from);
      if (from.hero === 92) from.ult = false;
      if (from.hero === 99 && from.unlimited) from.keepBlood = true;
    }
    {
      // Keep distinct award events, but skip redundant choices if the same
      // player's guaranteed draws together exhaust their personal stock.
      const killer=from && from!==p && !from.dead ? from:null;
      const warrants=(p.contracts||[]).filter(c=>!ps[c.by].dead);
      const awards=new Map();
      if(!g.attr){
        for(const x of living()){
          if(!rune(x,4))continue;
          const base=x===killer?2:p.hitBy.includes(x.id)?1:0;
          if(base)awards.set(x.id,{id:x.id,base,bonus:0});
        }
      }
      for(const {by,qty} of warrants){
        const row=awards.get(by) || {id:by,base:0,bonus:0};
        row.bonus+=qty;
        awards.set(by,row);
      }
      const rewards=Array.from(awards.values(),r=>({...r,
        coins:r.base+r.bonus,accepted:Math.min(r.base+r.bonus,stock(ps[r.id]).length)}));
      if(rewards.length){
        const qty=rewards.reduce((n,r)=>n+r.coins,0);
        const text=rewards.map(r=>name(ps[r.id])+(r.base?(r.id===killer?.id?" 启迪击杀":" 启迪助攻"):"")+
          " 赏金 ×"+r.coins+(r.bonus?"（悬赏令 +"+r.bonus+"）":"")+
          (r.accepted<r.coins?" · 可入手 "+r.accepted+" 张":"")).join("，");
        yield event("bounty",text,ps[rewards[0].id],p,{qty,killerId:killer?.id,rewards});
      }
      const due=new Map(rewards.map(r=>[r.id,r.coins+(r.id===killer?.id?bonusDraw:0)]));
      function* pay(id,qty,why){
        due.set(id,due.get(id)-qty);
        yield* draw(ps[id],qty,why,false,null,null,due.get(id));
      }
      for(const row of rewards)if(row.base)yield* pay(row.id,row.base,row.id===killer?.id?"赏金":"启迪助攻");
      for(const {by,qty} of warrants)yield* pay(by,qty,"悬赏令");
    }
    p.contracts=[];
  }
  function avoidStorm(p,x){
    return x.hero===109 && !boss.dead && (boss.hp<=1 || boss.hp+shields(boss)<=2) &&
      (p.role===G || p.role===B || p.role===S && living().length>2) &&
      (x.armor?.id===8 || (sees(p,x)?near(x,D):x.hand.length>0));
  }
  function* retaliation(q){
    if(q.dead || q.returning || frame.retaliated)return;
    const p=living().find(x=>x.hero===132 && x!==q && x.id!==g.active && visible(x,q));
    if(!p)return;
    const storm=avoidStorm(p,q);
    const enemy=score(p,q)>0, fragile=q.hp+shields(q)<=1;
    const opts=[];
    if(near(p,A) && canKill(p,q)){
      const profitable=!q.hand.length || fragile || p.hand.length>rescueCost(p);
      opts.push(option("杀",A,!storm&&enemy&&profitable?6+(fragile?6:0):-10,{hand:A}));
    }
    for(const c of showM(p)){
      if(![4,10,16,32,34,36,40,53,55,62,72,75,142].includes(c.id))continue;
      if([4,10].includes(c.id) && (dist(p,q)!==1 || !q.hand.length))continue;
      if([10,75].includes(c.id) && q.hero===108 || c.id===75 && !showM(q).length)continue;
      if(c.id===40 && !shields(q) && !q.armor || c.id===55 && !q.hand.length && !owned(q).length)continue;
      if(c.id===72 && (!q.weapon || !hireTargets(p,q).length) || c.id===32 && !canKill(p,q))continue;
      let rank=({16:q.hero===96?-5:q.hand.length?3:11,36:10,40:shields(q)*3,53:5,62:5,55:6,10:4,75:2,142:2})[c.id]??-3;
      if(storm && [62,32].includes(c.id) || !enemy || colorImmune(q,c) || q.fury || q.hero===87&&q.wounded)rank=-10;
      opts.push(option(M[c.id].n,c,rank,{card:c}));
    }
    if(!opts.length)return;
    const answer=yield* ask(p,"物尽其用 · 对"+name(q)+"出牌",[...opts,option("放弃",null)],"respond",10,{auto:opts.length,react62:true});
    if(!answer)return;
    frame.retaliated=true;
    yield event("ability","物尽其用",p,q,{skillName:"物尽其用"});
    if(answer===A){
      yield* loseHand(p,[p.hand.includes(A)?A:W]);
      yield* slash(p,q,true,false,0,false,"",[q]);
    }else yield* cast(p,answer,[q]);
  }
  const exploding=new Set();
  let batch=null;
  function* bundle(sequence){
    if(batch)return yield* sequence;
    const pending=batch=new Map();
    try {yield* sequence} finally {batch=null}
    for(const [target,[actor]] of pending){
      delete target.pendingSave;
      if(!target.hp&&!target.dead&&!target.returning)yield* enterCritical(target,actor);
    }
    for(const [target,[actor]] of pending)
      if(!target.hp&&!target.dead&&!target.returning)yield* save(target,actor);
  }
  let barrelCount=0;
  function* hurt(from,p,n,type="",ignoreArmor=false,source="",echo=false,windHit=false,onImpact=null){
    if(!from || !p || p.marks!==from.id || type==="失去" || exploding.has(p))
      return yield* applyDamage(...arguments);
    if(!batch)return yield* bundle(hurt(...arguments));
    // Freeze the connected barrels before casualties change distances.
    const order=clockwise(p,living().filter(t=>t.marks===from.id&&!exploding.has(t)));
    const chain=new Set([p]);
    for(const t of chain)for(const q of order)if(dist(t,q)===1)chain.add(q);
    for(const t of chain)exploding.add(t);
    let landed=false;
    try {
      yield* applyDamage(from,p,n,type,ignoreArmor,source,echo,windHit,()=>{
        if(!landed)onImpact?.();
        landed=true;
      });
      if(!landed)return;
      for(const t of chain){
        if(t.marks!==from.id)continue;
        const barrelNo=++barrelCount;
        if(!t.dead)yield* applyDamage(from,t,1,"火药桶",false,"",false,false,()=>{t.marks=null},barrelNo);
        if(t.marks===from.id){
          t.marks=null;delete t.pendingBlast;
          yield event("blast",name(t)+" 的火药桶引爆",from,t,{barrelNo});
        }
        if(!from.dead)yield* myst(from,1);
      }
    }finally{for(const t of chain)exploding.delete(t)}
  }
  let impactSerial=0;
  function* applyDamage(
    from,
    p,
    n,
    type = "",
    ignoreArmor = false,
    source = "",
    echo = false, windHit=false, onImpact=null, barrelNo=0,
  ) {
    if (!p || p.dead || p.returning || !n) return;
    if(p.hp<=0){
      if(batch?.has(p)){
        onImpact?.();
        const cause=source||({秘:"神秘牌",技:"英雄技能",杀秘:"杀＋神秘牌"}[type]||type);
        yield event("hit",cause+" 对"+name(p)+" 造成 0 点伤害",from,p,
          {num:0,cause,impactId:++impactSerial,barrelNo,originSkill:source,wasted:true});
      }
      return;
    }
    if(type==="弩炮"){
      outgoingHit(from,p,source,barrelNo);
      onImpact?.();
      yield event("absorb",name(from)+" 使用【钢铁弩炮】摧毁"+name(p)+"的 "+n+" 点护盾",from,p,{num:n,shieldBreak:true});
      if(from.hero===101 && !from.ult && from!==p){
        from.stack+=n;
        yield event("ability","契约 +"+n,from,p,{layers:from.stack});
      }else yield* afterDamage(from,p,n,{spell:true,shieldOnly:true});
      return;
    }
    const impactId=++impactSerial;
    let slashExtra=0,absorbed=0;
    function consumeShield(){
        const loan=Math.min(absorbed,p.loanShield||0), vi=Math.min(absorbed-loan,p.viShield||0);
        p.loanShield=(p.loanShield||0)-loan;p.viShield=(p.viShield||0)-vi; const bow=Math.min(absorbed-loan-vi,p.bowShield||0);p.bowShield=(p.bowShield||0)-bow;
        const hunt=Math.min(absorbed-loan-vi-bow,p.huntShield||0);
        p.huntShield=(p.huntShield||0)-hunt;
        const extra=Math.min(absorbed-loan-vi-bow-hunt,bonusShield(p));
        p.fixedShield=Math.max(0,(p.fixedShield||0)-(absorbed-loan-vi-bow-hunt-extra));
        if(extra)removeLight(p,extra);
    }
    const attack = type.includes(A),
      spell = type.includes("秘"),
      loss = type === "失去",
      fatigue = type === "消耗";
    if (from && from !== p) {
      if (p === boss) from.threat += 2;
      else if (p.threat > 1) from.threat -= 0.45;
      p.revenge[from.id]++;
    }
    const blind=!loss && from?.hero===131 && !frame.blindSpent?.has(from.id) && p.scout===from.id && from!==p && !frame.revealing?.has(p.id);
    
    if(!loss && p.fury){
      yield event("block",name(p)+" · 无尽怒火免疫伤害",p);
      return;
    }
    if (from?.hero === 101 && ((!from.ult)) && !loss && from !== p) {
      onImpact?.();
      from.stack += n;
      yield event("ability", "契约 +" + n, from, p, { layers: from.stack });
      return;
    }
    if (!loss) {
      if(p.hero===87 && p.wounded){
        yield event("ability",name(p)+" · 魔影迷踪，本次伤害无效",p,p,{skillName:"魔影迷踪",mirrorBlock:true});
        return;
      }
      if(fatigue && p.hero===110)return;
      if(p.hero===96 && type==="秘武"){
        yield event("ability",name(p)+" · 万众倾倒，免疫武斗之约伤害",p,p,{skillName:"万众倾倒",specialLine:"duel96",endDuel:true});
        return;
      }
      if(blind){ (frame.blindSpent??=new Set()).add(from.id);n++; }
      if (!ignoreArmor && from?.hero!==134 && p.armor?.id === 38 && n > 1) {
        const reduced = n - 1;
        n = 1;
        yield event("armorGuard", name(p) + " 振奋盔甲 · 减伤 " + reduced, p, null, { reduced });
      }
      if(attack)slashExtra=Math.max(0,n-1);
      if(shields(p)){
        absorbed=Math.min(n,shields(p));
        n-=absorbed;
        if(!n || p.vessel){
        if(type==="菇")p.mushroomTurn=g.turn;
        consumeShield();
        outgoingHit(from,p,source,barrelNo);
        onImpact?.();
        yield event("absorb",name(p)+(barrelNo?" 火药桶 · 护盾抵挡 ":" 护盾抵挡 ")+absorbed+" 点伤害",from,p,{slashTotal:slashExtra+1,slashExtra:n?0:slashExtra,num:absorbed,overflow:n>0,barrelNo,impactId,originSkill:source});
        yield* afterDamage(from,p,absorbed,{attack,spell,echo,windHit,shieldOnly:true,tavern:source===M[34].n});
        if(!n)return;
        }
      }
    }
    if (p.vessel) {
      p.returning = true;
      yield event("ability", "君命结束，回归本体", p);
      return;
    }
    const healText=()=>"回复 "+(p.armor?.id===38?2:1)+" 点生命"+(!g.attr && stock(p).some(x=>x===D||x===W)?"并摸一张闪":"");
    if (
      (!loss) &&
      n >= p.hp &&
      ready(p, 1) &&
      p.hp < healLimit(p) &&
      p.burn === null &&
      (yield* yes(p, "致命伤害前使用治疗？", n < Math.min(healLimit(p),p.hp+1+Number(p.armor?.id===38)) ? 9 : -4, 5, "治疗", {
        spellPrompt: 1,
        source: p.id,
        threat: "致命伤害前 · "+healText(),
        healText:healText(),
      }))
    ) {
      p.spell = true;
      yield event("ability", name(p) + " 发动治疗", p, p, { spellId: 1, detail: healText() });
      yield* heal(p);
      yield* draw(p,1,"治疗",false,D);
    }
    if(absorbed)consumeShield();
    if (type === "菇") p.mushroomTurn = g.turn;
    if (from && from !== p) g.stats[from.id].damage += Math.min(n, p.hp);
    const fracture=attack && from && wid(from)===122 && n<p.hp ? n : 0;
    if(fracture)p.fractures=(p.fractures||0)+fracture;
    const dealt=Math.min(n,p.hp);
    if(!loss && dealt>0)outgoingHit(from,p,source,barrelNo);
    onImpact?.();
    p.hp = Math.max(0, p.hp - n);
    if(!p.hp&&batch)p.pendingSave=true;
    p.wounded = true;
    p.harmed = true;
    if (from && !p.hitBy.includes(from.id)) p.hitBy.push(from.id);
    const damageType =
      {
        杀: "杀",
        杀秘: "杀＋神秘牌",
        秘: "神秘牌",
        秘武: "武斗之约",
        技: "英雄技能",
        菇: "提莫的蘑菇",
        消耗: "消耗战",
        失去: "生命流失",
        点燃: "点燃",
      }[type] || type;
    const cause =
      source && source !== damageType ? source + " " + damageType : damageType;
    yield event(
      "hit",
      cause +
        " " +
        (from ? name(from) + " 对" : "") +
        name(p) +
        (loss ? "失去" : "造成") +
        " " +
        (n+absorbed) +
        " 点" +
        (loss ? "生命" : "伤害") + (absorbed?"（抵挡 "+absorbed+" 盾，扣 "+dealt+" 血）":"") + (fracture ? " · 破碎血槽 ×"+fracture : ""),
      from,
      p,
      { slashTotal:slashExtra+1,slashExtra,barrelNo,impactId,originSkill:source,num:n+absorbed,absorbed,dealt,cause, loss,blind, requiem:source==="安魂曲", fracture, endDuel: type === "秘武" },
    );
    yield* mirror(p);
    const fatal = !p.hp;
    if(fatal && batch)batch.set(p,[from,0]);
    else if(fatal)yield* enterCritical(p,from);
    if(!loss)yield* afterDamage(from,p,dealt+absorbed,{attack,spell,echo,windHit,fatal,tavern:source===M[34].n});
    if(fatal&&!batch&&!p.hp&&!p.dead)yield* save(p,from);
  }
  function outgoingHit(from,p,source,barrelNo){
    if(from?.hero===88 && source!==H[88].skills[1][0])from.ult=false;
    if(from?.hero===104 && source==="势不可挡" && !barrelNo)p.skipActionBy=from.id;
  }
  function* afterDamage(from,p,points,{attack=false,spell=false,echo=false,windHit=false,fatal=false,tavern=false,shieldOnly=false}={}){
    if(from && !from.dead && (from!==p||tavern)){
      if(from.hero===135 && spell && from.id===g.active && !from.spin.includes(p.id))from.spin.push(p.id);
      if(from.hero===133 && points>0){
        if(!frame.viBonus?.has(from.id)){
          (frame.viBonus??=new Set()).add(from.id);
          from.viShield=(from.viShield||0)+1;
          yield event("ability","爆裂护盾",from,from,{skillName:"爆裂护盾",shieldGain:1});
          yield* draw(from,1,"爆裂护盾");
          yield* myst(from,1,false,false,"爆裂护盾");
        }
        if(!fatal && !frame.viSpent?.has(from.id) && !p.dead && !p.returning && !from.dead && from.spent<useLimit(from) &&
          (yield* yes(from,"透体之劲 · 消耗 1 次神秘牌额度，对"+name(p)+"追加 1 点伤害？",
             !p.fury && !(p.hero===87&&p.wounded) && score(from,p)>0 && (p.hp+shields(p)===1 ||
               from.spent+1<useLimit(from) || !from.m.some(c=>c.id===36) ||
               !targets(from).some(t=>t!==p && score(from,t)>0 && t.hp+shields(t)===1 && !t.fury && !ready(t,2)))?9:-10))){
          (frame.viSpent??=new Set()).add(from.id);
          from.spent++;
          yield event("ability","透体之劲",from,p,{skillName:"透体之劲"});
          yield* hurt(from,p,1,"技",false,"透体之劲");
        }
      }
    }
    if(!shieldOnly && !fatal && !p.dead)yield* retaliation(p);
    if (!shieldOnly && !fatal && !p.dead && !p.returning) {
      if (p.hero === 101 && ((!p.ult))) {
        p.stack += points;
        yield event("ability", "契约 +" + points, p, p, { layers: p.stack });
      }
      if (p.hero === 89) {
        let q = yield* choose(
          p,
          "护盾屏障 · 选择一名英雄",
          targets(p, true),
          (x) => support(p,x,true),
          false,
        );
        if (q) {
          q.layersShield=bonusShield(q)+1;
          q.shield = p.id;
          yield event("ability", "护盾屏障", p, q, {shieldGain:1});
        }
      }
      if (
        p.hero === 102 &&
        from &&
        (from !== p || tavern) &&
        !from.dead &&
        ((yield* yes(p,"狂沙猛攻 · 反击"+name(from)+"？",score(p,from)))) &&
        (yield event("ability", "狂沙猛攻", p, from),
        !(yield* defend(from, p, D, "狂沙猛攻")))
      )
        yield* hurt(p, from, 1, "技", false, "狂沙猛攻");
    }
    if (!shieldOnly && (p.hp>0 && p.hero === 94 && attack && !p.dead && !p.returning))
      yield* draw(p, 1, "护卫");
    if (from && !from.dead) {
      if (from.hero === 88 && (attack || spell)) {
        yield* draw(from, 1, "贪婪");
        yield* heal(from);
      }
      if ((from.hero === 92) && ((from.fervorTurn!==g.turn))){from.fervorTurn=g.turn;yield* myst(from, 1, false, false, "热诚");}
      if (from.hero === 99 && attack && !from.untouch) {
        from.untouch = true;
        yield event("ability", "阿尔法突袭", from, from);
      }
      if (from.hero === 93 && echo && attack && points >= 2) from.repeat.push(p.id);
      if (attack && wid(from) === 61) yield* heal(from,points);
      if (p.hp>0 && attack && wid(from) === 59 && !p.dead)
        yield* dismantle(from, p, true);
      if ((from.hero === 111) && spell) {
        const injured = targets(from,true).filter(t => t.hp < healLimit(t) && t.burn === null);
        if (injured.length) {
          const q = yield* choose(from, "光束 · 选择回复目标", injured, x => support(from,x), true);
          if (q) yield* heal(q, 1, from, "光束");
        }
      } else ;
      const bard=living().find(x=>x.hero===100);
      const stacks=from.bardStacks||0;
      const interrupt=stacks===2 && from.id===g.active && g.stage!=="结束";
      if(!shieldOnly && bard && bard!==from && from!==p && stacks<3 && !(fatal && bard===p) &&
         visible(bard,from) && (waiting(bard)||(!ally(bard,from)&&score(bard,from)>0)) &&
         (yield* yes(bard,"星体束缚 · 令"+name(from)+["下次少摸 1 张手牌","下次再少摸 1 张神秘牌",interrupt?"立即结束回合并跳过下次摸牌阶段":"跳过下次摸牌阶段"][stacks]+"？",score(bard,from)))){
        from.bardSource=bard.id;
        from.bardStacks=stacks+1;
        if(interrupt)from.boundEnd=true;
        yield event("ability","星体束缚 ×"+from.bardStacks+(interrupt?" · 立即结束回合":""),bard,from,{attack,spell});
      }

    }
    if(!fatal && windHit && !from?.boundEnd && from?.hero===120 && !from.ult && !from.dead && visible(from,p) && !p.dead &&
      (yield* yes(from,"狂风绝息斩 · 对"+name(p)+"追加 1 点伤害并回复护盾？",followTarget(from,p,1,"skill")+Number(!from.fixedShield)*3))){
      from.ult=true;
      const gain=!from.fixedShield;
      from.fixedShield=1;
      yield event("ability","狂风绝息斩"+(gain?" · 回复 1 点护盾":""),from,p,{skillName:"狂风绝息斩",shieldGain:+gain,restored:true,shieldTo:from.id});
      if(!(yield* evade(p,from,"狂风绝息斩")))yield* hurt(from,p,1,"技",false,"狂风绝息斩");
    }
    if(shieldOnly)return;
    let senna = living().find((x) => x.hero === 111 && x !== p && x !== from);
    if (
      (senna &&
      !g.attr &&
      stock(senna).length)
    )
      yield* draw(senna, 1, "黑雾吸取");
  }

  const hands = ["石头", "剪刀", "布"];
  function* judge(p, q, why) {
    let verdict, rerolls=0;
    do {
      const roll = (who) =>
        ask(
          who,
          why + " · 与" + name(who === p ? q : p) + "判定",
          hands.map((s, i) => option(s, i)),
          "rps",
          10,
          { opponent: (who === p ? q : p).id, why, secondRoll: who === q },
        );
      const a = yield* roll(p), b = yield* roll(q);
      verdict = a === b ? 0 : (a + 1) % 3 === b ? 1 : -1;
      yield event(
        "roll",
        name(p)+" "+hands[a]+"  ·  "+name(q)+" "+hands[b]+"   "+(!verdict?"平局":name(verdict>0?p:q)+"胜"),
        p,
        q,
        { left: a, right: b, verdict, why },
      );
      let v = living().find((x) => x.hero === 109 && showM(x).length);
      if (!v) break;
      // A tie is already a failed attack for one-sided checks.
      let advantage=0;
      if((!waiting(v))){
        const stake=score(v,p)-score(v,q);
        const gamble=why.startsWith("傲慢赌徒");
        advantage=gamble?stake*verdict:(verdict===1?stake:-stake);
        if(advantage<=1||rerolls>=2||(rerolls&&advantage<9)||(!gamble&&p.hp>1&&q.hp>1&&showM(v).length===1&&v!==p&&v!==q))break;
      }
      let os = showM(v).map((c) =>
        option(
          M[c.id].n,
          c,
          (!waiting(v))?Math.min(advantage,12)*.68-keepValue(v,c)*.82-rerolls*3-(showM(v).length===1?2:0):
          (verdict > 0 ? score(v, p) : score(v, q)) * 0.48 -
            value(c.id) * 0.6,
          { card: c },
        ),
      );
      os.push(option("不重判", null));
      let c = yield* ask(
        v,
        "先驱 · 消耗一张神秘牌重新判定？",
        os,
        "respond",
        10,
        { auto: os.length - 1 },
      );
      if (!c) break;
      rerolls++;yield* loseM(v, c, false, true);
      yield event("ability", "先驱 · 重新判定", v, p);
    } while (true);
    if(verdict && !why.startsWith("傲慢赌徒"))
      yield event("judgeWin","",verdict>0?p:q);
    return verdict;
  }
  const trick=c=>(M[c.id].type==="奇策");
  function* works(p, q, c) {
    if (!q || q.dead) return false;
    if (p !== q && colorImmune(q, c)) {
      yield event("block", name(q) + " 免疫黑色神秘牌", q);
      return false;
    }
    if (
      q !== p &&
      (waiting(q) || !gift(c, q)) &&
      (yield* evade(q, p, M[c.id].n, c.id===16 ? (!near(q,A)?2:1) : c.id===36 ? (p.hero===94?2:1) : [53,62].includes(c.id)?1:0))
    )
      return false;
    if (!trick(c)) return true;
    let blocked = false,
      who = p,
      good = gift(c, q);
    for (let loops = 0; loops < 6; loops++) {
      let cast = null,askedWard=false;
      for (let x of route(q.id)) {
        let shield = x.m.find((z) => z.id === 48);
        if (x.dead || x.valor || !shield || x === who) continue;
        let desir = score(x, q) * (good ? 1 : -1) * (blocked ? -1 : 1);
        if (
          (!waiting(x)) &&
          ((good !== blocked) === ally(x, q) || desir <= 1)
        )
          continue;
        askedWard=true;
        const wards=x.m.filter(z=>z.id===48);
        if(expert(x)){
          const self=x===q, visibleHand=self||sees(x,q), key=c.id===62?D:A;
          const cover=visibleHand ? count(q.hand,key)+count(q.hand,W)+
            (q.hero===95?showM(q).filter(y=>y.id!==48).length:0) : q.wild?q.hand.length:0;
          const safe=c.id===16 ? cover>p.hand.length+(p.hero===95?p.m.length:0) : cover>0;
          desir=wardPriority({id:c.id,helpful:good,score:score(x,q),self,
            governor:!g.duo&&q===boss,role:x.role,life:q.hp+shields(q),covered:safe,cards:q.hand.length,
            cost:rescueCost(q),armor:q.armor?.id,weapon:wid(q),wards:wards.length,
            immune:c.id===16 && q.hero===96 || [16,53,62].includes(c.id)&&q.hero===87&&q.wounded,
            attacker:x===p,expensive:self && q.hp<=2 && q.hand.length===rescueCost(q)});
        }
        const selected=yield* ask(x,"法杖庇护 · "+(loops?"反制"+name(who)+"的法杖庇护"+([53,62].includes(c.id)?" → "+name(q):""):"抵消"+M[c.id].n+" → "+name(q)),
          [...(wards).map(card=>option("打出庇护",card,desir-1,{card})),option("放弃",null,0)],
          "respond",5,{ward:shield,threat:loops?48:c.id,recipient:q.id,auto:wards.length});
        if(selected){
          cast=x;
          yield* spend(x,selected);
          yield event("card", name(x) + " 打出法杖庇护"+(loops?" 反制"+name(who)+"的法杖庇护":""), x, q, {
            counterWard:loops?who.id:null,
            card: selected,
            wardRoot:c.id,
            wardProtect:good===blocked,
            wardAlly:loops===0 && x!==q && [26,34,53,62].includes(c.id),
            reply: true,
          });
          yield* afterPayment(x);
          break;
        }
      }
      if (!cast) {
        if((!askedWard))yield event("wardWait","",p,null,{recipient:q.id});
        break;
      }
      who = cast;
      blocked = !blocked;
    }
    return !blocked;
  }
  // Evaluate a response using the actor's own cards and public information only.
  // In particular, the duel's private danger argument depends on the defender's hand.
  function counterFlashRank(p,q,what,danger,need){
    if(score(p,q)<=0 || q.fury || q.hero===87&&q.wounded)return -12;
    const seen=sees(p,q), life=q.hp+shields(q);
    const duel=what===M[16].n, slash=what===A || what.startsWith("挺进破坏者");
    const covered=what===M[62].n?D:A;
    const out=face=>!q.hand.length || (seen?!near(q,face):
      !known[q.id][face] && shortages[q.id][face]!=null && g.turn-shortages[q.id][face]<=4);
    const wary=seen && q.m.some(c=>c.id===48) && !p.m.some(c=>c.id===48);
    if(duel){
      if(q.hero===96 || wary)return -7;
      const theirMax=(seen?count(q.hand,A)+count(q.hand,W):Math.min(3,q.hand.length))+
        (q.hero===95?showM(q).length:q.hero===93?(seen?q.m.filter(c=>weaponSlash(q,c)).length:q.m.length):0);
      const ours=count(p.hand,A)+count(p.hand,W)+Math.min(p.id===g.active?Math.max(0,useLimit(p)-p.spent):Infinity,
        showM(p).filter(c=>p.hero===95 || weaponSlash(p,c)).length);
      if(p.hero===101 && !p.ult && p.hp<=1 && ours<theirMax)return -6;
      if(!theirMax || p.hero===96 || ours>=theirMax)return 10;
      return out(A) && q.hero!==95 && q.hero!==93 && life<=2 && (ours || p.hp>=2)?6:-5;
    }
    if(slash){
      if(seen && count(q.hand,D)+count(q.hand,W)>=need && ![52,123].includes(wid(p)))return -3;
      if(need===2 && q.hand.length<2)return 9;
      return danger>=life || danger>=2 && danger>shields(q) || out(D) && !shields(q)?10:-3;
    }
    if([M[53].n,M[62].n].includes(what))return !wary && out(covered) && life<=2?8:-4;
    if(what===M[40].n)return shields(q)>=2 || q.armor?.id===38 && dmg(p)>1 && near(p,A)?6:-4;
    if(what===M[55].n)return !wary && (wid(q)===25 || q.hand.length===1 && near(p,A))?5:-3;
    if([M[4].n,M[10].n,M[75].n,M[142].n,"窃听","调和命运"].includes(what))return -5;
    if(what==="安魂曲")return p.stack<life && p.stack+1>=life?9:-2;
    const n=what==="终极圣光"?2:Math.max(1,danger);
    return n>=life || n>=2 && n>shields(q) || what==="势不可挡" && !shields(q)?10:-3;
  }
  function* evade(q, p, what, danger=0, need=1) {
    const dodge=count(q.hand,D)+count(q.hand,W);
    const extraCover=expert(q) && q.hero===95?showM(q).length:0;
    const covered=what===A && dodge+extraCover>=need &&
      (wid(p)!==52 || (expert(q)&&p.hand.length<2)) && (wid(p)!==74 || (expert(q)&&!p.hand.length));
    const conserve=expert(q) && (
      q.fury && [A,M[36].n,M[62].n,M[53].n,M[16].n,"安魂曲","裂舍影","先锋之刃"].includes(what) ||
      what==="调和命运" || what===M[142].n || what==="安魂曲" && shields(q)>0 ||
      (q.hero===135 && !q.ult && q.hp>=3 && what===A && danger===1 && !q.onLoan && q.burn==null && route().slice(1).find(x=>!x.dead)===q) ||
      (what===M[53].n && (near(q,A)||extraCover)) ||
      (what===M[62].n && (near(q,D)||extraCover)) ||
      (what===M[16].n && q.hero===96) ||
      ([M[16].n,M[36].n,M[53].n,M[62].n,A].includes(what) && q.hero===87 && q.wounded) ||
      (what===M[75].n && q.hp>=2) ||
      (what===M[10].n && q.hand.length>2) ||
      (what===M[4].n && q.hand.length<=1) ||
      (what===M[40].n && !q.armor && !shields(q))
    );
    const protectedHit=what===A && shields(q)>=danger && q.marks==null && danger>0;
    if (
      q !== p &&
      q.id !== g.active &&
      ready(q, 2) &&
      (yield* yes(
        q,
        "闪现 · 抵消" + name(p) + "的" + what + "？",
        covered || protectedHit || conserve ? -5 :
        expert(q) && danger>0 && danger>=q.hp+shields(q) ? 24 :
        (what===A || what.startsWith("挺进破坏者")) && danger>=q.hp+shields(q) ? 24 :
        expert(q) && what===M[40].n && shields(q)>=2 ? 11 :
        expert(q) && what===M[55].n && wid(q)===25 && !q.weapon.faded && q.hp<=2 ? 12 :
        (what===A) && p.hero===93 && p.shots>0 && p.shots%2===0 ? 20 :
        (what===A) && p.hero===93 && p.shots%2===1 && danger<q.hp+shields(q) ? -6 :
        (danger>=2) ? 12 :
        (what===A) && p.hero===93 && p.shots%2===1 && q.hp>1 ? -3 :
        q.hp <= 1 || (!near(q, D) && score(q, p) > 1) ? 3 : -1,
        5,
        "闪现",
        { spellPrompt: 2, source: p.id, threat: what },
      ))
    ) {
      q.spell = true;
      yield event("block", name(q)+" 发动闪现应对"+name(p)+"的【"+what+"】", q, null,
        {spellId:2, flashMode:"defense", original:what, flashSource:p.id, detail:"尝试抵消【"+what+"】"});
      if(ready(p,2)){
        const rank=expert(p) ? counterFlashRank(p,q,what,danger,need) : 1;
        if(yield* yes(p,"闪现 · 反制"+name(q)+"的闪现，继续结算【"+what+"】？",
          rank,5,"反制闪现",{spellPrompt:2,source:q.id,threat:"闪现",counterFlash:true,original:what})){
          p.spell=true;
          yield event("block",name(p)+" 反制"+name(q)+"的闪现，继续结算【"+what+"】",p,q,
            {spellId:2,flashMode:"counter",original:what,detail:"反制成功，继续结算【"+what+"】"});
          return false;
        }
      }
      yield event("flashResolved",name(q)+" 的闪现生效，抵消【"+what+"】对自己的效果",q,p,{original:what});
      return true;
    }
    return false;
  }
  // Snapshot the number when a kill is played, before nested responses can change it.
  function countStrike(p){
    const number=p.cycle+1;
    p.cycle=number%4;
    p.lastStrike=number;
    return number;
  }
  // Compare actual health damage and immediate objectives for forced follow-ups.
  function followTarget(p,x,n,kind){
    const attitude=score(p,x);
    if(attitude<=0)return attitude-30;
    if(x.fury || kind!=="life" && x.hero===87 && x.wounded)return -20;
    const amount=kind==="life"?n:Math.max(0,(kind==="song" ? (x.hero===87?1:n):x.armor?.id===38?1:n)-shields(x));
    const prob=team(p)[x.id], evade=ready(x,2), saved=wid(x)===25 && !x.weapon.faded;
    const lethal=amount>=x.hp && (!evade||ready(p,2)) &&
      !(kind!=="life" && amount===x.hp && ready(x,1) && x.burn==null && x.hp<healLimit(x));
    const dies=lethal && !saved && x.hand.length<rescueCost(x);
    const witness=!g.attr&&living().find(t=>t.hero===111 && t!==p && t!==x && t.hand.length<6);
    const feed=witness&&amount>0?(ally(p,witness)?1:-2.5):0;
    return attitude+feed+(lethal&&!saved?5:0)+Math.min(x.hp,amount)*2+(dies?15+50*prob.win-100*prob.loss:0)-(evade?4:0);
  }
  function* fourth(p) {
    p.encore++;
    const damage = p.encore;
    if(!targets(p).length) return;
    yield event("curtainCall",name(p)+" 第四枪 · 谢幕发动",p,null,{encore:damage, count:p.encore});
    const q = yield* choose(
      p,
      "谢幕 · 造成 " + damage + " 点伤害",
      targets(p),
      (x) => expert(p)?followTarget(p,x,damage,"shot"):score(p, x) + 1,
      false, damage,
    );
    if (q) yield event("ability", "谢幕", p, q);
    if (q && !(yield* evade(q, p, "谢幕",damage)))
      yield* hurt(p, q, damage, "技", false, "谢幕");
  }
  function counterPriority(p){
    if(!expert(p))return t=>score(p,t);
    const v=publicView(p,[]);
    return t=>{
      const q=v.seats[t.id],storm=p.hero===109;
      const value=followTarget(p,t,storm?2:1,"skill");
      if(value<=0 || storm)return value;
      // Zhao Xin can draw a dodge, but a counter from Viktor or another
      // Zhao Xin can hit the defender before the original Slash is over.
      const answer=response(q);
      const block=q.armor===8?(1+2*answer)/3:answer;
      const risk=q.hero===109 || q.hero===95 && q.secret ? (p.hp+shields(p)<=2?9:3):0;
      return value*(1-block)+block*(Math.min(3,q.attitude*.35)-risk);
    };
  }
  function* respondBonus(p, k, played = false, viaMystery = false) {
    if(played && !p.dead){

      if(p.hero===130 && k===D)yield* myst(p,1,false,false,"掠影步");
      if(p.hero===134 && k===D){
        p.overload=(p.overload||0)+1;
        yield event("ability","极限超载 · 免次数杀 ×"+p.overload,p,p,{skillName:"极限超载"});
      }
    }
    if(played && k===D && p.hero===120 && !p.dead){
      p.dodges=(p.dodges+1)%3;
      if(!p.dodges){
        yield* restoreShield(p,"浪客之道");
      }
    }
    if (played && k === D && p.hero === 88 && !p.ult && !p.dead) {
      const list = targets(p);
      if (list.length) {
        const rankLotus = (x) => expert(p) ? (p.hp+shields(p)>1 && score(p,x)>0 && !ready(x,2)
            ? followTarget(p,x,1,"skill")-(p.hp<=2 && !shields(p)?12:4)-(x.hp+shields(x)>1?12:0) : -20)
            : g.ranked ? (p.hp+shields(p)>1&&score(p,x)>0 ? score(p,x)+(x.hp+shields(x)===1&&!ready(x,2)?12:0)-(p.hp===2?5:0):-20) : (p.hp > 1 ? score(p, x) : -20);
        const opts=list.map(x=>option(name(x),x.id,rankLotus(x),{target:x.id}));
        opts.push(option("放弃",-1));
        const first=aiBest(opts),def=[];
        if(first<list.length && (!expert(p)||opts[first].score>0)){
          def.push(first);
          const other=list.map((x,i)=>i).filter(i=>i!==first && score(p,list[i])>0 && !ready(list[i],2))
            .sort((a,b)=>opts[b].score-opts[a].score)[0];
          if(other!=null)def.push(other);
        }
        const choice=yield {kind:"multi",who:p.id,title:"死亡莲华 · 选择 1～2 名目标",
          opts,min:1,max:Math.min(2,list.length),time:10,lotus:true,def,auto:list.length};
        const ids=Array.isArray(choice)?choice:[choice];
        const chosen=[...new Set(ids)].filter(i=>Number.isInteger(i)&&i>=0&&i<list.length).slice(0,2).map(i=>list[i]);
        if(chosen.length)yield* skill(p,1,clockwise(p,chosen),true);
      }
    }

    if (!p.dead && !p.returning && k === D && (p.hero===109 || (p.hero===95 && viaMystery))) {
      const priority=counterPriority(p);
      if((p.hero===95)&&(!targets(p).length || !(yield* yes(p,"招架 · 令一名目标打出闪？",Math.max(...targets(p).map(priority))))))return;
      let q = yield* choose(
        p,
        p.hero === 95 ? "招架 · 令目标打出闪" : "风暴 · 选择判定目标",
        targets(p),
        priority,
        false,
      );
      if (q) yield event("ability", p.hero === 95 ? "招架" : "风暴", p, q);
      if (q && !(yield* evade(q, p, "反击",p.hero===109?2:1))) {
        if (
          p.hero === 95
            ? !(yield* defend(q, p, D, "招架"))
            : (yield* judge(p, q, "风暴")) === 1
        )
          yield* hurt(p, q, (p.hero === 109) ? 2 : 1, "技", false, p.hero === 95 ? "招架" : "风暴");
      }
    }
  }
  // Compare only public health, mitigation and risk. Never inspect an ally's hand faces.
  function takeoverRisk(x,amount,source){
    if(x.fury || x.hero===96 || (x.hero===87 && x.wounded) ||
       (source.hero===101 && !source.ult && x!==source))return 0;
    const damage=x.armor?.id===38 && source.hero!==134?1:amount;
    const loss=Math.max(0,damage-shields(x));
    const left=x.hp-loss;
    if(!loss)return .24*damage;
    if(left<=0)return 100+loss*4+(x.burn!=null?12:0);
    return loss*3+(left===1?6:left===2?1.8:0)+(x.burn!=null?2:0);
  }
  function* defend(p, q, k, why, armor = true, replyCard = null, incoming=0,forcedRound=-1) {
    if (p.dead) return false;
    if (
      k === D && q.hero!==134 &&
      armor &&
      p.armor?.id === 8 &&
      q !== p &&
      !q.dead &&
      (yield* yes(p, "兰顿之兆 · 与" + name(q) + "判定？",1,10,"发动",{source:q.id,why,auto:expert(p)?0:1}))
    ) {
      if ((yield* judge(p, q, "兰顿之兆")) === 1) {
        yield event("block",name(p)+" 兰顿之兆 · 打出闪",p,q,{hand:D,why,replyCard,virtual:true,fromRanduin:true});
        yield* respondBonus(p,D,true);
        return true;
      }
    }
    // The same presentation window runs whether or not a bot has a matching card.
    if (p !== me)
      yield {
        kind: "fx",
        fx: "request",
        who: p.id,
        target: q.id,
        requested: k,source:q.id,
        why,
        text: "",
      };
    let o = [];
    const saveDodge=k===D && why==="抵挡杀" && q.hero===93 && q.shots%2===1 && q.hand.length+q.m.length>0 &&
      p.hp+shields(p)>2 && !ready(p,2) && ![95,88,120,109,99,130,134].includes(p.hero) &&
      count(p.hand,D)+count(p.hand,W)===1 && p.marks==null && p.burn==null && !p.stasis && incoming===1 && p.hero!==89 && p.hero!==101;
    if (near(p, k))
      o.push(
        option("打出" + k, p.hand.includes(k) ? k : W, saveDodge?-6:8, {
          hand: p.hand.includes(k) ? k : W,
        }),
      );
    if (p.id !== g.active || p.spent < useLimit(p))
      showM(p).filter(c=>p.hero===95 || (k===A && weaponSlash(p,c))).forEach((c) =>
        o.push(
          option(M[c.id].n + "作" + k, c,
            p.hero===95 && p.hand.length===rescueCost(p) && p.hp<=2 && keepValue(p,c)<=4
              ? 10 : Math.max(expert(p) && Math.max(1,incoming)>=p.hp+shields(p) ? 2 : -Infinity,
                  5 - (p.hero===95?keepValue(p,c):value(c.id)) * 0.3), { card: c }),
        ),
      );
    if (o.length || ((k===D || k===A))) {
      const available=count(p.hand,D)+count(p.hand,W)+(p.hero===95?Math.min(showM(p).length,p.id===g.active?Math.max(0,useLimit(p)-p.spent):Infinity):0);
      // The first of two dodges can still produce a shield or a counter.
      // Never sacrifice the only buyback for a speculative on-dodge bonus.
      const short=k===D && why==="抵挡杀 1/2" && available<2 && !(armor && p.armor?.id===8);
      const lastFund=p.hand.length===rescueCost(p) && incoming>=p.hp+shields(p) &&
        q.hero!==105 && !(wid(p)===25&&!p.weapon.faded) && !p.m.some(c=>c.id===21);
      const gainsBlock=short && expert(p) && available && (
        p.hero===120 && p.dodges===2 && !p.fixedShield && (!lastFund || incoming===p.hp+shields(p)) ||
        !lastFund && (p.hero===130 && !g.attr && g.pile.length ||
          p.hero===134 && !p.ult && !g.attr && p.hp+shields(p)>incoming ||
          [95,109].includes(p.hero) && targets(p).some(t=>score(p,t)>0 && !t.fury && !ready(t,2) &&
            t.hp+shields(t)<=(p.hero===109?2:1) && (p.hero===109 || !t.hand.length)))
      );
      const trade=expert(p) && p.hero===135 && k===D && incoming===1 &&
        !shields(p) && p.hp>=3 && !p.ult && p.burn==null && p.marks==null && !p.onLoan &&
        ![52,74,122].includes(wid(q)) && q.hero!==105 && p.skipActionBy==null &&
        (near(p,A) || stock(p).includes(A)) && route().slice(1).find(x=>!x.dead)===p;
      const freePass=expert(p) && (trade || p.fury ||
        k===D && incoming>0 && incoming<=shields(p) && p.marks==null && ![88,95,109,120,130,134].includes(p.hero) &&
          ![52,74].includes(wid(q)) && p.shield==null && (p.hand.length<=rescueCost(p) || p.loanShield) ||
        (why==="武斗之约" && p.hero===96 && p.cycle!==3 && p.hand.length<=rescueCost(p)) ||
        p.hero===87 && p.wounded && ["武斗之约","抵挡杀","抵挡杀 1/2",M[53].n,M[62].n].includes(why));
      const paid=why==="武斗之约" && p.hand.length===rescueCost(p) && p.hp===1 &&
        p.hero!==96 && q.hero!==105 && !p.m.some(c=>c.id===21) && !ready(p,1) && !shields(p);
      // Preserve buyback only if the next opposing reply is established.
      const loseTrade=expert(p) && paid && count(p.hand,A)===1 && ![93,95].includes(p.hero) &&
        ((sees(p,q) && near(q,A)) || known[q.id][A]>0 || q.hand.length>=4) &&
        !(q.hero===96 && q.cycle===3);
      let passScore=short&&!gainsBlock||freePass||loseTrade?12:0;
      if(forcedRound>=0 && !waiting(p) && g.duo && p.role===q.role){
        const source=q;
        const here=takeoverRisk(p,incoming,source),there=takeoverRisk(q,1,p);
        const price=near(p,A)?1.25:2.5;
        // First answer can cut two damage to one. A single return can protect a fragile initiator.
        passScore=forcedRound<2 && here>there+price ? -50 : 50;
      }
      o.push(option("放弃响应", null,passScore));
      let r = yield* ask(
        p,
        name(q) + " " + why + " 请打出一张" + k,
        o,
        "respond",
        10,
        {
          requested: k,
          source: q.id,
          why,
          auto: o.length - 1,
        },
      );
      if (r) {
        if(p.id===g.active)p.usedCard=p.acted=true;
        if (typeof r === "string") yield* loseHand(p, [r]);
        else {
          yield* spend(p, r, "convert");
          if(p.hero===95)yield event("ability", "果决", p);
        }
        const strikeNo=k===A && p.hero===96 ? countStrike(p) : undefined;
        yield event(
          k === D ? "block" : "counter",
          name(p) + " 打出" + k,
          p,
          q,
          {
            hand: k, strikeNo,card:typeof r==="string"?null:r,overlay:typeof r==="string"?null:k,
            why, replyCard,
            spirit: p.spirit,
            as: typeof r === "string" ? "" : M[r.id].n,
          },
        );
        yield* afterPayment(p);
        if(strikeNo===4)yield* fourth(p);
        yield* respondBonus(p, k, true, typeof r!=="string");
        return true;
      }
    }
    yield event("pass", name(p) + " 未打出" + k, p, q, { requested: k, why });
    return false;
  }
  function* guardTarget(t, convertedCard, locked = false) {
    if (t.hero !== 94 || t.dead || t.returning) return;
    const source = convertedCard ? M[convertedCard.id].n + "作杀" : "杀";
    if (!g.pile.length) {
      yield event("ability", name(t)+" 触发护卫，神秘牌库已耗尽", t, null,
        {skillName:"护卫", guardText:source+" · 神秘牌库已耗尽"});
      return;
    }
    const guardText = "成为"+source+"的目标，摸一张神秘牌";
    yield event("ability", name(t)+" 触发护卫，"+guardText, t, null,
      {skillName:"护卫", guardText, guardDraw:true, qty:1});
    // Use the card actually received, including a replacement drawn after a mushroom.
    const c = yield* myst(t, 1, false, false, "护卫");
    if (
      !locked && c &&
      ["武器", "防具"].includes(M[c.id].type) &&
      ((yield* ask(
            t,
            "护卫 摸到" + M[c.id].n,
            [
              option(
                "立即装备",
                true,
                expert(t) && ((M[c.id].atk && (wid(t)===25&&!t.weapon.faded || t.weapon?.forge&&dmg(t)>M[c.id].atk+t.boost)) ||
                (!M[c.id].atk && t.armor?.id===38)) ? -4 :
                t[M[c.id].atk ? "weapon" : "armor"]?.id === c.id ? -1 : 3,
              ),
              option("留在手里", false),
            ],
            "respond",
            10,
            { auto: 1, guardGear: c },
          )))
    ) {
      yield* loseM(t, c);
      g.stats[t.id].secret++;
      yield* equip(t, c,true);
    }
  }
  function* council(p,list,card,virtual,preview){
    for(const t of clockwise(p,list)){
      if(p.dead || t.dead || t.valor || (t.id===g.active && t.spent>=useLimit(t)))continue;
      const c=t.m.find(x=>x.id===141);
      if(!c)continue;
      const danger=preview(t), critical=danger>=t.hp+shields(t);
      const benefit=t.fury || t.hero===87&&t.wounded?-8:
        (t.hero===130 || t.hero===134) && near(t,D) && !p.twin && ![52,123].includes(wid(p)) && danger<=1?-3:
        critical || (!near(t,D) && danger>shields(t)) || danger>1 || wid(p)===52 && p.hand.length>=2 ? 9 : list.length>1?3:-1;
      if(!(yield* yes(t,"和平议会 · 收回"+name(p)+"的整张杀？",benefit,10,"和平议会",{peace:c})))continue;
      yield* spend(t,c);
      yield event("card",name(t)+" 使用和平议会",t,p,{card:c,reply:true});
      yield* afterPayment(t);
      const accepted=yield* works(t,t,c);
      yield event("resolved","",t,null,{resolved:141});
      if(!accepted)continue;
      const physical=!virtual && !p.dead;
      const returned=physical && (card || p.hand.length<capacity(p));
      if(returned){
        if(card)p.m.push(card);else p.hand.push(p.wild?W:A);
      }
      yield event("returnSlash",returned ? name(p)+" 收回了杀" : name(p)+(virtual?" 的虚拟杀被取消":" 的杀未回手"),p,t,{returned:!!returned,virtual,original:card||null});
      // Reserve the two draws in defender-first order. Traps still interrupt their own draw.
      if(g.pile.length>=2 && !g.pile.slice(0,2).some(x=>x.id===97) && !p.dead && !t.dead){
        for(const x of [t,p]){
          const gift=takeMystery("和平议会");
          x.m.push(gift);g.onArrival?.(x.id,gift);
        }
        empty();
        shortages[p.id]={};
        yield event("draw","和平议会 · 双方各摸 1 张神秘牌",t,p,{qty:1,peacePair:true,why:"和平议会"});
      }else{
        yield* myst(t,1,false,false,"和平议会");
        yield* myst(p,1,false,false,"和平议会");
      }
      return true;
    }
    return false;
  }
  // Presentation boundary only. No input, RNG or journal entry.
  function targetCue(p,t,skillName=""){
    return {kind:"fx",fx:"nextTarget",text:"",who:p.id,hero:p.hero,target:t.id,skillName};
  }
  function countSlashUse(p,free){
    // Keep hero strike order separate from paid uses.
    if(wid(p)===77){
      if(!free){p.shots++;p.rageShots++}
    }else if(p.hero===134 && p.overload>0)p.overload--;
    else if(!free)p.shots++;
  }
  function* slash(
    p,
    q,
    free = false,
    extra = false,
    bonus = 0,
    forceSpell = false,
    origin = "",
    selected = null,
    fromSecret = false,
    hired = false, onHit = null,
  ) {
    if (!q || q.dead || p.dead) return;
    const firstInTurn=p.id===g.active && !p.firstSlashUsed;
    if(p.id===g.active)p.firstSlashUsed=true;
    const used=frame.slashes??=new Set();
    const stride=(firstInTurn || hired&&!used.has(p.id)) && wid(p)===123;
    used.add(p.id);
    const strikeNo=[96,99].includes(p.hero)?countStrike(p):undefined;
    const four = strikeNo===4,
      song = four && p.hero === 96;
    if(!extra || wid(p)!==74)countSlashUse(p,free || song);
    p.usedCard = true;
    p.acted = true;
    let plus = p.power,
      twin = p.twin;
    p.power = 0;
    p.twin = false;
    const rally=p.rallyRange;
    p.fireNext = p.rallyRange = false;
    const second = p.hero === 93 && !free && p.shots>0 && p.shots%2===0;
    let amount =
      dmg(p) + Number(p.hero===131&&!!p.valor) + Number(p.hero===120 && !!p.ult) + (p.shield != null ? 1 : 0) + plus + bonus + Number(four) + Number(song) + +second;
    let type = A + (plus || twin || forceSpell ? "秘" : "");
    let list = selected || [q];
    if (!selected && wid(p) === 15) {
      let q2 = yield* choose(
        p,
        "卢安娜的飓风 · 追加目标",
        targets(p).filter((x) => x !== q && canKill(p, x,rally)),
        (t) => score(p, t),
        true,
      );
      if (q2) list.push(q2);
    }
    const ordered=clockwise(p,list);
    const emptyTargets=new Set(list.filter(t=>wid(p)===44 && !t.hand.length));
    const preview=t=>t.armor?.id===38 && wid(p)!==24 && p.hero!==134 && !(p.hero===120&&p.ult)
      ? 1 : amount+Number(emptyTargets.has(t))+Number(p.hero===131&&!frame.blindSpent?.has(p.id)&&t.scout===p.id&&!frame.revealing?.has(t.id));
    yield event(
      "slash",
      name(p) + " 对" + list.map(name).join("、") + "使用杀",
      p,
      q,
      {
        card:typeof fromSecret==="object"?fromSecret:null,overlay:typeof fromSecret==="object"?A:null,
        lead:ordered[0]?.id,
        damagePreview:list.map(t=>({id:t.id,n:preview(t)})),
        recipients: list.map((t) => t.id),
        fromSecret, hired, strikeNo:strikeNo??p.shots,
        windSlash:origin==="斩钢闪",
        converted: !!origin && !["低语","斩钢闪"].includes(origin),
        four,
        spirit: p.spirit,
        virtual: p.hero === 96 && p.virtual && origin === "低语",
      },
    );
    yield* afterPayment(p);
    if(p.hero===130)yield* draw(p,1,"暗裔魔镰",false,D);
    const flashes=new Map();
    if(ordered.some(t=>!t.dead&&!t.valor&&t.m.some(c=>c.id===141)&&(t.id!==g.active||t.spent<useLimit(t)))){
      for(const t of ordered){
        if(t.dead || t.returning || !ready(t,2))continue;
        flashes.set(t,yield* evade(t,p,stride?"挺进破坏者 · 杀（判定前）":A,preview(t),twin||four&&p.hero===99?2:1));
      }
    }
    if(yield* council(p,list.filter(t=>!flashes.get(t)),typeof fromSecret==="object"?fromSecret:null,["低语","斩钢闪"].includes(origin),preview)){
      if(song && !p.dead)yield* fourth(p);
      return;
    }
    for (const [i,t] of ordered.entries()) {
      if (t.dead || p.dead) continue;
      if(i)yield targetCue(p,t);
      // A mystery card used as Slash declares a target before any dodge or weapon judgment.
      const guardedOnTarget = (!!fromSecret);
      if (guardedOnTarget) yield* guardTarget(t,fromSecret);
      if (t.dead || t.returning || p.dead) continue;
      const danger=preview(t);
      let evaded=flashes.get(t) ?? (stride && (yield* evade(t,p,"挺进破坏者 · 杀（判定前）",danger)));
      const locked=stride && !evaded && (yield* judge(p,t,M[123].n))===1;
      if(locked)yield event("ability","挺进破坏者 · 此杀不可响应",p,t,{locked:true});
      if (!guardedOnTarget) yield* guardTarget(t,fromSecret,locked);
      if (t.dead || t.returning || p.dead || p.returning) continue;
      const need = twin || (four && p.hero === 99) ? 2 : 1;
      if(!stride&&!flashes.has(t))evaded=yield* evade(t,p,A,danger,need);
      let success = evaded;
      if (!evaded && !locked)
        for (let j = 0; j < need; j++) {
          success = yield* defend(
            t,
            p,
            D,
            need === 2 ? "抵挡杀 " + (j + 1) + "/2" : "抵挡杀",
            wid(p) !== 24 && p.hero!==134 && !(p.hero===120&&p.ult), null, danger,
          );
          if (!success || t.dead || p.dead) break;
        }
      if (t.dead || t.returning) continue;
      const emptyBonus = emptyTargets.has(t);
      let a = amount + +emptyBonus;
      let force = false;
      if (success) {
        if (wid(p) === 12 && !frame.sickles?.has(p.id)) {
          (frame.sickles??=new Set()).add(p.id);
          p.sickle = true;
          yield* draw(p, 1, "夺萃之镰");
        }
        if (
          !evaded &&
          wid(p) === 52 &&
          p.hand.length >= 2 &&
          (yield* yes(p, "狱炎噬魂之刃 · 强制命中？",
            score(p,t)<=0 ? -10 :
            expert(p) && ((t.hero===87&&t.wounded) ||
              (!twin && (t.armor?.id===38 && p.hero!==134?1:a)<=shields(t))) ? -12 :
            twin && !p.fury && !(p.hero===87 && p.wounded) && a>shields(p) ? 16 :
            t.hp+shields(t)<=(expert(p)&&t.armor?.id===38?1:a) ? 12 :
            p.hand.length-2<rescueCost(p) && p.hp<=2 && !p.m.some(c=>c.id===21) ? -4 :
            t.armor?.id===38 && p.hand.length===2 ? -1 : 2))
        ) {
          yield* loseHand(p, yield* cards(p, 2, "弃置两张手牌"), true);
          yield event("ability",name(p)+" 发动狱炎噬魂之刃 · 强制命中"+(twin?"，取消反伤":""),p,t,
            {skillName:"狱炎噬魂之刃",detail:twin?"强制命中，取消先锋后随的反伤":"强制命中"});
          force = true;
        }
        if (twin && !force) yield* hurt(p, p, a, "秘", false, "先锋后随");
        if(!evaded && !extra && wid(p)===74 && !p.dead && !t.dead &&
           g.active===p.id && (g.stage==="出牌" || g.stage==="额外出牌")){
          p.chase=t.id;
        }
      }
      if ((!success || force) && onHit)yield* onHit(t);
      if (!success || force)
        yield* hurt(
          p,
          t,
          a,
          type,
          wid(p) === 24 || (p.hero===120&&p.ult),
          [
            origin==="斩钢闪" ? origin : origin && origin !== "低语" ? origin + "转化" : "",
            wid(p) && M[wid(p)].atk > 1
              ? M[wid(p)].n + " 基础" + M[wid(p)].atk
              : "",
            wid(p) && forged(p.weapon,"攻") ? "锻造 +"+forged(p.weapon,"攻") : "",
            emptyBonus ? M[44].n + " +1" : "",
            p.hero===131&&p.valor?"华洛 +1":"",
            second ? "第二刀 +1" : "",
            plus ? "腐败药水 +" + plus : "",
            twin ? "先锋后随" : "",
            p.boost ? "永久强化 +" + p.boost : "",
            p.shield != null ? "护盾 +1" : "",
            four ? "第四击" : "",
          ]
            .filter(Boolean)
            .join("＋"),
          second && p.spirit, origin==="斩钢闪",
        );
    }
    if (song && !p.dead) yield* fourth(p);
  }
  function* dismantle(p, q, skip = false) {
    const shown=sees(p,q), secrets=showM(q);
    const priorities=removal({
      cards:q.hand.length,secret:secrets.length,face:shown?q.hand:null,secrets:shown?secrets:null,
      weapon:q.weapon,armor:q.armor?.id,hp:q.hp,limit:healLimit(q),ignited:q.burn!=null,
      shield:shields(q),cost:rescueCost(q),refill:q.hero===108&&!g.attr
    },{ready:near(p,A)&&attacks(p)>0&&canKill(p,q),damage:dmg(p)+p.power,
       pierce:wid(p)===24||p.hero===120&&p.ult});
    const rank=(zone,index=0)=>priorities.find(x=>x.zone===zone && x.index===index)?.score??0;
    const positions=q.hand.map((_,i)=>i);
    const opts=(shown?positions:g.shuffle(positions)).map((i,slot)=>option(shown?q.hand[i]:"手牌 "+(slot+1),{handIndex:i},rank("hand",i),
      shown?{hand:q.hand[i]}:{back:"steel"}));
    secrets.forEach((c,i)=>opts.push(option(shown?M[c.id].n:"神秘牌 "+(i+1),
      {secret:c},rank("secret",i),shown?{card:c}:{back:"secret"})));
    for(const slot of ["weapon","armor"])if(q[slot])
      opts.push(option(M[q[slot].id].n,slot,rank(slot),{card:q[slot]}));
    if (!opts.length) return;
    if (skip) opts.push(option("放弃", null));
    let k = yield* ask(p, "选择弃置" + name(q) + "的一张牌", opts);
    if (k?.handIndex != null) {
      yield* revealDrop(q, q.hand.splice(k.handIndex, 1));
      if(!q.hand.length)yield* replenish(q,"hand");
    } else if (k?.secret) yield* loseM(q, k.secret, true);
    else if (k) yield* strip(q, k);
  }
  function* steal(p, q, all = false) {
    let a = [...q.hand];
    if (!a.length) return;
    if (!all) a = yield* cards(q, 1, "讨金少女 · 交给" + name(p) + "一张手牌");
    {
      const accepted=[], gain=[], faces=[];
      for (const card of a) {
        const bank=stock({...p,hand:p.hand.concat(gain)});
        if(!bank.length) break;
        if(card!==W && !p.wild && !bank.includes(card)) continue;
        let face=card;
        if(card===W){
          const opts=p.wild?[A,D]:bank;
          const forced=!p.wild && !g.attr &&
            (new Set(bank).size===1 || (all && a.every(x=>x===W) && a.length>=stock(p).length));
          face=forced?bank[0]:(yield* cards(p,1,"选择获得的手牌",opts))[0];
        }

        accepted.push(card);
        faces.push(face);
        gain.push(((g.attr && card===W))|| (p.wild)?W:face);
      }
      if((all && accepted.length<a.length))yield event("pass",name(p)+" 手牌已达对应上限，"+(a.length-accepted.length)+" 张留在"+name(q)+"手中",p,q);
      if(!accepted.length){
        if(!all && a.length){
          const offered=a[0];
          const limit=offered===W || p.wild?"手牌":"【"+offered+"】";
          yield event("pass",name(p)+"的"+limit+"已满，牌留在"+name(q)+"手中",p,q,
            {tollFull:true,offered,limit});
        }
        return;
      }
      yield* loseHand(q,accepted,false,true);
      yield event("draw",name(p)+" 从"+name(q)+"获得 "+faces.join("、"),q,p,
        {qty:gain.length,ordinary:true,transfer:true,faces,toll63:!all,offered:all?undefined:accepted[0]});
      p.hand.push(...gain);
      yield* afterPayment(q);
      return;
    }
  }
  function shopRank(p,c){
    const cash=p.hand.length>=rescueCost(p), injured=p.hp<healLimit(p) && p.burn==null;
    const weak=p.hp+shields(p)<=2;
    if(c.id===18 && injured && p.armor?.id===38 && p.spent<useLimit(p) && healLimit(p)-p.hp>=2)return weak?16:12;
    if(c.id===45 && p.spent>=useLimit(p) && p.m.some(x=>x.id===18 && injured || x.id===30 && !g.attr))return 16;
    if(expert(p) && c.id===21 && !p.m.some(x=>x.id===21) && situation(p).aid)return 14;
    if(expert(p) && c.id===45 && !g.attr && [90,92,120,133].includes(p.hero) && !weak)return 14;
    if(c.id===21)return !cash && !p.m.some(x=>x.id===21) && (weak || p.spent>=useLimit(p))?15:5;
    if(c.id===18)return injured && p.spent<useLimit(p)?(weak?13:8):0;
    return g.attr?1:p.spent>=useLimit(p) || stock(p).length?11:7;
  }
  function* pickM(p, arr, title) {
    return yield* ask(
      p,
      title,
      arr.map((c) => option(M[c.id].n, c, title.startsWith("补给商店")?shopRank(p,c):(p.hero===103 && /^(枪火谈判|橘子疗法)/.test(title)?-1:1)*keepValue(p,c), { card: c })),
      "secrets",
    );
  }
  function* buy(p, n) {
    let pay = yield* cards(p, n, "购买 " + n + " 张 · 选择支付的手牌");
    p.buys++;
    p.acted = true;
    yield* loseHand(p, pay);
    yield event("coin", name(p) + " 支付 " + n + " 金币", p, null, { qty: n });
    yield* afterPayment(p);
    if (p.hero === 94 && g.pile.length > n) {
      yield event("ability", "皇权", p, null, { royalPick: true });
      let a = g.pile.slice(0, n + 1);
      let chosen = yield* select(
        p,
        "皇权 · 选取 " + n + " 张",
        a.map((c) => option(M[c.id].n, c, keepValue(p,c), { card: c })),
        n,
        n,
        "secretsMulti",
        { royalPick: true },
      );
      yield event("deal", name(p) + " 购买 " + n + " 张神秘牌", p, null, {
        qty: n,
      });
      for (let c of chosen) remove(g.pile, c);
      empty();
      let gained = 0;
      for (let c of chosen)
        if (yield* receive(p, c, false, "皇权购买")) gained++;
      yield event(
        "draw",
        name(p) + " 购买 " + n + " 张 · 获得 " + gained + " 张神秘牌",
        p,
        null,
        { qty: gained, purchase: n,secretTotal:p.m.length },
      );
    } else {
      yield event("deal", name(p) + " 购买 " + n + " 张神秘牌", p, null, {
        qty: n,
      });
      yield* myst(p, n, true);
    }
    if (p.hero === 98 && g.pile.length > 10 && !p.dead) {
      const slots=Math.min(10,g.pile.length-10);
      let a = p.m.filter((c) => c.id === 97).slice(0, Math.min(n,slots));
      if (!a.length) return;
      let positions = yield* select(
        p,
        "种蘑菇 · 选择最终位置，至多 " + a.length + " 个",
        range(slots).map((i) =>
          option("第 " + (i + 1) + " 张", i, (i < 6 && i%2===0 ? 4 : 1) * (1+rand()*.4)),
        ),
        0,
        a.length,
      );
      positions.sort((a, b) => a - b);
      for (let i of positions) {
        let c = a.shift();
        remove(p.m, c);
        g.pile.splice(i, 0, c);
      }
      if (positions.length)
        yield event(
          "plant",
          name(p) + " 埋入 " + positions.length + " 张蘑菇",
          p,
          null,
          { qty: positions.length },
        );
    }
  }
  const hireTargets=(owner,blade)=>targets(blade).filter(x=>x!==owner && canKill(blade,x) && dist(blade,x)<=reach(blade));
  function* wind(p){
    while(!p.boundEnd && p.hero===120 && p.windDue>0 && !p.dead && !p.returning && !result(ps)){
      const list=targets(p).filter(t=>canKill(p,t,true));
      if(!list.length){p.windDue=0;break}
      const rankWind=x=>expert(p)?avoidStorm(p,x)?-80:followTarget(p,x,x.hand.length?0:dmg(p)+Number(p.ult),"wind")+(x.hand.length?0:6):g.ranked?(score(p,x)>0?score(p,x)+(!x.hand.length&&!ready(x,2)?7:0)+(x.hp+shields(x)<=2?3:0):-10):score(p,x)+1;
      let t,selected=null;
      if(waiting(p) && wid(p)===15){
        const opts=list.map(x=>option(name(x),x.id,rankWind(x),{target:x.id}));
        opts.push(option("放弃",-1));
        const choice=yield {kind:"multi",who:p.id,title:"斩钢闪 · 飓风 · 选择目标",opts,
          windHurricane:true,min:1,max:Math.min(2,list.length),time:10,auto:list.length,def:aiBest(opts)};
        if(Array.isArray(choice)){
          selected=[...new Set(choice)].filter(i=>Number.isInteger(i)&&i>=0&&i<list.length).slice(0,2).map(i=>list[i]);
          t=selected[0];
        }else t=list[choice]; // Older games recorded two separate target decisions.
      }else t=yield* choose(p,"斩钢闪 · 选择虚拟杀目标",list,rankWind,true);
      p.windDue--;
      if(t)yield* slash(p,t,true,false,0,false,"斩钢闪",selected);
    }
  }
  function* challenge(p,q,c,forced=false){
    let a=q,b=p,k=2,round=0;
    while(!a.dead && !b.dead){
      if(!(yield* defend(a,b,A,"武斗之约",true,c,k,forced?round++:-1))){
        yield* hurt(b,a,k,"秘武");
        break;
      }
      k=1;
      [a,b]=[b,a];
    }
  }
  function* cast(p, c, qs, copy = false, mode = null) {
    const pin = [16, 53, 62].includes(c.id);
    const oldReveal=frame.revealing;
    frame.revealing=new Set();
    try{yield* resolveCast(p,c,qs,copy,pin,mode)}
    finally{frame.revealing=oldReveal}
    if (pin || trick(c)) yield event("resolved", "", p, null, { resolved: c.id });
  }
  function* resolveCast(p, c, qs, copy, pin, mode) {
    const id = c.id,
      d = M[id],
      q = qs[0] || p;
    let victims=null;
    if(id===72) {
      const valid=hireTargets(p,q);
      const tactical=expert(p)?publicView(p,[]):null;
      victims=copy ? (p.last.victims||[]).map(i=>ps[i]).filter(x=>valid.includes(x))
        : yield* multiple(p,"强征 · "+name(q)+" 出杀，选择目标",valid,1,Math.min(valid.length,wid(q)===15?2:1),
          tactical?valid.map(x=>({score:avoidStorm(p,x)?-90:compelled(tactical,tactical.seats[q.id],tactical.seats[x.id])})):null);
      if(!victims.length)return;
    }
    if (!copy) yield* spend(p, c);
    else {
      g.stats[p.id].secret++;
      p.spent++;
      p.played++;
      p.acted = p.usedCard = true;
    }
    p.fireNext = false;
    p.last = { c: { ...c }, targets: qs.map((x) => x.id), victims:victims?.map(x=>x.id) };
    const sequence=id===26 ? route(p.id).filter(x=>visible(p,x)) :
      [34,53,62].includes(id)?clockwise(p,qs):qs;
    const focused=sequence.length>1 && [26,34,53,62].includes(id);
    function* markScout(x){
      if(p.hero!==131 || p.valor || x===p || x.dead || p.dead || colorImmune(x,c))return;
      if(x.scout===p.id)return;
      const fresh=x.scout==null;
      frame.revealing.add(x.id);
      x.scout=p.id;
      if(fresh)yield event("scout","",p,x,{reveals:true});
    }
    function* focus(t,i){
      if(i)yield targetCue(p,t);
    }
    yield event(
      "card",
      name(p) +
        " 使用" +
        d.n +
        (qs.length ? " → " + qs.map(name).join("、") : ""),
      p,
      q,
      {
        lead:focused?sequence[0]?.id:undefined,
        card: c,
        converting:id===32 && q!==p, pin, hireTargets:p.last.victims,
        recipients: (id === 26
          ? route(p.id).filter((x) => visible(p, x) && x !== p)
          : qs
        ).map((x) => x.id),
      },
    );
    // Mana potion cannot be warded, so Zoe's last-card draw may
    // include the following ordinary draw when checking for a full refill.
    yield* afterPayment(p,id===45?1:0);
    if(p.hero===90 && ["行动","奇策"].includes(d.type)){
      const key=p.id+":"+d.type;
      if(!(frame.ionia??=new Set()).has(key)){
        frame.ionia.add(key);
        yield* draw(p,1,"艾欧尼亚热诚",false,null,d.type);
      }
    }
    if (d.atk || d.type === "防具") {
      yield* equip(p, c);
      return;
    }
    if(id===142){
      if(q!==p && (yield* works(p,q,c))){
        yield* markScout(q);
        (q.contracts??=[]).push({by:p.id,qty:3});
        yield event("contract",name(p)+" 对"+name(q)+"发布悬赏 · 赏金 3",p,q,{qty:3});
      }
      return;
    }
    if (id === 26) {
      const pool = g.pile.slice(0, Math.min(living().length, g.pile.length));
      for (const [i,x] of sequence.entries()) {
        if(!pool.length)break;
        yield* focus(x,i);
        if (yield* works(p, x, c)) {
          yield* markScout(x);
          let chosen = yield* pickM(x, pool, "宝藏发掘 · 选择一张神秘牌");
          remove(pool, chosen);
          remove(g.pile, chosen);
          empty();
          yield event("refill", name(x) + " 通过宝藏发掘选取一张神秘牌", x, null, {
              treasure:true,
              qty: 1,
              pool: true,
            });
          yield* receive(x, chosen, false, "宝藏发掘");
          for (let card of [...pool])
            if (!g.pile.includes(card)) remove(pool, card);
        }
      }
      empty();
      return;
    }
    if (id === 34) {
      for (const [i,t] of sequence.entries()) {
        if(t.dead)continue;
        yield* focus(t,i);
        if (yield* works(p, t, c)) {
          yield* markScout(t);
          if ((t.burn !== null || t.hp >= healLimit(t)))
            for (const book of reads) book.observe(p.id,t.id,1.2);
          p.delays.push(t.id);
          yield* heal(t, 1, p);
        }
      }
      return;
    }
    if ([53, 62].includes(id)) {
      for (const [i,t] of sequence.entries()) {
        if(t.dead)continue;
        yield* focus(t,i);
        if (
          (yield* works(p, t, c)) &&
          !(yield* defend(t, p, id === 53 ? A : D, d.n, true, c))
        ){
          yield* markScout(t);
          yield* hurt(p, t, 1, "秘", false, d.n);
        }
      }
      return;
    }
    if ((id === 32)) {
      if(p.hero!==130)yield* hurt(null,p,1,"秘",false,d.n);else yield event("block","暗裔魔镰 · 免疫幕刃缔约",p);
      if (!p.dead && !p.returning) {
        if (q === p) { p.boost++; yield event("equip",name(p)+" 伤害与攻击距离 +1",p,null,{enhance:"双"}); }
        else yield* slash(p, q, true, false, 0, false, d.n,null,c,false,markScout);
      }
      return;
    }
    if (q.dead || !(yield* works(p, q, c))) return;
    yield* markScout(q);
    switch (id) {
      case 4: {
        let a = 0,
          b = 0;
        for(let round=1;round<=3;round++){
          let r = yield* judge(p, q, "傲慢赌徒 " + a + " ∶ " + b+" · 第"+round+"局");
          if (r > 0) a++;
          if (r < 0) b++;
        }
        if(a!==b){
          yield event("judgeWin","",a>b?p:q);
          yield* steal(a>b?p:q,a>b?q:p,true);
        }else yield event("pass","傲慢赌徒 · 平局，双方保留手牌",p,q);
        break;
      }
      case 140:
        p.mobilize++;
        p.rallyRange=true;
        break;
      case 143:{
        const shop=[18,45,21].map(id=>({id,uid:unique++,color:"混"}));
        let chosen;
        if(p===me)chosen=yield* pickM(p,shop,"补给商店 · 秘密选择 1 张消耗品");
        else{
          // Preserve the seeded choice and one decision in the replay, without
          // exporting its index, scores or card metadata to the viewing client.
          chosen=shop[aiBest(shop.map(c=>({score:shopRank(p,c)})))];
          yield {kind:"secrets",who:p.id,title:"补给商店 · 选购中",time:10,
            opts:[option("选购中",null,0)],def:0,auto:0,shopPrivate:true};
        }
        yield event("refill",name(p)+" 从补给商店获得 1 张神秘牌",p,null,{qty:1,shop:true,pool:true});
        yield* receive(p,chosen,false,d.n);
        break;
      }
      case 6:
        p.twin = true;
        break;
      case 10:
        yield* steal(p, q);
        break;
      case 16: yield* challenge(p,q,c);break;
      case 18:
        yield* heal(p, 1, p,"",true);
        break;
      case 21:
        p.power++;
        break;
      case 28: {
        if (!g.pile.length) break;
        let t = yield* pickM(
          p,
          g.pile.slice(0, 3),
          "密钥 · 选择一张，其余原序放回",
        );
        remove(g.pile, t);
        empty();
        if (p !== me)
          yield event("refill", name(p) + " 选取一张神秘牌", p, null, {
            qty: 1,
          });
        yield* receive(p, t, false, "密钥");
        break;
      }
      case 30:
        if (mode === "secret" || (mode !== "hand" && (yield* ask(p, d.n, [
            option("摸两张神秘牌", 1, mode?.pick ? (mode.pick==="secret"?20:-20) : expert(p) && g.pile.length<=2 && score(p,ps.slice(g.normalSeat+1).concat(ps.slice(0,g.normalSeat+1)).find(x=>!x.dead))>0 &&
              !(p.hp<=1 && p.hand.length<rescueCost(p) && stock(p).length>=2) ? 8 : p.spent < useLimit(p) ? 3 : 2),
            option("摸两张手牌", 0, expert(p) && !g.attr && stock(p).length>=2 &&
              ((p.spent>=useLimit(p) && p.hand.length<handLimit(p)) || (p.hp<=2 && p.hand.length<rescueCost(p)) ||
               (p.hand.length<=2&&p.m.length>=mystLimit(p))) ? 6 : p.hand.length < 2 ? 4 : 1),
          ])))) yield* myst(p, 2);
        else yield* draw(p,2,"摸牌",false,null,null,0,mode?.kills);
        break;
      case 36:
        yield* hurt(p, q, p.hero === 94 ? 2 : 1, "秘", false, d.n);
        break;
      case 40: {
        const broken=shields(q);
        q.loanShield=q.viShield=q.bowShield=q.huntShield=0;
        q.fixedShield=0;
        yield* strip(q,"armor",p);
        if(bonusShield(q))removeLight(q,bonusShield(q));
        if(broken)yield* hurt(p,q,broken,"弩炮",false,d.n);
        break;
      }
      case 45: {
        p.more++;
        yield event("mana",name(p)+" 神秘牌使用上限 +1",p);
        yield* draw(p,1,"法力药水");
        yield* myst(p,1,false,false,"法力药水");
        break;
      }
      case 55:
        yield* dismantle(p, q);
        break;
      case 68:
        if (p.weapon) {
          const stat = ["攻","距"].includes(mode) ? mode : yield* ask(p, "锻造 · " + M[p.weapon.id].n, [
            option("伤害 +1", "攻", mode?.pick ? (mode.pick==="攻"?20:-20) : 3),
            option("攻击距离 +1", "距", !waiting(p) && near(p,A) &&
              !targets(p).some(t=>score(p,t)>0 && canKill(p,t)) &&
              targets(p).some(t=>score(p,t)>0 && canKill(p,t,true) && dist(p,t)===reach(p)+1)?7:1),
          ]);
          p.weapon.forge=(p.weapon.forge||"")+stat;
          yield event(
            "equip",
            name(p) +
              " 强化了" +
              M[p.weapon.id].n +
              " · " +
              (stat === "攻" ? "伤害" : "距离") +
              " +1",
            p,null,{enhance:stat},
          );
        }
        break;
      case 72: {
        let t = victims?.[0] || (yield* choose(
          p,
          "强征 · 指定被攻击者",
          targets(q).filter((x) => canKill(q, x) && x !== p),
        ));
        if (
          (t &&
          near(q, A)) &&
          (yield* yes(
            q,
            "对" + (victims||[t]).map(name).join("、") + "使用杀，否则交出武器",
            expert(q)&&(victims||[t]).some(x=>avoidStorm(q,x))?-80:(victims||[t]).reduce((v,x)=>v+score(q,x),1),10,"使用杀",{forcedSource:p.id},
          ))
        ) {
          yield* loseHand(q, [q.hand.includes(A) ? A : W]);
          const previous=frame.coerced;
          frame.coerced=true;
          try{yield* slash(q,t,true,false,0,false,"",victims,false,!!victims)}
          finally{frame.coerced=previous}
        } else if (q.weapon) {
          yield event("pass", name(q) + " 未使用杀，交出武器", q, p, {
            requested: A,
            why: "强征",
          });
          const blade = q.weapon;
          q.weapon = null;
          const wearable = (!H[p.hero]?.cannotEquipWeapon);
          const before=[dmg(p),reach(p)];
          if (wearable) yield* strip(p, "weapon");
          yield event(
            "draw",
            name(q) + " → " + name(p) + " · " + M[blade.id].n,
            q,
            p,
            {
              transfer: true,
              loot: [{ ...blade }],
              qty: 1,
              weaponMove: true,
              wearable,
            },
          );
          if (wearable) yield* equip(p, blade,true,before);
          else p.m.push(blade);
        }
        break;
      }
      case 75: {
        let a = showM(q);
        if (!a.length) break;
        let t = yield* ask(
          p,
          "搜查令 · 选择一张牌",
          a.map((c, i) =>
            option(
              sees(p, q) ? M[c.id].n : "第 " + (i + 1) + " 张",
              c,
              expert(p) && sees(p,q) ? value(c.id) : 0,
              sees(p, q) ? { card: c } : { back: "secret" },
            ),
          ),
        );
        let guess = yield* ask(
          p,
          "猜测这张牌的颜色",
          ["黑", "红", "混"].map((col) =>
            option(
              col,
              col,
              sees(p, q) && col === t.color
                ? 9
                : expert(p)&&col==="混" ? 1 : 0,
            ),
          ),
        );
        {
          const success = guess === t.color;
          const index = q.m.indexOf(t);
          q.m.splice(index, 1);
          yield event(
            "inspect",
            name(p) +
              " 猜" +
              guess +
              " · " +
              M[t.id].n +
              (success ? " 猜中并获得" : " 猜错，归还"),
            q,
            p,
            { inspection: t, success, guess },
          );
          if (success) {
            p.m.push(t);
            if(!q.m.length)yield* replenish(q,"secret");
          } else {q.m.splice(index,0,t);yield* draw(p,1,"搜查令");}
          break;
        }
      }
    }
  }

  function situation(p){
    const foes=targets(p).filter(t=>score(p,t)>0).map(t=>{
      const life=t.hp+shields(t), flash=ready(t,2);
      const pierce=t.hero===134||wid(t)===24||t.hero===120&&t.ult;
      const openHit=canKill(p,t) && !t.hand.length && !flash && !t.fury &&
        !(t.hero===95 && showM(t).length) && !(t.hero===87&&t.wounded);
      const exposed=openHit && (!t.armor || p.hero===134 || wid(p)===24 || p.hero===120&&p.ult);
      return {hero:t.hero,inRange:canKill(p,t),life,flash,pierce,openHit,attack:dmg(t),shield:shields(t),cards:t.hand.length,
        reach:dist(t,p)<=reach(t)||t.hero===93,gear:wid(t),armor:t.armor?.id,skip:t.skipActionBy!=null,
        angel:wid(t)===25&&!t.weapon.faded,full:t.hp>=healLimit(t),ignited:t.burn!=null,
        secret:t.m.length,immune:t.fury||t.hero===87&&t.wounded,lethal:exposed&&life<=dmg(p)+p.power,
        missKill:shortages[t.id][A]!=null,missDodge:shortages[t.id][D]!=null};
    });
    const protect=!g.duo && (p.role===G || p.role===B);
    const aid=ps.some(t=>t!==p && !t.dead && t.hp+shields(t)<=2 && t.hand.length<rescueCost(t) &&
      (g.duo?t.role===p.role:t===boss && (p.role===G || p.role===S&&living().length>2)));
    return {foes,hero:p.hero,aid,protect,life:p.hp+shields(p),armed:wid(p),attack:dmg(p),
      resources:p.hand.length,cost:rescueCost(p),shield:shields(p),dodge:near(p,D),secret:showM(p).length,
      shots:attacks(p),ammo:count(p.hand,A)+count(p.hand,W),active:p.id===g.active,
      wounded:p.wounded,usedTakeover:frame.takeoverUsed?.has(p.id),ult:p.ult,
      loan:p.onLoan,fury:p.fury,overload:p.overload};
  }
  function keepValue(p,c){
    const base=baseKeep(p,c);
    if(!expert(p)||c.id===97)return base;
    return Math.min(18,Math.max(0,base+synergy(c.id,situation(p))));
  }
  function baseKeep(p,c){
    const id=c.id,card=M[id];
    if(id===97)return p.hero===98?0:-30;
    if((g.attr||g.pile.length<=2) && (card.atk||card.type==="防具")){
      const occupied=card.atk?p.weapon:p.armor;
      if(!occupied)return 12;
      if(occupied.id!==id)return 8;
    }
    if(id===21 && p.hp<=2)return 14;
    
    if(id===141)return p.valor?4:p.hp<=2 || !near(p,D)?13:8;
    if(id===143)return 12;
    if(id===140)return near(p,A)?8:3;
    if(id===142){
      if(!expert(p))return g.attr?8:4;
      const odds=team(p);
      const prospects=targets(p).filter(t=>score(p,t)>0 && !colorImmune(t,c) &&
        !t.contracts?.some(x=>x.by===p.id) && odds[t.id].win+odds[t.id].loss<.999);
      if(!prospects.length)return 1;
      const nearDeath=prospects.some(t=>t.hp+shields(t)<=2 && !t.fury && t.hand.length<rescueCost(t));
      return (g.attr||g.pile.length<=3?9:5)+Number(nearDeath)*5-Math.max(0,p.hand.length-4)*2;
    }
    if(id===32 && (p.hero===130 || p.hero===135 && !p.ult && p.hp>=2))return 13;
    if(id===18)return p.hp<healLimit(p)?10:4;
    if(id===45)return g.attr?4:11;
    if(id===68)return p.weapon?9:p.hero===93?1:3;
    if(id===6 && !near(p,A))return 2;
    if(id===32 && p.hp<=2 && !shields(p) && !p.fury && p.hero!==130)return 1;
    if(id===40 && !targets(p).some(x=>x.armor||shields(x)))return 2;
    if(id===16 && near(p,A))return 7;
    if(id===36 && p.hero===94)return 12;
    if(id===48)return 8;
    if(card.atk && p.weapon && dmg(p)>=card.atk+p.boost && reach(p)>=card.range && !(id===25 && p.hp<=2))return 2;
    if(card.type==="防具" && p.armor?.id===id)return 2;
    if([26,28,30].includes(id))return g.attr?0:8;
    return value(id);
  }

  function publicView(p,opts){
    return observe(g,p,opts,{empty:frame.nimble,ionia:["行动","奇策"].filter(t=>frame.ionia?.has(p.id+":"+t)),viBonus:!!frame.viBonus?.has(p.id),viSpent:!!frame.viSpent?.has(p.id),blindSpent:!!frame.blindSpent?.has(p.id),team,sees,shortages,known,healLimit,shields,dmg,reach,rescueCost,rune,dist,
      visible,canKill,score,stock,handLimit,capacity,mystLimit,useLimit,attacks,keepValue,canRecast,buyLimit,luxPoints});
  }
  function decide(p,opts,preview=false) {
    const started=g.onPlan?performance.now():0;
    const view=publicView(p,opts);
    const decision=plan(view);
    if(preview)decision.commit=worthTeleport(view,decision);
    if(g.onPlan)g.onPlan({view,decision,preview,ms:performance.now()-started});
    return decision;
  }
  function actions(p) {
    const opts = [],
      t = targets(p),
      all = [p, ...t],
      can = t.filter((q) => canKill(p, q)),
      mov = p.spent < useLimit(p),
      z = p.trait,
      hold = z === "谨慎" ? 3 : 1;
    const canAtk = attacks(p)>0;
    const chase=wid(p)===74 && p.chase!=null ? can.filter(q=>q.id===p.chase) : [];
    const handTargets=canAtk?can:chase;
    function offer(label, kind, rank, list = null, extra = {}, fn = null) {
      if (list && !list.length) return;
      let ids = list?.map((q) =>
        option(name(q), q.id, fn ? fn(q) : score(p, q), { target: q.id }),
      );
      if (
        (wid(p) === 15) &&
        ["slash", "asKill", "virtual"].includes(kind)
      )
        Object.assign(extra, { multi: true, limit: 2, hurricane: true });
      if(ids && kind==="skill" && p.hero===132 && extra.skill===1){
        for(const item of ids){
          item.duel=true;
          item.victims=targets(ps[item.target]).filter(x=>x!==p && visible(p,x)).map(x=>x.id);
          item.cap=1;
        }
      }
      if ((ids && kind==="cast" && extra.c?.id===72)) {
        for (const item of ids) {
          const wielder=ps[item.target];
          item.victims=hireTargets(p,wielder).map(t=>t.id);
          item.cap=Math.min(item.victims.length,wid(wielder)===15?2:1);
        }
      }
      if (ids && !extra.multi)
        rank += Math.min(3, Math.max(...ids.map((o) => o.score)));
      opts.push(
        option(label, kind, rank, { action: kind, targets: ids, ...extra }),
      );
    }
    const careful = p.id !== 0 && g.level === 2;
    const reserveCards =
      careful && p.hp === 1 && !g.attr && !(wid(p) === 25 && !p.weapon.faded);
    const safeBoost = (q) =>
      q.hand.length < 3 &&
      !(
        knowsHand(p,q) &&
        (near(q, D) ||
          (q.hero === 95 && showM(q).length))
      ) &&
      !(q.s === 2 && !q.spell) &&
      score(p, q) > 0;
    function forecastSlash(t){
      const four=[96,99].includes(p.hero)&&p.cycle===3;
      if(t.fury||t.hero===87&&t.wounded||p.hero===101&&!p.ult)return 0;
      if(t.armor?.id===38&&wid(p)!==24&&p.hero!==134&&!(p.hero===120&&p.ult))return 1;
      return dmg(p)+p.power+Number(p.shield!=null)+Number(p.hero===131&&!!p.valor)+
        Number(p.hero===120&&!!p.ult)+Number(four)+Number(four&&p.hero===96)+
        Number(p.hero===93&&p.shots%2===1&&p.chase!==t.id)+Number(wid(p)===44&&!t.hand.length)+
        Number(p.hero===131&&!frame.blindSpent?.has(p.id)&&t.scout===p.id&&!frame.revealing?.has(t.id));
    };
    if(p===me)g.forecastSlash=forecastSlash;
    const atkScore = (q) => {
      const seen = knowsHand(p,q);
      const canDodge = seen
        ? near(q, D) || (q.hero === 95 && showM(q).length)
        : q.hand.length > 0;
      const lethal =
        dmg(p) + p.power + +(p.shield != null) >= q.hp + shields(q);
      return (
        score(p, q) +
        (canDodge ? -0.3 : 1.3) +
        (careful && p.power ? (safeBoost(q) ? 6 : -6) : 0) +
        (q.marks===p.id && forecastSlash(q)===q.hp+shields(q)-1 ? 2.1 : 0) +
        (lethal ? 1.15 : 0) +
        (seen && lethal && !canDodge ? 1.7 : 0) -
        ((sees(p,q) && q.m.some((c) => c.id === 21))
          ? 0.8
          : 0)
      );
    };
    if (canAtk || chase.length) {
      for (let key of [A, W])
        if (p.hand.includes(key))
          offer(
            "使用杀",
            "slash",
            1.6 + (z === "激进" ? 1 : 0),
            handTargets,
            { hand: key, chase:chase[0]?.id },
            atkScore,
          );
      if (canAtk && !g.attr && p.hero === 96 && !p.virtual)
        offer("低语", "virtual", 4, can.filter(q=>p.rallyRange || dist(p,q)<=reach(p) || (p.fireNext && q.wall!==-2)), { skill: 0 }, atkScore);
    }
    if (p.marks !== null && near(p, A) && canAtk)
      offer("清除火药桶标记", "clear", 5);
    if ((!g.extra || g.rescueTurn || p.vessel) && p.buys < buyLimit(p) && g.pile.length) {
      let max = Math.min(p.hand.length, g.pile.length),
        min = rune(p, 3) || g.pile.length === 1 ? 1 : 2;
      for (let n = min; n <= max; n++) {
        let reserve = p.hp === 1 ? rescueCost(p) : hold;
        let rank =
          (g.round > 7 ? 8 : 2.3) +
          0.23 * n -
          (p.m.length >= 3 ? 2 : 0) -
          (p.hand.length - n < reserve ? 1.4 : 0) -
          (p.spent >= useLimit(p) && p.m.length >= 2 ? 2 : 0);
        if (careful) {
          const left = p.hand.length - n;
          if (g.round > 9 && living().length === 2 && left >= 2) rank += 12;
          if (reserveCards && left >= rescueCost(p)) rank += 6;
          if (
            reserveCards &&
            left <
              Math.min(
                g.round > 12 && living().length === 2 ? 2 : rescueCost(p),
                p.hand.length,
              )
          )
            rank = -50;
          else if (p.hp <= 2 && !left) rank = -25;
          else if (p.hp <= 2 && left < 2) rank -= 4;
        }
        if (
          careful &&
          g.round > 15 &&
          living().length === 2 &&
          n === min
        )
          rank = Math.max(rank, 10);
        offer("买 " + n + " 张", "buy", rank, null, { n });
      }
    }
    let flashNeed = !can.length && t.length && near(p, A) && canAtk;
    if (ready(p, 0))
      offer(
        "点燃",
        "spell",
        1.4,
        t.filter((q) => q.burn === null && (p.fireNext || dist(p, q) === 1)),
      );
    if (ready(p, 1) && ((p.burn === null))) offer("治疗", "spell", p.hp < healLimit(p) ? 6 : -1);
    if (ready(p, 2)) offer("闪现", "spell", flashNeed ? 5 : -1);
    if (!g.attr && !p.recast && p.m.some((c) => canRecast(g, p, c)))
      offer("重铸", "recast", p.hero === 110 && p.m.length > 1 ? 1.5 : 0.1);
    function aim(id) {
      switch (id) {
        case 4:
        case 10:
          return t.filter(
            (q) =>
              q.hand.length &&
              (id !== 10 || q.hero !== 108) &&
              (dist(p, q) === 1 || p.fireNext || p.hunt || (p.returnedValor && !p.played)),
          );
        case 16:
        case 36:
          return t;
        case 32:
          return [p,...t.filter(x=>canKill(p,x,p.hunt || (p.returnedValor&&!p.played),x.hp,true))];
        case 34:return all;
        case 142:
          return t;
        case 40:
          return all.filter((q) => q.armor || shields(q));
        case 53:
        case 62:
          return t;
        case 55:
          return t.filter((q) => q.hand.length || owned(q).length);
        case 72:
          return t.filter(
            (q) => q.weapon && (hireTargets(p,q).length),
          );
        case 75:
          return t.filter((q) => q.hero !== 108 && showM(q).length);
        default:
          return null;
      }
    }
    function playable(c, copy = false) {
      let i = c.id;
      if (p.valor || [48, 97, 141].includes(i) || (!mov && i !== 45)) return false;
      if (weaponSlash(p,c)) return false;
      if (i === 68 && ((!p.weapon)))
        return false;
      if ([26, 28, 30].includes(i) && !g.pile.length) return false;
      if (copy && ((M[i].atk && p.weapon) || (M[i].type === "防具" && p.armor)))
        return false;
      return true;
    }
    for (let c of showM(p)) {
      let i = c.id;
      if ((p.hero === 95 || weaponSlash(p,c)) && mov && canAtk)
        offer(
          (p.hero===95?"果决 · ":"") + M[i].n + "作杀",
          "asKill",
          0.8 - value(i) * 0.08,
          can,
          { c, skill: 0 },
          atkScore,
        );
      if(p.valor)continue;
      if(i===18){if(mov&&p.burn==null)offer(M[i].n,"cast",p.hp<healLimit(p)?7:-3,null,{c});continue}
      if (playable(c,!!c.copy)) {
        let multi = [34,53,62].includes(i),
          points =
            {
              4: p.hand.length < 2 ? 2 : -2,
              6: canAtk && near(p, A) ? 4 : -2,
              16: p.hand.length > 1 ? 1 : -2,
              18: 0,
              21: canAtk && near(p, A) ? 5 : -1,
              30: 3,
              32: p.hp > 1 ? 1 : -7,
              34: -1,
              45: 5,
              68: 6,
            }[i] ?? 1.5;
        if (
          careful &&
          i === 21 &&
          (p.power ||
            !can.some(safeBoost) ||
            ((p.hp <= 2)))
        )
          points = -25;
        if (M[i].atk || M[i].type === "防具") {
          let old = M[i].atk ? p.weapon : p.armor;
          points = old?.id===38 && !M[i].atk ? -25 : old ? value(i) - value(old.id) : 5.5;
        }
        if (multi && !t.some((x) => score(p, x) > 0)) points = -1;
        if (z === "投机" && [4, 75].includes(i)) points += 1;
        if (
          knowsHand(p,me) &&
          p !== me &&
          i === 16 &&
          !near(me, A) &&
          score(p, me) > 0
        )
          points += 2;
        if (i === 6 && p.hp <= dmg(p) && p.hand.length < 4) points -= 4;
    
        if (i === 32 && p.hp <= 1) points -= 6;
        let fn = (q) =>
          (((p !== q)) && colorImmune(q, c))
            ? -12
            : i === 18 || (i === 34 && q.hp < 3)
              ? q === p
                ? 7
                : -score(p, q)
              : i === 32 && q === p
                ? 3
                : score(p, q) +
                  (knowsHand(p,q) && i === 16 && !near(q, A) ? 2 : 0);
        if ((i === 34)) {
          fn = (q) =>
            q.hp < healLimit(q) && q.burn === null
              ? ally(p, q)
                ? 3
                : -5
              : ally(p, q)
                ? -6
                : score(p, q);
          points = aim(i).some((q) => fn(q) > 0) ? 1 : -8;
        }
        offer(M[i].n, "cast", points, aim(i), { c, multi }, fn);
      }
    }
    const sk = (
      i,
      rank,
      list = null,
      limit = 0,
      skill = H[p.hero].skills[i],
    ) => {
      if ((!p.ult || skill[1] !== "大招"))
        offer(skill[0], "skill", rank, list, {
          skill: i,
          multi: !!limit,
          limit,
        });
    };
    switch (p.hero) {
      case 130:
        if(count(p.hand,D)+count(p.hand,W)>=2)sk(2,3,t.filter(x=>dist(p,x)===1 || p.fireNext));
        break;
      case 131:
        if(!p.shifted)sk(2,p.valor?8:1);
        break;
      case 132:
        if(!frame.takeoverUsed?.has(p.id) && p.m.some(c=>M[c.id].type==="消耗品"))sk(1,3,t.filter(x=>targets(x).some(y=>t.includes(y))));
        break;
      case 134:break;
      case 87:
        if (
          p.last &&
          !p.echo &&
          p.hand.length
        )
          sk(1, 2);
        break;
      case 89:
        if (luxPoints(g,p)>=2) sk(2, 3, t);
        break;
      case 90:
        sk(2, 3, t);
        break;
      case 91:
        sk(1, 1, t);
        break;
      case 92:
        if (!g.attr && p.hand.length < capacity(p)) sk(2, p.hand.length < 5 ? 4 : -1);
        break;
      case 93:
        if (!p.spirit) sk(1, 4);
        break;
      case 95:
        sk(2, 1);
        break;
      case 98:

        break;
      case 99:
        sk(2, p.shots && near(p, A) ? 6 : -2);
        break;
      case 100:
        if (!p.ult)
          offer("调和命运", "skill", 0, all, { skill: 1 }, (q) => {
            const danger =
              +(q.burn != null) +
              living().reduce(
                (n, x) => n + x.delays.filter((i) => i === q.id).length,
                0,
              );
            return q.stasisPending?-30:(q===p||ally(p,q))?danger*5+(q.hp<=2?5:0)-q.hand.length:-12;
          });
        break;
      case 101:
        if (p.stack) sk(1, p.stack > 1 || p.hp === 1 ? 5 : -1);
        break;
      case 102:
        sk(
          2,
          3,
          t.filter((q) => p.hitBy.includes(q.id)),
        );
        break;
      case 103:
        if (mov && showM(p).length)
          sk(
            0,
            p.m.length > 1 ? -0.2 : -3,
            t.filter((q) => q.marks === null),
          );
        if (
          !p.orange &&
          p.m.some(trick) &&
          p.hp < healLimit(p)
        )
          sk(1, 4);
        break;
      case 104:
        if (p.hand.length >= 3) sk(1, 2, t, 2);
        break;
    }

    if (p.echoGear && playable(p.echoGear, true))
      offer("装备幻影 · " + M[p.echoGear.id].n, "echoGear", 5, null, {
        c: p.echoGear,
      });
    if (p.weapon) offer("卸下武器", "weapon", (-4));
    if (p.armor)
      offer("卸下防具", "armor", p.armor.id === 38 ? -30 : -5);
    if (g.attr && (p.hand.length || showM(p).length))
      offer("主动弃牌", "discard", p.acted ? -2 : 0.2);
    offer("结束出牌", "end", 0);
    return opts;
  }
  function* skill(p, i, list, response = false) {
    if ((p.hero === 88 && !response)) return;
    const q = list[0],
      d = H[p.hero].skills[i];
    let duelTarget;
    if(p.hero===132){
        if(!q || q===p)return;
        const tactical=expert(p)?publicView(p,[]):null;
        duelTarget=yield* choose(p,"恶意收购 · "+name(q)+" 向谁发起武斗之约？",
          targets(q).filter(x=>x!==p && visible(p,x)),x=>{
            const hostile=score(p,x);
            if(hostile<=0)return hostile-35;
            if(tactical)return compelled(tactical,tactical.seats[q.id],tactical.seats[x.id],true);
            return x.hero===96 || x.fury ? -12 : hostile+(x.hand.length===0?8:0)-shields(x)*2;
          });
      if(!duelTarget || frame.takeoverUsed?.has(p.id))return;
      const items=p.m.filter(c=>M[c.id].type==="消耗品");
      if(!items.length)return;
      const payment=items.length===1?items[0]:yield* ask(p,"恶意收购 · 弃置一张消耗品",items.map(c=>option(M[c.id].n,c,-keepValue(p,c),{card:c})),"secrets");
      if(!payment)return;
      (frame.takeoverUsed??=new Set()).add(p.id);
      p.acted=true;
      yield* loseM(p,payment,true);
    }
    if ((d[1] === "大招")) p.ult = true;
    if (p.hero === 101) p.singing = true;
    if(![87,89,131].includes(p.hero) && !(p.hero===103 && i===1))yield event("ability", name(p) + " · " + d[0], p, q, {
      skillName: d[0],
      detail: d[2],
      duelTargets:duelTarget?[duelTarget.id]:undefined,
      lead:p.hero===88?p.id:p.hero===104?clockwise(p,list)[0]?.id:undefined,
      recipients: list.map((t) => t.id),
    });
    if ([88, 89, 90, 101, 102, 104].includes(p.hero)) p.fireNext = false;
    switch (p.hero) {
      case 130:{
        const cost=p.hand.filter(x=>x===D||x===W).slice(0,2);
        if(cost.length<2 || !q)return;
        p.fireNext=false;
        p.skipRest=true;
        yield* loseHand(p,cost,true);
        if(!(yield* evade(q,p,d[0]))){
          p.inside=q.id;
          yield event("block",name(p)+" 潜入 "+name(q),p,q);
        }
        break;
      }
      case 131:{
        p.shifted=true;
        p.valor=!p.valor;p.valorPending=p.valor; p.returnedValor=!p.valor;
        if(p.valor)p.skipRest=true;
        const formChange=p.valor?"奎因切换至华洛时":"华洛切换至奎因时";
        yield event("ability",p.valor?"奎因 → 华洛":"华洛 → 奎因",p,p,{skillName:d[0],formChange});
        if(!p.valor)yield* draw(p,1,"形态切换",false,A);
        break;
      }
      case 132:{
        const target=duelTarget;
        if(!target || (p!==q && (yield* evade(q,p,d[0]))))break;
        const oldReveal=frame.revealing;
        const duel={id:16,color:"混",uid:unique++,virtual:true};
        yield event("card",name(q)+" 向"+name(target)+"发起武斗之约",q,target,{card:duel,pin:true,recipients:[target.id]});
        if(yield* works(q,target,duel)){
          if(q.hero===131 && !q.valor){
            frame.revealing=new Set(target.scout===q.id?[]:[target.id]);
            const fresh=target.scout==null;
            target.scout=q.id;
            if(fresh)yield event("scout","",q,target,{reveals:true});
          }
          const previous=frame.coerced;
          frame.coerced=true;
          try{yield* challenge(q,target,duel,true)}
          finally{frame.coerced=previous}
        }
        frame.revealing=oldReveal;
        yield event("resolved","",q,null,{resolved:16});
        break;
      }

      case 87: {
        let v = (yield* cards(p, 1, "故技重施 · 选择一张手牌"))[0];
        remove(p.hand, v);
        p.shadow = v;
        p.echo = true;
        let copy = {
          id: p.last.c.id,
          color: p.last.c.color,
          copy: true,
          uid: -1,
        };
        p.m.push(copy);
        yield event("ability","故技重施 · 复制"+M[copy.id].n,p,null,{skillName:d[0],detail:d[2]});
        break;
      }
      case 88:

        yield* hurt(p, p, 1, "技", false, d[0]);
        for(const t of list){
          if(t.dead || t.returning)continue;
          yield targetCue(p,t,d[0]);
          if (!(yield* evade(t,p,d[0])))yield* hurt(p,t,1,"技",false,d[0]);
        }
        break;
      case 89: {
        // Choose both layers before charging either one. No extra stop
        // between a shield disappearing and the cards it releases.
        const reserved=new Map();
        for(let i=0;i<2;i++){
          const left=x=>x.shield===p.id?bonusShield(x)-(reserved.get(x)||0):0;
          const active=living().filter(x=>left(x)>0);
          if(!active.length)return;
          const holder=active.length===1 || active.reduce((n,x)=>n+left(x),0)===2-i ? active[0]
            :yield* choose(p,"终极圣光 · 选择第 "+(i+1)+" 点护盾",active,x=>score(p,x)+(x===q?5:0));
          reserved.set(holder,(reserved.get(holder)||0)+1);
        }
        yield event("ability",name(p)+" · "+d[0],p,q,{skillName:d[0],detail:d[2],luxStage:1});
        for(const [holder,n] of reserved)removeLight(holder,n);
        yield event("luxCost","终极圣光 · 移除 2 点护盾",p,null,{luxStage:2,holders:[...reserved].map(([x,n])=>[x.id,n])});
        if(!p.dead && !p.returning && !q.dead && !(yield* evade(q,p,d[0],2)))
          yield* hurt(p,q,2,"技",false,d[0]);
        break;
      }
      case 90:
        if (!(yield* evade(q, p, d[0],1)))
          yield* hurt(p, q, 1, "技", false, d[0]);
        break;
      case 91:
        if (!(yield* evade(q, p, d[0]))) {
          q.show = true;
          q.revealedBy = p.id;
          q.revealUntil = p.turns + 1;
        }
        break;
      case 92:
        yield* draw(p, 2, "追击");
        break;
      case 93:
        p.spirit = true;
        break;
      case 95:
        p.guarded = true;
        break;
      case 98:
        p.hide = true;
        p.skipRest = true;
        break;
      case 99:
        p.unlimited = true;
        {
          p.bloodActive = true;
          p.keepBlood = false;
        }
        break;
      case 100:
        if (q===p || !(yield* evade(q,p,d[0]))) {
          q.stasisPending=true;
          q.stasisSource = p.id;
        }
        break;
      case 101: {
        let num = p.stack;
        p.songKills = 0;

        while (num && !p.dead && targets(p).length) {
          const view=expert(p)?publicView(p,[]):null;
          let t = yield* choose(
            p,
            "安魂曲 · 剩余 " + num + " 层契约",
            targets(p),
            x=>view?songRank(view,view.seats,view.seats[x.id],num,ready(p,2)):score(p,x)+(score(p,x)>0 && x.hp<=num?10-x.hp:0)-Number(ready(x,2)),
          );
          if (!t) break;
          num--;
          p.stack = num;
          yield event("soul", "安魂曲 剩余 " + num + " 层", p, t, {
            remaining: num,
            skillName: d[0],
          });
          if (!(yield* evade(t, p, d[0])))
            yield* hurt(p, t, 1, "技", false, d[0]);
        }
        p.singing = false;
        p.stack = 0;
        break;
      }
      case 102:
        if (!(yield* evade(q, p, d[0]))) {
          p.wall = -2;
          yield* hurt(p, q, 1, "技", false, d[0]);
        }
        break;
      case 103: {
        let c = yield* pickM(
          p,
          showM(p).filter((x) => i === 0 || trick(x)),
          d[0] + " · 选择神秘牌",
        );
        yield* loseM(p, c, !!i);
        if (i === 0) {
          {
            p.spent++;
            p.played++;
            p.acted=p.usedCard=true;
            g.stats[p.id].secret++;
          }
          yield event("card", name(p) + " 设置火药桶标记", p, q, { card: c, barrel:true });
          if (!(yield* evade(q, p, d[0]))) {
            q.marks = p.id;
            yield event("mark", name(p) + " 给" + name(q) + " 放置火药桶", p, q);
          }
        } else {
          p.orange = true;
          yield* heal(p,1,p,"橘子疗法");
        }
        break;
      }
      case 104:{
        const cost=yield* cards(p,3,"势不可挡 · 弃置三张手牌");
        const order=clockwise(p,list);
        yield* loseHand(p,cost,true);
        for(const [idx,t] of order.entries()){
          if(t.dead)continue;
          if(idx)yield targetCue(p,t,d[0]);
          if(!(yield* evade(t,p,d[0],1)))yield* hurt(p,t,1,"技",false,d[0]);
        }
      }
    }
  }
  function* trim(p){
    if(p.shadow)restore(p);
    g.stage="弃牌";
    while(!p.dead && !p.returning){
      if(p.hand.length>handLimit(p))yield* discard(p,false,p.hand.length-handLimit(p));
      else if(p.m.length>mystLimit(p)&&showM(p).length)yield* discard(p,true,Math.min(showM(p).length,p.m.length-mystLimit(p)));
      else break;
    }
  }
  function* discard(p, secret, n = 1) {
    let arr = secret ? showM(p) : p.hand;
    const defaultDodge=expert(p)&&p.hero===134&&!p.ult&&(p.overload||0)<2?3:
      expert(p)&&p.hero===135&&missing(p)&&(!p.ult||p.fury||p.hp>1)?1:p.hp<=2 || (expert(p) && (p.role===S || p.role===G || p.role===R)) || p.hero===109 || p.hero===88 ? 2:1;
    const reserveDodge=expert(p)&&!secret?dodgeGoal({...situation(p),base:defaultDodge}):defaultDodge;
    const o=arr.map((c,i)=>{
      if(secret){
        const copies=arr.filter(x=>x.id===c.id).length, order=arr.slice(0,i).filter(x=>x.id===c.id).length;
        const duplicate=order>0 && copies>1 && (M[c.id].atk || M[c.id].type==="防具" || [6,142].includes(c.id));
        return option(M[c.id].n,c,-keepValue(p,c)+(duplicate?4:0),{card:c});
      }
      const order=count(arr.slice(0,i),c);
      const retain=c===D ? (order<reserveDodge?8:1) : c===A && !order ? 5:
        c===A && p.hero===135 && missing(p) && order===1 ? 4:0;
      return option(c,c,-retain,{hand:c});
    });
    if (!o.length) return;
    let a = yield* select(
      p,
      "弃置 " + Math.min(n, arr.length) + " 张" + (secret ? "神秘牌" : "手牌"),
      o,
      n,
      n,
      "drop",
    );
    if (secret) {
      {
        for(const c of a)remove(p.m,c);
        yield* revealDrop(p,a);
        if(!p.m.length)yield* replenish(p,"secret");

      }
    } else yield* loseHand(p, a, true);
  }
  function* action(p, op, mode) {
    let qs = [];
    if (op.targets) {
      if (op.multi)
        qs = yield* multiple(
          p,
          "选择目标 · " + op.label,
          op.targets.map((o) => ps[o.target]),
          1,
          op.limit || op.targets.length,
          !waiting(p) || op.c?.id===34 ? op.targets : null,
        );
      else {
        let id = yield* ask(p, "选择目标 · " + op.label, op.targets, "aim", 20);
        qs = [ps[id]];
      }
    }
    const q = qs[0];
    switch (op.action) {
      case "slash":
      case "virtual": {
        const whisper=op.action==="virtual";
        const chase=!whisper && wid(p)===74 && p.chase===q.id;
        if(chase)p.chase=null;
        if(whisper)p.virtual=true;
        else yield* loseHand(p,[op.hand]);
        yield* slash(p,q,chase,chase,0,false,whisper?"低语":"",op.hurricane?qs:null);
        break;
      }
      case "asKill":
        yield* spend(p, op.c, "convert");
        if(p.hero===95)yield event("ability", "果决", p, q);
        yield* slash(
          p,
          q,
          false,
          false,
          0,
          false,
          "",
          op.hurricane ? qs : null,
          op.c,
        );
        break;
      case "clear": {
        let owner = ps[p.marks];
        p.marks = null;
        const strikeNo=([96,99].includes(p.hero))?countStrike(p):undefined;
        p.firstSlashUsed=true;
        (frame.slashes??=new Set()).add(p.id);
        p.power=0;p.twin=false;p.fireNext=p.rallyRange=false;
        countSlashUse(p,p.hero===96 && strikeNo===4);
        p.acted = p.usedCard = true;
        yield* loseHand(p, [p.hand.includes(A) ? A : W]);
        yield event("counter", name(p) + " 使用杀清除火药桶", p, null, {
          hand: A, strikeNo,
          why: "清除火药桶",
          owner: owner.id,
        });
        yield* afterPayment(p);
        if(p.hero===130)yield* draw(p,1,"暗裔魔镰",false,D);
        yield* myst(owner, 1);
        if(p.hero===96&&strikeNo===4&&!p.dead)yield* fourth(p);
        break;
      }
      case "skill":
        yield* skill(p, op.skill, qs);
        break;
      case "cast":
        yield* cast(p, op.c, qs, false, mode);
        break;
      case "echoGear":
        delete p.echoGear;
        yield* cast(p, op.c, [], true);
        break;
      case "buy":
        yield* buy(p, op.n);
        break;
      case "recast": {
        let o = showM(p)
          .filter((c) => canRecast(g, p, c))
          .map((c) => option(M[c.id].n, c, (g.ranked&&p.hero===110?5.5:5) - keepValue(p,c), { card: c }));
        if(!waiting(p)){
          const owned=p.m.map(c=>({keep:keepValue(p,c),recast:canRecast(g,p,c)}));
          const {chosen}=recycle(owned,[],g.pile.length,p.hero===110,stock(p).length>0);
          for(const x of o)x.score=chosen.includes(p.m.indexOf(x.card))?10:-10;
        }
        let cs = yield* select(
          p,
          p.hero === 110
            ? "重铸 · 废料回收，可选多张，全部重铸额外摸一张手牌和一张神秘牌"
            : "重铸 · 选择一张弃置，再摸一张神秘牌",
          o,
          1,
          p.hero === 110 ? o.length : 1,
        );
        let all = cs.length === p.m.length;
        p.recast = p.acted = true;
        // 普通弃置不补牌，重铸统一在展示完毕后补牌。
        for (let c of cs) yield* loseM(p, c, false, false);
        yield event(
          "recast",
          name(p) + " 重铸 · " + cs.map((c) => M[c.id].n).join("、"),
          p,
          null,
          { qty: cs.length, cards: cs.map((c) => ({ ...c })) },
        );
        yield* afterPayment(p);
        yield* myst(p, cs.length + Number(all && p.hero===110), false, true);
        if (all && p.hero === 110) yield* draw(p, 1, "废料回收");
        break;
      }
      case "spell":
        p.spell = true;
        yield event("ability", name(p) + (p.s===2?" 主动闪现 · 下次无视距离":" · " + spells[p.s]), p, q, {
          spellId: p.s,
          ...(p.s===2?{flashMode:"range",detail:"下一张牌或伤害技能无视距离"}:{}),
          ...(p.s === 1 ? {
            detail: [
              p.burn === null && p.hp < healLimit(p) && "回复 "+Math.min(healLimit(p)-p.hp,p.armor?.id===38?2:1)+" 点生命",
              !g.attr && stock(p).some(x => x === D || x === W) && "摸一张闪"
            ].filter(Boolean).join("并") || "当前无法回复或摸牌"
          } : {}),
        });
        if (p.s === 0) {
          p.fireNext = false;
          if (!(yield* evade(q, p, "点燃"))) q.burn = p.id;
        }
        if (p.s === 1) {
          yield* heal(p);
          yield* draw(p, 1, "治疗", false, D);
        }
        if (p.s === 2) p.fireNext = true;
        break;
      case "weapon":
      case "armor":
        p.acted = true;
        yield* strip(p, op.action);
        break;
      case "discard": {
        const m =
          showM(p).length &&
          (!p.hand.length ||
            (yield* ask(p, "弃置哪种牌？", [
              option("手牌", 0),
              option("神秘牌", 1,g.attr&&
                (p.hand.length<=rescueCost(p)||p.hand.every(c=>c!==A))&&
                showM(p).some(c=>![21,48].includes(c.id)&&keepValue(p,c)<6)?4:0),
            ])));
        yield* discard(p, m);
        p.acted = true;
        break;
      }
    }
  }
  const stop = () => {
    g.winner = result(ps);
    return !!g.winner;
  };
  // Interrupt only between resolved actions. Chained claims stay inside possess().
  function* resolveClaim(){
    if(g.pending && !ps[g.pending.by].vessel && !stop())yield* possess();
  }
  function* phase(p) {
    g.stage = g.extra ? "额外出牌" : "出牌";

    while (!p.dead && !p.returning && !p.skipRest && !p.boundEnd && !g.pending && !stop()) {
      const opts=actions(p);
      const choice=(!waiting(p))?decide(p,opts):null;
      const def=choice?.index??aiBest(opts);
      // Preserve indices, labels and option objects. Bind this action to the planned targets.
      const bind=planned=>{
        const op=opts[planned.index];
        if(planned.path[0]?.pick)op.strategy=planned.path[0];
        for(const t of op.targets||[])t.score=planned.targets.includes(t.target)?100-planned.targets.indexOf(t.target):-100;
        return planned.index;
      };
      if(choice)bind(choice);
      const prompt = {
        kind: "action",
        who: p.id,
        title: "出牌阶段",
        opts,
        def,
        time: 20,
        auto: opts.length - 1,
      };
      // An in-progress human action may become a bot action on quick settlement.
      if(waiting(p))Object.defineProperty(prompt,'takeover',{
        value:()=>bind(decide(p,actions(p)))
      });
      const decision = yield prompt;
      const op = opts[decision?.index ?? decision];
      if (!op || op.action === "end") {
        yield event("pass", name(p) + " 结束出牌", p, null, {
            why: "结束出牌",
          });
        break;
      }
      yield* action(p, op, decision?.mode ?? (!waiting(p)?op.strategy:null));
      yield* wind(p);
      if(g.pending)yield* resolveClaim();
    }

    p.fireNext = false;
  }
  let suspendedCopies=new Set();
  function restore(p) {
    for(const x of ps){
      if(x.weapon?.copy && !suspendedCopies.has(x.weapon))x.weapon=null;
      if(x.armor?.copy && !suspendedCopies.has(x.armor))x.armor=null;
    }
    if (p.shadow && !p.m.some(c=>suspendedCopies.has(c))) {
      for (let x of ps) {
        x.m = x.m.filter((c) => !c.copy || suspendedCopies.has(c));
      }
      if (
        (!p.dead &&
        p.hand.length < handLimit(p))
      )
        p.hand.push(p.shadow);
      delete p.echoGear;
      delete p.shadow;
    }
  }
  let unique=3000;
  let frame={retaliated:false};
  const counterTemplate={};
  reset(counterTemplate);
  const turnKeys=Object.keys(counterTemplate);
  // Interrupt a generator without resetting its owner's action counters or delayed effects.
  function* bailout(r,p,from){
    const parent={active:g.active,stage:g.stage,extra:g.extra,rescueTurn:g.rescueTurn,pending:g.pending};
    const snapshot=Object.fromEntries(turnKeys.map(k=>[k,p[k]]));
    const flags=ps.map(x=>({wounded:x.wounded,scout:x.scout,fervorTurn:x.fervorTurn,mushroomTurn:x.mushroomTurn}));
    const oldFrame=frame, kills=p.kills, oldTurn=g.turn, serial=barrelCount, oldSeat=previousSeat;
    const outerCopies=suspendedCopies;
    suspendedCopies=new Set([...outerCopies,...ps.flatMap(x=>[x.weapon,x.armor,...x.m]).filter(c=>c?.copy)]);
    r.ult=r.bailUsed=true;
    p.hp=1;p.loanShield=Math.max(0,maxLife(p)-1-shields(p));p.onLoan=true;p.loanStartKills=kills;p.rescuer=r.id;
    yield event("ability",name(r)+" · 及时救难",r,p,{skillName:"及时救难",shieldGain:p.loanShield});
    yield event("revive",name(p)+" 获得完整额外回合",r,p,{num:1});
    yield* mirror(p);
    try{
      g.pending=null;g.rescueTurn=true;
      for(const x of ps)delete x.scout;
      yield* turn(p,true);
      if(g.pending && !stop())yield* resolveClaim();
      p.loanShield=0;
      if(!p.dead && p.kills===kills && !stop()){
        yield event("ability","及时救难 · 未完成击杀",r,p,{failedBail:true});
        p.hp=0;
        yield* save(p,from,true);
      }
      p.valorPending=false;
      if(!stop())yield event("endTurn","及时救难 · 额外回合结束",p);
    }finally{
      const pending=g.pending;
      Object.assign(g,parent);
      if(pending)g.pending=pending;
      p.onLoan=false;delete p.loanStartKills;delete p.rescuer;p.loanShield=0;
      Object.assign(p,snapshot);
      suspendedCopies=outerCopies;frame=oldFrame;barrelCount=serial;previousSeat=oldSeat;
      ps.forEach((x,i)=>{
        const state=flags[i];
        for(const k of ["fervorTurn","mushroomTurn"])if(state[k]===oldTurn)state[k]=g.turn;
        if(x.dead || ps[state.scout]?.dead)state.scout=undefined;
        Object.assign(x,state);
      });
    }
    if(!stop())yield event("resumeTurn","继续"+name(ps[g.active])+"的回合",ps[g.active]);
  }
  let previousSeat = null;
  function* turn(p,extra=false,hunting=false) {
    frame={retaliated:false};
    try {
      yield* runTurn(p,extra,hunting);
      previousSeat = p.id;
    } finally {
      for(const x of ps)delete x.scout;
      // Turn-only buffs must not leak into a later forced or off-turn slash.
      p.power=0;p.twin=false;p.fireNext=p.rallyRange=false;
      p.boundEnd=false;p.returnedValor=false;p.hunt=false;p.spin=[];p.mobilize=0;
      if ((p.hero === 99) && p.bloodActive && ((!extra)||p.keepBlood)) {
        p.unlimited = p.bloodActive = !!p.keepBlood && !p.dead;
        p.keepBlood = false;
      }
      for (const x of ps)
        if (
          x.show &&
          x.revealedBy === p.id &&
          ((!g.rescueTurn && p.turns >= x.revealUntil) || p.dead)
        ) {
          x.show = false;
          delete x.revealedBy;
          delete x.revealUntil;
        }
    }
  }
  function* runTurn(p,extra,hunting) {
    g.active = p.id;
    g.turn++;barrelCount=0;
    g.stage = "准备";
    g.extra = extra;
    for (let x of ps) x.wounded = false;
    reset(p);
    if(hunting){p.hunt=true;p.huntShield=(p.huntShield||0)+1}
    if(g.rescueTurn && p.shadow)p.echo=true;
    const regular=(!extra);
    let enteredPlay=false;
    if(regular){
    p.turns++;
    p.stasis=false;
    p.guarded = p.hide = p.untouch = false;
    if(p.wall!==-2)p.wall = -1;
    p.spirit = false;
    }
    if(previousSeat!=null)ps[previousSeat].valorPending=false;
    yield event("turn", name(p) + "的回合", p, null, {previousSeat});
    if(hunting)yield* draw(p,2,"猎手本能",false,A);
    if(regular){
      if(p.hero===135)p.fury=false;
      yield* bundle(delayedHits());
      function* delayedHits(){
      if(p.inside!=null){
        const t=ps[p.inside];
        delete p.inside;
        if(t && !t.dead && visible(p,t)){
          yield event("ability","裂舍影 · 破体",p,t,{emerge:true});
          yield* hurt(p,t,1,"技",false,"裂舍影");
          if(stop() || p.dead)return;
        }
      }
    if (p.hero === 104 && ((p.turns > 1)) && !p.harmed)
      yield* restoreShield(p,"熔岩护盾");
    for (let { id: i } of clockwise(
      p,
      p.repeat.splice(0).map((id) => ps[id]),
    ))
      if (!ps[i].dead && !p.boundEnd) {
        yield event("ability", name(p) + " · 绝念斩", p, ps[i], {
          skillName: "绝念斩",
          detail: H[93].skills[2][2],
        });
        yield* hurt(p, ps[i], 1, "技", false, "绝念斩");
        if (stop()) return;
      }
    // Each charge stays visible through pre-damage prompts, even with repeated targets.
    for (const target of clockwise(p, p.delays.map(id=>ps[id]))) {
      if(p.dead || p.boundEnd)break;
      let pending=true;
      const expire=()=>{
        if(!pending)return;
        pending=false;
        remove(p.delays,target.id);
      };
      if(target.dead){expire();continue}
      if(protectedNow(target)){
        expire();
        yield event("block", "不可选定 · 躲过幻愈酒馆", target);
      }else{
        yield* hurt(p,target,1,"秘",false,M[34].n,false,false,expire);
        expire();
      }
      if(stop())return;
    }
    }
    if(stop())return;
    if(g.pending)yield* resolveClaim();
    if (p.dead || p.returning || g.pending) return;
    }
    if(!p.boundEnd){
    const bind=regular&&!g.rescueTurn&&!g.attr?(p.bardStacks||0):0;
    if(bind){delete p.bardStacks;delete p.bardSource}
    if(bind===3)yield event("pass",name(p)+" · 星体束缚，跳过摸牌阶段",p,null,{skipDraw:true});
    else if(!extra || g.rescueTurn)g.stage = "摸牌";
    if (bind<3 && (!extra || g.rescueTurn) && !g.attr) {
      const dh=+(bind>=1 || !g.rescueTurn && !!p.lessHand),dm=+(bind>=2 || !g.rescueTurn && !!p.lessMyst), secrets=(p.hero===91?2:1)-dm;
      if(!g.rescueTurn)p.lessHand=p.lessMyst=false;
      if (p.hero === 106 && p.first && !g.rescueTurn) {
        if(!g.rescueTurn)p.first = false;
        yield event("ability", "巨神之力", p, null, { skillName: "巨神之力" });
        if (
          yield* ask(p, "巨神之力", [
            option("手牌补至 "+(capacity(p)-dh)+" 张", 0, g.ranked&&(p.hand.length<=2||p.m.length>=3&&p.hand.length<5)?6:0),
            option("神秘牌补至 "+(4-dm)+" 张", 1, 3),
          ])
        )
          yield* myst(p, Math.max(0, 4 - dm - p.m.length), false, false, "巨神之力");
        else yield* draw(p, Math.max(0, capacity(p) - dh - p.hand.length), "巨神之力");
      } else {
        const amount=(p.hero === 91 ? (p.hand.length + p.m.length ? 3 : 4) : 2)-dh;
        yield* draw(p,amount,"摸牌");
        if(secrets>0 && !g.attr && !stop()){
          yield* myst(p,secrets,false,false,"阶段神秘牌");
          if(g.pending)yield* resolveClaim();
          if(stop() || p.dead || p.returning || g.pending)return;
        }
      }
      if(!g.rescueTurn)p.first = false;
    }
    yield* wind(p);
    if(g.pending)yield* resolveClaim();
    if(regular && p.skipActionBy!=null && !p.dead && !p.returning && !stop()){
      const holder=ps[p.skipActionBy];
      delete p.skipActionBy;
      g.stage="出牌";
      yield event("pass",name(p)+" · 势不可挡，跳过出牌阶段",p,holder,{skipPlay:true});
    }else if(!p.dead && !p.boundEnd && !p.returning && !g.pending && !stop()){
      enteredPlay=true;
      yield* phase(p);
    }
    }
    if (stop() || p.dead || p.returning || g.pending) {
      restore(p);
      return;
    }
    if(!p.boundEnd && p.inside==null)yield* trim(p);
    restore(p);
    if(regular)p.harmed = false;
    g.stage = "结束";
    if (p.dead || p.returning || stop()) return;
    if(regular&&p.stasisPending){p.stasisPending=false;p.stasis=true;yield event("block",name(p)+" 进入不可选定状态",p)}
    
    if (p.dead || p.returning || stop()) return;
    if (regular && p.burn !== null) {
      let b = ps[p.burn];

      if (protectedNow(p))
        yield event("block", "不可选定 · 躲过点燃", p);
      else yield* hurt(b, p, 1, "点燃",false,"",false,false,()=>{p.burnImpact=true});
      delete p.burnImpact;
      p.burn = null;
    }
    if(g.pending)yield* resolveClaim();
    if (
      !p.dead &&
      !p.returning &&
      !stop() &&
      regular && enteredPlay && g.attr &&
      !p.acted
    ) {
      yield event("ability", "消耗战 · 未行动", p);
      yield* hurt(null, p, 1, "消耗");
    }
    if(!g.rescueTurn && (p.hero===98)&&!p.dead&&!p.returning&&!p.usedCard&&!stop()){
      p.hide=true;
      yield event("ability","游击队",p,null,{skillName:"游击队"});
    }
  }
  function extraPlan(actor,hunting=false){
    if(actor.returning || actor.vessel)return false;
    // Preview only our own stock and public information. No RNG or live mutations.
    const seats=ps.map(q=>({...q,wounded:false}));
    const p=seats[actor.id];
    reset(p);
    if(hunting){
      p.ult=p.hunt=true;p.huntShield=(p.huntShield||0)+1;
      if(!g.attr)p.hand=p.hand.concat(stock(p).filter(x=>x===A||x===W).slice(0,2));
    }else p.spell=true;
    const shadow={...g,ps:seats,active:p.id,turn:g.turn+1,extra:true,spectate:true};
    const choice=runMatch(shadow,{reads,shortages,known}).next();
    if(!choice.done)return false;
    const d=choice.value;
    if(!hunting)return d.commit;
    const lethal=d.certain || d.kill && d.gain>8;
    const urgent=actor.hp+shields(actor)<=1 || g.attr || living().length===2;
    if(!urgent && (!p.overload && g.round<3 || g.round===1))return false;
    if(!urgent && !lethal && (p.overload||0)<2 && g.round<4)return false;
    return d.commit && (urgent || lethal || d.gain>=6 || p.overload>=2);
  }
  function* teleport() {
    const huntReady=p=>p.hero===134 && !p.ult && !p.vessel;
    const options=living().filter(p=>p.id!==g.active && !p.stasis && p.inside==null && (ready(p,3)||huntReady(p)));
    if(!options.length)return;
    // One seat, one entry in the race even if both abilities are available.
    const choice=p=>huntReady(p)&&extraPlan(p,true)?"hunt":ready(p,3)&&extraPlan(p)?"spell":null;
    const bots=options.filter(p=>p.id).map(p=>({p,mode:choice(p)})).filter(x=>x.mode);
    const race=bots.length?Math.floor(2900+rand()*2050):10000;
    let who,mode;
    if(options.includes(me)){
      const preferred=choice(me);
      if(huntReady(me)){
        const opts=[option("猎手本能","hunt",preferred==="hunt"?2:-1)];
        if(ready(me,3))opts.push(option("传送","spell",preferred==="spell"?2:-1));
        opts.push(option("放弃",null,0));
        mode=yield* ask(me,name(ps[g.active])+" 的回合结束 · 获得传送回合？",opts,"respond",5,
          {auto:opts.length-1,race,source:g.active,huntPrompt:true});
      }else if(yield* yes(me,"传送 · "+name(ps[g.active])+" 的回合已结束，立即获得额外回合？",
        preferred?1:-1,5,"传送",{race,spellPrompt:3,source:g.active}))mode="spell";
      if(mode)who=me;
    }
    if(!who && bots.length){const bot=pick(bots);who=bot.p;mode=bot.mode}
    if(!who)return;
    const hunting=mode==="hunt";
    if(hunting)who.ult=true;else who.spell=true;
    g.extra=true;g.active=who.id;
    {
      if(hunting)yield event("ability",name(who)+" 发动猎手本能",who,null,{skillName:"猎手本能",detail:H[134].skills[2][2]});
      else yield event("ability",name(who)+" 发动传送",who,null,{spellId:3});
      yield* turn(who,true,hunting);
      who.spent=who.more=0;
      if(!stop()&&!g.pending&&g.stage==="结束"){
        yield event("endTurn",name(who)+" 的回合结束",who);
      }
      g.extra=false;
    }
  }
  function* possess() {
    const p=ps[g.pending.by], base=structuredClone(p);
    if(p.dead){g.pending=null;return}
    const interrupted={active:g.active,extra:g.extra,stage:g.stage};
    g.extra=true;g.active=p.id;
    try {
      while(g.pending){
        const {seat,loot}=g.pending;
        g.pending=null;
        Object.assign(p,loot,{body41:base,hp:1,vessel:true,vesselSeat:seat,returning:false,skipRest:false,
          guarded:false,hide:false,untouch:false,spirit:false,stasis:false,unlimited:false,valor:false,inside:null,fury:false});
        reset(p);
        yield event("ability","佛耶戈附身"+name(p),p);
        yield* phase(p);
        restore(p);
        const discard=[...p.hand,...p.m,p.weapon,p.armor].filter(Boolean);
        p.m=[];p.hand=[];p.weapon=p.armor=null;
        if(discard.length)yield* revealDrop(p,discard);
      }
    }finally{
      const {kills,threat}=p;
      for(const k of Object.keys(p))delete p[k];
      Object.assign(p,base,{kills,threat});
      Object.assign(g,interrupted);
    }
    yield event("ability","佛耶戈回归本体",p);
  }
  function buildAffinity(p,i,spell){
    if(expert(p))return buildScore(p.hero,p.role,i,spell,ps.filter(x=>x!==p && (!g.duo||x.role!==p.role)).map(x=>x.hero))*(g.ranked || g.level===2?1:.66);
    // Modest weights leave room for the seeded variety in aiBest.
    const runesByHero={87:[2,3],88:[1,2],89:[0,2],90:[2,3],91:[3,1],92:[2,3],93:[1,2],
      94:[3,2],95:[2,4],96:[3,1],98:[4,3],99:[1,3],100:[3,2],101:[0,1],
      102:[3,2],103:[2,3],104:[1,0],105:[2,3],108:[2,3],109:[4,1],110:[4,3],111:[2,0],120:[2,3]};
    const preferred=spell ? ([92,93,96,99,120].includes(p.hero)?[3,2]:
      [89,101,104,109].includes(p.hero)?[1,2]:p.role===R?[0,2]:[2,1]) : runesByHero[p.hero];
    return preferred?.[0]===i ? .23 : preferred?.[1]===i ? .16 : 0;
  }
  if(projection){
    const actor=ps[g.active];
    return decide(actor,actions(actor),true);
  }
  g.stage = "选将";
  // The public draft queue is independent of the clockwise turn order.
  const order = g.shuffle(ps);
  g.draftOrder = order.map((p) => p.id);
  for (let p of order) {
    let choices = herb
      .filter((h) => (!ps.some((x) => x.hero === h.id)))
      .map((h) => option(h.n, h.id, expert(p) && (g.ranked || g.level===2) ?
          draftScore(h.id,p.role,dist(p,boss),ps.map(x=>x.hero),
            g.duo?ps.find(t=>t!==p&&t.role===p.role)?.hero:p.role===G?boss.hero:0,g.duo?0:boss.hero) : 0, { hero: h.id }));
    p.hero = yield* ask(p, "选择英雄", choices, "hero", 30);
    p.fixedShield = +(p.hero===104);
    p.wild = false;
    log((p.id === 0 ? "你" : "其他玩家") + "选择了" + name(p));
  }
  for (let p of order) {
    if (p.hero !== 106)
      p.r = yield* ask(
        p,
        "选择符文",
        runes.map((s, i) => option(s, i,waiting(p)?0:buildAffinity(p,i,false))),
        "rune",
        15,
      );
    else p.r = 0;
    p.s = yield* ask(
      p,
      "召唤师技能",
      spells.map((s, i) => option(s, i,waiting(p)?0:buildAffinity(p,i,true))),
      "spell",
      15,
    );
    {
      p.hp=maxLife(p);
    }
    if (p.hero === 98)
      p.m = range(mystLimit(p)).map((i) => ({
        id: 97,
        uid: 2000 + i,
        owner: p.id,
        color: "混",
      }));
  }
  g.stage = "起手牌";
  for (let p of order) yield* draw(p,4,"起手牌",true);
  yield event("start", (g.duo?"先手 · ":"执政官先手 · ") + name(boss), boss);

  let seat = g.boss;
  while (!stop()) {
    g.normalSeat = seat;
    let p = ps[seat];
    if (!p.dead) {
      yield* turn(p);
      if (stop()) break;
      if (!g.pending && g.stage === "结束") {
        p.spent = 0;
        p.more = 0;
        yield event("endTurn", name(p) + " 的回合结束", p);
        if(p.hero===106 && !p.dead && !p.returning)yield* myst(p,1,false,false,"凝汇");
        if(stop())break;
        yield* teleport();
      }
      if (g.pending && !stop()) yield* possess();
    }
    seat = (seat + 1) % ps.length;
    if (seat === g.boss) g.round++;
  }
  g.finished = true;
  g.stage = "终局";
  return g.winner;
}
