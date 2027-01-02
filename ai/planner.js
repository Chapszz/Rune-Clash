import {exposure,relay} from './tempo.js';
import {duel,challenge,counterRisk,compelled} from './exchange.js';
import {protectionCost,focusWeight} from './strategy.js';
import { recycle, removal } from './resources.js';
import { buyValue } from './economy.js';
import { M } from '../data.js';
import { hostile, response, attackModel, harm, rescueChance } from './combat.js';
import { skill } from './skills.js';
import { strikeStats } from './heroes.js';
const strike = k => ['slash', 'asKill', 'virtual'].includes(k);
const active = m => strike(m.kind) || ['cast', 'clear', 'buy', 'recast', 'discard', 'weapon', 'armor', 'echoGear'].includes(m.kind);
const canReach = (s, q) => q.attackable && !(q.h.once && q.hp === 1) && (s.rallyRange || s.hunt || q.exposedToSpin || s.first && s.eagle || s.freeRange || (s.spirit && !q.wall) || q.distance <= s.range);
const useful = (q, id) => hostile(q) && q.legal && !(q.h.once && q.wounded && [16, 36, 53, 62].includes(id));
const floor = (a, b) => Math.max(0, a - b);

function initial(v) {
  const p = v.self;
  return {
    seats: v.seats,hunt:p.hunt,eagle:p.returnedValor,blindSpent:p.blindSpent,viBonus:p.viBonus,viSpent:p.viSpent,
    lastCard:p.lastCard,emptyHandUsed:p.emptyHandUsed,emptySecretUsed:p.emptySecretUsed,
    cash: p.cards,buys:p.purchases??1,deck:v.deck,ionia:p.ionia||[],
    ammo: p.ammo,
    dodges: p.dodges,
    energy: p.energy,
    left: p.remaining,
    hp: p.hp,
    shield: p.shield,
    attack: p.attack,
    range: p.range,
    weapon: p.weapon?.id || 0,forged:!!p.weapon?.forge,bladeFaded:!!p.weapon?.faded,
    armor: p.armor,
    spirit: p.spirit,
    shots: p.shots,rageShots:p.rageShots||0,chase:p.chase,overload:p.overload,mobilize:p.mobilize,
    played: p.played,
    first: p.first,
    power: p.power,
    twin: p.twin,
    cycle: p.cycle,
    freeRange: p.freeRange,rallyRange:p.rallyRange,
    spell: p.spell,
    sickle:p.sickle,acted: p.acted,
    used: p.used,
    secret: p.secret,
    item: false,
    guard: false,
    stop: false,
    slots: [],
    actions: [],
    utility: 0,
    path: [],
    margins: [],
    certain: false,
    kill: false
  };
}

function endValue(s, v) {
  // A successful dive prevents targeting until emergence, not ongoing burn.
  if(s.shadow)return !v.extra && v.self.ignited && s.hp+s.shield<=1?-10:0;
  const p = v.self;
  const over = floor(s.cash, p.handLimit) * 0.42 + floor(s.secret, p.secretLimit) * 0.84;
  const rage=p.h.berserker&&!p.ult && !s.seats.some(t=>hostile(t)&&t.h.claim);
  const reserve = s.hp + s.shield <= 2 && !p.fury && !p.loan && !rage ? p.cost : 0;
  const hasRescue=!p.valor && s.secret>0 && p.owned.some((c,i)=>c.id===21 && !s.slots.includes(i));
  const angel=s.weapon===25 && !s.bladeFaded;
  const danger = reserve && s.cash < reserve && !hasRescue && !angel ? 5 : 0;
  const attr = v.attr && !v.extra && !s.acted && !p.h.fatigueImmune ? s.hp + s.shield <= 1 ? 22 : 5 : 0;
  const stealth = p.h.stealth && !s.used && s.hp <= 2 ? 2.5 : 0;
  const doomed= !v.extra && p.ignited && s.hp+s.shield<=1 && !p.fury && !p.stasisPending && !s.protected;
  const save=angel || hasRescue || s.cash>=p.cost || rage;
  const pending=doomed?(save?4:33):0;
  const deadline=p.loan&&!angel&&!s.kill?32:0;
  const exposed = v.nextEnemy && s.cash < 2 && s.hp + s.shield <= v.nextEnemy.attack ? 2.4 : 0;
  let risk=0;
  if(!rage && s.hp<=3 && !s.kill && !s.certain && !angel && !hasRescue && s.cash<p.cost && !stealth){
    let blocks=s.dodges+Number(s.spell===2);
    for(let i=1;i<=v.seats.length;i++){
      const id=(v.self.id+i)%v.seats.length;
      if(id===p.id)break;
      const enemy=s.seats[id];
      if(!hostile(enemy) || enemy.range<enemy.distance || enemy.stasisPending)continue;
      if(blocks>0){blocks--;continue}
      const incoming=s.armor===38 && enemy.weapon?.id!==24 ? 1:enemy.attack;
      risk+=incoming>=s.hp+s.shield ? 2.15:.38;
    }
  }
  const fragile=s.hp+s.shield<=3;
  const reserveForSurvival=(p.role==='潜客' || p.role==='反派') && v.living>2;
  const boss=p.role==='执政官';
  const noSave=!rage && !hasRescue && !angel && s.cash<p.cost;
  const cushion=(s.cash<2 && noSave ? (reserveForSurvival?2.4:boss?2:1.15):0) +
    (!s.dodges && s.spell!==2 && !stealth && !s.kill && !s.certain ?
      (reserveForSurvival?1.7:boss?1.25:.75)*(fragile?1.3:1):0);
  const defensiveValue=reserveForSurvival ? Math.min(3,s.cash)*.9 + Math.min(2,s.dodges)*.85+
    (s.spell===2?1.2:0)+(hasRescue?1.6:0) : 0;
  const peace=!p.valor && p.owned.some((c,i)=>c.id===141 && !s.slots.includes(i));
  const safety=(p.fury||p.loan?0:Math.max(-.15,v.policy.guard))*(Math.min(2,s.dodges)*.78+Number(s.cash>=p.cost)+Number(hasRescue)*1.4);
  const horizon=s.certain||s.protected?0:exposure(s,v);
  const allies=v.duo && s.seats.some(t=>!t.dead && t.id!==p.id && t.attitude<0 &&
    t.hp+t.shield<=2 && t.cards<t.cost && !t.fury && !(t.weapon?.id===25&&!t.weapon.faded));
  const hold=allies && (hasRescue || p.discount && s.cash>=2)?3.5:0;
  // Don't value next-turn reserves when a failed loan or lethal burn ends this turn.
  if((deadline || doomed&&!save) && !s.certain)return -deadline-pending-attr;
  return safety+hold-horizon+(peace && !s.dodges?1.3:0)+defensiveValue + stealth - over - cushion - Math.max(danger,protectionCost(s,v,hasRescue)) - attr - pending - exposed - Math.min(4,risk) - (s.cash === 0 && s.hp <= 2 ? 1.4 : 0);
}

