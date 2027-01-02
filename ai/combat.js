import {M} from '../data.js';
import {focusWeight} from './strategy.js';
import { strikeStats, restoreOnHit } from './heroes.js';
export const hostile = q => q && q.attitude > 0 && !q.dead && q.hp > 0;
const clamp = x => Math.max(0, Math.min(1, x));
// Unknown hands are distributions. A public governor's wild hand and a legal reveal are facts.

// Conditional draws without replacement. Only lower bounds from fixed-face
// events are public. A passed response is evidence, never a hard exclusion.
const binom=[[1],[1,1],[1,2,1],[1,3,3,1],[1,4,6,4,1],[1,5,10,10,5,1],[1,6,15,20,15,6,1]];
export function distribution(q, face){
  // Condition later attempts on a response already spent in THIS line.
  if(q.answers?.face===face && q.answers.cards===q.cards && q.answers.secret===q.secret)
    return q.answers.probabilities;
  const extra=q.h.convert ? q.secrets?.filter(c=>c.id!==97).length??q.secret :
     face==='杀' && q.h.second ? q.secrets?.filter(c=>M[c.id]?.atk).length??0 : 0;
  let known=q.wild?q.cards:q.face?.filter(c=>c===face||c==='万能').length;
  const n=Math.min(6,Math.max(0,q.cards));
  let options=[];
  if(known!=null)options.push([known+extra,1]);
  else{
    const fixed=Math.min(3,n,q.known?.[face]||0);
    const other=Math.min(3,n-fixed,q.known?.[face==='杀'?'闪':'杀']||0);
    let sum=0;
    for(let k=Math.max(fixed,n-3);k<=Math.min(3,n-other);k++){
      const w=binom[3-fixed][k-fixed]*binom[3-other][n-k-other]*
        (k>0 && q.missed?.[face]!=null?.09:1);
      options.push([k+extra,w]);sum+=w;
    }
    for(const e of options)e[1]/=sum;
  }
  if(face==='杀' && q.h.second && !q.secrets && q.secret){
    // A weapon in Yone's hidden hand may answer a duel. Never inspect its id.
    const chance=1-.81**q.secret;
    options=options.flatMap(([k,w])=>[[k,w*(1-chance)],[k+1,w*chance]]);
  }
  return options;
}
export function response(q,need=1,face='闪'){
  let total=0;
  for(const [k,w] of distribution(q,face))if(k>=need)total+=w;
  return clamp(total);
}
export function spendAnswer(q,face,n){
  const prior=!q.face&&q.cards>0 ? distribution(q,face).filter(([k,w])=>k>=n&&w>0):[];
  const known=q.face?.filter(c=>c===face||c==='万能').length;
  let normal=Math.min(n,known??Math.max(0,q.cards-(q.known?.[face==='杀'?'闪':'杀']||0)));
  if(!q.face && q.h.convert && q.secret && prior.length){
    const total=prior.reduce((sum,e)=>sum+e[1],0);
    const physical=prior.reduce((sum,[k,w])=>sum+w*Math.min(n,Math.max(0,k-q.secret)),0)/total;
    normal=Math.min(normal,Math.max(n-q.secret,Math.round(physical)));
  }
  if(q.face){
    q.face=q.face.slice();
    for(let i=0;i<normal;i++)q.face.splice(q.face.findIndex(c=>c===face||c==='万能'),1);
  }
  if(q.known)q.known={...q.known,[face]:Math.max(0,(q.known[face]||0)-normal)};
  q.cards-=normal;
  const convert=q.h.convert || q.h.second&&face==='杀';
  let left=convert?Math.min(n-normal,q.secret):0;
  if(left){
    q.secret-=left;
    if(q.secrets)q.secrets=q.secrets.filter(c=>{
      if(!left || c.id===97 || !q.h.convert && !M[c.id]?.atk)return true;
      left--;return false;
    });
  }
  q.answers=null;
  if(prior.length){
    const total=prior.reduce((sum,e)=>sum+e[1],0);
    q.answers={face,cards:q.cards,secret:q.secret,probabilities:prior.map(([k,w])=>[k-n,w/total])};
  }
}

