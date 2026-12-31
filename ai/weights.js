// Self-play selection, trained per hero then across the roster.
export const standard={"guard":0,"press":1,"market":0,"style":0};
export const chosen={
  "130": {
    "style": 0,
    "press": 1,
    "market": 0,
    "guard": 0
  },
  "131": {
    "style": -1,
    "press": 0.9520000000000001,
    "market": -0.216,
    "guard": 0.54
  },
  "132": {
    "style": -1,
    "press": 0.9520000000000001,
    "market": -0.216,
    "guard": 0.54
  },
  "133": {
    "style": -1,
    "press": 0.9520000000000001,
    "market": -0.216,
    "guard": 0.54
  },
  "134": {
    "style": 1,
    "press": 1.1079999999999999,
    "market": 0.3,
    "guard": -0.288
  },
  "135": {
    "style": -1,
    "press": 0.9520000000000001,
    "market": -0.216,
    "guard": 0.54
  }
};
export const globalMix={"guard":0,"press":1,"market":0,"style":0};
function priorWeights63(id){const h=chosen[id]||standard;return {...h,guard:h.guard+globalMix.guard,market:h.market+globalMix.market,press:h.press*globalMix.press}}

// Five-policy paired matches. Hero timing overrides the role default.
const stance63 = {
  执政官:[1.12,1.2,.65], 护卫:[1,0,0], 潜客:[1.16,-.6,.3], 反派:[1.18,-1.4,1.45],
  134:[1.12,1.2,.65], 135:[1.16,-.6,.3]
};
export function policyFor(id,role,deep=false){
  const h=priorWeights63(id);
  if(!role || (deep && role==='执政官' && !stance63[id]))return h;
  const [press,guard,market]=stance63[id]||stance63[role]||stance63.护卫;
  return {...h,guard:h.guard+guard,market:h.market+market,press:h.press*press};
}