function subsets(ids, limit) {
  const result = [];
  function add(base, start) {
    for (let i = start; i < ids.length; i++) {
      const next = base.concat(ids[i]);
      result.push(next);
      if (next.length < limit) add(next, i + 1);
    }
  }
  add([], 0);
  return result;
}

// Split public decisions before scoring. Keep the original engine index for replay.
function branches(m, out) {
  if(m.kind==='cast' && m.id===30){
    out.push({...m,pick:'secret'});
    for(let kills=0;kills<=2;kills++)out.push({...m,pick:'hand',kills});
  }else if(m.kind==='cast' && m.id===68){
    out.push({...m,pick:'攻'},{...m,pick:'距'});
  }else out.push(m);
}
function roots(v) {
  const result = [];
  for (const m of v.moves) {
    if (m.kind === 'end') continue;
    const ids = m.targets?.map(t => t.id);
    const choices = !ids ? [[]] : m.multi ? subsets(ids, m.limit || ids.length) : ids.map(i => [i]);

    for (const targets of choices) branches({
      ...m,
      repeatable:m.kind==='skill' && m.skill===0 && v.self.hero===103,
      targets,
      other: m.targets?.find(t => t.id === targets[0])?.other
    },result);
  }
  return result;
}
// Root actions are supplied by the engine. Future actions are estimates, never submitted.

function futures(s, v, base) {
  const future = base.filter(m => !strike(m.kind) && m.kind !== 'end' && m.kind !== 'buy');
  const p = v.self;
  if (s.weapon && s.energy > 0 && !p.valor) for (const [slot, c] of p.owned.entries()) {
    if (c.id === 68 && !base.some(x => x.id === 68 && x.slot === slot && x.kind === 'cast')) branches({
      kind: 'cast',
      slot,
      id: 68,
      targets: []
    },future);
  }
  if(!p.valor && s.energy>0){
    for(const [slot,c] of p.owned.entries()){
      if(c.id!==32||s.slots.includes(slot))continue;
      for(const x of s.seats)if(hostile(x)&&canReach(s,x)&&!base.some(m=>m.kind==='cast'&&m.slot===slot&&m.targets.includes(x.id)))
        future.push({kind:'cast',slot,id:c.id,targets:[x.id],color:c.color});
    }
  }
  if(s.weapon===74 && !s.left && s.chase!=null && s.ammo && canReach(s,s.seats[s.chase]))
    future.push({kind:'slash',targets:[s.chase]});
  if (s.left > 0) {
    const choices = [];
    if (s.ammo) choices.push({
      kind: 'slash'
    });
    if (p.h.fourth === 'song' && !p.virtual && !s.whispered && !v.attr) choices.push({
      kind: 'virtual'
    });
    if (s.energy > 0) for (const [slot, c] of p.owned.entries()) if (c.id !== 97 && (p.h.convert || p.h.second && M[c.id].atk)) choices.push({
      kind: 'asKill',
      slot,
      id: c.id
    });
    const ids = s.seats.filter(x => hostile(x) && canReach(s, x)).map(x => x.id);
    const groups = s.weapon === 15 ? subsets(ids, 2) : ids.map(id => [id]);
    for (const targets of groups) for (const m of choices) future.push({
      ...m,
      targets
    });
  }
  if(s.buys>0 && s.deck>0 && p.canBuy){
    const min=p.canSingle||s.deck===1?1:2;
    for(let n=min;n<=Math.min(s.deck,s.cash);n++)future.push({kind:'buy',n,targets:[],slot:-1});
  }
  // Range gained after Flash or a stance switch unlocks targets not present
  // in the original menu. Only the first real, legal action is ever submitted.
  if(s.freeRange || s.spirit || s.hunt){
    for(const [slot,c] of p.owned.entries()){
      if(p.valor || ![4,10].includes(c.id) || s.slots.includes(slot) || s.energy<1)continue;
      for(const q of s.seats){
        if(!hostile(q)||!q.legal||!q.cards||q.wall&&!s.freeRange&&!s.hunt || q.h.stealImmune&&c.id===10)continue;
        if(base.some(m=>m.kind==='cast'&&m.slot===slot&&m.targets[0]===q.id))continue;
        future.push({kind:'cast',slot,id:c.id,targets:[q.id],color:c.color});
      }
    }
  }
  return future;
}

function canFollow(s, m) {
  if (m.slot >= 0 && s.slots.includes(m.slot)) return false;
  if (m.kind==='skill' && m.repeatable)return s.seats[m.targets[0]].marked==null;
  if (m.kind === 'cast' || m.kind === 'asKill' || m.kind === 'echoGear') {
    if (s.energy <= 0 && !(m.id === 45 && m.kind === 'cast')) return false;
    if (m.kind === 'cast' && (M[m.id].atk && s.item || M[m.id].type === '防具' && s.guard)) return false;
  }
  if (m.kind==='buy')return s.buys>0 && s.deck>=m.n;
  if (m.kind === 'slash' || m.kind === 'cast' || m.kind === 'asKill') return true;
  return !s.actions.includes(m.kind + ':' + m.skill);
}

function shoot(s, v, q, m) {
  if (!hostile(q) || !canReach(s, q) || (s.left <= 0 && !(s.weapon===74 && s.chase===q.id))) return -100;
  const spec = attackModel(s, v, q);
  if(s.weapon===74 && s.chase!==q.id && spec.hit<.5 && q.spell!==2)s.chase=q.id;
  const hp=q.hp, shield=q.shield;
  const beforeCards=q.cards;
  const value = harm(s, v, q, spec.damage, spec.hit, 'slash', spec.pierce);
  // In 2v2, value opening the way for the next ally. Count an opportunity
  // only if the responder actually spent a card and cannot refill first.
  if(v.duo && beforeCards && !q.cards && q.hp>0)
    return value+relay(s,v,q)-counterRisk(s,q,1-spec.hit);
  // Bard can exploit an exposed enemy before they refill. A final Lux shield
  // also powers their next Slash. Never price an evasion as a landed hit.
  if(v.self.hero===100 && value>0 && !q.cards && spec.hit>=.85 && !s.twin){
    const stripped=q.luxLayers && shield>0 && q.shield===0;
    const opening=hp>q.hp ? 2.1 : stripped ? 2.4 : 0;
    const defense=s.dodges+Number(s.spell===2);
    const covered=defense>0 || s.hp+s.shield>2 || stripped && !s.cash;
    // Don't count the loss of buyback at full cost when the remaining dodge
    // covers the only nearby attacker and the strike can actually wound.
    const insured=defense>0 && hp>q.hp && !v.self.ignited && s.hp+s.shield<=2 &&
      s.cash<v.self.cost && s.cash+1===v.self.cost &&
      s.seats.filter(t=>hostile(t)&&t.range>=t.distance&&!t.stasisPending).length<=defense;
    if(opening && covered)return value+spec.hit*Math.min(1,focusWeight(v.self,q,v))*(opening+(insured?2:0))-counterRisk(s,q,1-spec.hit);
  }
  return value-counterRisk(s,q,1-spec.hit);
}