export function rescueChance(v, q) {
  if (q.weapon?.id === 25 && !q.weapon.faded) return 1;
  if (v.self.h.claim) return 0; if(q.h.berserker&&!q.ult)return 1;
  if (q.cards >= q.cost || !q.valor && q.secrets?.some(c => c.id === 21)) return 1;
  let noAid = q.secrets || q.valor ? 1 : 0.9 ** q.secret;
  for (const x of v.seats) {
    if (x.dead || x.hp<=0 || x.id === q.id || x.id === v.self.id) continue;
    const potion = x.discount && x.cards>=2 ? 1 : x.valor?0:x.secrets ? Number(x.secrets.some(c => c.id === 21)) : 1 - 0.9 ** x.secret;
    const mate = v.duo ? Number((q.attitude>0)===(x.attitude>0)) : q.governor ? x.odds['护卫'] + (v.living > 2 ? x.odds['潜客'] : 0) : x.governor ? q.odds['护卫'] : q.odds['反派'] * x.odds['反派'];
    const bailout=x.h.chem&&!x.ult&&!q.vessel?.48:0;
    noAid *= 1 - clamp(mate) * Math.max(bailout,potion*(v.duo?1:.85));
  }
  return clamp(1 - noAid);
}

export function attackModel(s, v, q) {
  const spec = strikeStats(s, v);
  const damage = spec.damage + Number(s.weapon === 44 && !q.cards);
  const block = response(q, spec.need);
  const armor = q.armor === 8 && !spec.pierce;
  const lock = s.weapon === 123 && s.first ? 1/3 : 0;
  // For two dodges the armor can supply both, one, or neither.
  const defense = !armor ? block : spec.need===1 ? (1+2*block)/3 :
    (1+4*response(q,1)+4*block)/9;
  const peace=q.valor?0:q.secrets ? Number(q.secrets.some(c=>c.id===141)) : Math.min(.16,q.secret*.032);
  return {...spec, damage, hit:(1-(1-lock)*defense)*(1-peace*.86)};
}

