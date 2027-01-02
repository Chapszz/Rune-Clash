// Heuristics only see the actor's observation and its projected public changes.
// Model the interval between this decision and the actor's next ordinary turn.
import {M} from '../data.js';

export function exposure(s,v){
  const p=v.self;
  if(p.fury || p.loan || s.hidden || s.shadow || p.stasisPending || p.vessel)return 0;
  const n=v.seats.length;
  let blocks=s.dodges, flash=Number(s.spell===2), peace=0, ward=0, rescue=0;
  for(let i=0;i<p.owned.length;i++){
    if(s.slots.includes(i))continue;
    const id=p.owned[i].id;
    if(!p.valor){
      if(id===141)peace++;
      if(id===48)ward++;
      if(id===21)rescue++;
    }
    if(p.h.convert && ![21,48,97,141].includes(id))blocks++;
  }
  const life=s.hp+s.shield;
  let attacks=0, special=0, urgency=0;
  const safeFromSlash=p.valor || p.h.stealth&&!s.used || p.h.once&&s.hp===1;
  for(let i=0;i<n;i++){
    const id=(v.nextSeat+i)%n;
    if(id===p.id)break;
    const q=s.seats[id];
    if(q.dead||q.hp<=0||q.stunned||q.inside)continue;
    const commitment=v.duo||v.living===2?Number(q.attitude>0):
      p.governor?.14+.86*q.odds['反派']:q.attitude>0?.42+Math.min(.4,q.attitude/30):.1;
    if(commitment<=0)continue;
    const tempo=commitment*(i===0?1:.88);
    const refills=!v.attr && q.bind<3;
    const ammo=q.face?q.face.filter(c=>c!=='闪').length:q.cards?.58*q.cards:0;
    const loaded=ammo+(refills?1:0)+(q.h.convert?q.secret:0)+(q.h.fourth==='song'&&refills?1:0);
    const canReach=q.distance<=q.range || q.h.second&&!q.wall || q.spell===2;
    const burst=q.rune===1||q.h.allRunes||q.weapon?.id===77||q.h.second||q.h.berserker||q.h.ammoFromSecrets||q.h.fourth==='double'&&!q.ult;
    if(canReach && !safeFromSlash && loaded>0){
      let hits=Math.min(burst?2:1,loaded);
      let damage=q.attack+Number(q.luxLayers>0)+Number(q.cycle===3 && !!q.h.fourth)+Number(q.weapon?.id===44&&!s.cash);
      if(s.armor===38 && q.weapon?.id!==24 && !q.h.plasma && !(q.h.wind&&q.ult))damage=1;
      const cost=q.h.fourth==='double' && q.cycle===3?2:1;
      if(peace && (cost===2 || q.weapon?.id===123 || blocks<cost)){hits=Math.max(0,hits-1);peace--}
      const deflected=Math.min(hits,Math.floor(blocks/cost));
      blocks-=deflected*cost;
      hits-=deflected*(q.weapon?.id===123?.67:q.weapon?.id===52&&q.cards>=3?.42:1);
      if(s.armor===8&&!q.h.plasma&&q.weapon?.id!==24)hits*=.74;
      if(flash&&hits>=.5&&q.spell!==2){flash--;hits=Math.max(0,hits-1)}
      attacks+=tempo*hits*damage;
      if(i===0&&hits>0&&hits*damage>=life)urgency+=tempo;
    }
    const revealed=q.secrets?.filter(c=>[16,36,53,62].includes(c.id)).length;
    let tricks=(revealed??Math.min(.85,q.secret*.17))+(refills?.22:0);
    if(ward&&tricks>=.5){ward--;tricks=Math.max(0,tricks-.75)}
    const ult=q.ult?0:q.h.contract?Math.min(q.stack,life):q.hero===90?1:q.hero===104&&q.cards>=3?.9:0;
    special+=tempo*(tricks+ult+Number(!!q.h.punch)*.25);
  }
  const danger=attacks+Math.max(0,special-flash*.7);
  const recover=s.weapon===25&&!s.bladeFaded || p.h.berserker&&!p.ult || rescue>0 ||
      s.cash>=p.cost || s.spell===1&&!p.ignited && s.hp<p.limit;
  return Math.min(8,(urgency*2.1+Math.min(2,danger)*.75+Math.max(0,danger-life+.55)*2.4)*(recover?.35:1));
}