// Price both loadouts on the SAME projected turn. On-equip shields are
// one-off rewards. An old weapon's passive, forged stats and reach are not free.
function passive(s,v,id,range,faded=false){
  const enemies=s.seats.filter(x=>hostile(x)&&x.attackable&&!x.fury&&x.distance<=range);
  const ready=s.ammo>0 && (s.left>0||id===77);
  switch(id){
    case 25:return faded?0:s.hp+s.shield<=2?7:3.2;
    case 77:return v.self.unlimited?0:Math.min(3,Math.max(0,s.ammo-1))*1.6+.45;
    case 52:return s.cash>=3&&ready&&enemies.some(t=>t.cards)?1.75:.28;
    case 74:return s.ammo>=2&&enemies.some(t=>t.cards)?1.15:.18;
    case 24:return enemies.some(t=>t.armor)?1.55:.25;
    case 44:return enemies.some(t=>!t.cards)?1.5:.32;
    case 59:return enemies.some(t=>t.weapon||t.armor||t.secret||t.cards)?1.16:.38;
    case 61:return s.hp<v.self.limit&&!v.self.ignited?1.75:.35;
    case 15:return enemies.length>1&&ready?1.85:.32;
    case 123:return s.first&&ready?.94:.3;
    case 12:return v.attr?0:.52;
    case 122:return enemies.some(t=>t.spell===1||t.hero===111)?.85:.32;
    default:return 0;
  }
}
function swapValue(s,v,blade){
  const p=v.self, id=blade.id, d=M[id], forge=blade.forge||"";
  const attack=d.atk+p.bonus+p.missing+forge.split("攻").length-1;
  const range=d.range+p.bonus+(p.h.reach||0)+forge.split("距").length-1;
  const old=s.weapon;
  let gain=1.65*(attack-s.attack)+passive(s,v,id,range,blade.faded)
    -passive(s,v,old,s.range,s.bladeFaded);
  for(const t of s.seats){
    if(!hostile(t)||!t.attackable||t.fury)continue;
    const delta=Number(t.distance<=range)-Number(t.distance<=s.range);
    if(delta)gain+=delta*(t.governor&&p.role==="反派"?3.4:t.hp+t.shield<=attack?1.2:.54);
  }
  if(old){
    gain-=1.08+(s.forged?1.8:0);
    if(s.forged&&attack<s.attack)gain-=2.5;
  }else gain+=1.2;
  if(id===121)gain+=s.hp+s.shield<=1?3.8:1.65;
  return {attack,range,gain};
}
function equip(s,v,id,card){
  const p=v.self,d=M[id];
  if(d.atk){
    if((s.weapon===id && !(id===25&&s.bladeFaded))||s.item)return -100;
    const blade=card||{id};
    const {attack,range,gain}=swapValue(s,v,blade);
    if(s.weapon && (gain<=0 || (s.forged && attack<s.attack))){
      const rescue=(id===25&&!blade.faded&&s.hp+s.shield<=2)||(id===121&&s.hp+s.shield<=1);
      const next={...s,attack,range,weapon:id};
      const lethal=(state,t)=>{
        if(!canReach(state,t))return false;
        const m=attackModel(state,v,t);
        return m.hit>.5 && m.damage>=t.hp+t.shield;
      };
      const finish=s.ammo>0 && (s.left>0||id===77) && s.seats.some(t=>
        hostile(t)&&!t.fury&&!t.vessel&&lethal(next,t)&&(s.left<=0||!lethal(s,t)));
      if(!rescue&&!finish)return -100;
    }
    if(s.weapon===77 && id!==77 && !p.unlimited)s.left=Math.max(0,(p.h.second?2:p.h.ammoFromSecrets?s.played:p.h.actionDraw?1+p.kills:1+p.missing)+p.domination+s.overload+s.mobilize-s.shots+s.rageShots);
    if(id===77)s.left=Infinity;
    s.chase=null;
    if(id===121)s.shield++;
    s.weapon=id;s.attack=attack;s.range=range;s.item=true;
    s.forged=!!blade.forge;s.bladeFaded=!!blade.faded;
    return gain;
  }
  if (s.armor === id || s.guard) return -100;
  let gain = s.armor ? -0.85 : 2.2;
  if(s.armor===38)return -100;
  if(id===38 && s.hp<p.limit && !p.ignited)gain+=2;
  if (id === 38 && s.seats.some(x => hostile(x) && x.attack > 1)) gain += 1;
  s.armor = id;
  s.guard = true;
  return gain;
}

