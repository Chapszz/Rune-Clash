// All inputs describe the acting seat, face-up equipment or a legal reveal.
// Score the same removal in search and at the actual dismantle prompt.
export function removal({cards, secret, face, secrets, weapon, armor, hp, limit, ignited, shield, cost, refill}, attack) {
  const choices=[];
  const add=(zone,index,score,gain)=>choices.push({zone,index,score,gain});
  const breaksRescue = cards===cost && !secrets?.some(c=>c.id===21);
  for(let i=0;i<cards;i++){
    const defense = face ? ['万能','闪'].includes(face[i]) : cards===1;
    const last = cards===1;
    const setup = attack.ready && defense;
    let score=setup ? (last ? 11 : 9) : breaksRescue ? 7.5 : 3;
    if(last && refill)score-=4;
    add('hand',i,score,setup ? 3.4 : breaksRescue ? 2.1 : 1.25);
  }
  for(let i=0;i<secret;i++){
    const id=secrets?.[i]?.id;
    if(id===97)continue;
    const critical=id===21 && hp<=2;
    const score=critical?11.8:id===48?7.6:4;
    add('secret',i,score-(refill&&secret===1?3.5:0),critical?4:1.6);
  }
  if(weapon){
    const angel=weapon.id===25&&!weapon.faded;
    const threat=weapon.forge || weapon.id===77&&cards>=2;
    add('weapon',0,angel?14:threat?10:6,angel?5:threat?3.5:1.9);
  }
  if(armor){
    const heal=armor===38 && hp<limit && !ignited;
    const crack=attack.ready && !attack.pierce && attack.damage>=2 && armor===38;
    const lethal=crack && attack.damage>=hp+shield+Number(heal);
    add('armor',0,lethal?12:heal&&!crack?-4:crack?9.5:6.7,lethal?4:heal&&!crack?-2:2.1);
  }
  choices.sort((a,b)=>b.score-a.score);
  return choices;
}

// Compare replacing one card with recycling the lot. Keep life-saving cards
// and do not voluntarily exchange more cards than the pile can replace.
export function recycle(owned, slots, deck, engineer, room) {
  const choices=[];
  for (const [slot,c] of owned.entries()) {
    if(c.recast && !slots.includes(slot))choices.push({slot,keep:c.keep});
  }
  choices.sort((a,b)=>a.keep-b.keep);
  const max=Math.min(deck,choices.length,engineer?Infinity:1);
  let score=0,best=-Infinity,chosen=[];
  for(let i=0;i<max;i++){
    const c=choices[i];
    score+=2.1-c.keep*.37;
    const all=i+1===owned.length-slots.length;
    const bonus=engineer && all && deck>i+1 && c.keep<7 ? 2.1+(room && deck>i+2?1.35:0):0;
    if(score+bonus>best){
      best=score+bonus;
      chosen=choices.slice(0,i+1).map(x=>x.slot);
    }
  }
  return {gain:best,chosen};
}

