// Draft scores are smaller than the engine's 0.34 seeded tie-breaker.
// Only own role, seat geometry and publicly drafted heroes are inputs.
const tiers=[
  [111,89,95,106,96,105],
  [130,131,132,133,134,135,94,90,109,92,99,88,110,108],
  [91,87,101,102,120,100,98,103,104]
];
const fit={
  '执政官':[130,133,96,106,95,89,99,94],
  '护卫':[132,131,89,111,100,90,95,109],
  '反派':[134,135,131,111,105,96,92,99,90,94],
  '潜客':[130,135,111,106,95,89,105,108,109]
};
export function draftScore(id,role,bossDistance,publicHeroes,allyHero=0,bossHero=0){
  const tier=tiers.findIndex(list=>list.includes(id));
  let score=[.128,.085,.05][tier]||0;
  if(fit[role]?.includes(id))score+=.065;
  if(role==='反派' && bossDistance>1 && [102,96,101,90,120,131,134,132].includes(id))score+=.07;
  if(id===105 && publicHeroes.some(h=>[89,111,88,95].includes(h)))score+=.04;
  if(id===109 && publicHeroes.some(h=>[92,93,99].includes(h)))score+=.06;
  if(id===89 && publicHeroes.includes(105))score-=.035;
  const rivals=publicHeroes.filter(h=>h&&h!==allyHero);
  // Only 2v2 teammates or a publicly known governor count as a known partner.
  if(allyHero){
    if(id===89 && [92,93,99,120,134,135].includes(allyHero))score+=.14;
    if(id===132 && [88,90,92,96,99,105,135].includes(allyHero))score+=.10;
    if(id===111 && [88,104,130,133].includes(allyHero))score+=.08;
    if([92,93,99,134].includes(id) && [89,100,104,132].includes(allyHero))score+=.10;
  }
  if(id===134 && rivals.some(h=>[94,104,133].includes(h)))score+=.07;
  if(id===105 && rivals.some(h=>[108,130,135,132].includes(h)))score+=.09;
  if([94,96,101,104,131].includes(id) && rivals.some(h=>[87,99,109].includes(h)))score+=.065;
  if(id===100 && rivals.some(h=>[92,93,99,135].includes(h)))score+=.07;
  if(id===103 && rivals.length>=2 && !rivals.includes(87))score+=.06;
  if(role==='反派' && bossHero===87 && [94,96,101,131].includes(id))score+=.09;
  return score;
}
// Seeded diversity is retained among the near-best builds. The preference
// is pooled by role rather than fitting the small hero/role subgroups.
export function buildScore(hero,role,i,spell,publicEnemies=[]){
  const governor=role==='执政官', guard=role==='护卫', spy=role==='潜客';
  // Tryndamere can convert the extra missing health point from 坚韧
  // into one more attack. Front-line roles also want a reliable escape.
  if(hero===135){
    if(guard || governor){
      if(spell)return [0,.37,.71,.14][i];
      return [.72,.43,.31,.26,.16][i];
    }
    if(!spy){
      if(spell)return [.61,.49,.35,.12][i];
      return [.56,.63,.22,.23,.12][i];
    }
    if(spell)return [.15,.42,.64,.18][i];
    return [.43,.64,.19,.49,.19][i];
  }
  if(spell){
    if(i===3 && [92,96,99,120].includes(hero) && hero!==134 && !governor)return .57;
    if(i===0 && publicEnemies.some(h=>[88,111,103].includes(h)) && !guard && !governor)return .56;
    if(i===1 && [88,101,109,130].includes(hero) && !publicEnemies.includes(105))return .61;
    if(!governor && !guard && i===2)return .65;
    if(i===1)return guard?.42:.55;
    if(i===2)return guard?.55:spy || [131,132,134,135,104].includes(hero)?.45:.35;
    if(i===3)return [92,93,96,99,120,135].includes(hero)?.27:.07;
    return role==='反派'?.18:.05;
  }
  if(i===4 && (role==="蓝方" || role==="红方") && [89,100,111,132].includes(hero) && !publicEnemies.includes(105))return .58;
  if(i===2 && [90,92,95,120,131,133].includes(hero))return .54;
  if(i===4 && guard && [89,94,132].includes(hero))return .41;
  if(i===1)return governor?.34:.55;
  if(i===3)return governor?.55:spy || [91,94,96,130,134].includes(hero)?.39:.28;
  if(i===2)return governor || guard || [90,92,120,131,132,133].includes(hero)?.35:.14;
  if(i===0)return [88,89,101,104,135].includes(hero)?.36:.18;
  return [105,109,110].includes(hero)?.29:.08;
}