// Compare public reserves before taking the last card. Skip dead seats.
function closure(s,v){
  const p=v.self;
  let q=s.seats[v.nextSeat];
  if(q && (q.dead || q.hp<=0)){
    const ordered=s.seats.slice(v.nextSeat+1).concat(s.seats.slice(0,v.nextSeat));
    q=ordered.find(x=>!x.dead && x.hp>0);
  }
  if(!q || q.dead || q.id===p.id || q.hp<=0 || q.stunned)return 0;
  const reserve=q.cards+q.secret+Number(!!q.weapon)+Number(!!q.armor);
  const us=s.cash+s.secret+Number(!!s.weapon)+Number(!!s.armor);
  const empty=!reserve&&!q.h.fatigueImmune;
  const pressure=(empty?(q.hp+q.shield<=1?12:6):reserve<=2?4:1.6)
    + Math.max(-2,Math.min(2,(us-reserve)*.55))+(q.h.refill?1.2:0);
  if(q.attitude>0)return pressure;
  if(q.attitude<0 || q.governor && p.role!=="反派")return -Math.max(1,pressure);
  return 0;
}
function step(prev, v, m) {
  const p = v.self,
    k = m.kind;
  if (!canFollow(prev, m)) return null;
  // An attempted dodge against even a low-damage hit can aim Storm at a third party.
  // Only public cards and legitimate reveals are consulted here.
  const boss=prev.seats[v.boss];
  const stormProtect=p.role==='护卫'||p.role==='潜客'&&v.living>2||p.governor;
  if(stormProtect && !boss.dead && !boss.untargetable && !boss.fury &&
      (boss.hp<=1 || boss.hp+boss.shield<=2) &&
      (strike(k)||k==='cast' && [32,62].includes(m.id))){
    for(const id of m.targets){
      const victim=prev.seats[id];
      if(victim.hero===109 && (response(victim)>0 || victim.armor===8 && !p.h.plasma && prev.weapon!==24))return null;
    }
  }
  if(p.h.plasma && !p.ult && !prev.hunt && strike(k) && prev.overload===1 && !prev.power && !prev.twin && !v.attr && !p.loan){
    const finish=m.targets.some(id=>{const t=prev.seats[id];return t.hp+t.shield<=prev.attack && !t.cards && t.spell!==2});
    if(!finish && prev.hp+prev.shield>1 && !prev.mobilize && v.living>2 && v.round<4 && !m.targets.some(id=>prev.seats[id].governor && p.role==="反派" && prev.seats[id].hp<=2))return null;
  }
  if(p.h.berserker && (k==='cast'&&m.id===18 || k==='spell'&&prev.spell===1)){
    const canExploit=prev.left>0 && prev.ammo>0 && prev.seats.some(t=>hostile(t)&&canReach(prev,t)&&!t.fury);
    const exposed=p.ult && !p.fury && prev.hp<=2 && !prev.dodges && prev.cash<p.cost && !prev.shield && v.nextEnemy;
    if(canExploit && !exposed && (prev.hp>1 || !p.ult || p.fury || prev.cash>=p.cost))return null;
    if((p.fury || !p.ult) && !p.ignited && !p.delay && !v.attr && prev.hp>=2 && prev.ammo && prev.hp<p.limit && (p.fury || prev.dodges || prev.cash>=p.cost))return null;
  }
  if (m.targets.some(id=>prev.seats[id].hp<=0)) return null;
  if(strike(k) && m.targets.some(id=>!hostile(prev.seats[id])||!canReach(prev,prev.seats[id])))return null;
  if(k==='virtual' && !prev.rallyRange && m.targets.some(id=>prev.seats[id].wall && prev.seats[id].distance>prev.range && !v.moves.some(a=>a.kind==='virtual' && a.targets?.some(t=>t.id===id))))return null;
  if(k==='cast' && m.id===32 && m.targets.some(id=>id!==p.id && !canReach(prev,prev.seats[id])))return null;
  if(k==='cast' && [4,10].includes(m.id) && !prev.hunt && !(p.returnedValor&&!prev.played) && !prev.freeRange && !prev.spirit &&
      m.targets.some(id=>prev.seats[id].distance>1))return null;
  if(k==='skill' && p.h.skill==='crash' && prev.cash<3)return null;
  if(k==='skill' && p.h.skill==='copy' && !prev.cash)return null;
  if(k==='skill' && p.h.skill==='barrel' && m.skill===1 && !p.owned.some((c,i)=>!prev.slots.includes(i)&&M[c.id].type==='奇策'))return null;
  if (k === 'buy' && (v.extra && !v.rescueTurn && !p.vessel || !p.canBuy || m.n > prev.cash || !v.deck)) return null;
  const chase=k==="slash" && prev.weapon===74 && prev.chase===m.targets[0];
  if (strike(k) && ((!prev.left && !chase) || k === 'slash' && !prev.ammo)) return null;
  const s = {
    ...prev,
    seats: prev.seats.slice(),
    slots: prev.slots.slice(),
    actions: prev.actions.concat(k + ':' + m.skill)
  };
  for (const id of m.targets) s.seats[id] = {
    ...prev.seats[id]
  };
  const q = s.seats[m.targets[0]];
  if (m.slot >= 0) {
    s.slots.push(m.slot);
    s.secret--;
  }
  if (active(m)) s.acted = true;
  let gain = 0;
  const secret = ['cast', 'asKill', 'echoGear'].includes(k);
  if (secret) {
    if (k==='asKill' || m.id !== 45 && m.id !== 48) s.energy--;
    s.used = true;
    s.played++;
    if (p.h.ammoFromSecrets) s.left++;
    const freeDraw=p.h.actionDraw && k==='cast' && ['行动','奇策'].includes(M[m.id].type) && !s.ionia.includes(M[m.id].type);
    if(freeDraw)s.ionia=s.ionia.concat(M[m.id].type);
    if(freeDraw && !v.attr && s.cash<p.capacity){
      s.cash++;
      // Irelia chooses the face before resolving the trick.
      if(p.wild){s.ammo++;s.dodges++}
      else if(s.ammo<3 && (!s.ammo&&s.left || s.dodges>=3))s.ammo++;
      else s.dodges++;
      gain += 1.05;
    }
    if(p.h.refill && !s.secret && !v.attr && !s.emptySecretUsed){
      s.emptySecretUsed=true;gain+=2.35;
      if(s.deck){s.deck--;s.secret++}
      if(s.cash<p.capacity){s.cash++;if(s.ammo<3&&(s.left>s.ammo||s.dodges===3))s.ammo++;else s.dodges++}
    }
  }
  if (strike(k)) {
    if (k === 'virtual') s.whispered = true;
    if (k === 'slash') {
      s.cash--;
      s.ammo--;
      if(p.wild)s.dodges=s.cash;
    }
    const stats = strikeStats(s, v);
    for (const id of m.targets) {
      const y = s.seats[id];
      gain += shoot(s, v, y, m);
    }
    if (stats.song) {gain+=Math.min(9,4+p.encore*2);s.stop=true;} else if(!chase)s.left--;
    s.cycle = (s.cycle + 1) % 4;
    if(p.h.scythe && !v.attr && s.dodges<3 && s.cash<6){
      s.dodges++;s.cash++;gain+=1.25+v.policy.style*.4;
    }
    if(chase)s.chase=null;
    else if(s.weapon===77){if(!stats.song){s.shots++;s.rageShots++}}
    else if(p.h.plasma && s.overload>0)s.overload--;else if (!stats.song) s.shots++;
    s.first = false;
    s.power = 0;
    s.twin = false;
    s.rallyRange=s.freeRange = false;
    s.used = true;
    gain -= k === 'virtual' ? 0 : k === 'slash' ? 0.36 : Math.max(0.48, (p.owned[m.slot]?.keep || 2) * 0.18);
    if (p.h.refill && !s.cash && !v.attr&&!s.emptyHandUsed) gain += 2.25;
    if (p.h.fourth==='double' && !s.hidden && s.seats.some(t=>t.wounded && !prev.seats[t.id].wounded)){
      s.hidden=true;gain+=2.5;
    }
  } else if (k === 'cast' || k === 'echoGear') {
    s.freeRange = false;
    s.lastCard={id:m.id,color:m.color};
    const canScout=t=>t && t.id!==p.id && !t.scouted &&
      !(t.h.blackImmune && m.color==="黑");
    for (const id of m.targets.length ? m.targets : [-1]) {
      const y = s.seats[id];
      if (y && [53, 62].includes(m.id) && !hostile(y)) return null;
      gain+=cast(s,v,m,y);
      if(p.h.eagle && canScout(y)){y.scouted=true;gain+=.55+.14*y.cards+.3*v.policy.style}
    }
    gain -= 0.23;
    if(m.id===26 && p.h.eagle){
      gain+=s.seats.filter(t=>t.legal&&hostile(t)&&canScout(t)).length*.8;
      s.seats=s.seats.map(t=>t.legal && canScout(t)?{...t,scouted:true}:t);
    }
    if (m.id===21 && p.owned.filter((c,i)=>c.id===21&&!s.slots.includes(i)).length===0 && s.cash<p.cost)gain-=2.6;
  } else if (k === 'skill') {
    if(p.h.skill==='crash' && m.targets.some(id=>!hostile(s.seats[id])||s.seats[id].fury))return null;
    gain += skill(s, v, m, q);
    if(['light','blade','requiem','wall','crash'].includes(p.h.skill))s.freeRange=false;
  } else if (k === 'buy') {
    // Pay with surplus first. Future faces are unknown. Compare resource value, not deck order.
    const purchase = buyValue(s, {...v,deck:s.deck}, m.n);
    s.deck-=m.n;s.buys--;
    gain = purchase.gain;
    s.cash = purchase.left;
    s.ammo = purchase.ammo;
    s.secret += m.n;
    if(!s.deck)gain+=closure(s,v);
    if (!s.deck || p.h.refill && !s.cash && !s.emptyHandUsed) s.stop = true;
    // The actual faces are unknown. A purchase during a burst must preserve the attack.
    if(prev.ammo>s.ammo && prev.left && prev.seats.some(x=>hostile(x)&&canReach(prev,x)&&!x.fury)){
      const lost=Math.min(prev.left,prev.ammo)-Math.min(prev.left,s.ammo);
      gain-=lost*(prev.attack>1?3.4:1.35);
    }
  } else if (k === 'spell') {
    if (s.spell === 0) {
      if (!hostile(q) || q.ignited || (q.distance>1 && !s.freeRange && !s.spirit)) return null;
      s.freeRange=false;
      gain = (q.hp <= 1 && !q.shield ? 6 : 1.7) + (q.spell === 1 ? 2 : 0);
      if (q.spell === 2) {
        q.spell = -1;
        gain = 1.5;
      } else q.ignited = true;
      gain *= focusWeight(p,q,v);
    } else if (s.spell === 1) {
      if (s.hp >= p.limit || p.ignited) return null;
      s.hp=Math.min(p.limit,s.hp+(s.armor===38?2:1));
      if (!v.attr && s.cash < p.capacity && p.stock.some(x=>x==='闪'||x==='万能')) {
        s.cash++;
        s.dodges++;
        if(p.wild)s.ammo++;
      }
      gain = s.hp <= 3 ? 4.2 : 1.4;
    } else if (s.spell === 2) {
      s.freeRange = true;
      gain = -1.5;
    } else return null;
    s.spell = -1;
  } else if (k === 'recast') {
    const exchange=recycle(p.owned,s.slots,v.deck,p.h.recycle,s.cash<p.capacity);
    const extra=p.h.recycle && exchange.chosen.length===p.owned.length-s.slots.length;
    gain=exchange.gain+(v.deck<=exchange.chosen.length+Number(extra)?closure(s,v):0);
    s.stop = true;
  } else if (k === 'clear') {
    if (!s.ammo || !s.left) return null;
    s.cash--;
    s.ammo--;
    s.left--;
    s.stop = true;
    gain = p.h.fourth==='song' && s.cycle===3 ? 7 : s.hp <= 2 ? 2 : 0.67;
  } else if (k === 'armor' || k === 'weapon' || k === 'discard') {
    gain = k === 'discard' ? -1.1 : k === 'armor' && prev.armor===38 ? -12 : -3;
    s.stop = true;
  } else {
    gain = m.base * 0.35;
    s.stop = true;
  }
  if(p.h.berserker && prev.hp!==s.hp){
    s.attack+=prev.hp-s.hp;
    s.left=Math.max(0,s.left+prev.hp-s.hp);
  }
  if((p.h.berserker && strike(k)) || (p.h.punch && (strike(k)||m.id===36))) gain+=v.policy.style*.4;
  if(gain>0 && (strike(k)||[16,36,53,62].includes(m.id)))gain*=v.policy.press;

  if(k==="cast" && m.id===18 && p.h.berserker && prev.left && prev.ammo && prev.hp>1)gain-=2;
  if(k==="cast" && m.id===45 && v.deck<=1 && p.hp<=1 && p.stock.length===0)gain-=1;
  if(k==="skill" && p.h.eagle && !p.valor && prev.energy>0 && p.owned.some((c,i)=>[45,143].includes(c.id) && !prev.slots.includes(i)))gain-=3;
  if(k==='cast' && prev.deck && (m.id===26 && prev.deck<=v.living || [28,45].includes(m.id)&&prev.deck===1))
    gain+=closure(s,v);
  // Prioritize using renewable resources before the last opportunity to draw.
  if(k==="cast" && m.id===30 && m.pick==='secret' && prev.deck<=2 && prev.deck)gain+=Math.max(0,closure(s,v))*.65;

  if(v.attr && !v.extra && !p.h.fatigueImmune){
    // Equipping into a free slot leaves a separate action for a later turn.
    const gear=k==="cast" && (M[m.id].atk || M[m.id].type==="防具");
    if(gear){
      const occupied=M[m.id].atk?prev.weapon:prev.armor;
      gain+=occupied?-2.4:prev.acted?-2.2:2.7;
      if(prev.acted && !occupied && s.secret<p.secretLimit && prev.hp+prev.shield>2)gain-=1.2;
    }
    if(k==="discard" && p.owned.some((c,i)=>!prev.slots.includes(i)&&
       (M[c.id].atk&&!prev.weapon || M[c.id].type==="防具"&&!prev.armor)) && prev.energy>0)gain-=1.6;
    if((k==="weapon"||k==="armor") && prev.acted)return null;
    if(k==="discard" && prev.acted)return null;
    if(k==="weapon"||k==="armor"){
      const valuable=k==="weapon"?prev.weapon===25&&!p.weapon?.faded:prev.armor===8;
      if(!valuable && gain<0)gain=-.85;
    }
    if(prev.acted && active(m) && !gear && !s.kill && !s.certain && !p.loan)
      gain-=Math.min(2.5,5/Math.max(1,prev.cash+prev.secret));
    if(k==="asKill" && M[m.id].atk && !s.kill)gain-=1.4;
  }
  if (!Number.isFinite(gain)) return null;
  s.dodges=p.wild?s.cash:Math.min(s.cash-s.ammo,s.dodges);
  if(s.dodges<0)s.dodges=0;
  if (gain < -12 || s.cash<0 || s.ammo<0 || s.energy<0 || s.secret<0) return null;
  // A discovered win is worth more than a long sequence ending with the same kill.
  if(s.certain && s.kill && !prev.certain && !prev.path.length)gain+=1.5;
  if(k==='buy' && p.h.scythe && s.dodges<2 && !p.ult && s.hp<=2)gain-=1.6;
  if(k==='buy' && p.h.plasma && !p.ult && !s.hunt && s.overload<2)gain-=2.7*Math.max(0,Math.min(2,prev.dodges)-s.dodges);
  if(p.h.berserker && k==='buy' && s.ammo<Math.min(prev.ammo,prev.left) && prev.hp<p.limit)gain-=3;
  if(p.h.berserker && k==='cast' && m.id===32 && prev.hp>=3 && s.hp<prev.hp && s.ammo && !p.ignited)gain+=2.9;
  if(k==='buy' && p.returnedValor && !p.played && s.energy>0)gain+=.7;
  if(k==='buy' && p.h.chem && s.cash<2 && s.hp<=2)gain-=1.3;
  if(k==='weapon' && p.h.scythe && prev.weapon && prev.attack<=1 && s.ammo&&s.left)gain=.25;
  if(k==='cast' && m.id===142 && s.energy===0 && p.owned.some((c,i)=>c.id===36&&!s.slots.includes(i)))gain-=2.7;
  if (secret && p.h.wind && s.played % 2 === 0 && s.seats.some(x => hostile(x) && x.attackable)) {
    gain += p.ult ? 4 : 3.3;
    s.stop = true;
  }
  if (!s.cash && prev.cash && p.h.refill && !v.attr && !s.emptyHandUsed) s.stop = true;
  if(!s.kill && !s.certain && (p.loan||p.ignited&&prev.hp+prev.shield<=1) && (strike(k)||k==='skill'||k==='cast'&&[16,32,36,53,62].includes(m.id)) && gain>0)gain*=1.22;
  const depth = prev.path.length;
  s.path = prev.path.concat(m);
  s.margins = prev.margins.concat(gain);
  s.utility = prev.utility + gain * 0.87 ** depth;
  s.net = s.utility + endValue(s, v);
  s.rank = s.net + Number(s.left>0 && s.ammo>0)*Math.min(5,s.ammo*s.attack*.7) + Number(s.power > 0 || s.twin) * 1.65;
  if(s.left && s.ammo && s.seats.some(x=>hostile(x)&&canReach(s,x)&&!x.cards&&!x.fury&&
      !x.armor&&x.spell!==2&&!x.h.guard&&x.hp+x.shield<=strikeStats(s,v).damage))
    s.rank+=8;
  if(s.weapon===77 && s.ammo>=2 && s.attack>=2)s.rank+=3;
  if(p.hero===103 && k==='skill' && m.skill===0 && s.seats.some(x=>x.marked===p.id&&x.id!==q.id&&v.distances[x.id][q.id]===1))s.rank+=5;
  if(s.item && s.left && s.ammo){
    // Keep a lethal equip/forge opening in contention until the strike is scored.
    const hit = strikeStats(s,v);
    const finish = s.seats.some(t=> hostile(t) && canReach(s,t) && !t.cards &&
      t.spell!==2 && !t.h.guard && (!t.armor || hit.pierce) && t.hp+t.shield<=hit.damage);
    s.rank += finish ? 18 : 1.1;
  }
  return s;
}

