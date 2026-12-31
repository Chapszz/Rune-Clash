import {M} from '../data.js';
import {harm,response,hostile,distribution,spendAnswer} from './combat.js';
import {focusWeight} from './strategy.js';

export const replies=distribution;
export function duel(s,v,q){
  const p=v.self;
  if(!hostile(q)||q.h.duelImmune||q.h.once&&q.wounded)return -80;
  s.stop=true;
  const convertible=p.owned.filter((c,i)=>!s.slots.includes(i)&&c.id!==97&&
    (p.h.convert || p.h.second&&M[c.id].atk)).length;
  const ready=s.ammo+Math.min(Math.max(0,s.energy),convertible);
  const rescue=p.owned.some((c,i)=>c.id===21&&!s.slots.includes(i)) ||
    s.weapon===25&&(s.item||!p.weapon?.faded);
  let expected=0;
  for(const [count,prob] of replies(q,'杀')){
    const paid=Math.min(count,ready);
    const cost=paid*.6+Math.max(0,paid-s.ammo)*.65;
    if(count>ready){
      const immune=p.h.duelImmune || p.h.once&&p.wounded;
      const fatal=s.hp+s.shield<=1&&!rescue&&s.cash-Math.min(s.ammo,paid)<p.cost&&
        !(s.spell===1&&s.hp<p.limit&&!p.ignited);
      const drain=(q.governor?1.9:.95)*(ready+1);
      expected+=prob*(drain-cost-(immune?0:fatal?48:s.shield?1.8:5));
      continue;
    }
    const t={...q};
    spendAnswer(t,'杀',count);
    // A target who traded all kills cannot buy back with those same cards.
    const line={...s,seats:s.seats.slice(),cash:s.cash-Math.min(s.ammo,paid)};
    line.seats[t.id]=t;
    const gain=harm(line,v,t,count===0?2:1,1,'trick');
    if(prob===1){s.kill=line.kill;s.certain=line.certain}
    expected+=prob*(gain-cost+count*(q.governor?1.3:.65));
  }
  if(q.spell===2 && s.spell!==2)return Math.min(expected,1.4);
  return expected;
}
// A successful response to a multi-target trick still costs a card. When
// a dodge was likely, expose that opening to the next projected slash.
export function challenge(s,v,q,id){
  if(!hostile(q) || q.h.once&&q.wounded)return -40;
  const face=id===53?'杀':'闪', def=response(q,1,face);
  const ward=q.secrets?.some(c=>c.id===48);
  const flash=q.spell===2;
  const value=flash&&def>=.5?0:harm(s,v,q,1,1-def,'trick');
  if(ward || (flash&&def<.5))return value;
  if(def>.5)spendAnswer(q,face,1);
  const setup=(q.governor&&v.self.role==='反派'?2.3:face==='闪'&&s.ammo&&s.left?1.55:.78);
  const risk=face==='闪'?counterRisk(s,q,def):0;
  return (flash&&def>=.5?0:value)+def*setup*focusWeight(v.self,q,v)-risk;
}
export function counterRisk(s,q,block){
  const fragile=s.hp+s.shield<=2 && s.cash<2;
  if(q.hero===109)return block*(fragile?6:1.65);
  if(q.hero===95 && q.secret && !s.dodges)return block*(fragile?7:1.8);
  if(q.hero===88&&!q.ult&&q.hp>1)return block*(fragile?4:.45);
  if(q.hero===102 && !s.dodges && q.hp>1)return (1-block)*(fragile?4:1);
  if(q.h.guard)return block*.9;
  return 0;
}

// Price the second target with the same rule at planning and execution.
// The wielder's attack, not the coercer's weapon, defines penetration and reach.
export function compelled(v,actor,t,duel=false){
  if(!hostile(t)||t.fury||t.h.once&&t.wounded||t.id===actor.id)return -100;
  const focus=focusWeight(v.self,t,v);
  const layers=t.hp+t.shield, flash=t.spell===2 && actor.spell!==2;
  if(duel){
    if(t.h.duelImmune)return -25;
    const defend=response(t,1,"杀"),answer=response(actor,1,"杀");
    const direct=t.armor===38&&!actor.h.plasma?1:2;
    const first=(1-defend)*(direct*2.4+(direct>=layers?8:0));
    const reverse=actor.h.duelImmune||actor.fury?0:defend*(1-answer)*(actor.hp+actor.shield<=1?9:3);
    const liability=hostile(actor)?1:actor.id===v.self.id?-1:-1.6;
    return (first+defend*answer*1.9+liability*reverse)*(flash?.26:1)*focus;
  }
  const blade=actor.weapon?.id;
  const pierce=actor.h.plasma||blade===24||actor.h.wind&&actor.ult;
  const fourth=actor.cycle===3&&actor.h.fourth;
  let damage=actor.attack+Number(blade===44&&!t.cards)+Number(actor.luxLayers>0)+
    Number(!!fourth)+Number(fourth==='song')+Number(!!actor.h.wind&&!!actor.ult);
  if(t.armor===38&&!pierce)damage=1;
  let block=response(t,fourth==='double'?2:1);
  if(t.armor===8&&!pierce)block+=(1-block)/3;
  if(blade===123)block*=2/3;
  if(blade===52&&actor.cards>=3)block*=.36;
  const hit=flash?.18:1-block;
  const reward=damage>=layers ? (t.cards<t.cost?7:2) : 0;
  const rebound=t.hero===109&&v.self.hp<=2?3*block:0;
  const fuel=actor.h.drain||actor.h.punch||actor.h.ammoFromSecrets?1:0;
  return (1+hit*(damage*1.65+reward-fuel)-rebound)*focus;
}