// Reserve specific cards for an identifiable follow-up, rescue or response.
export function synergy(id,x){
  const {hero,life,armed,ammo,dodge,secret,foes,resources}=x;
  const usable=foes.filter(q=>!q.immune);
  const fragile=life<=2;
  const finish=usable.some(t=>t.life<=1 && !t.flash);
  if(id===21 && (x.aid || fragile && resources<x.cost))return 4;
  if(id===48 && (x.aid || foes.some(t=>t.secret>=3)))return 2;
  if(id===141 && foes.some(t=>t.reach && (t.attack>=life||t.gear===123||t.gear===52)))return 3;
  if(id===40 && foes.some(t=>t.shield>=2 || t.armor===38 && x.attack>=2))return 6;
  if(id===55 && foes.some(t=>t.angel || t.cards===1 && ammo || t.gear===77))return 5;
  if(id===36 && (hero===94 || finish || [87,88,92,103,111,131,133,135].includes(hero)))return 4;
  if(id===16 && hero===96 && usable.some(t=>t.hero!==96))return 5;
  if(id===16 && !ammo && !usable.some(t=>!t.cards && t.hero!==96))return -2;
  if(id===53 && usable.some(t=>!t.cards || t.missKill))return 3;
  if(id===62 && usable.some(t=>!t.cards || t.missDodge) && !usable.every(t=>t.hero===109))return 3;
  if(id===6 && ammo && (x.attack>=2 || armed===52) && usable.some(t=>t.cards===1&&!t.flash))return 4;
  if(id===68 && armed && ammo && !fragile)return 1;
  if(id===140){
    if(!ammo&&!x.secret)return -3;
    if(armed===77 && usable.every(t=>t.reach))return -1;
    return ammo>x.shots || hero===93&&ammo || hero===92?4:ammo?1:-1;
  }
  if(id===30 && (armed===77||x.shots>1||x.loan))return 5;
  if(id===30 && fragile && resources<x.cost)return 4;
  if(id===68 && armed===77 && (ammo || secret>1))return 4;
  if(id===32 && (hero===130 || x.shield || hero===87&&x.wounded))return 4;
  if(id===45 && [87,90,92,108,120,131,133].includes(hero))return 3;
  if(id===18 && hero===132 && !x.usedTakeover && foes.length>=2)return 4;
  if(id===18 && hero===135 && !x.ult && ammo)return -2;
  if(id===34 && foes.some(t=>t.ignited || t.full))return 2;
  if(id===72 && foes.some(t=>t.angel || t.gear===77))return 3;
  if(id===8 && [88,109,120,130,134].includes(hero))return 5;
  if(id===38 && (foes.some(t=>t.attack>=2 && !t.pierce)||fragile||[88,103,111].includes(hero)))return 4;
  if(M[id].atk && hero===93)return ammo<2?2:-1;
  if(hero===130 && id===77 && ammo)return 3;
  if(id===24 && foes.some(t=>t.armor) && hero!==134)return 3;
  if(id===44 && usable.some(t=>!t.cards))return 2;
  if(id===52 && resources>=4 && ammo)return 3;
  if(id===77 && ammo>=2 && ![93,135].includes(hero))return 3;
  if(hero===95 && !dodge && secret===1)return 3;
  return 0;
}

// All opponents use public counts, equipment, status and past actions.
export function dodgeGoal(x){
  const {hero,life,foes,ammo,active,closing,stock,base}=x;
  if(!foes.length)return base;
  if(active && stock && x.shots && foes.some(t=>t.inRange&&!t.immune)){
    const burst=x.armed===77 || x.shots>1 && x.attack>=2 || x.loan || x.fury;
    if(burst && (life>=3 || x.loan || x.fury || x.dodge || foes.some(t=>t.lethal))){
      const extra=Math.min(x.drawCount,3-ammo,Math.max(0,x.shots-ammo));
      return Math.min(base,x.resources-ammo+x.drawCount-extra);
    }
  }
  if(active && stock && x.shots && foes.some(q=>q.openHit)){
    // Randuin only has one chance per judgement. Preserve an attack, or
    // two attempts with a wounded Tryndamere while Undying Rage is ready.
    const want=hero===135 && (!x.ult||x.fury) && x.shots>=2 && x.attack>=2 ? 2:1;
    if(ammo<want)return Math.min(base,Math.max(0,x.resources+x.drawCount-want));
  }
  if(active && x.shots && !ammo && stock && foes.some(q=>q.lethal))return 0;
  const ready=foes.filter(q=>q.reach && !q.skip);
  const attacks=ready.length+ready.filter(q=>q.gear===77 || q.hero===93 || q.hero===135&&q.attack>=2).length;
  const trigger=[88,95,109,120,130,134].includes(hero);
  if(closing || x.loan || x.fury)return active && x.shots ? 0 : base;
  if(active&&x.shots>1&&life>=3&&ammo<x.shots && ![130,134].includes(hero))return Math.min(base,1);
  if(hero===134 && !x.ult && !x.overload)return Math.min(3,Math.max(2,base));
  if(attacks>=2 && (life<=2 || trigger || x.protect))return attacks>=3&&life<=2?3:2;
  if(trigger&&attacks && ammo)return Math.max(2,base);
  if(attacks===0 && active && x.shots && life>2)return Math.min(1,base);
  return base;
}