export function plan(v) {
  const base = roots(v),
    start = initial(v),
    end = endValue(start, v);
  const critical=v.self.ignited || v.self.hp+v.self.shield<=2 || v.attr || v.deck<=3 || v.living<=3 || v.self.loan || v.self.hunt ||
    v.seats.some(q=>!q.dead && q.hp+q.shield<=1);
  const combo=v.self.energy>=2&&v.self.secret>=2 || v.self.remaining>1;
  const depth = v.hard || v.ranked ? (critical || combo ? 11 : 8) : critical || combo ? 9 : 7,
    width = (v.hard || v.ranked ? 23 : 15)+(critical ? 6 : 0)+(combo?4:0);
  let best = null,
    frontier = [start],
    nodes = 0;
  const first = [];
  for (let d = 0; d < depth && frontier.length; d++) {
    const pool = [];
    for (const parent of frontier) {
      for (const m of d ? futures(parent, v, base) : base) {
        const s = step(parent, v, m);
        if (!s) continue;
        nodes++;
        if(!d && s.certain && s.kill && m.targets.length===1 && strike(m.kind)){
          const odds=v.seats[m.targets[0]].odds;
          if(odds.win>.999 && odds.loss<.001)s.net+=160;
        }
        if (!d) first.push({
          index: m.index,
          targets: m.targets,
          value: s.net - end,
          certain: s.certain,
          kill: s.kill
        });
        if (!best || s.net > best.net) best = s;
        if (!s.stop && d + 1 < depth) pool.push(s);
      }
    }
    pool.sort((a, b) => b.rank - a.rank);
    // Compare every opening with a continuation before pruning. Several conversions
    // of the same slash can otherwise crowd out the setup that improves them all.
    if(d===0)frontier=pool;
    else {
      // Preserve different openings when several equivalent payments or
      // conversions would otherwise fill the whole search width.
      const used=new Map(),rest=[];
      frontier=[];
      for(const state of pool){
        const m=state.path[0];
        const key=m.kind+':'+(m.pick||'')+'-'+(m.kind==='asKill'?'':m.id??m.skill??m.n??'')+'-'+m.targets.join(',');
        const n=used.get(key)||0;
        if(n>=Math.ceil(width/3))rest.push(state);
        else {frontier.push(state);used.set(key,n+1)}
        if(frontier.length===width)break;
      }
      frontier.push(...rest.slice(0,width-frontier.length));
    }
  }
  const pass = v.moves.find(m => m.kind === 'end').index;
  const take = best && (best.net > end + 0.04 || best.certain && best.kill && best.net>end-2);
  const path = take ? best.path : [];
  const move = path[0];
  return {
    index: move?.index ?? pass,
    targets: move?.targets || [],
    gain: take ? best.net - end : 0,
    kill: !!take && !!best.kill,
    certain: !!take && !!best.certain,
    path,
    margins: take ? best.margins : [],
    nodes,
    first
  };
}

