export const spots = [
  [1400, 800],
  [163, 502],
  [439, 272],
  [1161, 272],
  [1437, 502],
];
export function table() {
  const rays=Array.from({length:88},(_,i)=>{
    const a=(i*137.508)*Math.PI/180, x=Math.cos(a),y=Math.sin(a);
    const d=Math.min(800/Math.abs(x),450/Math.abs(y)), len=35+(i*47)%160;
    return '<path transform="rotate('+(i*137.508)+')" fill="'+["#ffcc42","#110818","#ff3918","#190818"][i%4]+'" d="M'+(d+8)+' -'+(3+i%10)+'L'+(d-len)+' 0L'+(d+8)+' 3Z"/>';
  }).join("");
  return '<div aria-hidden="true" class="inkTable"><svg class="warEdges664" viewBox="-800 -450 1600 900">'+rays+'</svg></div>';
}