// Look for a teammate who can exploit a stripped defense before the victim
// draws again. A third seat in between is allowed, but discounts the line.
export function relay(s,v,t){
  if(!v.duo || t.hp<=0 || t.fury || t.h.once&&(t.wounded||t.hp===1) || !t.attackable ||
      t.h.refill&&!v.attr || t.spell===2 || t.h.convert&&t.secret || t.cards)return 0;
  let intervening=false;
  for(let i=0;i<s.seats.length;i++){
    const a=s.seats[(v.nextSeat+i)%s.seats.length];
    if(!a || a.id===v.self.id || a.id===t.id)return 0;
    if(a.dead || a.hp<=0 || a.stunned)continue;
    if(a.attitude>=0){intervening=true;continue}
    if(a.inside || a.range<v.distances[a.id][t.id] || a.h.ammoFromSecrets&&!a.secret&&v.attr)continue;
    const reload=!v.attr && s.deck>0 && a.bind<3;
    const ammo=a.face?a.face.some(x=>x!=='闪'):a.cards>(a.known?.闪||0);
    if(!ammo && !reload && !(a.h.convert && a.secret || a.h.second && a.secret))continue;
    const pierce=a.h.plasma || a.weapon?.id===24 || a.h.wind&&a.ult;
    const damage=t.armor===38&&!pierce?1:a.attack+Number(a.weapon?.id===44)+Number(a.luxLayers>0)+
      Number(!!a.h.wind&&!!a.ult)+Number(!!a.h.fourth&&a.cycle===3);
    const saved=t.weapon?.id===25&&!t.weapon.faded || t.h.berserker&&!t.ult || t.secrets?.some(c=>c.id===21);
    const finish=damage>=t.hp+t.shield && !saved;
    const accuracy=(t.armor===8&&!pierce?.65:1)*(intervening?.65:1)*(t.h.guard&&s.deck?.66:1);
    return accuracy*(finish?3.8:1.05);
  }
  return 0;
}

// A mark on another player starts only at the end of THAT player's ordinary turn.
// Ignore damage due before activation and sources removed by this line.
export function protection(s,v,q){
  const p=v.self, self=q.id===p.id;
  if(q.stasisPending || q.fury || q.inside || (!self && q.attitude>=0) || (self && (p.loan||v.extra)))return -50;
  const hp=self?s.hp:q.hp,life=hp+(self?s.shield:q.shield);
  const cards=self?s.cash:q.cards;
  const start=self?p.id:q.id;
  let threat=0;
  let blocks=self?s.dodges:Math.min(1,cards*.5);
  for(let i=1;i<s.seats.length;i++){
    const x=s.seats[(start+i)%s.seats.length];
    if(x.dead||x.hp<=0||x.id===p.id||x.attitude<=0||x.stunned)continue;
    if(v.distances[x.id][q.id]<=x.range && !q.valor && !q.hidden && !(q.h.once&&hp===1) && (x.cards||!v.attr)){
      let shots=x.weapon?.id===77 || x.rune===1 || x.h.second ? 2:1;
      const defend=Math.min(blocks,shots);blocks-=defend;
      threat+=(shots-defend)*(q.armor===38&&!x.h.plasma&&x.weapon?.id!==24?1:x.attack)*.68;
    }
    threat+=Math.min(.85,x.secret*.2);
  }
  const pending=(q.delaySources||[]).reduce((total,mark)=>{
    const src=s.seats[mark.id];
    if(src.dead||src.hp<=0||src.id===q.id)return total;
    if(!self && (src.id-p.id+s.seats.length)%s.seats.length < (q.id-p.id+s.seats.length)%s.seats.length && src.id!==p.id)return total;
    return total+mark.n;
  },0)+Number(q.ignited);
  const safe=(self?s.weapon===25&&!s.bladeFaded:q.weapon?.id===25&&!q.weapon.faded)||q.h.berserker&&!q.ult;
  const risk=pending+threat;
  if(pending<2 && risk<life-.25 && !(hp<=2 && risk>=1))return -40;
  if(!pending && (risk<.7 || life>2&&cards>=q.cost))return -40;
  const priority=q.governor?1.4:1;
  return priority*(pending*2.2+Math.min(threat,life)*1.55+Number(risk>=life)*(safe?1:cards>=q.cost?2:5))-(self?1:2.1);
}