function cast(s, v, m, q) {
  const p = v.self,
    id = m.id,
    d = M[id];
  if (d.atk || d.type === '防具') return equip(s,v,id,p.owned[m.slot]);
  if (id !== 32 && q && q.id !== p.id && q.h.blackImmune && m.color === '黑') return -40;
  const trick = d.type === '奇策';
  switch (id) {
    case 140:{
      s.left++;s.mobilize++;s.rallyRange=true;
      return (s.ammo>s.left-1?1.4:s.ammo ? .4 : -1)+v.policy.market*.3;
    }
    case 142:{
      // The issuer collects even when another seat lands the last hit.
      // A terminal kill ends the game before rewards are paid.
      if(!hostile(q) || q.targeted>=3 || q.fury || q.odds.win+q.odds.loss>=.999)return -25;
      const life=q.hp+q.shield;
      const slash=s.left>0 && s.ammo>0 && canReach(s,q) && !(q.h.once&&q.wounded);
      const shot=slash?attackModel(s,v,q):null;
      const lethal=shot && shot.damage>=life && (q.spell!==2||s.spell===2);
      const normal=lethal&&!v.attr?p.baseBounty:0;
      const room=Math.min(3,p.capacity-s.cash+Number(!!lethal)-normal-(q.targeted||0));
      if(room<=0)return -25;
      // Reserve a use for a finishing Strong Attack when the warrant would block it.
      if(s.energy===0 && life<=(p.h.strong?2:1) && !lethal &&
         p.owned.some((c,i)=>c.id===36&&!s.slots.includes(i)))return -25;
      const aid=rescueChance({...v,seats:s.seats},q);
      const follow=relay(s,v,q);
      const fading=q.ignited || q.delay || v.attr&&!q.cards&&!q.secret&&!q.weapon&&!q.armor&&!q.h.fatigueImmune;
      const now=lethal?shot.hit:0;
      const later=Math.max(follow/4, fading && life<=1?.93:0,
        1/(life+.6*q.cards+.3*q.secret+Number(q.spell===2)));
      const chance=Math.max(now,later)*(1-.78*aid)*(1-q.odds.win-q.odds.loss);
      q.targeted=(q.targeted||0)+3;
      // Immediate execution is credited by harm(). The extra initiative offsets
      // discounting the first strike by one step when playing a warrant first.
      return room*(v.attr?2.9:1.5)*chance + 1.8*now*(1-aid) + (p.h.eagle?1:0);
    }
    case 143:
      s.stop=true;
      return (s.hp<=2?5.6:s.energy>0?3.5:2.1)+v.policy.market;
    case 6:
      if (s.twin || (!s.left && !p.owned.some((c,i)=>c.id===32&&!s.slots.includes(i))) || (!s.ammo && !p.h.convert && !p.h.second && p.h.fourth!=='song')) return -20;
      s.twin = true;
      return -0.49;
    case 10:
      {
        if (!hostile(q) || q.h.stealImmune || !q.cards || s.cash >= p.capacity) return -40;
        const hasA = p.stock.some(x => x !== '闪'),
          hasD = p.stock.some(x => x !== '杀');
        const chance = q.wild || hasA && hasD ? 1 : q.face ? q.face.every(x => p.stock.includes(x)) ? 1 : 0 : 0.46;
        if (!chance) return -4;
        if (q.spell === 2) {
          q.spell = -1;
          return 1.1;
        }
        if (chance > 0.8) {
          q.cards--;
          q.face = null;
          s.cash++;
        }
        return focusWeight(p,q,v)*chance * (2.15 + (q.cards === 0 && s.ammo && s.left ? 2 : 0)) * (q.secrets?.some(c => c.id === 48) ? 0.1 : 0.93 ** q.secret);
      }
    case 16:
      {
        if (!useful(q, id) || q.h.duelImmune) return -50;
        return duel(s,v,q);
      }
    case 18:
      if (p.ignited || s.hp >= p.limit) return -1;
      {const n=Math.min(p.limit-s.hp,s.armor===38?2:1);s.hp+=n;return (s.hp<=3?4.5:2.3)+2.4*(n-1)}
    case 21:
      if ((!s.ammo && !p.h.convert && !p.h.second && p.h.fourth!=='song') || !s.left) return -12;
      s.power++;
      return s.hp <= 2 ? -3.2 : -0.82;
    case 30:{
      if(!s.deck)return -40;
      if(m.pick==='secret'){
        s.stop=true;
        const count=Math.min(2,s.deck);
        const usable=Math.min(count,Math.max(0,s.energy));
        const overflow=Math.max(0,s.secret+count-p.secretLimit-usable);
        return count*.85+usable*.75-overflow*1.3+(p.h.convert?usable:0);
      }
      const qty=Math.min(2,p.capacity-s.cash);
      const kills=m.kills, dodges=qty-kills;
      if(!qty || dodges<0 || kills+s.ammo>3 || s.cash-s.ammo+dodges>3)return -50;
      const before=s.ammo;
      s.cash+=qty;s.ammo+=kills;s.dodges+=dodges;
      const canFire=s.left>before&&s.seats.some(t=>hostile(t)&&canReach(s,t)&&!t.fury&&!(t.h.once&&t.wounded));
      const usable=canFire?Math.min(kills,s.left-before):0;
      return qty*.74+usable*(s.attack>1?1.65:.8)+Number(dodges>0 && s.dodges===dodges)*.65
        +Number(s.hp+s.shield<=2 && s.cash-qty<p.cost && s.cash>=p.cost)*2.7;
    }
    case 26:
    case 28:
    case 45:
      if (!s.deck && id !== 45) return -40;
      if (id === 45) {
        s.energy++;
        if(!v.attr && s.deck){
          if(s.cash<p.capacity){
            if(s.ammo<3 && (s.dodges>=3 || s.left>s.ammo && (s.dodges || s.hp>2 || p.loan)))s.ammo++;
            else s.dodges++;
            s.cash++;
          }
          s.deck--;s.secret++;
          return 1.9+Number(s.energy===1)*1.35;
        }
      }
      // Do not sample actual future cards. Replan once their faces are visible.
      s.stop = true;
      if (v.attr) return id === 45 && p.owned.length > 1 && s.energy === 1 ? 1 : -1;
      if(id===28)return 2.2+Number(s.energy>0&&s.hp<=2)*.9;
      if(id===26){
        const seats=s.seats.filter(x=>!x.dead&&x.legal);
        const allies=seats.filter(x=>x.attitude<0||x.id===p.id);
        const fuel=seats.some(x=>hostile(x)&&x.h.convert&&x.cards<=1);
        return 1.05+.5*(allies.length*2-seats.length)-Number(fuel)*1.35;
      }
      return -.5;
    case 32:
      if(!(p.h.scythe || p.fury || p.h.once && p.wounded)){if(s.shield)s.shield--;else if(s.hp>1)s.hp--;else return -40;}
      const freeCost=p.h.scythe || p.fury || p.h.once && p.wounded || p.shield>0;
      if (q.id === p.id) {
        s.attack++;
        s.range++;
        return freeCost?4.2:s.hp >= 3 ? 1.5 : -2;
      }
      // This is a free slash, but still consumes boosts and advances the fourth hit.
      {
        const stats=attackModel({...s,shots:-1},v,q);
        const gain=harm(s,v,q,stats.damage,stats.hit,'slash',stats.pierce);
        s.power=0;s.twin=false;s.first=false;s.rallyRange=false;s.cycle=(s.cycle+1)%4;
        if(stats.song)s.stop=true;
        return gain+(stats.song?5:0)-(freeCost?0:s.hp<=1?5:3.1);
      }
    case 34:
      if(q.id===p.id){
        if(p.ignited || s.hp>=p.limit)return -20;
        const amount=Math.min(p.limit-s.hp,s.armor===38?2:1);s.hp+=amount;
        return 1.9*amount+(p.h.drain||p.h.punch||p.h.beam?1.25:0)-(s.hp<=2?2:1.45);
      }
      if(q.attitude>0 && q.pendingHits>=q.hp+q.shield)return -30;
      q.pendingHits++;
      if (q.attitude < 0) return q.hp < q.limit && !q.ignited && q.hp <= 2 ? 2.7 : -18;
      return q.ignited || q.hp >= q.limit ? 2.5 : -6;
    case 36:
      return harm(s, v, q, p.h.strong ? 2 : 1, 1, trick ? 'trick' : 'spell');
    case 40:
      {
        if (!hostile(q) || !q.armor && !q.shield) return -20;
        if(q.spell===2 && s.spell!==2 && q.shield>=2){q.spell=-1;return 1.6}
        const val = q.shield * 2 + Number(!!q.armor) * 1.45;
        q.armor = 0;
        q.shield = 0;
        return val;
      }
    case 53:
    case 62:
      return challenge(s,v,q,id);
    case 55:
      {
        if (!hostile(q)) return -40;
        if(q.secrets?.some(c=>c.id===48) && !p.owned.some((c,i)=>c.id===48&&!s.slots.includes(i))){
          q.secrets=q.secrets.slice();q.secrets.splice(q.secrets.findIndex(c=>c.id===48),1);q.secret--;
          return 1.1;
        }
        const pick=removal({...q,refill:q.h.refill&&!v.attr},{
          ready:s.left>0 && s.ammo>0 && canReach(s,q),
          damage:strikeStats(s,v).damage,pierce:strikeStats(s,v).pierce
        })[0];
        if(!pick || pick.score<0)return -20;
        if(q.spell===2){q.spell=-1;return 1.15}
        if(pick.zone==='weapon'){
          q.weapon=null;
          q.attack=1;
        } else if(pick.zone==='armor'){

          q.armor=0;
        } else if(pick.zone==='hand'){
          q.cards--;
          if(q.face)q.face=q.face.filter((_,i)=>i!==pick.index);
          q.known={};
          if(q.h.refill&&!q.emptyHandUsed&&!q.cards&&!v.attr){s.stop=true;return pick.gain-3}
        } else {
          q.secret--;
          if(q.secrets)q.secrets=q.secrets.filter((_,i)=>i!==pick.index);
          if(q.h.refill&&!q.emptySecretUsed&&!q.secret&&!v.attr){s.stop=true;return pick.gain-3}
        }
        return pick.gain*focusWeight(p,q,v);
      }
    case 68:
      {
        if (!s.weapon) return -20;
        s.forged=true;
        if(m.pick==='距'){
          if(!s.seats.some(x=>hostile(x)&&x.attackable&&!x.fury&&x.distance===s.range+1))return -50;
          s.range++;
          return 1.7;
        }
        s.attack++;
        // Forging stays on the weapon for later fights, even after a kill.
        return v.living > 2 ? 2.2 : 1.7;
      }
    case 72:{
      if(!hostile(q)||!q.weapon)return -40;
      const victims=(m.other||[]).map(i=>s.seats[i]).filter(t=>hostile(t)&&!t.fury&&
        !(t.hero===109&&!v.duo&&["执政官","护卫","潜客"].includes(p.role)&&s.seats[v.boss].hp<=1));
      if(!victims.length)return -40;
      // A coerced enemy can decline even with a slash. Never assume a free attack.
      const take=p.hero===93?1.5:swapValue(s,v,q.weapon).gain;
      const strip=1.15+Number(!!q.weapon.forge)+Number(q.attack>1)*.5+
        Number(q.weapon.id===25&&!q.weapon.faded)*2.6;
      const refuse=take+strip;
      const chance=response({...q,h:{...q.h,convert:false}},1,"杀");
      const attack=Math.max(...victims.map(t=>compelled(v,q,t)));
      s.stop=true;
      if(take< -2 && refuse<0)return -40;
      const willing=v.duo?.15:.45;
      return refuse+(attack-refuse)*chance*(attack<refuse?.83:willing)-.65;
    }
    case 75:
      if(!hostile(q)||!q.secret||q.h.stealImmune)return -20;
      s.stop=true;
      return focusWeight(p,q,v)*(q.secrets?.some(c=>[21,48,141].includes(c.id))?4:q.h.convert?3:1.65);
    case 4:
      // The three judgments may replace either hand. Re-plan from the revealed result.
      s.stop = true;
      return hostile(q) ? (q.cards - s.cash) * 0.86 - 0.5 : -20;
    default:
      s.stop = true;
      return Math.max(-2, Math.min(m.base * 0.5, 3));
  }
}
