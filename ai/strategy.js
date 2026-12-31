// Private role, publicly known cards, and posterior probabilities only.
// This module never receives the engine, deck, random state, or actual team assignments.
const B='执政官', G='护卫', R='反派', S='潜客';
export function strategicRelation(base,role,isBoss,n,bossHP,odds,lean,pressure,finalRisk){
  if(n<=2)return base;
  if(isBoss){
    // Three left: killing the governor can legally lead to the guard/spy duel.
    // Only consider it when the posterior strongly rules out a surviving rebel.
    if(role===S && n===3 && finalRisk<.055)return 7;
    return base;
  }
  if(role===S){
    if(bossHP<=2)return base+odds[R]*8+Math.min(3,pressure*.45);
    return 3+Math.min(4,pressure)+odds[G]*9;
  }
  if(role===R){
    if(odds[R]>.57 || (lean>=1.4&&odds[R]>.36))return -7;
    return base<0?base:Math.max(.1,base+3*odds[G]-2*odds[R]);
  }
  if(role===B && (odds[G]>.48 || (lean<-.6&&odds[G]>.37)))return -7;
  if(base<0)return base;
  return Math.max(.1,base+odds[R]*(bossHP<=2?7:4)+Math.max(0,lean)*.5-odds[G]*2);
}
export function focusWeight(p,q,v){
  if(v.duo || v.living<=2 || !q.odds)return 1;
  if(q.governor)return p.role===R?1.7:p.role===S?.7:1;
  if(p.role===R){
    // In a five-seat game a blind execution can be a team kill.
    return Math.max(.03,.46+.38*q.odds[G]-1.28*q.odds[R]);
  }
  if(p.role===S){
    const gov=v.seats[v.boss];
    // When the governor is safe, don't race to remove the only
    // counterweight. Prefer the strongest players and preserve a buffer.
    const urgent=gov.hp+gov.shield<=2 && gov.cards<gov.cost;
    const strong=gov.hp+gov.shield>=3;
    const strength=Math.min(1,(q.cards+q.secret+q.attack+q.shield)/8);
    const proximity=q.range>=v.distances[q.id][v.boss];
    return urgent ? .65+q.odds[R]*(proximity?1.3:.85) :
      Math.max(.15,.28+strength*.58+q.odds[G]*(strong?1.3:.45)-q.odds[R]*(strong?.63:.18));
  }
  if (p.role===B && v.round===1 && q.odds[G]>=.23 && q.odds[R]<=.56)return .18;
  return Math.max(.08,.84+.46*q.odds[R]-1.79*q.odds[G]);
}
export function protectionCost(s,v,hasRescue){
  const p=v.self, b=s.seats[v.boss];
  if(!b || b.dead || p.id===v.boss || (p.role!==G && p.role!==S) ||
     (p.role===S && (v.living<=2 || b.odds.loss<.55)))return 0;
  if(hasRescue || p.discount && s.cash>=2 || (b.weapon?.id===25&&!b.weapon.faded) || b.cards>=b.cost)return 0;
  if(!(p.discount && p.cards>=2) && !p.owned.some(c=>c.id===21))return 0;
  let danger=b.ignited||b.delay?1:0;
  for(const t of s.seats){
    if(t.dead||t.id===p.id||t.governor||t.hp<=0||t.h.claim)continue;
    const reach=t.range>=v.distances[t.id][b.id];
    danger+=t.odds[R]*((reach && t.attack>=b.hp+b.shield) ? 1.5 : reach?.9:.45);
  }
  if(!danger || b.hp+b.shield>3)return 0;
  const urgent=b.hp+b.shield<=1;
  return Math.min(1,danger)*(urgent?10:b.hp+b.shield===2?6:2)*
    (p.role===S?.65:1)*(b.spell===2||b.cards>0?.72:1);
}
// Non-targeted counterspells are scarce. A harmless exchange must not eat
// the same budget as a lethal trick. handCover is used only for the acting bot.
export function wardPriority({id,helpful,score,self,governor,role,life,covered,cards,cost,armor,weapon,wards,immune,attacker,expensive}){
  const protect=score<0;
  if(immune)return -6;
  if(id===141)return self||attacker||governor||life<=2?10:wards>1?4:-2;
  if(id===140 && !self && !governor && wards===1)return -2;
  if(!helpful && (id===53||id===62||id===16)){
    if(self && covered && id!==16 && !expensive)return -3;
    if(self && id===16 && covered && !expensive && life>1)return -2;
    if(life<=(id===16?2:1))return 14;
    if(!self && cards>1 && life>=3 && wards===1 && !attacker)return -2;
  }
  if(id===55||id===10||id===75){
    if(id!==75 && cards===cost && life<=2)return 9;
    if(id===55 && (weapon===25 || armor===38 || weapon===77))return 8;
    if(id===75 && self && wards===1 && !expensive)return -3;
    if(life>=3 && wards===1 && !attacker && !(governor&&role===R))return -1;
  }
  if(id===34 && life>2 && wards===1)return -2;
  if(id===30 && !attacker && !protect && !governor && wards===1)return -2;
  return Math.max(1.4,Math.abs(score));
}
export function aidScore(base,{role,governor,own,loss,win,allyChance,health,cash,cost,potion,bossDanger}){
  if(own)return base;
  if(governor && role===S && loss<.1)return -30;
  if(governor || role===S || base<0 || win>.5)return base;
  if(role===G && bossDanger && !potion && cash-cost<2)return -30;
  if(allyChance<.46 || (allyChance<.72 && !potion && health<=2 && cash-cost<2))return -12;
  return base;
}
