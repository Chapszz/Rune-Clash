export const wardDelay=(speed,random=Math.random)=>.68*((850+random()*1750)/speed);
// Preserve 62.0.0 decision timing, including distinct reaction and ward windows.
export function thinkTime(a,speed,random=Math.random){
  const o=a.opts[a.def];
  const wait=2.05*(a.kind==="hero"?730:
    a.kind==="action" ? o?.action==="end"?930:
      o?.action==="cast"?2050+(a.opts.length%5)*170:1110+(a.opts.length%4)*145:
    a.kind==="respond"?780:550);
  return a.ward?wardDelay(speed,random):.68*(
    a.requested?(950+random()*650)/speed:wait/speed);
}
// Animate the two piles in the order in which the engine yields them.
export function drawTiming(a,speed){
  if(a.fx!=="draw" || a.transfer || a.purchase || a.recast)return null;
  const hand=a.ordinary && ((a.why==="摸牌" && a.phaseDraw) || a.why==="法力药水");
  const secret=!a.ordinary && (a.why==="阶段神秘牌" || a.why==="法力药水");
  if(!hand && !secret)return null;
  const duration=hand?Math.max(420,Math.round(545/speed)):Math.max(550,Math.round(710/speed));
  const step=Math.max(38,Math.round(65/speed));
  return {duration,step,span:duration+Math.max(0,a.qty-1)*step};
}

// Preserve turn, draft, and rock-paper-scissors clocks. No effect on AI delays.
export function responseTime(a,active){
  if(a.who!==0 || ["action","rps","roll","hero","rune","spell","drop","aim"].includes(a.kind))return a.time;
  const reaction=a.who!==active || a.kind==="respond" || a.kind==="choose" ||
    a.requested || a.rescueTarget!=null || /^(买活|讨金少女|弃置两张手牌|光束|先驱|青龙之矛|救援)/.test(a.title);
  return a.time+(reaction?5:0);
}