export function harm(s, v, q, amount, hit = 1, kind = 'spell', pierce = false) {
  const rawDamage = amount, beforeHP=q.hp, beforeCards=q.cards;
  const p = v.self,
    slash = kind === 'slash',
    spell = kind === 'spell' || kind === 'trick';
  if(q.fury)return -40; if (!hostile(q) || kind!=='life' && q.wounded && q.h.once) return -60;
  if (q.spell === 2 && !(slash && hit===0 && ![52,74,123].includes(s.weapon))) {
    q.spell = -1;
    if (s.spell === 2) {
      s.spell = -1;
      hit *= 0.85;
    } else {
      if(slash && s.twin && !p.fury && !(p.h.once&&p.wounded)){
        const recoil=s.armor===38?1:rawDamage;
        const real=Math.max(0,recoil-s.shield);
        if(real>=s.hp)return -1000;
        s.shield=Math.max(0,s.shield-recoil);s.hp-=real;
        return 1.1-4.5*real;
      }
      return q.hp === 1 ? 2.5 : 1.1;
    }
  }
  if (p.h.contract && !p.ult && kind!=='life' && kind!=='song' && hit>0){
    if(hit>=.5)s.contracts=(s.contracts??p.stack)+amount;
    return hit*amount*2.4;
  }
  if (kind === 'trick') hit *= q.secrets?.some(c => c.id === 48) ? 0.12 : 0.94 ** q.secret;
  if (slash && q.h.guard && v.deck) hit *= 0.85;
  if(p.h.eagle && q.scouted && !s.blindSpent && hit>0 && kind!=="life"){amount++;s.blindSpent=true;} if (kind !== 'life' && q.armor === 38 && !pierce && !p.h.plasma) amount = Math.min(1, amount);
  const absorbed = kind === 'life' ? 0 : Math.min(amount, q.shield);
  const actual = Math.min(q.hp, amount - absorbed);
  const dealt = absorbed + actual;
  const blocked = slash ? 1-hit : 0;
  const force = slash && s.weapon === 52 && s.cash >= 2 && hit < 1 && actual>0 &&
    (s.twin || q.hp<=actual || s.hp>2 || s.cash-2>=p.cost || p.owned.some((c,i)=>c.id===21&&!s.slots.includes(i)));
  if (force) {
    s.cash -= 2;
    s.ammo = Math.max(0,s.ammo-2);
    s.dodges = p.wild?s.cash:s.cash-s.ammo;
    if(blocked>=.5)spendAnswer(q,'闪',strikeStats(s,v).need);
    hit = 1;
  }
  const focus = q.governor && p.role === '反派';
  const pressure = 1 + Math.min(1, q.attitude / 14) + (focus ? 3.5 : 0) + (v.nextEnemy?.id === q.id ? 0.75 : 0);
  let value = absorbed * 1.5 + actual * (2.8 + pressure);
  if(hit>=.5 && dealt && kind!=="life" && p.h.punch){
    if(!s.viBonus){
      s.viBonus=true;s.shield++;
      if(s.deck){
        s.deck--;s.secret++;
        if(s.cash<p.capacity){
          if(s.ammo<3&&(s.left>1||!s.ammo||s.dodges>=3))s.ammo++;else s.dodges++;
          s.cash++;
        }
      }
      value+=2.2;
    }
    if(!s.viSpent && s.energy>0 && q.hp>actual && !(q.h.once&&actual)){
      s.viSpent=true;
      value+=(q.hp+q.shield-dealt===1?6:2.6);
      s.energy--;
    }
  }
  if(hit>=.5 && dealt && spell && p.h.berserker)q.exposedToSpin=true;
  
  if(q.h.berserker && actual && actual<q.hp)value-=actual*1.2;
  if(actual && kind!=="life" && kind!=="song" && !v.attr){
    const witness=s.seats.find(x=>x.hero===111 && x.id!==p.id && x.id!==q.id && !x.dead && x.hp>0 && x.cards<6);
    if(witness){
      value+=hostile(witness)?-1.7:witness.attitude<0?1.1:0;
      if(hit>=.5)s.seats[witness.id]={...witness,cards:witness.cards+1,face:null};
    }
  }
  if(slash && (q.h.plasma||q.h.scythe))value-=.9*(1-hit);
  if(p.loan && actual===q.hp)value+=35*(1-rescueChance(v,q));
  const recovery=Math.min(q.limit-q.hp,q.armor===38?2:1);
  const lethal = actual >= q.hp && kind !== 'life' && q.spell === 1 && !q.ignited && q.hp+recovery>amount-absorbed;
  if (lethal) {
    if(hit>=.5)q.spell = -1;
    if(hit>=.5 && !v.attr && q.cards<6 && (q.wild || (q.face?.filter(x=>x==='闪').length??q.known?.['闪']??0)<3)){
      q.cards++;
      if(q.face)q.face=q.face.concat(q.wild?'万能':'闪');
    }
    value += 2.2;
  } else if (actual >= q.hp) {
    const help = rescueChance({...v,seats:s.seats}, q);
    // Removing the source cancels outstanding taverns; protect both seats.
    for(const x of s.seats){
      if(x.dead || x.hp<=0 || x.attitude>=0 && x.id!==p.id)continue;
      const due=x.delaySources?.find(y=>y.id===q.id)?.n||0;
      if(due)value+=Math.min(due,x.hp+x.shield)*(1-help)*(x.hp+x.shield<=due?3.4:1.45);
    }
    if(q.targeted){
      const room=Math.max(0,p.capacity-s.cash-(v.attr?0:p.baseBounty||0));
      value+=Math.min(q.targeted,room)*(v.attr?2:1)*(1-help)*(1-q.odds.win-q.odds.loss);
    }
    if(hit===1 && !help && !q.h.guard && q.odds.win>.99999 && !s.path.length &&
        !s.twin && kind!=='trick' && q.marked==null && !p.h.refill) value+=120;
    const reward = 18 + 5 * Number(!!(p.h.killReset || p.h.claim)) + Math.min(v.attr?0:p.baseBounty, p.capacity - s.cash);
    value += reward * (1 - help) + help * 4 + (q.odds.win * 65 - q.odds.loss * 90) * (1 - help);
    // A kill ends the projection for re-targeting. Credit the initiative of taking
    // it immediately, including the ability to spend the bounty after resolution.
    if (hit === 1 && help === 0 && !q.h.guard) {
      s.certain = true;
      if (!s.path.length && q.odds.loss < 0.01) value += 4.5;
    }
    if (hit >= 0.48 && help < 0.48) s.kill = true;
  }
  // Follow only the likely branch. Re-plan at the next real decision.
  if (hit >= 0.5) {
    q.shield -= absorbed;
    if (actual) {
      q.hp=lethal?q.hp+recovery-(amount-absorbed):q.hp-actual;
      q.wounded = true;
      if(q.hp<=0){
        // A spent Guardian Angel or a paid buyback can be attacked again.
        if(q.weapon?.id===25&&!q.weapon.faded){
          q.weapon={...q.weapon,faded:true};q.hp=1;
        }else if(!p.h.claim&&q.h.berserker&&!q.ult){
          q.hp=1;q.fury=true;q.ult=true;
        }else if(!p.h.claim&&!q.valor&&q.secrets?.some(c=>c.id===21)){
          const slot=q.secrets.findIndex(c=>c.id===21);
          q.secrets=q.secrets.filter((_,i)=>i!==slot);q.secret--;q.hp=1;q.answers=null;
        }else if(!p.h.claim&&q.cards>=q.cost){
          q.cards-=q.cost;q.cost=q.discount?2:3;q.hp=1;q.face=null;q.known={};q.answers=null;
        }else s.stop=true;
      }
      if(q.hp>0 && q.h.berserker)q.attack+=actual;
      if(actual<beforeHP && q.hero===89)q.shield++;
      if(actual<beforeHP && q.h.contract && !q.ult)q.stack+=dealt;
      if(actual<beforeHP && q.h.guard && slash && !v.attr && q.cards<6){q.cards++;q.face=null}
    }
    if(dealt){
      const baseHeal=restoreOnHit(v, spell || slash && (s.power || s.twin), slash ? s.weapon : 0, dealt);
      const heal=Math.min(p.limit-s.hp,baseHeal+Number(baseHeal>0 && s.armor===38));
      if (heal > 0) {
        s.hp += heal;
        value += heal * 2.3;
      }
      if (spell && p.h.beam && v.seats.some(x => x.id !== p.id && x.attitude < 0 && x.legal && x.hp < x.limit && !x.ignited)) value += 1.9;
    }
  }
  if (slash && hit < 1) {
    const required = strikeStats(s,v).need;
    const armor = q.armor===8 && !pierce;
    const available = q.face ? q.face.filter(x=>x==='闪'||x==='万能').length : q.cards;
    const spent = Math.min(available,required);
    const converted = q.h.convert ? Math.min(required-spent,q.secret) : 0;
    const benefit = (spent + converted) * (armor ? .67 : 1) * (focus ? 2.9 : 1.1) + (s.weapon === 12 ? 1.2 : 0) - (s.twin ? amount * 3 : 0);
    value = value * hit + benefit * (1 - hit);
    if (hit < 0.5 && (spent || converted))spendAnswer(q,'闪',required);
  } else value *= hit;
  if (force) value -= 2.3;
  // A guaranteed dodge may still trade resources, but never trigger hit benefits.
  if(slash && hit<.5 && q.h.refill && !q.cards && beforeCards>0 && !q.emptyHandUsed && !v.attr){
    q.emptyHandUsed=true;q.cards++;q.secret++;q.face=null;q.known={};q.answers=null;
    value-=2.4;
  }
  if(slash && q.h.guard && v.deck)value-=.95 + hit*.7;
  if(slash && q.h.plasma && hit<1)value-=(1-hit)*(q.ult?.6:1.25);
  if(slash && q.h.scythe && v.deck)value-=(1-hit)*1.1;
  if(slash && hit<.5 && q.h.convert && q.cards+q.secret===0)value+=1.5;
  if(slash && hit<.5 && s.weapon===12 && !s.sickle && s.deck && s.cash<p.capacity){
    s.sickle=true;s.cash++;
    if(s.ammo<3&&(s.left>1||s.dodges>=3))s.ammo++;else s.dodges++;
  }
  if(slash && hit>=.5 && s.weapon===59 && q.hp>0 && actual<beforeHP){
    if(q.weapon?.id===25&&!q.weapon.faded){q.weapon=null;value+=3}
    else if(q.cards===1&&!q.h.refill){q.cards=0;q.face=null;q.known={};q.answers=null;value+=1.6}
    else if(q.armor){q.armor=0;value+=1.35}
  }
  if(hit>=.5 && actual>0 && actual<beforeHP && slash && s.weapon===122)
    q.limit=Math.max(q.hp,q.limit-actual);
  if(hit>=.5 && dealt && p.h.drain && (slash||spell) && s.deck && s.cash<p.capacity){
    if(s.ammo<3&&(s.left>Number(slash)||s.dodges>=3))s.ammo++;else s.dodges++;
    s.cash++;value+=.85;
  }
  if(actual && hit>0 && actual<beforeHP){
    if(q.h.contract&&!q.ult)value-=hit*dealt*1.35;
    if(q.hero===89)value-=hit*1.6;
    if(q.h.berserker&&q.cards>=2)value-=hit*1.4;
  }
  // Hellfire turns the dodge into a hit, cancelling the backlash.
  if(slash && s.twin && !force && blocked>0 && !p.fury && !(p.h.once&&p.wounded)) {
    const recoil=s.armor===38 ? 1 : rawDamage;
    const fatal=recoil>=s.hp+s.shield && s.cash<p.cost &&
      !(s.weapon===25 && (s.item || !p.weapon?.faded)) &&
      !p.owned.some((c,i)=>c.id===21&&!s.slots.includes(i));
    if(fatal && blocked>=.999)return -1000;
    if(fatal)value-=100*blocked;
    if(blocked>=.5){
      s.hp=Math.max(1,s.hp-Math.max(0,recoil-s.shield));
      s.shield=Math.max(0,s.shield-recoil);
    }
  }
  if(slash && s.weapon===122 && actual>0 && actual<beforeHP && !q.ignited)value+=.8*hit*actual;
  if (q.marked === p.id && amount && hit > 0.4) {
    const chain = new Set([q.id]);
    for (const i of chain) for (const x of s.seats) if (!x.dead && x.marked === p.id && v.distances[i][x.id] === 1) chain.add(x.id);
    for (const id of chain) {
      const x = s.seats[id] = {
        ...s.seats[id]
      };
      if(x.hp>0 && !(id===q.id && actual>=beforeHP&&!lethal))value += (hostile(x) ? x.hp + x.shield === 1 ? 10 : 3 : -9) * hit;
      x.marked = null;
    }
    s.stop = true;
  }
  return value>0 ? value*focusWeight(p,q,v) : value;
}

