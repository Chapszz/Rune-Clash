import {compelled} from './exchange.js';
import {M} from '../data.js';
import { hostile, harm, songRank } from './combat.js';
import { protection } from './tempo.js';
import { skillIntent } from './heroes.js';

// Hero-specific transitions on the private search branch only.

// Evaluate the branch after prior hits and shield removal, not the initial seat.
function lethal(s,q,damage,separate=false){
  if(!hostile(q)||q.untargetable||q.fury||q.h.once&&q.wounded)return false;
  if(q.spell===2 && s.spell!==2){
    if(!separate)return false;
    damage--;
  }
  if(separate?q.h.once:q.armor===38)damage=Math.min(1,damage);
  const need=q.hp+q.shield;
  if(damage<need)return false;
  return !(damage===need && q.spell===1 && !q.ignited && q.hp<q.limit);
}
export function skill(s, v, m, q) {
  const p = v.self;
  switch (skillIntent(p, m.skill)) {
    case "shadow":{
      if(!hostile(q) || s.dodges<2 || q.fury || (p.loan&&!s.kill))return -40;
      const life=s.hp+s.shield, targetLife=q.hp+q.shield;
      const finish=targetLife===1 && !q.stasisPending && !q.untargetable;
      const exposed=finish && (q.cards<q.cost || q.paid);
      // Only visible pressure before the next normal turn. Two dodges already
      // cover routine slashes, but cannot stop most damaging skills.
      let threats=0, hits=0, tricks=0;
      for(const x of s.seats){
        if(!hostile(x)||x.stunned||x.stasisPending||x.untargetable)continue;
        if(x.range>=x.distance && (x.cards || !v.attr)){
          threats++;
          hits+=Math.max(1,x.attack);
        }
        if(x.secret>=2 || (!x.ult && x.secret))tricks++;
      }
      const danger=life<=1 && (threats+tricks>0) ||
        life<=2 && (tricks>0 || threats>=2 || hits>=3) ||
        hits>=life+2 && threats>2 && tricks>0;
      if(!finish && !danger)return -40;
      if(q.spell===2 && !danger)return -40;
      const strike=s.left>0 && s.ammo>0 && q.distance<=s.range && q.attackable;
      if(strike && !q.cards && !q.armor && q.spell!==2 && targetLife<=s.attack+s.power)return -40;
      s.stop=true;
      s.shadow=q.spell!==2;
      s.dodges-=2;s.cash-=2;
      if(p.wild)s.ammo=Math.max(0,s.ammo-2);
      return (danger?6+Math.min(4,threats+tricks):0)+(exposed?8:finish?4:targetLife===2?1:0)
        -(strike?2.5:0)-(q.spell===2?6:0)-(v.round===1&&!exposed&&life>1?3:0);
    }
    case "valor":{
      s.stop=true;
      if(p.valor){
        // Use the stronger nearby strike before changing back when it can finish a target.
        const finish=s.left && s.ammo && s.seats.some(x=>hostile(x)&&x.attackable&&!x.fury&&
          x.distance<=s.range&&x.cards===0&&x.spell!==2&&!x.armor&&x.hp+x.shield===s.attack+s.power+1);
        if(finish)return -1;
        return 7+s.secret;
      }
      if(p.loan || v.attr && !s.acted)return -6;
      const threats=s.seats.filter(x=>hostile(x) && x.cards && x.distance<=x.range).length;
      const exposed=s.dodges===0 || s.hp+s.shield<=2;
      return (exposed?2.6:0.3)+threats*.75-(s.left && s.ammo?2:0)
        -(p.owned.some((x,i)=>[21,48,141].includes(x.id)&&!s.slots.includes(i))?1.5:0)-v.policy.style;
    }
    case "takeover":{
      const costs=p.owned.map((c,i)=>({c,i})).filter(({c,i})=>M[c.id].type==="消耗品"&&!s.slots.includes(i)).sort((a,b)=>a.c.keep-b.c.keep);
      if(!costs.length)return -40;
      const cost=costs[0];s.slots.push(cost.i);s.secret--;s.acted=true;
      const others=(m.other||[]).map(i=>s.seats[i]).filter(x=>hostile(x)&&x.legal&&x.id!==q.id&&!x.h.duelImmune&&!x.fury);
      if(!others.length)return -40;
      const initiator=q.id===p.id ? {...q,cards:s.cash,face:null,known:{杀:s.ammo,闪:s.dodges}} : q;
      const best=Math.max(...others.map(t=>compelled(v,initiator,t,true)));
      s.stop=true;
      return best+(hostile(q)?1.8:q.id===p.id?-.6:-4)-2.4-.33*cost.c.keep+v.policy.style;
    }
    case 'blood':
      if (!s.ammo || s.left >= s.ammo) return -10;
      s.left = Infinity;
      return -0.3;
    case 'spirit':
      s.spirit = true;
      return s.ammo && s.left && (s.shots%2 === 1 || s.ammo > 1) ? 1.3 : -0.3;
    case 'reload':
      if (v.attr || s.cash === p.capacity) return -10;
      s.stop = true;
      return Math.min(2, p.capacity - s.cash) * (s.cash < 3 ? 2.1 : 0.94);
    case 'guard':
      return s.seats.some(t => hostile(t) && t.distance > 1 && t.cards) ? s.hp <= 2 ? 3.2 : 0.9 : -1;
    case 'reveal':
      return hostile(q) ? q.cards * 0.56 + q.secret * 0.9 - 0.7 : -15;
    case 'heal':
    case 'orange':
      if (q && q.attitude > 0 || p.ignited && !q) return -20;
      s.stop = true;
      return q && q.id !== p.id ? q.hp === 1 ? 6 : 2 : s.hp < p.limit ? s.hp <= 2 ? 5 : 2 : -10;
    case 'copy': {
      const c=s.lastCard;
      if(!s.cash || !c || (s.energy<=0 && c.id!==45))return -40;
      const id=c.id, gear=M[id].atk || M[id].type==='防具';
      // The equipment has already been placed and the echo would expire.
      if(id===140 && s.ammo>=2 && s.left<s.ammo-1)return 4.8;
      if(gear || id===48 || id===97 || id===6 && s.twin)return -40;
      if(id===18 && (s.hp>=p.limit || p.ignited) ||
        [26,28,30].includes(id) && !v.deck || id===68 && !s.weapon ||
        id===32 && s.hp<=2 || [6,21].includes(id) && (s.ammo<=1 || !s.left))return -40;
      const candidates=s.seats.filter(x=>hostile(x)&&x.legal&&!(x.h.blackImmune&&c.color==='黑'));
      const usable=candidates.some(x=>{
        if([36,16,53,62].includes(id)&&x.h.once&&x.wounded)return false;
        switch(id){
          case 4: case 10:return x.cards&&(x.distance===1||s.freeRange)&&!(id===10&&x.h.stealImmune);
          case 16:return !x.h.duelImmune;
          case 40:return x.shield||x.armor;
          case 55:return x.weapon||x.armor||x.cards||x.secret;
          case 72:return !!x.weapon;
          case 75:return x.secret&&!x.h.stealImmune;
          default:return true;
        }
      });
      if([4,10,16,36,40,53,55,62,72,75].includes(id)&&!usable)return -40;
      s.stop=true;
      if(id===36 && candidates.some(x=>x.hp+x.shield===1 && x.spell!==2 && !x.cards && !x.wounded))return 12;
      return [28,30,36,45,55].includes(id)?3.1:s.cash>=2?1.6:-1;
    }
    case 'barrel':
      {
        if (!hostile(q) || !s.energy || q.marked!=null) return -20;
        const fuel = p.owned.map((c, i) => ({
          ...c,
          i
        })).filter(c => c.id !== 97 && !s.slots.includes(c.i)).sort((a, b) => a.keep - b.keep)[0];
        if (!fuel) return -20;
        s.slots.push(fuel.i);
        s.energy--;
        s.secret--;
        s.used = s.acted = true;
        if(q.spell===2 && s.spell!==2){q.spell=-1;return .3-fuel.keep*.15}
        q.marked = p.id;
        return -0.38 - fuel.keep * 0.14;
      }
    case 'crash':
      if (s.cash < 3) return -40;
      s.cash -= 3;
      s.ammo = Math.max(0, s.ammo-3);
      s.dodges=Math.min(s.dodges,s.cash);
      let total=-4.3;
      for(const id of m.targets){
        const x=s.seats[id],before=x.hp;
        const finish=lethal(s,x,1);
        total+=harm(s,v,x,1,1,'skill')+(finish?4:0);
        if(x.hp>0 && x.hp<before && !x.stunned){
          total+=Math.min(7,2+x.cards*.62+x.secret*.78+x.attack*.6);
          x.stunned=true;
        }
      }
      return total;
    case 'wall': {
      const finish=lethal(s,q,1);
      if(!finish && s.hp+s.shield>1 && !p.loan)return -40;
      s.range=0;s.stop=true;
      return harm(s,v,q,1,1,'skill')+(finish?4:-2);
    }
    case 'blade':
      // Re-evaluate after each actual hit, so a dodged slash never wastes the ultimate.
      if(!hostile(q)||q.fury)return -40;
      if(lethal(s,q,1))return harm(s,v,q,1,1,'skill')+4;
      if(s.hp+s.shield<=1||p.loan||s.left&&s.ammo||q.armor===38)
        return harm(s,v,q,1,1,'skill')-3.8;
      return -40;
    case 'light': {
      if(q.light)q.shield=Math.max(0,q.shield-Math.min(2,q.light));
      const finish=lethal(s,q,2);
      if(!finish && s.hp+s.shield>1 && !p.loan && !v.attr && !(s.ammo && s.left && q.hp+q.shield<=s.attack+2))return -40;
      if(q.id===p.id)return -40;
      s.shield=Math.max(0,s.shield-Math.min(2,p.light));
      return harm(s,v,q,2,1,'skill')+(finish?4:-3);
    }
    case 'stasis':
      // It only takes effect at turn end. Commit after attacks, when a dead
      // tavern owner can no longer be the reason for spending the ultimate.
      s.stop=true;
      {const score=protection(s,v,q);if(score>0&&q.id===p.id)s.protected=true;return score;}
    case 'requiem':
      {
        const charges=s.contracts??p.stack;
        const priority=x=>songRank(v,s.seats,x,charges,s.spell===2)+(lethal(s,x,charges,true)?8:0);
        const best=s.seats.filter(x=>hostile(x)&&x.legal&&!x.fury&&!(x.h.once&&x.wounded)).sort((a,b)=>priority(b)-priority(a))[0];
        if (!best || !lethal(s,best,charges,true) && s.hp+s.shield>1 && !p.loan && !v.attr)return -40;
        s.stop = true;
        // Requiem spends one charge at a time. Flash stops a single charge.
        const n=charges-Number(best.spell===2 && s.spell!==2);
        if(n<=0)return s.hp<=1?1:-10;
        return harm(s,v,{...best,spell:-1},best.h.once?1:n,1,'song',true) -
          (n<best.hp+best.shield && s.hp>1 ? 7 : 0);
      }
    default:
      s.stop = true;
      return Math.min(3, m.base * 0.55);
  }
}
