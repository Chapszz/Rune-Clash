// Seating is a view concern. Rules and the score are always resolved in initiator order.
export const gestures = ["石头", "剪刀", "布"];
export function duelSeats(a,g) {
  const flipped = a.who!==0 && (a.target===0 || !g?.duo || g.ps[a.target].role===g.ps[0].role);
  return {
    north: { id: flipped ? a.who : a.target, play: flipped ? a.left : a.right },
    south: { id: flipped ? a.target : a.who, play: flipped ? a.right : a.left },
    result: flipped ? -a.verdict : a.verdict,
  };
}
// Ink silhouettes share the original hit area and gesture indices.
export function handSign(move, red = false) {
  const fist=move===0, paper=move===2;
  const fingers=paper?[[48,39,-19],[78,19,-6],[108,12,4],[138,32,16]]:
    fist?[[48,59,-8],[78,49,-4],[108,50,4],[137,62,12]]:
    [[48,19,-18],[80,8,14],[108,65,4],[137,72,13]];
  const digits=fingers.map(([x,y,r],i)=>{
    const folded=fist||(!paper&&i>1),h=folded?49:121-y;
    return `<g transform="translate(${x} 100) rotate(${r}) translate(0 ${y-100})">
      <rect x="-16" width="33" height="${h}" rx="15"/>
      <path class="shadow" d="M8 4Q19 9 15 ${h-12}Q12 ${h} -9 ${h-4}L5 ${h-15}Z"/>
      <path class="hi" d="M-11 18Q-11 4 5 5L-5 13Z"/>
      <path class="crease" d="M-11 27Q-6 24 5 26L-5 28L-2 31Z"/></g>`;
  }).join("");
  return `<svg class="signArt ${red?"foeInk":"allyInk"}" aria-hidden="true" viewBox="0 0 200 205">

    <g stroke="#130d1a" stroke-width="5.5" stroke-linejoin="round" fill="var(--skin)">
    <path d="M34 90Q29 135 57 164L56 182H142L143 161Q164 135 154 94Z"/>
    ${digits}
    <path fill="var(--skin)" stroke="none" d="M38 107L151 108L141 141L110 154L64 158Z"/>
    <path class="shadow" d="M152 107L150 135L135 160L68 168L58 153L115 147Z"/>
    ${paper?'<path d="M53 151L14 108Q5 89 21 89Q31 87 53 109L71 112" /><path class="crease" d="M65 117Q90 125 92 149L82 134Z"/>':
    '<path d="M41 143Q19 117 39 99L91 93Q120 92 105 116L76 125L79 139"/><path class="hi" d="M39 117L46 104L92 99L53 112Z"/><path class="crease" d="M79 126L112 116L125 117L94 124L82 139Z"/>'}
    <path d="M49 159L148 155L152 187L48 192Z" fill="var(--band)"/>
    <path d="M54 166L141 162M55 183L106 180" stroke="#ffda52" stroke-width="5"/>
    <path d="M112 175L128 160L143 174L128 189Z" fill="#fff4bb"/><path class="hi" d="M121 173L128 165L133 171L127 170Z"/>
    <path class="crease" d="M71 157L82 144L79 154L98 145L91 154Z M54 173L94 168L68 173L85 175L54 179Z"/></g></svg>`;
}