// Estimate the full sequence, then reconsider after each public response.
// A charge can remove a shield or draw out a defensive effect, not the entire stack.
export function songRank(v,seats,q,charges,flash){
  if(!q||q.dead||q.id===v.self.id||!q.legal)return -10000;
  if(!hostile(q))return -500+q.attitude;
  if(q.fury || q.h.once&&q.wounded)return -100;
  const evade=Number(q.spell===2&&!flash);
  const angel=Number(q.weapon?.id===25&&!q.weapon.faded);
  const heal=Number(q.spell===1&&!q.ignited&&q.limit>1);
  const funds=q.cards+Number(heal&&!v.attr&&q.cards<6);
  const saves=Math.floor(funds/Math.max(1,q.cost))+Number(!!q.secrets?.some(c=>c.id===21));
  const need=q.hp+q.shield+evade+angel+heal+saves;
  const available=Math.max(0,charges-evade-q.shield);
  const hits=Math.min(q.h.once?1:available,available,q.hp+saves+angel+heal);
  const lethal=charges>=need && !(q.h.once&&need-evade-q.shield>1) && !(q.h.berserker&&!q.ult);
  const witness=!v.attr&&seats.find(x=>x.hero===111&&!x.dead&&x.hp>0&&x.id!==q.id&&x.id!==v.self.id);
  const gift=witness?Math.min(hits,Math.max(0,6-witness.cards)):0;
  const swing=witness&&hostile(witness)?-3.5:witness?.attitude<0?1.8:0;
  const goal=q.odds?.win||0, loss=q.odds?.loss||0;
  return Math.min(18,q.attitude)+hits*2.1+gift*swing+Number(q.hero===111&&!v.attr)*3
    + (lethal ? 34+goal*100-loss*140+Math.min(4,charges-need)*3 : -Math.max(0,need-charges)*1.4)
    + (v.nextEnemy?.id===q.id?1.2:0) -evade -angel -Number(!!q.vessel)*6;
}
